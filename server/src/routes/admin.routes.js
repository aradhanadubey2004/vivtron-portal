import { Router } from 'express';
import bcrypt from 'bcryptjs';
import db from '../config/db.js';
import { verifyToken, requireRole } from '../middleware/auth.js';
import { sendTestEmail, sendRegistrationNotificationEmail } from '../services/emailService.js';
import { normalizePhone10, findUserBySponsorInput } from '../utils/referral.js';

const router = Router();

// Protect all admin routes with verifyToken and Admin role requirement
router.use(verifyToken, requireRole('Admin'));

// ----------------------------------------------------
// 1. Dashboard Overview & Analytics
// ----------------------------------------------------
router.get('/overview', (req, res) => {
  try {
    const totalEmployees = db.prepare("SELECT COUNT(*) as count FROM users").get().count;
    const activeEmployees = db.prepare("SELECT COUNT(*) as count FROM users WHERE status = 'Active'").get().count;
    const pendingApprovals = db.prepare("SELECT COUNT(*) as count FROM users WHERE status = 'Pending'").get().count;
    const totalStations = db.prepare("SELECT COUNT(*) as count FROM charging_stations").get().count;
    const onlineStations = db.prepare("SELECT COUNT(*) as count FROM charging_stations WHERE status = 'Online'").get().count;
    const totalProducts = db.prepare("SELECT COUNT(*) as count FROM products").get().count;
    const pendingTasks = db.prepare("SELECT COUNT(*) as count FROM tasks WHERE status != 'Completed'").get().count;

    const energyStats = db.prepare("SELECT SUM(energy_dispensed_kwh) as total_kwh, SUM(total_sessions) as total_sessions FROM charging_stations").get();

    const recentActivities = db.prepare(`
      SELECT a.id, a.action, a.details, a.timestamp, u.name as user_name, u.role as user_role
      FROM activities a
      LEFT JOIN users u ON a.user_id = u.id
      ORDER BY a.timestamp DESC
      LIMIT 10
    `).all();

    const stationStatusBreakdown = db.prepare(`
      SELECT status, COUNT(*) as count
      FROM charging_stations
      GROUP BY status
    `).all();

    // ------------------------------------------------------------------
    // Live Central Data for Admin Overview Dashboard (All 11 KPI Cards + Tables)
    // ------------------------------------------------------------------
    // 1. Total Members: Registered Associate / Network members (excluding Admin)
    const membersRow = db.prepare("SELECT COUNT(*) as count FROM users WHERE role != 'Admin'").get();
    const totalMembers = membersRow ? membersRow.count : 0;

    // 2. Pending KYC: Non-admin members waiting for KYC approval
    const pendingKycRow = db.prepare(`
      SELECT COUNT(*) as count 
      FROM kyc_requests k 
      INNER JOIN users u ON (k.user_id = u.id OR (k.user_id IS NULL AND LOWER(TRIM(k.email)) = LOWER(TRIM(u.email))))
      WHERE LOWER(k.status) = 'pending' AND u.role != 'Admin'
    `).get();
    const pendingKyc = pendingKycRow ? pendingKycRow.count : 0;

    // 3. Approved KYC: Verified members
    const approvedKycRow = db.prepare(`
      SELECT COUNT(*) as count 
      FROM kyc_requests k 
      INNER JOIN users u ON (k.user_id = u.id OR (k.user_id IS NULL AND LOWER(TRIM(k.email)) = LOWER(TRIM(u.email))))
      WHERE LOWER(k.status) = 'approved' AND u.role != 'Admin'
    `).get();
    const approvedKyc = approvedKycRow ? approvedKycRow.count : 0;

    // 4. Total Income: Total earnings across the platform from income_records
    const incomeRow = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM income_records").get();
    const totalIncome = incomeRow ? incomeRow.total : 0;

    // 5. Total Withdrawals: Completed / Approved withdrawals sum
    const completedWithdrawalsRow = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM withdrawals WHERE LOWER(status) IN ('approved', 'completed')").get();
    const totalWithdrawals = completedWithdrawalsRow ? completedWithdrawalsRow.total : 0;

    // 6. Pending Withdrawals: Awaiting payment requests count
    const pendingWithdrawalsRow = db.prepare("SELECT COUNT(*) as count FROM withdrawals WHERE LOWER(status) = 'pending'").get();
    const pendingWithdrawals = pendingWithdrawalsRow ? pendingWithdrawalsRow.count : 0;

    // 7. Total Sales Amount: Total sales value from purchase requests + sales table
    const purchaseTotalRow = db.prepare("SELECT COALESCE(SUM(total_price), 0) as total FROM purchase_requests WHERE LOWER(status) IN ('approved', 'dispatched', 'completed')").get();
    const salesTotalRow = db.prepare("SELECT COALESCE(SUM(sale_value), 0) as total FROM sales WHERE LOWER(status) IN ('completed', 'approved')").get();
    const totalSalesAmount = (purchaseTotalRow ? purchaseTotalRow.total : 0) + (salesTotalRow ? salesTotalRow.total : 0);

    // 8. Operational Sales: Count of approved/dispatched/completed sales & orders
    const purchaseOpRow = db.prepare("SELECT COUNT(*) as count FROM purchase_requests WHERE LOWER(status) IN ('approved', 'dispatched', 'completed')").get();
    const salesOpRow = db.prepare("SELECT COUNT(*) as count FROM sales WHERE LOWER(status) IN ('completed', 'approved')").get();
    const operationalSales = (purchaseOpRow ? purchaseOpRow.count : 0) + (salesOpRow ? salesOpRow.count : 0);

    // 9. Pending Sales: Count of pending purchase requests
    const pendingSalesRow = db.prepare("SELECT COUNT(*) as count FROM purchase_requests WHERE LOWER(status) = 'pending'").get();
    const pendingSales = pendingSalesRow ? pendingSalesRow.count : 0;

    // 10. Total Rewards: Active configured reward tiers
    const rewardSettingsCount = db.prepare("SELECT COUNT(*) as count FROM reward_settings WHERE LOWER(status) = 'active' OR status IS NULL").get();
    const totalRewards = rewardSettingsCount ? rewardSettingsCount.count : 0;

    // 11. Paid Rewards: Count of paid rewards from activities log
    const paidRewardsRow = db.prepare("SELECT COUNT(*) as count FROM activities WHERE action LIKE '%Reward%' OR details LIKE '%Reward%'").get();
    const paidRewards = paidRewardsRow ? paidRewardsRow.count : 0;

    // Table 1: Latest Sales (Top 5 orders from purchase_requests + sales)
    const latestPurchases = db.prepare(`
      SELECT 
        p.order_number as id,
        COALESCE(u.name || ' (' || COALESCE(NULLIF(TRIM(u.phone), ''), u.email) || ')', p.user_name) as user,
        p.total_price as amount,
        p.status,
        p.order_date as created_at
      FROM purchase_requests p
      LEFT JOIN users u ON p.user_id = u.id
      ORDER BY p.id DESC
      LIMIT 5
    `).all();

    let latestSales = [...latestPurchases];
    if (latestSales.length < 5) {
      const remainingLimit = 5 - latestSales.length;
      const additionalSales = db.prepare(`
        SELECT 
          sale_code as id,
          user_name as user,
          sale_value as amount,
          status,
          created_at
        FROM sales
        ORDER BY id DESC
        LIMIT ?
      `).all(remainingLimit);
      latestSales = [...latestSales, ...additionalSales];
    }

    // Table 2: Latest Withdrawals (Top 5 records)
    const latestWithdrawals = db.prepare(`
      SELECT 
        w.withdrawal_code as id,
        w.user_name as user,
        w.amount,
        w.status,
        w.created_at
      FROM withdrawals w
      ORDER BY w.id DESC
      LIMIT 5
    `).all();

    return res.json({
      success: true,
      data: {
        totalEmployees,
        activeEmployees,
        pendingApprovals,
        totalStations,
        onlineStations,
        totalProducts,
        pendingTasks,
        totalKwhDispensed: energyStats.total_kwh || 0,
        totalSessions: energyStats.total_sessions || 0,
        recentActivities,
        stationStatusBreakdown,
        // 11 KPI Cards
        totalMembers,
        pendingKyc,
        approvedKyc,
        totalIncome,
        totalWithdrawals,
        pendingWithdrawals,
        totalSalesAmount,
        operationalSales,
        pendingSales,
        totalRewards,
        paidRewards,
        // 2 Tables
        latestSales,
        latestWithdrawals
      }
    });
  } catch (error) {
    console.error('Admin overview error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load dashboard overview.' });
  }
});

// ----------------------------------------------------
// 2. Employee Management
// ----------------------------------------------------
router.get('/employees', (req, res) => {
  try {
    const employees = db.prepare(`
      SELECT id, employee_id,
             COALESCE(NULLIF(TRIM(referral_id), ''), employee_id) as referral_id,
             name, email, role, designation, department, phone, 
             COALESCE(NULLIF(TRIM(sponsor_code), ''), 'VT000001') as sponsor_code,
             status, created_at, updated_at, permissions
      FROM users
      ORDER BY id ASC
    `).all().map(emp => {
      let parsedPerms = [];
      try {
        parsedPerms = emp.permissions ? JSON.parse(emp.permissions) : [];
      } catch (e) {
        parsedPerms = [];
      }
      return { ...emp, permissions: parsedPerms };
    });

    return res.json({ success: true, data: employees });
  } catch (error) {
    console.error('Error fetching employees:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch employees.' });
  }
});

// Add Employee
router.post('/employees', async (req, res) => {
  try {
    const { name, email, password, role = 'Employee', designation, department, phone, permissions } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
    }

    // Check email uniqueness
    const cleanEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE LOWER(TRIM(email)) = ?').get(cleanEmail);
    if (existing) {
      return res.status(400).json({ success: false, message: 'An account with this email address already exists.' });
    }

    // Check mobile number uniqueness
    if (phone && phone.trim()) {
      const rawPhone = phone.trim();
      const digitsOnlyPhone = rawPhone.replace(/\D/g, '');
      const existingPhone = db.prepare(`
        SELECT id FROM users 
        WHERE TRIM(phone) = ? 
           OR REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+91', '') = ?
           OR (length(?) >= 10 AND substr(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+91', ''), -10) = ?)
      `).get(rawPhone, digitsOnlyPhone, digitsOnlyPhone, digitsOnlyPhone.slice(-10));
      if (existingPhone) {
        return res.status(400).json({ success: false, message: 'An account with this mobile number already exists.' });
      }
    }

    // Generate automatic employee ID if not provided or use provided
    let finalEmployeeId = req.body.employee_id ? req.body.employee_id.trim().toUpperCase() : '';
    if (!finalEmployeeId) {
      if (role === 'Associate') {
        const existingAssociates = db.prepare("SELECT employee_id FROM users WHERE employee_id LIKE 'VT1%'").all();
        let maxSeq = 100001;
        for (const row of existingAssociates) {
          const num = parseInt(row.employee_id.replace(/\D/g, ''), 10);
          if (!isNaN(num) && num > maxSeq) {
            maxSeq = num;
          }
        }
        let nextSeq = maxSeq + 1;
        finalEmployeeId = `VT${nextSeq}`;
        while (db.prepare('SELECT 1 FROM users WHERE UPPER(employee_id) = UPPER(?)').get(finalEmployeeId)) {
          nextSeq++;
          finalEmployeeId = `VT${nextSeq}`;
        }
      } else {
        const lastEmp = db.prepare("SELECT id FROM users WHERE role IN ('Employee', 'Admin') ORDER BY id DESC LIMIT 1").get();
        const nextNum = (lastEmp ? lastEmp.id + 101 : 101).toString();
        finalEmployeeId = role === 'Admin' ? `VIV-ADM-${nextNum}` : `VIV-EMP-${nextNum}`;
      }
    }

    // Check employee_id uniqueness
    const existingId = db.prepare('SELECT id FROM users WHERE UPPER(employee_id) = UPPER(?)').get(finalEmployeeId);
    if (existingId) {
      finalEmployeeId = `${finalEmployeeId}-${Date.now().toString().slice(-3)}`;
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);
    const permissionsStr = Array.isArray(permissions) ? JSON.stringify(permissions) : (permissions || '[]');

    const initialStatus = role === 'Associate' ? 'Inactive' : 'Active';
    const referralId = normalizePhone10(phone) || finalEmployeeId;
    const stmt = db.prepare(`
      INSERT INTO users (employee_id, referral_id, name, email, password_hash, role, designation, department, phone, permissions, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const info = stmt.run(
      finalEmployeeId,
      referralId,
      name.trim(),
      email.trim(),
      password_hash,
      role,
      designation || 'Staff',
      department || 'Operations',
      phone || '',
      permissionsStr,
      initialStatus
    );

    // Log activity
    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Create Employee', ?)
    `).run(req.user.id, `Admin registered new employee profile: ${name} (${phone || email}).`);

    // Send asynchronous welcome & credentials email
    if (email) {
      sendRegistrationNotificationEmail({
        to: email.trim(),
        name: name.trim(),
        phone: phone || '',
        referralId,
        email: email.trim(),
        password,
        sponsorCode: null
      }).catch(err => {
        console.error('Async admin employee registration email error:', err);
      });
    }

    return res.status(201).json({
      success: true,
      message: `Associate ${name} registered successfully.`,
      user: {
        id: Number(info.lastInsertRowid),
        employee_id: finalEmployeeId,
        referral_id: referralId,
        name: name.trim(),
        email: email.trim(),
        role,
        designation: designation || 'Staff',
        department: department || 'Operations',
        phone: phone || '',
        permissions: Array.isArray(permissions) ? permissions : [],
        status: initialStatus
      }
    });
  } catch (error) {
    console.error('Create employee error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create employee account.' });
  }
});

// Admin Reset Employee Password
router.post('/employees/:id/reset-password', async (req, res) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || newPassword.trim().length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
    }

    const user = db.prepare('SELECT id, name, employee_id, email, phone FROM users WHERE id = ?').get(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(newPassword.trim(), salt);

    db.prepare('UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(password_hash, id);

    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Admin Reset Password', ?)
    `).run(req.user.id, `Admin reset login password for ${user.name} (${user.phone || user.email}).`);

    return res.json({
      success: true,
      message: `Login password for ${user.name} (${user.phone || user.email}) has been updated successfully.`
    });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({ success: false, message: 'Failed to reset employee password.' });
  }
});

// Update Employee
router.put('/employees/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, role, designation, department, phone, status, password, sponsor_code } = req.body;

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    // Prevent deactivating or demoting the current logged in super admin if they are the only admin
    if (Number(id) === req.user.id && (status === 'Inactive' || role !== 'Admin')) {
      const adminCount = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'Admin' AND status = 'Active'").get().count;
      if (adminCount <= 1) {
        return res.status(400).json({ success: false, message: 'Cannot deactivate or demote the sole active administrator.' });
      }
    }

    // Check email uniqueness if changed
    if (email && email.trim()) {
      const cleanEmail = email.trim().toLowerCase();
      const existingEmail = db.prepare('SELECT id FROM users WHERE LOWER(TRIM(email)) = ? AND id != ?').get(cleanEmail, id);
      if (existingEmail) {
        return res.status(400).json({ success: false, message: 'Another user already has this email address.' });
      }
    }

    // Check mobile number uniqueness if changed
    if (phone && phone.trim()) {
      const rawPhone = phone.trim();
      const digitsOnlyPhone = rawPhone.replace(/\D/g, '');
      const existingPhone = db.prepare(`
        SELECT id FROM users 
        WHERE (TRIM(phone) = ? 
           OR REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+91', '') = ?
           OR (length(?) >= 10 AND substr(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+91', ''), -10) = ?))
          AND id != ?
      `).get(rawPhone, digitsOnlyPhone, digitsOnlyPhone, digitsOnlyPhone.slice(-10), id);
      if (existingPhone) {
        return res.status(400).json({ success: false, message: 'Another user already has this mobile number.' });
      }
    }

    let passwordHash = user.password_hash;
    if (password && password.trim().length >= 6) {
      const salt = await bcrypt.genSalt(10);
      passwordHash = await bcrypt.hash(password.trim(), salt);
    }

    // Validate sponsor code if updated (supports Sponsor Mobile Number / Referral ID or Member ID)
    let cleanSponsor = user.sponsor_code || 'VT000001';
    if (sponsor_code !== undefined && sponsor_code !== null) {
      const trimmedSponsor = sponsor_code.trim();
      if (trimmedSponsor) {
        const sponsorExists = findUserBySponsorInput(db, trimmedSponsor);
        if (sponsorExists && sponsorExists.employee_id !== user.employee_id) {
          cleanSponsor = sponsorExists.employee_id;
        }
      }
    }

    const nextPhone = phone !== undefined ? phone : user.phone;
    const nextReferralId = normalizePhone10(nextPhone) || user.referral_id || user.employee_id;

    db.prepare(`
      UPDATE users
      SET name = ?, email = ?, role = ?, designation = ?, department = ?, phone = ?, referral_id = ?, status = ?, sponsor_code = ?, password_hash = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      name || user.name,
      email || user.email,
      role || user.role,
      designation !== undefined ? designation : user.designation,
      department !== undefined ? department : user.department,
      nextPhone,
      nextReferralId,
      status || user.status,
      cleanSponsor,
      passwordHash,
      id
    );

    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Update Employee', ?)
    `).run(req.user.id, `Updated details for ${name || user.name} (${nextPhone || email || user.email}).`);

    return res.json({ success: true, message: 'Employee details updated successfully.' });
  } catch (error) {
    console.error('Update employee error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update employee.' });
  }
});

// Delete Associate Member / Employee Permanently
router.delete('/employees/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const user = db.prepare('SELECT id, name, employee_id, email, phone, role, sponsor_code FROM users WHERE id = ?').get(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Member not found.' });
    }

    // Safety: Never allow deleting the primary administrator VT000001
    if (user.role === 'Admin' || user.employee_id === 'VT000001') {
      return res.status(400).json({ success: false, message: 'System administrator cannot be deleted.' });
    }

    // If member has downline referrals, safely reassign downlines to parent sponsor so the tree doesn't break
    const downlineCount = db.prepare('SELECT COUNT(*) as count FROM users WHERE sponsor_code = ?').get(user.employee_id).count;
    if (downlineCount > 0) {
      const fallbackSponsor = user.sponsor_code || 'VT000001';
      db.prepare('UPDATE users SET sponsor_code = ? WHERE sponsor_code = ?').run(fallbackSponsor, user.employee_id);
    }

    // Cascade cleanups
    try {
      db.prepare('DELETE FROM kyc_requests WHERE user_id = ? OR LOWER(TRIM(email)) = ?').run(user.id, user.email.toLowerCase().trim());
      db.prepare('DELETE FROM bank_accounts WHERE user_id = ?').run(user.id);
      db.prepare('DELETE FROM tasks WHERE assigned_to = ?').run(user.id);
    } catch { }

    // Delete user
    db.prepare('DELETE FROM users WHERE id = ?').run(id);

    // Audit log
    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Delete Member', ?)
    `).run(req.user.id, `Deleted member ${user.name} (${user.phone || user.email}).`);

    return res.json({
      success: true,
      message: `Member ${user.name} (${user.phone || user.email}) has been removed successfully.`
    });
  } catch (error) {
    console.error('Delete employee error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete member.' });
  }
});

// Update or Toggle Employee/User Status
router.patch('/employees/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { status: requestedStatus } = req.body || {};
    const user = db.prepare('SELECT id, name, status, role FROM users WHERE id = ?').get(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Employee/User not found.' });
    }

    if (Number(id) === req.user.id) {
      return res.status(400).json({ success: false, message: 'You cannot alter your own account active status.' });
    }

    let nextStatus = requestedStatus;
    if (!nextStatus || !['Active', 'Inactive', 'Pending', 'Rejected'].includes(nextStatus)) {
      // Toggle logic
      nextStatus = user.status === 'Active' ? 'Inactive' : 'Active';
    }

    db.prepare('UPDATE users SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(nextStatus, id);

    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Status Change', ?)
    `).run(req.user.id, `Changed account status of ${user.name} to ${nextStatus}.`);

    return res.json({ success: true, message: `Account status changed to ${nextStatus}.`, status: nextStatus });
  } catch (error) {
    console.error('Status change error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update employee status.' });
  }
});

// Approve Associate / User Registration
router.post('/employees/:id/approve', (req, res) => {
  try {
    const { id } = req.params;
    const user = db.prepare('SELECT id, name, employee_id, email, phone, status FROM users WHERE id = ?').get(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    db.prepare("UPDATE users SET status = 'Active', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);

    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Registration Approved', ?)
    `).run(req.user.id, `Admin approved registration for Associate Member ${user.name} (${user.phone || user.email}). Account is now Active.`);

    return res.json({
      success: true,
      message: `Registration for ${user.name} (${user.phone || user.email}) approved successfully. Member can now log in.`,
      status: 'Active'
    });
  } catch (error) {
    console.error('Approve registration error:', error);
    return res.status(500).json({ success: false, message: 'Failed to approve registration.' });
  }
});

// Reject Associate / User Registration
router.post('/employees/:id/reject', (req, res) => {
  try {
    const { id } = req.params;
    const user = db.prepare('SELECT id, name, employee_id, email, phone, status FROM users WHERE id = ?').get(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    db.prepare("UPDATE users SET status = 'Rejected', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(id);

    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Registration Rejected', ?)
    `).run(req.user.id, `Admin rejected registration for Associate Member ${user.name} (${user.phone || user.email}).`);

    return res.json({
      success: true,
      message: `Registration for ${user.name} (${user.phone || user.email}) was rejected.`,
      status: 'Rejected'
    });
  } catch (error) {
    console.error('Reject registration error:', error);
    return res.status(500).json({ success: false, message: 'Failed to reject registration.' });
  }
});

// ----------------------------------------------------
// 3. Charging Station Management & Allocation Applications
// ----------------------------------------------------
router.get('/stations', (req, res) => {
  try {
    const stations = db.prepare(`
      SELECT id, station_code, name, location, city, type, power_output, connectors, status,
             latitude, longitude, assigned_user_id, assigned_member_id, assigned_member_name,
             allocation_status, total_sessions, energy_dispensed_kwh, uptime_pct, last_inspected, created_at
      FROM charging_stations
      ORDER BY id DESC
    `).all();
    return res.json({ success: true, data: stations });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch charging stations.' });
  }
});

router.post('/stations', (req, res) => {
  try {
    const {
      name,
      location,
      city = 'New Delhi',
      type = 'Fast DC',
      power_output = '120 kW',
      connectors = '4x CCS2',
      status = 'Online',
      latitude = 28.6139,
      longitude = 77.2090
    } = req.body;

    if (!name || !location) {
      return res.status(400).json({ success: false, message: 'Please provide Station Name and Location Address.' });
    }

    const count = db.prepare('SELECT COUNT(*) as count FROM charging_stations').get().count;
    const station_code = `VIV-ST-${(count + 1).toString().padStart(3, '0')}`;

    const latNum = parseFloat(latitude) || 28.6139;
    const lngNum = parseFloat(longitude) || 77.2090;

    const result = db.prepare(`
      INSERT INTO charging_stations (
        station_code, name, location, city, type, power_output, connectors, status,
        latitude, longitude, allocation_status, total_sessions, energy_dispensed_kwh, uptime_pct, last_inspected
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Available', 0, 0, 99.9, CURRENT_DATE)
    `).run(station_code, name, location, city, type, power_output, connectors, status, latNum, lngNum);

    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Create Station', ?)
    `).run(req.user.id, `Commissioned new charging station ${name} (${station_code}) in ${city} at coordinates ${latNum}, ${lngNum}.`);

    const newStation = db.prepare('SELECT * FROM charging_stations WHERE id = ?').get(result.lastInsertRowid);
    return res.status(201).json({ success: true, message: `Station ${name} registered successfully.`, data: newStation });
  } catch (error) {
    console.error('Create station error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create charging station.' });
  }
});

router.put('/stations/:id', (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      location,
      city,
      type,
      power_output,
      connectors,
      status,
      latitude,
      longitude,
      allocation_status,
      uptime_pct
    } = req.body;

    const existing = db.prepare('SELECT * FROM charging_stations WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Station not found.' });
    }

    db.prepare(`
      UPDATE charging_stations
      SET name = COALESCE(?, name),
          location = COALESCE(?, location),
          city = COALESCE(?, city),
          type = COALESCE(?, type),
          power_output = COALESCE(?, power_output),
          connectors = COALESCE(?, connectors),
          status = COALESCE(?, status),
          latitude = COALESCE(?, latitude),
          longitude = COALESCE(?, longitude),
          allocation_status = COALESCE(?, allocation_status),
          uptime_pct = COALESCE(?, uptime_pct)
      WHERE id = ?
    `).run(
      name,
      location,
      city,
      type,
      power_output,
      connectors,
      status,
      latitude !== undefined ? parseFloat(latitude) : undefined,
      longitude !== undefined ? parseFloat(longitude) : undefined,
      allocation_status,
      uptime_pct,
      id
    );

    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Update Station', ?)
    `).run(req.user.id, `Updated charging station specifications for Station #${id} (${name || existing.name}).`);

    return res.json({ success: true, message: 'Station updated successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update charging station.' });
  }
});

router.delete('/stations/:id', (req, res) => {
  try {
    const { id } = req.params;
    const station = db.prepare('SELECT name, station_code FROM charging_stations WHERE id = ?').get(id);
    if (!station) {
      return res.status(404).json({ success: false, message: 'Station not found.' });
    }

    db.prepare('DELETE FROM charging_stations WHERE id = ?').run(id);

    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Delete Station', ?)
    `).run(req.user.id, `Decommissioned and deleted station ${station.name} (${station.station_code}).`);

    return res.json({ success: true, message: 'Station decommissioned successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete station.' });
  }
});

// Admin Station Applications Management
router.get('/station-applications', (req, res) => {
  try {
    const applications = db.prepare(`
      SELECT sa.*, cs.station_code, cs.power_output, cs.connectors, u.phone as user_phone
      FROM station_applications sa
      LEFT JOIN charging_stations cs ON sa.station_id = cs.id
      LEFT JOIN users u ON sa.user_id = u.id
      ORDER BY sa.id DESC
    `).all();
    return res.json({ success: true, data: applications });
  } catch (error) {
    console.error('Fetch station applications error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch station applications.' });
  }
});

router.patch('/station-applications/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { status, admin_remarks = '' } = req.body;
    if (!['Approved', 'Rejected', 'Pending'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid application status.' });
    }

    const app = db.prepare('SELECT * FROM station_applications WHERE id = ?').get(id);
    if (!app) {
      return res.status(404).json({ success: false, message: 'Station application not found.' });
    }

    db.prepare(`
      UPDATE station_applications
      SET status = ?, admin_remarks = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(status, admin_remarks, id);

    if (status === 'Approved') {
      db.prepare(`
        UPDATE charging_stations
        SET assigned_user_id = ?, assigned_member_id = ?, assigned_member_name = ?, allocation_status = 'Allocated'
        WHERE id = ?
      `).run(app.user_id, app.employee_id, app.applicant_name, app.station_id);

      db.prepare(`
        INSERT INTO activities (user_id, action, details)
        VALUES (?, 'Station Allocated', ?)
      `).run(req.user.id, `Allocated charging station #${app.station_id} (${app.station_name}) to Associate ${app.applicant_name} (${app.applicant_phone || app.applicant_email || ''}).`);
    } else if (status === 'Rejected') {
      const hasOtherApproved = db.prepare("SELECT id FROM station_applications WHERE station_id = ? AND status = 'Approved' AND id != ?").get(app.station_id, id);
      if (!hasOtherApproved) {
        db.prepare(`
          UPDATE charging_stations
          SET assigned_user_id = NULL, assigned_member_id = NULL, assigned_member_name = NULL, allocation_status = 'Available'
          WHERE id = ?
        `).run(app.station_id);
      }
    }

    return res.json({ success: true, message: `Application ${status.toLowerCase()} successfully.` });
  } catch (error) {
    console.error('Update station application error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update application status.' });
  }
});

// ----------------------------------------------------
// 4. Product Management
// ----------------------------------------------------
router.get('/products', (req, res) => {
  try {
    const products = db.prepare('SELECT * FROM products ORDER BY id DESC').all();
    return res.json({ success: true, data: products });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch products.' });
  }
});

router.post('/products', (req, res) => {
  try {
    const { name, category, power_rating, price, stock_status = 'In Stock', description, specs } = req.body;
    if (!name || !category || !power_rating || !price) {
      return res.status(400).json({ success: false, message: 'Please provide all required product fields.' });
    }

    const count = db.prepare('SELECT COUNT(*) as count FROM products').get().count;
    const product_code = `PROD-VIV-${(count + 1).toString().padStart(3, '0')}`;

    db.prepare(`
      INSERT INTO products (product_code, name, category, power_rating, price, stock_status, description, specs)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(product_code, name, category, power_rating, Number(price), stock_status, description || '', typeof specs === 'object' ? JSON.stringify(specs) : (specs || '{}'));

    db.prepare(`
      INSERT INTO activities (user_id, action, details)
      VALUES (?, 'Create Product', ?)
    `).run(req.user.id, `Added new EVCS product ${name} (${product_code}) to catalog.`);

    return res.status(201).json({ success: true, message: `Product ${name} added successfully.` });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to add product.' });
  }
});

router.put('/products/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { name, category, power_rating, price, stock_status, description, specs } = req.body;

    db.prepare(`
      UPDATE products
      SET name = ?, category = ?, power_rating = ?, price = ?, stock_status = ?, description = ?, specs = ?
      WHERE id = ?
    `).run(name, category, power_rating, Number(price), stock_status, description, typeof specs === 'object' ? JSON.stringify(specs) : specs, id);

    return res.json({ success: true, message: 'Product updated successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update product.' });
  }
});

router.delete('/products/:id', (req, res) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    return res.json({ success: true, message: 'Product removed from catalog.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete product.' });
  }
});

// ----------------------------------------------------
// 5. Bank Accounts & Approvals
// ----------------------------------------------------
router.get('/banks', (req, res) => {
  try {
    // Only return bank records belonging to actual registered members in the users table
    const records = db.prepare(`
      SELECT 
        b.id,
        b.user_id,
        u.name || ' (' || COALESCE(NULLIF(TRIM(u.phone), ''), u.email) || ')' as user_name,
        u.employee_id,
        u.name as registered_name,
        u.email as registered_email,
        b.account_holder,
        b.bank_name,
        b.account_number,
        b.ifsc_code,
        b.status,
        b.created_at
      FROM bank_accounts b
      INNER JOIN users u ON (
        b.user_id = u.id OR 
        (b.user_id IS NULL AND (
          b.user_name LIKE '%' || u.employee_id || '%' OR 
          LOWER(TRIM(b.user_name)) = LOWER(TRIM(u.name)) OR
          LOWER(TRIM(b.account_holder)) = LOWER(TRIM(u.name))
        ))
      )
      WHERE u.role != 'Admin'
      ORDER BY b.id DESC
    `).all();
    return res.json({ success: true, data: records });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch bank accounts.' });
  }
});

router.post('/banks', (req, res) => {
  try {
    const { user_name, account_holder, bank_name, account_number, ifsc_code } = req.body;
    if (!account_holder || !bank_name || !account_number || !ifsc_code) {
      return res.status(400).json({ success: false, message: 'All bank fields are required.' });
    }

    const info = db.prepare(`
      INSERT INTO bank_accounts (user_name, account_holder, bank_name, account_number, ifsc_code, status)
      VALUES (?, ?, ?, ?, ?, 'pending')
    `).run(user_name || req.user.name, account_holder.trim(), bank_name.trim(), account_number.trim(), ifsc_code.trim().toUpperCase());

    return res.status(201).json({
      success: true,
      message: 'Bank details submitted successfully.',
      id: Number(info.lastInsertRowid)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to save bank details.' });
  }
});

router.patch('/banks/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }

    db.prepare('UPDATE bank_accounts SET status = ? WHERE id = ?').run(status, id);
    return res.json({ success: true, message: `Bank account status updated to ${status}.` });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update bank account status.' });
  }
});

// ----------------------------------------------------
// 6. KYC Requests Management
// ----------------------------------------------------
router.get('/kyc', (req, res) => {
  try {
    // Only return KYC records belonging to actual registered members in the users table
    const requests = db.prepare(`
      SELECT 
        k.id,
        k.user_id,
        u.name as name,
        u.email as email,
        u.employee_id,
        k.aadhaar,
        k.pan,
        k.aadhaar_front,
        k.aadhaar_back,
        k.pan_image,
        k.status,
        k.created_at
      FROM kyc_requests k
      INNER JOIN users u ON (k.user_id = u.id OR (k.user_id IS NULL AND LOWER(TRIM(k.email)) = LOWER(TRIM(u.email))))
      WHERE u.role != 'Admin'
      ORDER BY k.id DESC
    `).all();
    return res.json({ success: true, data: requests });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch KYC requests.' });
  }
});

router.post('/kyc', (req, res) => {
  try {
    const { name, email, aadhaar, pan, aadhaar_front, aadhaar_back, pan_image } = req.body;
    if (!aadhaar || !pan) {
      return res.status(400).json({ success: false, message: 'Aadhaar and PAN are required.' });
    }

    const info = db.prepare(`
      INSERT INTO kyc_requests (name, email, aadhaar, pan, aadhaar_front, aadhaar_back, pan_image, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending')
    `).run(
      name || req.user?.name || 'Member',
      email || req.user?.email || 'member@vivtron.in',
      aadhaar.trim(),
      pan.trim().toUpperCase(),
      aadhaar_front || null,
      aadhaar_back || null,
      pan_image || null
    );

    return res.status(201).json({
      success: true,
      message: 'KYC request submitted successfully.',
      id: Number(info.lastInsertRowid)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to submit KYC request.' });
  }
});

router.patch('/kyc/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!['Pending', 'Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }

    db.prepare('UPDATE kyc_requests SET status = ? WHERE id = ?').run(status, id);
    return res.json({ success: true, message: `KYC request status updated to ${status}.` });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update KYC status.' });
  }
});

// ----------------------------------------------------
// 7. Sales Management
// ----------------------------------------------------
router.get('/sales', (req, res) => {
  try {
    const sales = db.prepare('SELECT * FROM sales ORDER BY id DESC').all();
    return res.json({ success: true, data: sales });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch sales.' });
  }
});

router.post('/sales', (req, res) => {
  try {
    const { user_name, product_name, sale_value } = req.body;
    if (!user_name || !product_name || !sale_value) {
      return res.status(400).json({ success: false, message: 'All sale fields are required.' });
    }

    const count = db.prepare('SELECT COUNT(*) as count FROM sales').get().count;
    const sale_code = `SL-${(count + 1001).toString()}`;

    const info = db.prepare(`
      INSERT INTO sales (sale_code, user_name, product_name, sale_value, status)
      VALUES (?, ?, ?, ?, 'Completed')
    `).run(sale_code, user_name.trim(), product_name.trim(), Number(sale_value));

    return res.status(201).json({
      success: true,
      message: 'Sale added successfully.',
      id: Number(info.lastInsertRowid),
      sale_code
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to add sale.' });
  }
});

router.delete('/sales/:id', (req, res) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM sales WHERE id = ? OR sale_code = ?').run(id, id);
    return res.json({ success: true, message: 'Sale deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete sale.' });
  }
});

// ----------------------------------------------------
// 8. Income Management
// ----------------------------------------------------
router.get('/income', (req, res) => {
  try {
    const records = db.prepare('SELECT * FROM income_records ORDER BY id DESC').all();
    return res.json({ success: true, data: records });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch income records.' });
  }
});

router.post('/income', (req, res) => {
  try {
    const { user_id, amount, type = 'Manual Credit', description } = req.body;
    if (!user_id || !amount) {
      return res.status(400).json({ success: false, message: 'User and amount are required.' });
    }

    const count = db.prepare('SELECT COUNT(*) as count FROM income_records').get().count;
    const record_code = `INC-${(count + 701).toString()}`;

    const info = db.prepare(`
      INSERT INTO income_records (record_code, user_id, amount, type, description)
      VALUES (?, ?, ?, ?, ?)
    `).run(record_code, user_id.trim(), Number(amount), type, description || '');

    return res.status(201).json({
      success: true,
      message: 'Income adjustment added successfully.',
      id: Number(info.lastInsertRowid),
      record_code
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to add income record.' });
  }
});

router.delete('/income/:id', (req, res) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM income_records WHERE id = ? OR record_code = ?').run(id, id);
    return res.json({ success: true, message: 'Income record deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete income record.' });
  }
});

// ----------------------------------------------------
// 9. Withdrawals Management
// ----------------------------------------------------
router.get('/withdrawals', (req, res) => {
  try {
    const withdrawals = db.prepare('SELECT * FROM withdrawals ORDER BY id DESC').all();
    return res.json({ success: true, data: withdrawals });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch withdrawals.' });
  }
});

router.post('/withdrawals', (req, res) => {
  try {
    const { user_name, amount, bank_details } = req.body;
    if (!amount) {
      return res.status(400).json({ success: false, message: 'Withdrawal amount is required.' });
    }

    const count = db.prepare('SELECT COUNT(*) as count FROM withdrawals').get().count;
    const withdrawal_code = `WTH-${(count + 8801).toString()}`;

    const info = db.prepare(`
      INSERT INTO withdrawals (withdrawal_code, user_name, amount, status, bank_details)
      VALUES (?, ?, ?, 'Pending', ?)
    `).run(withdrawal_code, user_name || req.user.name, Number(amount), bank_details || '');

    return res.status(201).json({
      success: true,
      message: 'Withdrawal request created successfully.',
      id: Number(info.lastInsertRowid),
      withdrawal_code
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to create withdrawal request.' });
  }
});

router.patch('/withdrawals/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!['Pending', 'Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }

    db.prepare('UPDATE withdrawals SET status = ? WHERE id = ? OR withdrawal_code = ?').run(status, id, id);
    return res.json({ success: true, message: `Withdrawal request status updated to ${status}.` });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update withdrawal status.' });
  }
});

// ----------------------------------------------------
// 10. System Settings (Ranks, Rewards, Royalty, Levels)
// ----------------------------------------------------
router.get('/settings/ranks', (req, res) => {
  try {
    const ranks = db.prepare('SELECT * FROM rank_settings ORDER BY id ASC').all();
    return res.json({ success: true, data: ranks });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch rank settings.' });
  }
});

router.post('/settings/ranks', (req, res) => {
  try {
    const { rank_name, required_sales, incentive_pct } = req.body;
    const info = db.prepare(`
      INSERT INTO rank_settings (rank_name, required_sales, incentive_pct, status)
      VALUES (?, ?, ?, 'Active')
    `).run(rank_name, Number(required_sales), Number(incentive_pct));
    return res.status(201).json({ success: true, message: 'Rank tier saved successfully.', id: Number(info.lastInsertRowid) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to save rank tier.' });
  }
});

router.delete('/settings/ranks/:id', (req, res) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM rank_settings WHERE id = ?').run(id);
    return res.json({ success: true, message: 'Rank tier deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete rank tier.' });
  }
});

router.get('/settings/rewards', (req, res) => {
  try {
    const rewards = db.prepare('SELECT * FROM reward_settings ORDER BY id ASC').all();
    return res.json({ success: true, data: rewards });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch reward settings.' });
  }
});

router.post('/settings/rewards', (req, res) => {
  try {
    const { rank_name, required_sales, reward_amount } = req.body;
    const info = db.prepare(`
      INSERT INTO reward_settings (rank_name, required_sales, reward_amount, status)
      VALUES (?, ?, ?, 'Active')
    `).run(rank_name, Number(required_sales), Number(reward_amount));
    return res.status(201).json({ success: true, message: 'Reward rule saved successfully.', id: Number(info.lastInsertRowid) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to save reward rule.' });
  }
});

router.delete('/settings/rewards/:id', (req, res) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM reward_settings WHERE id = ?').run(id);
    return res.json({ success: true, message: 'Reward rule deleted.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete reward rule.' });
  }
});

router.get('/settings/royalty', (req, res) => {
  try {
    const royalty = db.prepare('SELECT * FROM royalty_settings ORDER BY id ASC').all();
    return res.json({ success: true, data: royalty });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch royalty settings.' });
  }
});

router.post('/settings/royalty', (req, res) => {
  try {
    const { title, required_sales, percentage } = req.body;
    const info = db.prepare(`
      INSERT INTO royalty_settings (title, required_sales, percentage, status)
      VALUES (?, ?, ?, 'Active')
    `).run(title, Number(required_sales), Number(percentage));
    return res.status(201).json({ success: true, message: 'Royalty tier saved successfully.', id: Number(info.lastInsertRowid) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to save royalty tier.' });
  }
});

router.delete('/settings/royalty/:id', (req, res) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM royalty_settings WHERE id = ?').run(id);
    return res.json({ success: true, message: 'Royalty tier deleted.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete royalty tier.' });
  }
});

router.get('/settings/levels', (req, res) => {
  try {
    const levels = db.prepare('SELECT * FROM level_settings ORDER BY level_number ASC').all();
    return res.json({ success: true, data: levels });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch level settings.' });
  }
});

router.post('/settings/levels', (req, res) => {
  try {
    const { level_number, percentage } = req.body;
    const numLevel = Number(level_number);
    const numPct = Number(percentage);

    if (isNaN(numLevel) || numLevel <= 0 || isNaN(numPct) || numPct < 0) {
      return res.status(400).json({ success: false, message: 'Valid positive level number and percentage are required.' });
    }

    db.prepare(`
      INSERT INTO level_settings (level_number, percentage)
      VALUES (?, ?)
      ON CONFLICT(level_number) DO UPDATE SET percentage = excluded.percentage
    `).run(numLevel, numPct);

    const updatedRecord = db.prepare('SELECT * FROM level_settings WHERE level_number = ?').get(numLevel);

    // Log admin activity
    try {
      db.prepare(`
        INSERT INTO activities (user_id, action, details)
        VALUES (?, 'Update Level Setting', ?)
      `).run(req.user.id, `Admin configured Level ${numLevel} commission percentage to ${numPct}% in central database.`);
    } catch (e) { }

    return res.status(201).json({
      success: true,
      message: `Level ${numLevel} setting saved successfully with ${numPct}%.`,
      data: updatedRecord
    });
  } catch (error) {
    console.error('Save level setting error:', error);
    return res.status(500).json({ success: false, message: 'Failed to save level setting.' });
  }
});

router.delete('/settings/levels/:id', (req, res) => {
  try {
    const { id } = req.params;
    const target = db.prepare('SELECT * FROM level_settings WHERE id = ? OR level_number = ?').get(id, id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Level setting not found.' });
    }

    db.prepare('DELETE FROM level_settings WHERE id = ? OR level_number = ?').run(id, id);

    // Log admin activity
    try {
      db.prepare(`
        INSERT INTO activities (user_id, action, details)
        VALUES (?, 'Delete Level Setting', ?)
      `).run(req.user.id, `Admin deleted Level ${target.level_number} setting from central database.`);
    } catch (e) { }

    return res.json({ success: true, message: `Level ${target.level_number} setting deleted successfully.` });
  } catch (error) {
    console.error('Delete level setting error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete level setting.' });
  }
});

// ----------------------------------------------------
// 11. Hardware Purchase Requests
// ----------------------------------------------------
router.get('/purchase-requests', (req, res) => {
  try {
    const orders = db.prepare(`
      SELECT 
        p.id,
        p.order_number,
        p.user_id,
        COALESCE(u.name || ' (' || COALESCE(NULLIF(TRIM(u.phone), ''), u.email) || ')', p.user_name) as user_name,
        u.employee_id,
        u.name as member_name,
        u.email as member_email,
        p.product_name,
        p.quantity,
        p.total_price,
        p.status,
        p.order_date
      FROM purchase_requests p
      LEFT JOIN users u ON p.user_id = u.id
      ORDER BY p.id DESC
    `).all();
    return res.json({ success: true, data: orders });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to fetch purchase requests.' });
  }
});

router.post('/purchase-requests', (req, res) => {
  try {
    const { user_name, product_name, quantity = 1, total_price } = req.body;
    if (!product_name) {
      return res.status(400).json({ success: false, message: 'Product is required.' });
    }

    const count = db.prepare('SELECT COUNT(*) as count FROM purchase_requests').get().count;
    const order_number = `ORD-${(count + 1001).toString()}`;

    const info = db.prepare(`
      INSERT INTO purchase_requests (order_number, user_name, product_name, quantity, total_price, status)
      VALUES (?, ?, ?, ?, ?, 'Pending')
    `).run(order_number, user_name || req.user.name, product_name.trim(), Number(quantity), Number(total_price || 0));

    return res.status(201).json({
      success: true,
      message: 'Purchase request created successfully.',
      id: Number(info.lastInsertRowid),
      order_number
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to create purchase request.' });
  }
});

router.patch('/purchase-requests/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!['Pending', 'Approved', 'Dispatched'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }

    db.prepare('UPDATE purchase_requests SET status = ? WHERE id = ? OR order_number = ?').run(status, id, id);
    return res.json({ success: true, message: `Order status updated to ${status}.` });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to update order status.' });
  }
});

router.delete('/purchase-requests/:id', (req, res) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM purchase_requests WHERE id = ? OR order_number = ?').run(id, id);
    return res.json({ success: true, message: 'Order request deleted.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to delete order.' });
  }
});

// ----------------------------------------------------
// Visitor Inquiries / Leads Management
// ----------------------------------------------------
router.get('/inquiries', (req, res) => {
  try {
    const inquiries = db.prepare(`
      SELECT id, type, name, email, phone, message, status, created_at
      FROM inquiries
      ORDER BY id DESC
    `).all();

    return res.json({ success: true, data: inquiries || [] });
  } catch (error) {
    console.error('Failed to fetch inquiries:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch inquiries.' });
  }
});

router.patch('/inquiries/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ success: false, message: 'Status is required.' });
    }

    const result = db.prepare(`
      UPDATE inquiries
      SET status = ?
      WHERE id = ?
    `).run(status, id);

    if (result.changes === 0) {
      return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    }

    return res.json({ success: true, message: `Inquiry status updated to ${status}.` });
  } catch (error) {
    console.error('Failed to update inquiry status:', error);
    return res.status(500).json({ success: false, message: 'Failed to update inquiry status.' });
  }
});

router.delete('/inquiries/:id', (req, res) => {
  try {
    const { id } = req.params;

    const result = db.prepare(`
      DELETE FROM inquiries
      WHERE id = ?
    `).run(id);

    if (result.changes === 0) {
      return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    }

    return res.json({ success: true, message: 'Inquiry deleted successfully.' });
  } catch (error) {
    console.error('Failed to delete inquiry:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete inquiry.' });
  }
});

// ----------------------------------------------------
// 12. Test Email Dispatch (Diagnostic)
// ----------------------------------------------------
router.post('/test-email', async (req, res) => {
  try {
    const { to } = req.body;
    const targetEmail = (to || req.user.email || 'navodayahrs@gmail.com').trim();
    const result = await sendTestEmail(targetEmail);
    if (result.success) {
      return res.json({
        success: true,
        message: `Test email sent successfully to ${targetEmail}! Message ID: ${result.messageId}`
      });
    } else {
      return res.status(500).json({
        success: false,
        message: `Failed to send email: ${result.error || result.reason}`
      });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
