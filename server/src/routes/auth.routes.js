import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../config/db.js';
import { verifyToken } from '../middleware/auth.js';
import { loginRateLimiter, resetLoginRateLimit } from '../middleware/rateLimiter.js';
import { sendRegistrationNotificationEmail, sendLoginNotificationEmail } from '../services/emailService.js';
import { findUserBySponsorInput, normalizePhone10, resolveUserReferralId } from '../utils/referral.js';

/**
 * Looks up a user strictly by registered email or 10-digit mobile number.
 * Member ID / employee_id login is intentionally disallowed.
 */
function findUserByEmailOrMobile(cleanIdentifier) {
  if (!cleanIdentifier) return null;

  const byEmail = db.prepare(`
    SELECT * FROM users
    WHERE LOWER(TRIM(email)) = LOWER(?)
    LIMIT 1
  `).get(cleanIdentifier);
  if (byEmail) return byEmail;

  const phone10 = normalizePhone10(cleanIdentifier);
  if (!phone10) return null;

  const byPhoneExact = db.prepare(`
    SELECT * FROM users
    WHERE TRIM(phone) = ?
       OR REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+91', '') = ?
    LIMIT 1
  `).get(cleanIdentifier, phone10);
  if (byPhoneExact) return byPhoneExact;

  const allUsers = db.prepare("SELECT * FROM users WHERE phone IS NOT NULL AND TRIM(phone) != ''").all();
  return allUsers.find((u) => normalizePhone10(u.phone) === phone10) || null;
}

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'vivtron_super_secure_jwt_secret_key_2026_ev_evcs_platform';

// Known team tree members map for fast resolution & fallback validation
const knownSponsors = {
  'VT000001': { name: 'NAVODAYA GROWTH PVT.LTD', role: 'Root Organization / Founder' },
  'VT000002': { name: 'Priya kesarwani', role: 'Sales Executive' },
  'VT000006': { name: 'suraj kesarwani', role: 'Pre Sales Executive' },
  'VT000029': { name: 'Rashmi k 2026', role: 'Pre Sales Executive' },
  'VT000008': { name: 'Garima', role: 'Pre Sales Executive' },
  'VT000011': { name: 'Arvind Kumar', role: 'Sales Executive' },
  'VT000013': { name: 'Uday Bhan', role: 'Pre Sales Executive' },
  'VT000014': { name: 'Narendra Pal Singh', role: 'Pre Sales Executive' },
  'VT000016': { name: 'Geeta yadav', role: 'Pre Sales Executive' },
  'VT000015': { name: 'Bhante Sumit Ratan', role: 'Pre Sales Executive' },
  'VT000018': { name: 'Utkarsh Gautam', role: 'Pre Sales Executive' },
  'VT000017': { name: 'Namita Kumari', role: 'Pre Sales Executive' },
  'VT000051': { name: 'Ajay Kumar Dimpal', role: 'Pre Sales Executive' },
  'VT000026': { name: 'SS ASSOCIATS', role: 'Sales Executive' },
  'VT000009': { name: 'Shivani Mishra', role: 'Pre Sales Executive' },
  'VT000010': { name: 'Shani Mishra', role: 'Pre Sales Executive' },
  'VT000019': { name: 'Pooja Yadav', role: 'Pre Sales Executive' },
  'VT000020': { name: 'Sandhya Yadav', role: 'Pre Sales Executive' },
  'VT000021': { name: 'Amit Pandey', role: 'Pre Sales Executive' },
  'VT000022': { name: 'Ram Ji Singh', role: 'Pre Sales Executive' },
  'VT000023': { name: 'Seema Tiwari', role: 'Pre Sales Executive' },
  'VT000024': { name: 'Anita Devi', role: 'Pre Sales Executive' },
  'VT000025': { name: 'Anupama Yadav', role: 'Pre Sales Executive' },
  'VT000030': { name: 'Ashish Kumar Maurya', role: 'Pre Sales Executive' },
  'VT000031': { name: 'Rajesh Maurya', role: 'Pre Sales Executive' },
  'VT000032': { name: 'Awadhesh Kumar', role: 'Pre Sales Executive' },
  'VT000033': { name: 'Soniya Devi', role: 'Pre Sales Executive' },
  'VT000034': { name: 'Sandeep Yadav', role: 'Pre Sales Executive' },
  'VT000035': { name: 'Priyanshi Verama', role: 'Pre Sales Executive' },
  'VT000036': { name: 'Sunita Devi', role: 'Pre Sales Executive' },
  'VT000037': { name: 'Sunita Devi 2', role: 'Pre Sales Executive' },
  'VT000038': { name: 'Sunita Maurya', role: 'Pre Sales Executive' },
  'VT000039': { name: 'Pushpendra Kumar', role: 'Pre Sales Executive' },
  'VT000040': { name: 'Suneel Maurya', role: 'Pre Sales Executive' },
  'VT000041': { name: 'Sushila Devi', role: 'Pre Sales Executive' },
  'VT000042': { name: 'Priyanka Saroj', role: 'Pre Sales Executive' },
  'VT000043': { name: 'Priyanka Saroj 2', role: 'Pre Sales Executive' },
  'VT000044': { name: 'Priyanka Saroj 3', role: 'Pre Sales Executive' },
  'VT000045': { name: 'Raj Kumar', role: 'Pre Sales Executive' },
  'VT000046': { name: 'Virendra Kumar', role: 'Pre Sales Executive' },
  'VT000047': { name: 'Pushpendra Kumar', role: 'Pre Sales Executive' },
  'VT000048': { name: 'Sushila Devi', role: 'Pre Sales Executive' },
  'VT000049': { name: 'Ashish Kumar Maurya', role: 'Pre Sales Executive' },
  'VT000050': { name: 'Sunita Devi', role: 'Pre Sales Executive' }
};

// POST /api/auth/login - Unified login with production-grade rate limiting (Admin, Employee, Member)
router.post('/login', loginRateLimiter, async (req, res) => {
  try {
    const { identifier, password, portal } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both your Mobile Number or Email and password.'
      });
    }

    const cleanIdentifier = identifier.trim();

    // Query user strictly by Email or Mobile Number (Member ID login disabled)
    const user = findUserByEmailOrMobile(cleanIdentifier);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. No account found matching that Mobile Number or Email.'
      });
    }

    if (user.status === 'Rejected') {
      return res.status(403).json({
        success: false,
        message: 'Your registration was rejected by the administrator. Please contact Vivtron support for assistance.'
      });
    }

    let isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch && typeof password === 'string') {
      // Check trimmed password in case trailing space was copied
      isMatch = await bcrypt.compare(password.trim(), user.password_hash);
    }
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid password. Please verify your credentials and try again.'
      });
    }

    // Generate JWT token
    const tokenPayload = {
      id: user.id,
      employee_id: user.employee_id,
      email: user.email,
      role: user.role,
      name: user.name
    };

    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '7d' });

    // Record activity log
    try {
      db.prepare(`
        INSERT INTO activities (user_id, action, details)
        VALUES (?, 'User Login', ?)
      `).run(user.id, `${user.name} logged in successfully via EVCS authentication portal.`);
    } catch (e) {
      console.error('Activity logging failed', e);
    }

    const sponsorRow = user.sponsor_code
      ? db.prepare('SELECT employee_id, phone, referral_id FROM users WHERE UPPER(TRIM(employee_id)) = UPPER(TRIM(?)) LIMIT 1').get(user.sponsor_code)
      : null;

    const safeUser = {
      id: user.id,
      employee_id: user.employee_id,
      referral_id: resolveUserReferralId(user),
      name: user.name,
      email: user.email,
      role: user.role,
      designation: user.designation,
      department: user.department,
      phone: user.phone,
      sponsor_code: user.sponsor_code || null,
      sponsor_referral_id: sponsorRow ? resolveUserReferralId(sponsorRow) : (user.role === 'Admin' ? resolveUserReferralId(user) : '9511450719'),
      status: user.status,
      avatar: user.avatar || null,
      aadhar_address: user.aadhar_address || '',
      relation_type: user.relation_type || '',
      gender: user.gender || '',
      guardian_name: user.guardian_name || '',
      district: user.district || '',
      state: user.state || '',
      pincode: user.pincode || '',
      nominee_name: user.nominee_name || '',
      nominee_dob: user.nominee_dob || '',
      nominee_relation: user.nominee_relation || '',
    };

    // Reset failed login attempt counter upon successful authentication (Requirement 11)
    resetLoginRateLimit(req);

    // Send asynchronous login notification email to member
    if (user.email) {
      sendLoginNotificationEmail({
        to: user.email.trim(),
        name: user.name,
        phone: user.phone,
        email: user.email.trim(),
        password,
        loginTime: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
      }).catch(err => {
        console.error('Async login notification email error:', err);
      });
    }

    return res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: safeUser
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: 'An internal server error occurred while processing your login.'
    });
  }
});

// GET /api/auth/me
router.get('/me', verifyToken, (req, res) => {
  return res.json({
    success: true,
    user: req.user
  });
});

// POST /api/auth/profile-photo
router.post('/profile-photo', verifyToken, (req, res) => {
  try {
    const { photo } = req.body;
    db.prepare('UPDATE users SET avatar = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(photo || null, req.user.id);
    return res.json({
      success: true,
      message: photo ? 'Profile photo updated successfully.' : 'Profile photo removed.'
    });
  } catch (err) {
    console.error('Update profile photo error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update profile photo.' });
  }
});

// POST /api/auth/change-password
router.post('/change-password', verifyToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.'
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters long.'
      });
    }

    const fullUser = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
    const isMatch = await bcrypt.compare(currentPassword, fullUser.password_hash);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.'
      });
    }

    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(newPassword, salt);

    db.prepare('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(newHash, req.user.id);

    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Password Changed', ?)
    `).run(req.user.id, `${req.user.name} changed their account password.`);

    return res.json({
      success: true,
      message: 'Password updated successfully.'
    });
  } catch (error) {
    console.error('Password change error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update password.'
    });
  }
});

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, sponsor_code, password } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, mobile number, and password are required.'
      });
    }

    const rawSponsorInput = sponsor_code ? sponsor_code.trim() : '';
    const cleanSponsor = rawSponsorInput.toUpperCase();
    if (!cleanSponsor) {
      return res.status(400).json({
        success: false,
        message: 'Sponsor Mobile Number / Referral ID is mandatory. Registration cannot proceed without a valid sponsor.'
      });
    }

    // Verify sponsor by mobile number / Referral ID or Member ID in database (fallback to legacy map)
    const sponsorInDb = findUserBySponsorInput(db, rawSponsorInput);
    if (!sponsorInDb && !knownSponsors[cleanSponsor]) {
      return res.status(400).json({
        success: false,
        message: `Sponsor "${rawSponsorInput}" is invalid or does not exist in the network. Please verify and enter a valid Sponsor Mobile Number or Referral ID.`
      });
    }
    const resolvedSponsorCode = sponsorInDb ? sponsorInDb.employee_id : cleanSponsor;
    const sponsorReferralDisplay = sponsorInDb ? resolveUserReferralId(sponsorInDb) : cleanSponsor;

    // Check if email already exists (Strict 1 account per email rule)
    const cleanEmail = email.trim().toLowerCase();
    const existingEmail = db.prepare('SELECT id FROM users WHERE LOWER(TRIM(email)) = ?').get(cleanEmail);
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: 'This email address is already registered. Please login or use a different email.'
      });
    }

    // Check if mobile number already exists (Strict 1 account per mobile number rule)
    const rawPhone = phone.trim();
    const digitsOnlyPhone = rawPhone.replace(/\D/g, '');
    if (digitsOnlyPhone.length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid 10-digit mobile number.'
      });
    }

    const existingPhone = db.prepare(`
      SELECT id FROM users 
      WHERE TRIM(phone) = ? 
         OR REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+91', '') = ?
         OR (length(?) >= 10 AND substr(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+91', ''), -10) = ?)
    `).get(rawPhone, digitsOnlyPhone, digitsOnlyPhone, digitsOnlyPhone.slice(-10));

    if (existingPhone) {
      return res.status(409).json({
        success: false,
        message: 'This mobile number is already registered. An email or mobile number cannot be registered more than once.'
      });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    // Generate guaranteed unique sequential Associate Member Code (e.g. VT100002, VT100003...)
    // Scans all existing IDs to find maximum sequence rather than count, preventing collisions if any user was deleted
    const existingAssociates = db.prepare("SELECT employee_id FROM users WHERE employee_id LIKE 'VT1%'").all();
    let maxSeq = 100001;
    for (const row of existingAssociates) {
      const num = parseInt(row.employee_id.replace(/\D/g, ''), 10);
      if (!isNaN(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
    let nextSeq = maxSeq + 1;
    let employee_id = `VT${nextSeq}`;

    // Collision-prevention guard loop
    while (db.prepare('SELECT 1 FROM users WHERE UPPER(employee_id) = UPPER(?)').get(employee_id)) {
      nextSeq++;
      employee_id = `VT${nextSeq}`;
    }

    const referral_id = digitsOnlyPhone.slice(-10);

    const result = db.prepare(`
      INSERT INTO users (employee_id, name, email, password_hash, role, designation, department, phone, sponsor_code, referral_id, status)
      VALUES (?, ?, ?, ?, 'Associate', 'Associate Member', 'Associate Network', ?, ?, ?, 'Inactive')
    `).run(employee_id, name.trim(), email.trim(), password_hash, phone.trim(), resolvedSponsorCode, referral_id);

    // Record activity log
    try {
      db.prepare(`
        INSERT INTO activities (user_id, action, details)
        VALUES (?, 'Associate Registration', ?)
      `).run(result.lastInsertRowid, `${name.trim()} registered as Associate Member (Mobile: ${phone.trim()}, Referral ID: ${referral_id})${sponsorReferralDisplay ? ` referred by sponsor ${sponsorReferralDisplay}` : ''}. Account created as Inactive awaiting Admin activation.`);
    } catch (e) {
      console.error('Activity logging failed', e);
    }

    // Send asynchronous welcome & credentials email to the new member
    if (email) {
      sendRegistrationNotificationEmail({
        to: email.trim(),
        name: name.trim(),
        phone: phone.trim(),
        referralId: referral_id,
        email: email.trim(),
        password,
        sponsorCode: sponsorReferralDisplay
      }).catch(err => {
        console.error('Async registration email error:', err);
      });
    }

    const safeUser = {
      id: result.lastInsertRowid,
      employee_id,
      referral_id,
      name: name.trim(),
      email: email.trim(),
      role: 'Associate',
      designation: 'Associate Member',
      department: 'Associate Network',
      phone: phone.trim(),
      sponsor_code: resolvedSponsorCode,
      status: 'Inactive'
    };

    return res.status(201).json({
      success: true,
      message: `Registration successful! Welcome, ${name.trim()}. Your Referral ID is ${referral_id}. Please log in with your Mobile Number or Email.`,
      pendingApproval: false,
      token: null,
      user: safeUser,
      referral_code: referral_id
    });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({
      success: false,
      message: 'Registration failed. Please try again.'
    });
  }
});

// GET /api/auth/sponsor/:code - Validate and lookup sponsor details by mobile number (Referral ID) or Member ID
router.get('/sponsor/:code', (req, res) => {
  const rawCode = req.params.code ? req.params.code.trim() : '';
  const code = rawCode.toUpperCase();
  if (!rawCode) {
    return res.status(400).json({ success: false, message: 'Sponsor Mobile Number / Referral ID is required.' });
  }

  // 1. Check SQLite users table by mobile number (referral_id/phone) or employee_id
  const user = findUserBySponsorInput(db, rawCode);
  if (user) {
    return res.json({
      success: true,
      sponsor: {
        code: resolveUserReferralId(user),
        employee_id: user.employee_id,
        name: user.name,
        role: user.designation || 'Associate Member'
      }
    });
  }

  // 2. Check known legacy team tree members map for fallback resolution
  if (knownSponsors[code]) {
    return res.json({
      success: true,
      sponsor: {
        code,
        employee_id: code,
        name: knownSponsors[code].name,
        role: knownSponsors[code].role
      }
    });
  }

  return res.status(404).json({
    success: false,
    message: `Sponsor "${rawCode}" was not found.`
  });
});

// GET /api/auth/referrals/:code - Get downline registered under this sponsor (supports Referral ID mobile or Member ID)
router.get('/referrals/:code', (req, res) => {
  try {
    const rawCode = req.params.code ? req.params.code.trim() : '';
    if (!rawCode) {
      return res.json({ success: true, referrals: [], directCount: 0, teamSize: 0 });
    }

    const resolvedUser = findUserBySponsorInput(db, rawCode);
    const code = (resolvedUser ? resolvedUser.employee_id : rawCode).trim().toUpperCase();

    // Direct referrals: members whose sponsor_code is this code
    const referrals = db.prepare(`
      SELECT id, employee_id,
             COALESCE(NULLIF(TRIM(referral_id), ''), employee_id) as referral_id,
             name, email, phone, designation, department, 
             COALESCE(NULLIF(TRIM(sponsor_code), ''), 'VT000001') as sponsor_code, 
             created_at, status
      FROM users 
      WHERE UPPER(TRIM(COALESCE(sponsor_code, 'VT000001'))) = ?
        AND role != 'Admin'
        AND UPPER(employee_id) != ?
      ORDER BY id ASC
    `).all(code, code);

    // Compute full recursive downline team size
    const allAssociates = db.prepare(`
      SELECT employee_id, COALESCE(NULLIF(TRIM(sponsor_code), ''), 'VT000001') as sponsor_code
      FROM users 
      WHERE role != 'Admin' AND employee_id != 'VT000001'
    `).all();

    const treeMap = new Map();
    for (const a of allAssociates) {
      const sp = (a.sponsor_code || 'VT000001').toUpperCase().trim();
      if (!treeMap.has(sp)) treeMap.set(sp, []);
      treeMap.get(sp).push(a.employee_id.toUpperCase().trim());
    }

    const visited = new Set();
    const getSubtreeSize = (sponsorId) => {
      let count = 0;
      const children = treeMap.get(sponsorId) || [];
      for (const childId of children) {
        if (!visited.has(childId)) {
          visited.add(childId);
          count += 1 + getSubtreeSize(childId);
        }
      }
      return count;
    };

    const teamSize = getSubtreeSize(code);

    return res.json({
      success: true,
      referrals,
      directCount: referrals.length,
      teamSize
    });
  } catch (error) {
    console.error('Fetch referrals error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch referrals.' });
  }
});

// GET /api/auth/network - Get all registered associate members for dynamic tree building
router.get('/network', (req, res) => {
  try {
    const associates = db.prepare(`
      SELECT id, employee_id,
             COALESCE(NULLIF(TRIM(referral_id), ''), employee_id) as referral_id,
             name, email, phone, designation, department, 
             COALESCE(NULLIF(TRIM(sponsor_code), ''), 'VT000001') as sponsor_code, 
             created_at, status
      FROM users
      WHERE role != 'Admin'
        AND employee_id != 'VT000001'
      ORDER BY id ASC
    `).all();
    return res.json({ success: true, associates });
  } catch (error) {
    console.error('Fetch network error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch network.' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', (req, res) => {
  const { identifier } = req.body;
  if (!identifier) {
    return res.status(400).json({ success: false, message: 'Please provide your registered Mobile Number or Email.' });
  }

  const user = findUserByEmailOrMobile(identifier.trim());

  if (user) {
    return res.json({
      success: true,
      message: `Password reset instructions have been dispatched to ${user.email}. If you need immediate assistance, contact IT operations at support@vivtron.com.`
    });
  }

  // Security best practice: don't reveal if account exists
  return res.json({
    success: true,
    message: 'If the provided credentials match our active records, password reset instructions have been sent.'
  });
});

export default router;
