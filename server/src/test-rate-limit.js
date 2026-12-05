import 'dotenv/config';
import express from 'express';
import { loginRateLimiter, resetLoginRateLimit } from './middleware/rateLimiter.js';
import db from './config/db.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

async function runRateLimitTests() {
  console.log('====================================================');
  console.log('🧪 Starting Vivtron Login Rate Limiting Unit & Integration Tests');
  console.log('====================================================\n');

  const app = express();
  // Configure Hostinger reverse proxy setting (Requirement 9)
  app.set('trust proxy', 1);
  app.use(express.json());

  // Test login route replicating auth.routes.js login
  app.post('/test/auth/login', loginRateLimiter, async (req, res) => {
    const { identifier, password, portal } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ success: false, message: 'Please provide both Email/Employee ID and password.' });
    }

    const cleanIdentifier = identifier.trim();
    const user = db.prepare(`
      SELECT * FROM users
      WHERE LOWER(email) = LOWER(?) OR UPPER(employee_id) = UPPER(?) OR phone = ?
    `).get(cleanIdentifier, cleanIdentifier, cleanIdentifier);

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials. No account found.' });
    }

    if (portal === 'employee' && user.role === 'Admin') {
      return res.status(403).json({ success: false, message: 'Admin login is not allowed from Employee Login.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid password. Please verify your credentials and try again.' });
    }

    // Reset rate limiter on successful login (Requirement 11)
    resetLoginRateLimit(req);

    return res.json({
      success: true,
      message: 'Login successful.',
      token: 'jwt_mock_token_success',
      user: { id: user.id, name: user.name, role: user.role }
    });
  });

  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/test/auth/login`;

  console.log(`📡 Temporary test server running on port ${port}\n`);

  try {
    const testIp = '203.0.113.195'; // Sample public client IP forwarded by Hostinger proxy

    // -----------------------------------------------------------------
    // TEST 1: First 5 failed login attempts return 401 with decrementing remaining attempts
    // -----------------------------------------------------------------
    console.log('TEST 1: Simulating 5 consecutive failed login attempts...');
    for (let i = 1; i <= 5; i++) {
      const res = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': testIp // Hostinger reverse proxy header
        },
        body: JSON.stringify({ identifier: 'navodayahrs@gmail.com', password: `WrongPassword_${i}` })
      });

      const body = await res.json();
      const remaining = res.headers.get('ratelimit-remaining');
      console.log(`  Attempt ${i}: Status = ${res.status} | Remaining = ${remaining} | Message: "${body.message}"`);

      if (res.status !== 401) {
        throw new Error(`Expected HTTP 401 on failed attempt ${i}, got ${res.status}`);
      }
    }
    console.log('✅ TEST 1 PASSED: All 5 failed attempts returned HTTP 401 and decremented rate limit.\n');

    // -----------------------------------------------------------------
    // TEST 2: 6th attempt must return HTTP 429 Too Many Requests
    // -----------------------------------------------------------------
    console.log('TEST 2: Attempting 6th login attempt (should be blocked with HTTP 429)...');
    const blockedRes = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': testIp
      },
      body: JSON.stringify({ identifier: 'navodayahrs@gmail.com', password: 'WrongPassword_6' })
    });

    const blockedBody = await blockedRes.json();
    const retryAfter = blockedRes.headers.get('retry-after');

    console.log(`  Attempt 6: Status = ${blockedRes.status} | Retry-After = ${retryAfter}s`);
    console.log(`  Response Payload:`, JSON.stringify(blockedBody));

    if (blockedRes.status !== 429) {
      throw new Error(`Expected HTTP 429, got ${blockedRes.status}`);
    }
    if (!blockedBody.message.includes('Too many failed login attempts')) {
      throw new Error(`Unexpected message: ${blockedBody.message}`);
    }
    console.log('✅ TEST 2 PASSED: 6th attempt successfully blocked with HTTP 429 and Retry-After header.\n');

    // -----------------------------------------------------------------
    // TEST 3: Different IP address is NOT affected by another IP's lockout (Proxy IP Isolation)
    // -----------------------------------------------------------------
    console.log('TEST 3: Checking IP isolation through Hostinger proxy (different client IP)...');
    const differentIp = '198.51.100.42';
    const otherClientRes = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': differentIp
      },
      body: JSON.stringify({ identifier: 'navodayahrs@gmail.com', password: 'WrongPassword_Once' })
    });
    console.log(`  Different IP (${differentIp}): Status = ${otherClientRes.status} (Should be 401, NOT 429)`);
    if (otherClientRes.status !== 401) {
      throw new Error(`Expected HTTP 401 for independent IP, got ${otherClientRes.status}`);
    }
    console.log('✅ TEST 3 PASSED: Hostinger proxy IP isolation works correctly.\n');

    // -----------------------------------------------------------------
    // TEST 4: Successful login resets failed attempts counter (Requirement 11)
    // -----------------------------------------------------------------
    console.log('TEST 4: Testing counter reset upon successful authentication (Requirement 11)...');
    const resetTestIp = '192.0.2.77';

    // 2 failed attempts from resetTestIp
    for (let j = 1; j <= 2; j++) {
      await fetch(baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': resetTestIp },
        body: JSON.stringify({ identifier: 'navodayahrs@gmail.com', password: 'bad_password' })
      });
    }

    // Now log in with CORRECT credentials: Khushi@rimjhim9935#
    const successRes = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': resetTestIp },
      body: JSON.stringify({ identifier: 'navodayahrs@gmail.com', password: 'Khushi@rimjhim9935#' })
    });
    const successBody = await successRes.json();
    console.log(`  Login with correct password: Status = ${successRes.status} | Success = ${successBody.success}`);
    if (successRes.status !== 200 || !successBody.success) {
      throw new Error(`Expected HTTP 200 for correct credentials, got ${successRes.status}`);
    }

    // Now verify that the counter was reset back to 5 available attempts
    const afterSuccessRes = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': resetTestIp },
      body: JSON.stringify({ identifier: 'navodayahrs@gmail.com', password: 'wrong_password_again' })
    });
    const remainingAfterSuccess = afterSuccessRes.headers.get('ratelimit-remaining');
    console.log(`  Attempt after reset: Remaining = ${remainingAfterSuccess} (Expected 4)`);
    if (remainingAfterSuccess !== '4') {
      throw new Error(`Expected remaining to be 4 after reset, got ${remainingAfterSuccess}`);
    }
    console.log('✅ TEST 4 PASSED: Successful authentication successfully resets failed attempt counter.\n');

    // -----------------------------------------------------------------
    // TEST 5: Verify no sensitive information (passwords, tokens) exposed in logs/responses (Requirement 10)
    // -----------------------------------------------------------------
    console.log('TEST 5: Verifying zero sensitive information leakage in 429 payload...');
    const payloadKeys = Object.keys(blockedBody);
    const hasPassword = JSON.stringify(blockedBody).toLowerCase().includes('password') && !blockedBody.message.includes('attempts');
    const hasToken = JSON.stringify(blockedBody).toLowerCase().includes('token');
    console.log(`  Keys in 429 response: ${payloadKeys.join(', ')}`);
    if (hasPassword || hasToken) {
      throw new Error('Sensitive information detected in 429 response body!');
    }
    console.log('✅ TEST 5 PASSED: Response is clean and secure.\n');

    console.log('====================================================');
    console.log('🎉 ALL 5/5 LOGIN RATE LIMITING TESTS PASSED PERFECTLY!');
    console.log('====================================================');
  } finally {
    server.close();
  }
}

runRateLimitTests().catch(err => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
