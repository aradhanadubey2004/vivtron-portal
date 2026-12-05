import jwt from 'jsonwebtoken';
import db from '../config/db.js';
import { resolveUserReferralId } from '../utils/referral.js';

const JWT_SECRET = process.env.JWT_SECRET || 'vivtron_super_secure_jwt_secret_key_2026_ev_evcs_platform';

export function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Access denied. No authentication token provided.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = db.prepare(`
      SELECT id, employee_id, name, email, role, designation, department, phone, sponsor_code, referral_id, status, avatar,
             aadhar_address, relation_type, gender, guardian_name, district, state, pincode, nominee_name, nominee_dob, nominee_relation
      FROM users WHERE id = ?
    `).get(decoded.id);

    if (!user) {
      return res.status(401).json({ success: false, message: 'User account not found.' });
    }

    if (user.status === 'Rejected') {
      return res.status(403).json({ success: false, message: 'Account registration has been rejected. Please contact an Administrator.' });
    }

    user.referral_id = resolveUserReferralId(user);
    if (user.sponsor_code) {
      const sponsorUser = db.prepare(
        'SELECT employee_id, phone, referral_id FROM users WHERE UPPER(TRIM(employee_id)) = UPPER(TRIM(?)) LIMIT 1'
      ).get(user.sponsor_code);
      user.sponsor_referral_id = sponsorUser ? resolveUserReferralId(sponsorUser) : user.sponsor_code;
    } else {
      user.sponsor_referral_id = user.role === 'Admin' ? user.referral_id : '9511450719';
    }
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid or expired authentication session. Please log in again.' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const hasRole = allowedRoles.includes(req.user.role) ||
      (req.user.role === 'Associate' && allowedRoles.includes('Employee'));

    if (!hasRole) {
      return res.status(403).json({
        success: false,
        message: `Forbidden. Your role (${req.user.role}) does not have permission to access this resource. Requires: ${allowedRoles.join(' or ')}.`
      });
    }

    next();
  };
}
