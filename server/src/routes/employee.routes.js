import { Router } from 'express';
import db from '../config/db.js';
import { verifyToken, requireRole } from '../middleware/auth.js';
import { normalizePhone10, resolveUserReferralId } from '../utils/referral.js';

const router = Router();

// Allow Employee, Associate, and Admin to access employee routes (Admin can inspect employee view),
// but regular Employee/Associate cannot access Admin routes.
router.use(verifyToken, requireRole('Employee', 'Admin', 'Associate'));

// ----------------------------------------------------
// 1. Employee Dashboard Overview
// ----------------------------------------------------
router.get('/dashboard', (req, res) => {
  try {
    const userId = req.user.id;

    // Get assigned tasks
    const tasks = db.prepare(`
      SELECT t.id, t.title, t.description, t.priority, t.status, t.due_date, t.created_at,
             s.name as station_name, s.station_code, s.location, s.city
      FROM tasks t
      LEFT JOIN charging_stations s ON t.station_id = s.id
      WHERE t.assigned_to = ?
      ORDER BY 
        CASE t.status 
          WHEN 'In Progress' THEN 1 
          WHEN 'Pending' THEN 2 
          ELSE 3 
        END, t.id DESC
    `).all(userId);

    const pendingTasksCount = tasks.filter(t => t.status === 'Pending').length;
    const inProgressTasksCount = tasks.filter(t => t.status === 'In Progress').length;
    const completedTasksCount = tasks.filter(t => t.status === 'Completed').length;

    // Active charging stations currently being monitored
    const activeStations = db.prepare(`
      SELECT id, station_code, name, location, city, type, power_output, status, uptime_pct
      FROM charging_stations
      WHERE status IN ('Online', 'In Use', 'Maintenance')
      ORDER BY status DESC
      LIMIT 6
    `).all();

    // Real notifications and recent activity for this employee
    const recentActivities = db.prepare(`
      SELECT id, action as title, details as text, timestamp as time, 'info' as type
      FROM activities
      WHERE user_id = ?
      ORDER BY id DESC
      LIMIT 5
    `).all(userId);
    const notifications = recentActivities.length > 0 ? recentActivities : [];

    return res.json({
      success: true,
      data: {
        profile: req.user,
        stats: {
          totalAssigned: tasks.length,
          pendingTasksCount,
          inProgressTasksCount,
          completedTasksCount
        },
        tasks,
        activeStations,
        notifications
      }
    });
  } catch (error) {
    console.error('Employee dashboard error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load employee dashboard.' });
  }
});

// ----------------------------------------------------
// 2. Assigned Tasks & Status Update
// ----------------------------------------------------
router.get('/tasks', (req, res) => {
  try {
    const userId = req.user.id;
    const tasks = db.prepare(`
      SELECT t.id, t.title, t.description, t.priority, t.status, t.due_date, t.created_at,
             s.name as station_name, s.station_code, s.location, s.city
      FROM tasks t
      LEFT JOIN charging_stations s ON t.station_id = s.id
      WHERE t.assigned_to = ?
      ORDER BY t.id DESC
    `).all(userId);

    return res.json({ success: true, data: tasks });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch tasks.' });
  }
});

router.patch('/tasks/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { status, resolutionNote } = req.body;
    const userId = req.user.id;

    if (!['Pending', 'In Progress', 'Completed'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid task status.' });
    }

    const task = db.prepare('SELECT * FROM tasks WHERE id = ? AND assigned_to = ?').get(id, userId);
    if (!task && req.user.role !== 'Admin') {
      return res.status(404).json({ success: false, message: 'Task not found or not assigned to you.' });
    }

    db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run(status, id);

    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Task Updated', ?)
    `).run(userId, `${req.user.name} updated task "${task?.title || 'Task #' + id}" status to ${status}${resolutionNote ? ': ' + resolutionNote : ''}.`);

    return res.json({ success: true, message: `Task status updated to ${status}.` });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update task status.' });
  }
});

// ----------------------------------------------------
// 3. Charging Station Telemetry, Franchise Applications & Issue Reporting
// ----------------------------------------------------
router.get('/stations', (req, res) => {
  try {
    const stations = db.prepare(`
      SELECT id, station_code, name, location, city, type, power_output, connectors, status,
             latitude, longitude, assigned_user_id, assigned_member_id, assigned_member_name,
             allocation_status, uptime_pct, last_inspected, created_at
      FROM charging_stations
      ORDER BY id ASC
    `).all();

    return res.json({ success: true, data: stations });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch station data.' });
  }
});

// Associate applies for a charging station franchise/allocation
router.post('/stations/:id/apply', (req, res) => {
  try {
    const stationId = parseInt(req.params.id, 10);
    const userId = req.user.id;
    const { proposal_details = '', applicant_phone } = req.body;

    const station = db.prepare('SELECT * FROM charging_stations WHERE id = ?').get(stationId);
    if (!station) {
      return res.status(404).json({ success: false, message: 'Charging station not found.' });
    }

    if (station.allocation_status === 'Allocated') {
      return res.status(400).json({
        success: false,
        message: `This station is already allocated to ${station.assigned_member_name || 'another member'}.`
      });
    }

    // Check if user already submitted a pending or approved application for this station
    const existing = db.prepare(
      "SELECT * FROM station_applications WHERE station_id = ? AND user_id = ? AND status IN ('Pending', 'Approved')"
    ).get(stationId, userId);

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'You have already submitted an application for this station. Status: ' + existing.status
      });
    }

    const phone = applicant_phone || req.user.phone || '';
    const employeeId = req.user.employee_id || `VT${userId.toString().padStart(6, '0')}`;

    db.prepare(`
      INSERT INTO station_applications (
        station_id, station_name, station_location, station_lat, station_lng,
        user_id, applicant_name, applicant_email, applicant_phone, employee_id,
        proposal_details, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
    `).run(
      stationId,
      station.name,
      station.location,
      station.latitude || 28.6139,
      station.longitude || 77.2090,
      userId,
      req.user.name,
      req.user.email,
      phone,
      employeeId,
      proposal_details
    );

    // If currently Available, mark as Pending so others know an application is in review
    if (station.allocation_status === 'Available') {
      db.prepare("UPDATE charging_stations SET allocation_status = 'Pending' WHERE id = ?").run(stationId);
    }

    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Station Franchise Application', ?)
    `).run(userId, `${req.user.name} (${employeeId}) applied for charging station: ${station.name}`);

    return res.status(201).json({
      success: true,
      message: `Application for "${station.name}" submitted successfully! Vivtron Admin will review and allocate.`
    });
  } catch (error) {
    console.error('Apply station error:', error);
    return res.status(500).json({ success: false, message: 'Failed to submit station application.' });
  }
});

// Get all applications submitted by the current associate member
router.get('/station-applications', (req, res) => {
  try {
    const userId = req.user.id;
    const applications = db.prepare(`
      SELECT sa.*, cs.station_code, cs.power_output, cs.connectors
      FROM station_applications sa
      LEFT JOIN charging_stations cs ON sa.station_id = cs.id
      WHERE sa.user_id = ?
      ORDER BY sa.id DESC
    `).all(userId);

    return res.json({ success: true, data: applications });
  } catch (error) {
    console.error('Fetch associate station applications error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch station applications.' });
  }
});

router.post('/stations/:id/report-issue', (req, res) => {
  try {
    const { id } = req.params;
    const { severity = 'Medium', issueTitle, description } = req.body;
    const userId = req.user.id;

    if (!issueTitle) {
      return res.status(400).json({ success: false, message: 'Issue title is required.' });
    }

    const station = db.prepare('SELECT name, station_code FROM charging_stations WHERE id = ?').get(id);
    if (!station) {
      return res.status(404).json({ success: false, message: 'Station not found.' });
    }

    // Automatically create a maintenance task
    db.prepare(`
      INSERT INTO tasks (title, description, assigned_to, station_id, priority, status, due_date)
      VALUES (?, ?, ?, ?, ?, 'Pending', DATE('now', '+2 days'))
    `).run(`[MAINTENANCE] ${issueTitle}`, description || `Reported by ${req.user.name}`, userId, id, severity);

    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Station Issue Reported', ?)
    `).run(userId, `${req.user.name} reported a ${severity} priority issue on ${station.name}: ${issueTitle}`);

    return res.status(201).json({
      success: true,
      message: `Issue reported successfully and scheduled into maintenance queue.`
    });
  } catch (error) {
    console.error('Report issue error:', error);
    return res.status(500).json({ success: false, message: 'Failed to report station issue.' });
  }
});

// ----------------------------------------------------
// 4. EVCS Products and Technical Specs Reference
// ----------------------------------------------------
router.get('/products', (req, res) => {
  try {
    const products = db.prepare('SELECT * FROM products ORDER BY id ASC').all();
    return res.json({ success: true, data: products });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch EVCS product catalog.' });
  }
});

// ----------------------------------------------------
// 5. Employee Profile Management
// ----------------------------------------------------
router.get('/profile', (req, res) => {
  try {
    const user = db.prepare(`
      SELECT id, employee_id, name, email, role, designation, department, phone, sponsor_code, referral_id, status, avatar,
             aadhar_address, relation_type, gender, guardian_name, district, state, pincode, nominee_name, nominee_dob, nominee_relation, created_at
      FROM users WHERE id = ?
    `).get(req.user.id);
    if (user) {
      user.referral_id = resolveUserReferralId(user);
      if (user.sponsor_code) {
        const sponsorUser = db.prepare(
          'SELECT employee_id, phone, referral_id FROM users WHERE UPPER(TRIM(employee_id)) = UPPER(TRIM(?)) LIMIT 1'
        ).get(user.sponsor_code);
        user.sponsor_referral_id = sponsorUser ? resolveUserReferralId(sponsorUser) : user.sponsor_code;
      } else {
        user.sponsor_referral_id = user.role === 'Admin' ? user.referral_id : '9511450719';
      }
    }
    return res.json({ success: true, data: user });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch profile.' });
  }
});

router.put('/profile', (req, res) => {
  try {
    const {
      aadhar_address,
      relation_type,
      gender,
      guardian_name,
      district,
      state,
      pincode,
      nominee_name,
      nominee_dob,
      nominee_relation,
    } = req.body;

    const cleanPincode = typeof pincode === 'string' ? pincode.replace(/\D/g, '').slice(0, 6) : '';
    if (cleanPincode && cleanPincode.length !== 6) {
      return res.status(400).json({ success: false, message: 'Pincode must be a valid 6-digit number.' });
    }

    db.prepare(`
      UPDATE users
      SET aadhar_address = ?,
          relation_type = ?,
          gender = ?,
          guardian_name = ?,
          district = ?,
          state = ?,
          pincode = ?,
          nominee_name = ?,
          nominee_dob = ?,
          nominee_relation = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      typeof aadhar_address === 'string' ? aadhar_address.trim() : null,
      typeof relation_type === 'string' ? relation_type.trim() : null,
      typeof gender === 'string' ? gender.trim() : null,
      typeof guardian_name === 'string' ? guardian_name.trim() : null,
      typeof district === 'string' ? district.trim() : null,
      typeof state === 'string' ? state.trim() : null,
      cleanPincode || null,
      typeof nominee_name === 'string' ? nominee_name.trim() : null,
      typeof nominee_dob === 'string' ? nominee_dob.trim() : null,
      typeof nominee_relation === 'string' ? nominee_relation.trim() : null,
      req.user.id
    );

    try {
      db.prepare(`
        INSERT INTO activities (user_id, action, details)
        VALUES (?, 'Profile Updated', ?)
      `).run(req.user.id, `${req.user.name} updated their profile and nominee information.`);
    } catch {}

    return res.json({ success: true, message: 'Profile updated successfully.' });
  } catch (error) {
    console.error('Update profile error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
});

router.post('/profile/mobile-change-request', (req, res) => {
  try {
    const { newMobile, reason } = req.body || {};
    const phone10 = normalizePhone10(newMobile);
    if (!phone10) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 10-digit mobile number.' });
    }

    const current10 = normalizePhone10(req.user.phone);
    if (phone10 === current10) {
      return res.status(400).json({ success: false, message: 'New mobile number must be different from your current mobile number.' });
    }

    const allUsers = db.prepare('SELECT id, phone FROM users WHERE id != ? AND phone IS NOT NULL').all(req.user.id);
    if (allUsers.some((u) => normalizePhone10(u.phone) === phone10)) {
      return res.status(409).json({ success: false, message: 'This mobile number is already registered with another account.' });
    }

    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Mobile Change Request', ?)
    `).run(
      req.user.id,
      `${req.user.name} requested mobile number change from ${req.user.phone || 'N/A'} to ${phone10}${reason ? ` (Reason: ${String(reason).trim()})` : ''}.`
    );

    return res.json({
      success: true,
      message: `Mobile number change request (${phone10}) has been submitted to Admin for verification.`
    });
  } catch (error) {
    console.error('Mobile change request error:', error);
    return res.status(500).json({ success: false, message: 'Failed to submit mobile number change request.' });
  }
});

// ----------------------------------------------------
// 6. Bank Details Management (Associate / Employee)
// ----------------------------------------------------
router.get('/bank-details', (req, res) => {
  try {
    const userId = req.user.id;
    const userIdentifier = `${req.user.name} (${req.user.email || req.user.phone || req.user.employee_id})`;
    const record = db.prepare(`
      SELECT * FROM bank_accounts 
      WHERE user_id = ? OR user_name = ? OR user_name = ? OR user_name LIKE ?
      ORDER BY id DESC LIMIT 1
    `).get(userId, req.user.name, userIdentifier, `%${req.user.employee_id || req.user.email}%`);

    return res.json({ success: true, data: record || null });
  } catch (error) {
    console.error('Fetch employee bank details error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch bank details.' });
  }
});

router.post('/bank-details', (req, res) => {
  try {
    const { account_holder, bank_name, account_number, ifsc_code } = req.body;
    const userId = req.user.id;
    const userIdentifier = `${req.user.name} (${req.user.email || req.user.phone || req.user.employee_id})`;

    if (!account_holder || !bank_name || !account_number || !ifsc_code) {
      return res.status(400).json({ success: false, message: 'All bank fields are required.' });
    }

    const existing = db.prepare(`
      SELECT id FROM bank_accounts 
      WHERE user_id = ? OR user_name = ? OR user_name = ?
      ORDER BY id DESC LIMIT 1
    `).get(userId, req.user.name, userIdentifier);

    let recordId;
    if (existing) {
      db.prepare(`
        UPDATE bank_accounts 
        SET user_id = ?, user_name = ?, account_holder = ?, bank_name = ?, account_number = ?, ifsc_code = ?, status = 'pending'
        WHERE id = ?
      `).run(userId, userIdentifier, account_holder.trim(), bank_name.trim(), account_number.trim(), ifsc_code.trim().toUpperCase(), existing.id);
      recordId = existing.id;
    } else {
      const info = db.prepare(`
        INSERT INTO bank_accounts (user_id, user_name, account_holder, bank_name, account_number, ifsc_code, status)
        VALUES (?, ?, ?, ?, ?, ?, 'pending')
      `).run(userId, userIdentifier, account_holder.trim(), bank_name.trim(), account_number.trim(), ifsc_code.trim().toUpperCase());
      recordId = Number(info.lastInsertRowid);
    }

    try {
      db.prepare(`
        INSERT INTO activities (user_id, action, details)
        VALUES (?, 'Bank Details Submitted', ?)
      `).run(userId, `${req.user.name} submitted bank details for account ...${account_number.trim().slice(-4)} at ${bank_name.trim()}. Status: Pending Approval.`);
    } catch (e) {}

    const saved = db.prepare('SELECT * FROM bank_accounts WHERE id = ?').get(recordId);

    return res.status(200).json({
      success: true,
      message: 'Bank details submitted successfully and queued for admin approval.',
      data: saved
    });
  } catch (error) {
    console.error('Save bank details error:', error);
    return res.status(500).json({ success: false, message: 'Failed to save bank details.' });
  }
});

// ----------------------------------------------------
// 7. KYC Details Management (Associate / Employee)
// ----------------------------------------------------
router.get('/kyc', (req, res) => {
  try {
    const userId = req.user.id;
    const record = db.prepare(`
      SELECT * FROM kyc_requests 
      WHERE user_id = ? OR email = ?
      ORDER BY id DESC LIMIT 1
    `).get(userId, req.user.email);

    return res.json({ success: true, data: record || null });
  } catch (error) {
    console.error('Fetch employee KYC error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch KYC record.' });
  }
});

router.post('/kyc', (req, res) => {
  try {
    const { aadhaar, pan, name, email, aadhaar_front, aadhaar_back, pan_image } = req.body;
    const userId = req.user.id;
    const userName = (name || req.user.name).trim();
    const userEmail = (email || req.user.email).trim();

    if (!aadhaar || !pan) {
      return res.status(400).json({ success: false, message: 'Aadhaar and PAN numbers are required.' });
    }

    const cleanAadhaar = aadhaar.trim().replace(/\s/g, '');
    const cleanPan = pan.trim().toUpperCase();

    const existing = db.prepare(`
      SELECT * FROM kyc_requests 
      WHERE user_id = ? OR email = ?
      ORDER BY id DESC LIMIT 1
    `).get(userId, userEmail);

    let recordId;
    if (existing) {
      const frontVal = aadhaar_front || existing.aadhaar_front || null;
      const backVal = aadhaar_back || existing.aadhaar_back || null;
      const panVal = pan_image || existing.pan_image || null;

      db.prepare(`
        UPDATE kyc_requests 
        SET user_id = ?, name = ?, email = ?, aadhaar = ?, pan = ?, 
            aadhaar_front = ?, aadhaar_back = ?, pan_image = ?, status = 'Pending'
        WHERE id = ?
      `).run(userId, userName, userEmail, cleanAadhaar, cleanPan, frontVal, backVal, panVal, existing.id);
      recordId = existing.id;
    } else {
      const info = db.prepare(`
        INSERT INTO kyc_requests (user_id, name, email, aadhaar, pan, aadhaar_front, aadhaar_back, pan_image, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
      `).run(userId, userName, userEmail, cleanAadhaar, cleanPan, aadhaar_front || null, aadhaar_back || null, pan_image || null);
      recordId = Number(info.lastInsertRowid);
    }

    try {
      db.prepare(`
        INSERT INTO activities (user_id, action, details)
        VALUES (?, 'KYC Submitted', ?)
      `).run(userId, `${userName} submitted KYC verification details (Aadhaar & PAN). Status: Pending Approval.`);
    } catch (e) {}

    const saved = db.prepare('SELECT * FROM kyc_requests WHERE id = ?').get(recordId);

    return res.status(200).json({
      success: true,
      message: 'KYC documents submitted successfully and queued for admin verification.',
      data: saved
    });
  } catch (error) {
    console.error('Submit KYC error:', error);
    return res.status(500).json({ success: false, message: 'Failed to submit KYC details.' });
  }
});

// ----------------------------------------------------
// 8. Purchase Requests (Associate / Member)
// ----------------------------------------------------
router.get('/purchase-requests', (req, res) => {
  try {
    const userId = req.user.id;
    const userIdentifier = `${req.user.name} (${req.user.email || req.user.employee_id})`;
    const orders = db.prepare(`
      SELECT * FROM purchase_requests 
      WHERE user_id = ? OR user_name = ? OR user_name = ? OR user_name LIKE ?
      ORDER BY id DESC
    `).all(userId, req.user.name, userIdentifier, `%${req.user.employee_id || req.user.email}%`);

    return res.json({ success: true, data: orders });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch purchase requests.' });
  }
});

router.post('/purchase-requests', (req, res) => {
  try {
    const { product_name, quantity = 1, total_price = 28900 } = req.body;
    const userId = req.user.id;
    const userIdentifier = `${req.user.name} (${req.user.email || req.user.employee_id})`;

    if (!product_name) {
      return res.status(400).json({ success: false, message: 'Product name is required.' });
    }

    const count = db.prepare('SELECT COUNT(*) as count FROM purchase_requests').get().count;
    const order_number = `ORD-${(count + 1001).toString()}`;

    const info = db.prepare(`
      INSERT INTO purchase_requests (order_number, user_id, user_name, product_name, quantity, total_price, status)
      VALUES (?, ?, ?, ?, ?, ?, 'Pending')
    `).run(order_number, userId, userIdentifier, product_name.trim(), Number(quantity), Number(total_price));

    try {
      db.prepare(`
        INSERT INTO activities (user_id, action, details)
        VALUES (?, 'Order Placed', ?)
      `).run(userId, `${req.user.name} placed order ${order_number} for ${product_name.trim()} (₹${Number(total_price).toLocaleString()}).`);
    } catch (e) {}

    const saved = db.prepare('SELECT * FROM purchase_requests WHERE id = ?').get(info.lastInsertRowid);

    return res.status(201).json({
      success: true,
      message: 'Purchase order placed successfully and sent to billing team.',
      data: saved
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to place purchase request.' });
  }
});

// ----------------------------------------------------
// 9. Withdrawals (Associate / Member)
// ----------------------------------------------------
router.get('/withdrawals', (req, res) => {
  try {
    const userId = req.user.id;
    const userIdentifier = `${req.user.name} (${req.user.email || req.user.employee_id})`;
    const records = db.prepare(`
      SELECT * FROM withdrawals 
      WHERE user_name = ? OR user_name = ? OR user_name LIKE ?
      ORDER BY id DESC
    `).all(req.user.name, userIdentifier, `%${req.user.employee_id || req.user.email}%`);

    return res.json({ success: true, data: records });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch withdrawals.' });
  }
});

router.post('/withdrawals', (req, res) => {
  try {
    const { amount, bank_details = 'Bank Transfer on File' } = req.body;
    const userId = req.user.id;
    const userIdentifier = `${req.user.name} (${req.user.email || req.user.employee_id})`;

    const numAmount = Number(amount);
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Valid withdrawal amount is required.' });
    }

    const count = db.prepare('SELECT COUNT(*) as count FROM withdrawals').get().count;
    const withdrawal_code = `WTH-${(count + 8801).toString()}`;

    const info = db.prepare(`
      INSERT INTO withdrawals (withdrawal_code, user_name, amount, status, bank_details)
      VALUES (?, ?, ?, 'Pending', ?)
    `).run(withdrawal_code, userIdentifier, numAmount, bank_details);

    try {
      db.prepare(`
        INSERT INTO activities (user_id, action, details)
        VALUES (?, 'Withdrawal Requested', ?)
      `).run(userId, `${req.user.name} requested payout withdrawal of ₹${numAmount.toLocaleString()} (${withdrawal_code}).`);
    } catch (e) {}

    const saved = db.prepare('SELECT * FROM withdrawals WHERE id = ?').get(info.lastInsertRowid);

    return res.status(201).json({
      success: true,
      message: 'Withdrawal request submitted successfully.',
      data: saved
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to create withdrawal request.' });
  }
});

// ----------------------------------------------------
// 10. Income Records (Associate / Member)
// ----------------------------------------------------
router.get('/income', (req, res) => {
  try {
    const userId = req.user.employee_id || String(req.user.id);
    const records = db.prepare(`
      SELECT * FROM income_records 
      WHERE user_id = ? OR user_id = ? OR user_id LIKE ?
      ORDER BY id DESC
    `).all(userId, String(req.user.id), `%${req.user.employee_id || req.user.name}%`);

    return res.json({ success: true, data: records });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch income records.' });
  }
});

// ----------------------------------------------------
// 11. Sales Records (Associate / Member)
// ----------------------------------------------------
router.get('/sales', (req, res) => {
  try {
    const userIdentifier = `${req.user.name} (${req.user.email || req.user.employee_id})`;
    const records = db.prepare(`
      SELECT * FROM sales 
      WHERE user_name = ? OR user_name = ? OR user_name LIKE ?
      ORDER BY id DESC
    `).all(req.user.name, userIdentifier, `%${req.user.employee_id || req.user.email}%`);

    return res.json({ success: true, data: records });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch sales records.' });
  }
});

export default router;
