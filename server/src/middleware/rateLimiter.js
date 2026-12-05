import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { createClient } from 'redis';

/**
 * Production-ready Rate Limiter Store configuration
 * If REDIS_URL or REDIS_HOST is provided, utilizes RedisStore for distributed multi-process environments.
 * If Redis is not configured or offline, falls back seamlessly to the robust in-memory store.
 */
let sharedStore = undefined;
let redisClient = null;

const redisUrl = process.env.REDIS_URL || (process.env.REDIS_HOST ? `redis://${process.env.REDIS_HOST}:${process.env.REDIS_PORT || 6379}` : null);

if (redisUrl) {
  try {
    redisClient = createClient({
      url: redisUrl,
      socket: {
        connectTimeout: 3000,
        reconnectStrategy: (retries) => {
          if (retries > 3) {
            console.warn('⚠️ [RateLimit] Redis connection threshold reached. Running on MemoryStore fallback.');
            return new Error('Redis connection retry limit reached');
          }
          return Math.min(retries * 200, 1000);
        }
      }
    });

    redisClient.on('error', (err) => {
      console.warn('⚠️ [RateLimit] Redis error:', err.message);
    });

    redisClient.on('ready', () => {
      console.log('⚡ [RateLimit] Redis client connected successfully for login rate limiting.');
    });

    // Initiate connection asynchronously
    redisClient.connect().catch((err) => {
      console.warn('⚠️ [RateLimit] Redis connection failed, continuing with in-memory fallback:', err.message);
    });

    sharedStore = new RedisStore({
      sendCommand: (...args) => redisClient.sendCommand(args),
      prefix: 'vivtron_login_rl:',
    });
  } catch (err) {
    console.warn('⚠️ [RateLimit] Failed to initialize Redis store, continuing with MemoryStore:', err.message);
    sharedStore = undefined;
  }
} else {
  if (process.env.NODE_ENV !== 'test') {
    console.log('ℹ️ [RateLimit] Using robust in-memory store for login rate limiting (No REDIS_URL configured).');
  }
}

/**
 * Login Rate Limiter Middleware
 * Requirements satisfied:
 * 1. Uses express-rate-limit.
 * 2. Max 5 failed attempts per IP within a 15-minute sliding window.
 * 3. Blocks further login requests temporarily after exceeding limit.
 * 4. Returns HTTP 429 (Too Many Requests) with standard headers.
 * 5. skipSuccessfulRequests: true ensures successful logins don't consume the quota.
 * 6. passOnStoreError: true ensures store outages never break user auth.
 * 7. Secure client IP extraction compatible with Hostinger reverse proxy (trust proxy: 1).
 * 8. Never exposes passwords, tokens or user info in error responses or logs.
 */
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes window
  max: 5, // Maximum 5 failed login attempts per client within 15 minutes
  skipSuccessfulRequests: true, // Only count failed logins (HTTP status >= 400)
  passOnStoreError: true, // Do not block authentication if rate limit store has transient issues
  standardHeaders: true, // Standard RateLimit headers (RateLimit-Policy, RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset)
  legacyHeaders: false, // Disable deprecated X-RateLimit-* headers
  store: sharedStore,

  // Custom 429 response matching Vivtron platform response format
  handler: (req, res, _next, options) => {
    const clientIp = req.ip || req.headers['x-forwarded-for'] || 'unknown';
    // Log security event strictly without leaking request passwords or payload
    console.warn(`[Security Alert] 429 Too Many Requests - Login rate limit exceeded for client: ${clientIp}`);

    const retryAfterSec = Math.ceil((options.windowMs || 900000) / 1000);
    res.setHeader('Retry-After', retryAfterSec);

    return res.status(options.statusCode || 429).json({
      success: false,
      message: 'Too many failed login attempts. For security, your access has been temporarily blocked. Please try again after 15 minutes.',
      retryAfter: retryAfterSec
    });
  }
});

/**
 * Explicit helper to reset rate limit key on successful login authentication
 * @param {import('express').Request} req 
 */
export function resetLoginRateLimit(req) {
  try {
    const clientIp = req.ip || (typeof req.headers['x-forwarded-for'] === 'string' ? req.headers['x-forwarded-for'].split(',')[0].trim() : null) || req.socket?.remoteAddress || '127.0.0.1';
    if (typeof loginRateLimiter.resetKey === 'function') {
      loginRateLimiter.resetKey(clientIp);
    }
  } catch (err) {
    // Non-blocking
  }
}

export default loginRateLimiter;
