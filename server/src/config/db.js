import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { normalizePhone10 } from '../utils/referral.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const defaultDbDir = path.resolve(__dirname, '../db');
const hostingerPersistentDir = '/home/u961810858/vivtron_data';

// Auto-recover existing database from previous Hostinger build versions if persistent db doesn't exist yet
function autoRecoverFromHostingerVersions(hbuildsDir, persistentDir) {
  try {
    const versionsDir = path.join(hbuildsDir, 'versions');
    if (!fs.existsSync(versionsDir)) return;

    const versionNames = fs.readdirSync(versionsDir);
    let bestCandidate = null;
    let maxWalOrDbSize = -1;

    for (const ver of versionNames) {
      const candidatePaths = [
        path.join(versionsDir, ver, 'nodejs', 'server', 'src', 'db'),
        path.join(versionsDir, ver, 'server', 'src', 'db'),
        path.join(versionsDir, ver, 'src', 'db'),
        path.join(versionsDir, ver, 'db'),
        path.join(versionsDir, ver, 'nodejs', 'db')
      ];

      for (const candDir of candidatePaths) {
        const dbFile = path.join(candDir, 'vivtron.db');
        const walFile = path.join(candDir, 'vivtron.db-wal');

        if (fs.existsSync(dbFile)) {
          let score = 0;
          try {
            const dbStat = fs.statSync(dbFile);
            score += dbStat.size;
            if (fs.existsSync(walFile)) {
              const walStat = fs.statSync(walFile);
              score += walStat.size;
            }
          } catch { }

          if (score > maxWalOrDbSize) {
            maxWalOrDbSize = score;
            bestCandidate = { candDir, score, version: ver };
          }
        }
      }
    }

    if (bestCandidate && bestCandidate.candDir && maxWalOrDbSize > 0) {
      console.log(`🔄 [Database Recovery] Discovered existing database in Hostinger version '${bestCandidate.version}' (total size: ${bestCandidate.score} bytes). Copying to persistent storage...`);
      const filesToCopy = ['vivtron.db', 'vivtron.db-wal', 'vivtron.db-shm'];
      for (const f of filesToCopy) {
        const srcFile = path.join(bestCandidate.candDir, f);
        const dstFile = path.join(persistentDir, f);
        if (fs.existsSync(srcFile)) {
          fs.copyFileSync(srcFile, dstFile);
          console.log(`   -> Copied ${f} to ${persistentDir}`);
        }
      }
      console.log('✅ [Database Recovery] Auto-recovery completed successfully into persistent directory!');
    }
  } catch (err) {
    console.error('⚠️ [Database Recovery] Auto-recovery check encountered error:', err.message);
  }
}

function resolveDatabasePath() {
  // 1. Explicit DB_PATH in environment variable
  if (process.env.DB_PATH) {
    const customDir = path.dirname(process.env.DB_PATH);
    if (!fs.existsSync(customDir)) {
      try {
        fs.mkdirSync(customDir, { recursive: true });
      } catch (e) {
        console.error('⚠️ [Database] Could not create custom DB directory:', e.message);
      }
    }
    console.log('📦 [Database] Using DB_PATH from env:', process.env.DB_PATH);
    return process.env.DB_PATH;
  }

  // 2. Automatic Hostinger deployment detection (outside hbuilds/versions/<id> to survive git deployments)
  const normalized = __dirname.replace(/\\/g, '/');
  const hbuildsMarker = '/hbuilds';
  const idx = normalized.indexOf(hbuildsMarker);

  if (idx !== -1) {
    const hbuildsDir = normalized.slice(0, idx + hbuildsMarker.length);
    const persistentDir = path.join(hbuildsDir, 'persistent_data');
    const persistentDb = path.join(persistentDir, 'vivtron.db');

    if (!fs.existsSync(persistentDir)) {
      try {
        fs.mkdirSync(persistentDir, { recursive: true });
        console.log('📁 [Database] Created Hostinger persistent directory:', persistentDir);
      } catch (err) {
        console.error('⚠️ [Database] Failed to create persistent directory:', err.message);
      }
    }

    // Auto-migrate from previous Hostinger build versions if persistent DB doesn't exist yet
    if (!fs.existsSync(persistentDb)) {
      autoRecoverFromHostingerVersions(hbuildsDir, persistentDir);
    }

    if (fs.existsSync(persistentDir)) {
      console.log('📦 [Database] Hostinger persistent SQLite path resolved:', persistentDb);
      return persistentDb;
    }
  }

  // 3. Fallback to custom hostinger persistent dir if manually created
  if (fs.existsSync(hostingerPersistentDir)) {
    return path.join(hostingerPersistentDir, 'vivtron.db');
  }

  // 4. Default local development directory
  return path.join(defaultDbDir, 'vivtron.db');
}

// Automatically create a timestamped backup before server startup, keeping the last 7 daily backups
function createAutomatedRollingBackup(targetDbPath, targetDbDir) {
  try {
    if (!fs.existsSync(targetDbPath)) return;
    const stat = fs.statSync(targetDbPath);
    if (stat.size <= 0) return;

    const backupDir = path.join(targetDbDir, 'backups');
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const backupFile = path.join(backupDir, `vivtron_backup_${today}.db`);

    // Only backup once per day on server start to avoid spamming disk space
    if (!fs.existsSync(backupFile)) {
      fs.copyFileSync(targetDbPath, backupFile);
      const walSource = targetDbPath + '-wal';
      if (fs.existsSync(walSource)) {
        try { fs.copyFileSync(walSource, backupFile + '-wal'); } catch { }
      }
      console.log(`🛡️ [Backup] Created automated daily snapshot: ${path.basename(backupFile)}`);
    }

    // Retain only last 7 backups to preserve disk space
    const existing = fs.readdirSync(backupDir)
      .filter(f => f.startsWith('vivtron_backup_') && f.endsWith('.db'))
      .sort();
    if (existing.length > 7) {
      const toRemove = existing.slice(0, existing.length - 7);
      for (const oldFile of toRemove) {
        try {
          fs.unlinkSync(path.join(backupDir, oldFile));
          const oldWal = path.join(backupDir, oldFile + '-wal');
          if (fs.existsSync(oldWal)) fs.unlinkSync(oldWal);
          console.log(`🧹 [Backup] Cleaned up older snapshot: ${oldFile}`);
        } catch { }
      }
    }
  } catch (err) {
    console.warn('⚠️ [Backup] Automated snapshot warning:', err.message);
  }
}

const dbPath = resolveDatabasePath();
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Create rolling backup snapshot before opening connection
createAutomatedRollingBackup(dbPath, dbDir);

const db = new DatabaseSync(dbPath);

// Enable WAL mode and foreign keys
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  // Check and migrate users table if it has restrictive status or role constraint
  try {
    const usersSchema = db.prepare("SELECT sql FROM sqlite_schema WHERE name = 'users'").get();
    if (usersSchema && usersSchema.sql && (!usersSchema.sql.includes('Pending') || !usersSchema.sql.includes('Associate'))) {
      console.log('Migrating users table to support Associate role and Pending/Rejected statuses...');
      db.exec(`
        PRAGMA foreign_keys = OFF;
        CREATE TABLE users_migrated (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          employee_id TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL CHECK(role IN ('Admin', 'Employee', 'Associate')),
          designation TEXT,
          department TEXT,
          phone TEXT,
          sponsor_code TEXT,
          status TEXT DEFAULT 'Pending' CHECK(status IN ('Active', 'Inactive', 'Pending', 'Rejected')),
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          permissions TEXT DEFAULT '[]'
        );
        INSERT INTO users_migrated (id, employee_id, name, email, password_hash, role, designation, department, phone, sponsor_code, status, created_at, updated_at, permissions)
        SELECT id, employee_id, name, email, password_hash,
               CASE 
                 WHEN role = 'Admin' THEN 'Admin'
                 WHEN department = 'Associate Network' OR designation LIKE '%Associate%' OR employee_id LIKE 'VT1%' THEN 'Associate'
                 ELSE role 
               END as role,
               designation, department, phone, sponsor_code, status, created_at, updated_at, COALESCE(permissions, '[]')
        FROM users;
        DROP TABLE users;
        ALTER TABLE users_migrated RENAME TO users;
        PRAGMA foreign_keys = ON;
      `);
      console.log('Users table migrated successfully with Associate role.');
    }
  } catch (migErr) {
    console.warn('Users table migration check warning:', migErr);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('Admin', 'Employee', 'Associate')),
      designation TEXT,
      department TEXT,
      phone TEXT,
      sponsor_code TEXT,
      referral_id TEXT,
      status TEXT DEFAULT 'Pending' CHECK(status IN ('Active', 'Inactive', 'Pending', 'Rejected')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS charging_stations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      station_code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      location TEXT NOT NULL,
      city TEXT NOT NULL,
      type TEXT NOT NULL,
      power_output TEXT NOT NULL,
      connectors TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('Online', 'In Use', 'Maintenance', 'Offline')),
      total_sessions INTEGER DEFAULT 0,
      energy_dispensed_kwh REAL DEFAULT 0,
      uptime_pct REAL DEFAULT 99.8,
      last_inspected DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      power_rating TEXT NOT NULL,
      price REAL NOT NULL,
      stock_status TEXT NOT NULL CHECK(stock_status IN ('In Stock', 'Pre-Order', 'Built to Order')),
      description TEXT,
      specs TEXT,
      image TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      assigned_to INTEGER,
      station_id INTEGER,
      priority TEXT NOT NULL CHECK(priority IN ('High', 'Medium', 'Low', 'Critical')),
      status TEXT NOT NULL CHECK(status IN ('Pending', 'In Progress', 'Completed')),
      due_date TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (station_id) REFERENCES charging_stations(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      action TEXT NOT NULL,
      details TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      message TEXT,
      status TEXT DEFAULT 'New',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS bank_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_name TEXT NOT NULL,
      account_holder TEXT NOT NULL,
      bank_name TEXT NOT NULL,
      account_number TEXT NOT NULL,
      ifsc_code TEXT NOT NULL,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS kyc_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      aadhaar TEXT NOT NULL,
      pan TEXT NOT NULL,
      aadhaar_front TEXT,
      aadhaar_back TEXT,
      pan_image TEXT,
      status TEXT DEFAULT 'Pending' CHECK(status IN ('Pending', 'Approved', 'Rejected')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_code TEXT UNIQUE NOT NULL,
      user_name TEXT NOT NULL,
      product_name TEXT NOT NULL,
      sale_value REAL NOT NULL,
      status TEXT DEFAULT 'Completed',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS income_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      record_code TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL,
      amount REAL NOT NULL,
      type TEXT NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS withdrawals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      withdrawal_code TEXT UNIQUE NOT NULL,
      user_name TEXT NOT NULL,
      amount REAL NOT NULL,
      status TEXT DEFAULT 'Pending' CHECK(status IN ('Pending', 'Approved', 'Rejected')),
      bank_details TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS rank_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rank_name TEXT NOT NULL,
      required_sales REAL NOT NULL,
      incentive_pct REAL NOT NULL,
      status TEXT DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS reward_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rank_name TEXT NOT NULL,
      required_sales REAL NOT NULL,
      reward_amount REAL NOT NULL,
      status TEXT DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS royalty_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      required_sales REAL NOT NULL,
      percentage REAL NOT NULL,
      status TEXT DEFAULT 'Active'
    );

    CREATE TABLE IF NOT EXISTS level_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      level_number INTEGER UNIQUE NOT NULL,
      percentage REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purchase_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT UNIQUE NOT NULL,
      user_id INTEGER,
      user_name TEXT NOT NULL,
      product_name TEXT NOT NULL,
      quantity INTEGER DEFAULT 1,
      total_price REAL NOT NULL,
      status TEXT DEFAULT 'Pending' CHECK(status IN ('Pending', 'Approved', 'Dispatched')),
      order_date DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS station_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      station_id INTEGER NOT NULL,
      station_name TEXT NOT NULL,
      station_location TEXT,
      station_lat REAL,
      station_lng REAL,
      user_id INTEGER NOT NULL,
      applicant_name TEXT NOT NULL,
      applicant_email TEXT NOT NULL,
      applicant_phone TEXT,
      employee_id TEXT NOT NULL,
      proposal_details TEXT,
      status TEXT DEFAULT 'Pending' CHECK(status IN ('Pending', 'Approved', 'Rejected')),
      admin_remarks TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (station_id) REFERENCES charging_stations(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  try {
    db.exec("ALTER TABLE users ADD COLUMN permissions TEXT DEFAULT '[]'");
  } catch (e) {
    // Column already exists
  }

  try {
    db.exec("ALTER TABLE users ADD COLUMN sponsor_code TEXT");
  } catch (e) {
    // Column already exists
  }

  try {
    db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone ON users(phone) WHERE phone IS NOT NULL AND TRIM(phone) != '';");
  } catch (e) {
    // Unique index might fail if older duplicate test rows exist
  }

  // Ensure users table has avatar and referral_id columns
  try {
    const userCols = db.prepare("PRAGMA table_info(users)").all();
    if (userCols && userCols.length > 0) {
      if (!userCols.some(c => c.name === 'avatar')) {
        db.exec("ALTER TABLE users ADD COLUMN avatar TEXT;");
      }
      if (!userCols.some(c => c.name === 'referral_id')) {
        db.exec("ALTER TABLE users ADD COLUMN referral_id TEXT;");
      }
    }
  } catch (e) {
    // Column already exists
  }

  // Ensure products table has image column
  try {
    const productCols = db.prepare("PRAGMA table_info(products)").all();
    if (productCols && productCols.length > 0 && !productCols.some(c => c.name === 'image')) {
      db.exec("ALTER TABLE products ADD COLUMN image TEXT;");
    }
  } catch (e) {
    // Already exists or table not initialized yet
  }

  // Ensure users table has extended profile & nominee columns
  try {
    const userCols = db.prepare("PRAGMA table_info(users)").all();
    if (userCols && userCols.length > 0) {
      const extraUserCols = [
        ['aadhar_address', 'TEXT'],
        ['relation_type', 'TEXT'],
        ['gender', 'TEXT'],
        ['guardian_name', 'TEXT'],
        ['district', 'TEXT'],
        ['state', 'TEXT'],
        ['pincode', 'TEXT'],
        ['nominee_name', 'TEXT'],
        ['nominee_dob', 'TEXT'],
        ['nominee_relation', 'TEXT'],
      ];
      for (const [colName, colType] of extraUserCols) {
        if (!userCols.some(c => c.name === colName)) {
          db.exec(`ALTER TABLE users ADD COLUMN ${colName} ${colType};`);
        }
      }
    }
  } catch (e) {
    // Already exists
  }

  // Ensure bank_accounts has user_id column
  try {
    const bankCols = db.prepare("PRAGMA table_info(bank_accounts)").all();
    if (bankCols && bankCols.length > 0 && !bankCols.some(c => c.name === 'user_id')) {
      db.exec("ALTER TABLE bank_accounts ADD COLUMN user_id INTEGER;");
    }
  } catch (e) {
    // Already exists
  }

  // Ensure kyc_requests has user_id, aadhaar_front, aadhaar_back, and pan_image columns
  try {
    const kycCols = db.prepare("PRAGMA table_info(kyc_requests)").all();
    if (kycCols && kycCols.length > 0) {
      if (!kycCols.some(c => c.name === 'user_id')) {
        db.exec("ALTER TABLE kyc_requests ADD COLUMN user_id INTEGER;");
      }
      if (!kycCols.some(c => c.name === 'aadhaar_front')) {
        db.exec("ALTER TABLE kyc_requests ADD COLUMN aadhaar_front TEXT;");
      }
      if (!kycCols.some(c => c.name === 'aadhaar_back')) {
        db.exec("ALTER TABLE kyc_requests ADD COLUMN aadhaar_back TEXT;");
      }
      if (!kycCols.some(c => c.name === 'pan_image')) {
        db.exec("ALTER TABLE kyc_requests ADD COLUMN pan_image TEXT;");
      }
    }
  } catch (e) {
    // Already exists
  }

  // Ensure charging_stations has coordinate and allocation columns
  try {
    const stCols = db.prepare("PRAGMA table_info(charging_stations)").all();
    if (stCols && stCols.length > 0) {
      if (!stCols.some(c => c.name === 'latitude')) {
        db.exec("ALTER TABLE charging_stations ADD COLUMN latitude REAL DEFAULT 28.6139;");
      }
      if (!stCols.some(c => c.name === 'longitude')) {
        db.exec("ALTER TABLE charging_stations ADD COLUMN longitude REAL DEFAULT 77.2090;");
      }
      if (!stCols.some(c => c.name === 'assigned_user_id')) {
        db.exec("ALTER TABLE charging_stations ADD COLUMN assigned_user_id INTEGER;");
      }
      if (!stCols.some(c => c.name === 'assigned_member_id')) {
        db.exec("ALTER TABLE charging_stations ADD COLUMN assigned_member_id TEXT;");
      }
      if (!stCols.some(c => c.name === 'assigned_member_name')) {
        db.exec("ALTER TABLE charging_stations ADD COLUMN assigned_member_name TEXT;");
      }
      if (!stCols.some(c => c.name === 'allocation_status')) {
        db.exec("ALTER TABLE charging_stations ADD COLUMN allocation_status TEXT DEFAULT 'Available';");
      }
    }
  } catch (e) {
    // Already exists
  }

  // Ensure Master Admin exists without overwriting or deleting any existing admins or production users
  try {
    const adminHash = '$2b$10$FqgBT5dLUV4X5rBUOTCCZ.c9zomTfczeF6ghpev4jHTCCZZCawD02'; // Khushi@rimjhim9935#

    const admin = db.prepare("SELECT id FROM users WHERE employee_id = 'VT000001'").get();
    if (!admin) {
      db.prepare(`
        INSERT INTO users (employee_id, name, email, password_hash, role, designation, department, phone, status, permissions)
        VALUES ('VT000001', 'Navodaya Growth Private limited', 'navodayahrs@gmail.com', ?, 'Admin', 'Managing Director / Administrator', 'Executive Operations', '9511450719', 'Active', '["ALL"]')
      `).run(adminHash);
      console.log('✅ Master Admin initialized in SQLite: navodayahrs@gmail.com (VT000001)');
    } else {
      console.log('✅ Master Admin verified in SQLite: navodayahrs@gmail.com (VT000001)');
    }
  } catch (err) {
    console.error('Error verifying master admin in SQLite:', err);
  }

  // One-time safe cleanup requested for user uday bhan who was registered under wrong position
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS system_migrations (
        key TEXT PRIMARY KEY,
        executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);
    const migrationKey = 'cleanup_uday_bhan_wrong_sponsor_v1';
    const alreadyRan = db.prepare("SELECT 1 FROM system_migrations WHERE key = ?").get(migrationKey);
    if (!alreadyRan) {
      const udayUser = db.prepare("SELECT id, name, employee_id FROM users WHERE LOWER(TRIM(email)) = 'udaybhan9695080665@gmail.com'").get();
      if (udayUser) {
        db.prepare("DELETE FROM kyc_requests WHERE user_id = ? OR LOWER(TRIM(email)) = 'udaybhan9695080665@gmail.com'").run(udayUser.id);
        db.prepare("DELETE FROM bank_accounts WHERE user_id = ?").run(udayUser.id);
        db.prepare("DELETE FROM users WHERE id = ?").run(udayUser.id);
        console.log(`🧹 [One-Time Cleanup] Successfully removed member ${udayUser.name} (${udayUser.employee_id}) so they can be re-registered at the correct sponsor position.`);
      }
      db.prepare("INSERT INTO system_migrations (key) VALUES (?)").run(migrationKey);
    }
  } catch (cleanErr) {
    console.warn('One-time cleanup check warning:', cleanErr.message);
  }

  // One-time safe migration to set all existing associate members to Inactive initially per admin requirement
  try {
    const migrationKey = 'set_all_associates_inactive_v1';
    const alreadyRan = db.prepare("SELECT 1 FROM system_migrations WHERE key = ?").get(migrationKey);
    if (!alreadyRan) {
      const updateResult = db.prepare(`
        UPDATE users 
        SET status = 'Inactive', updated_at = CURRENT_TIMESTAMP
        WHERE (role = 'Associate' OR department = 'Associate Network' OR employee_id LIKE 'VT1%') 
          AND employee_id != 'VT000001'
          AND role != 'Admin'
      `).run();
      console.log(`🛡️ [One-Time Migration] Successfully initialized ${updateResult.changes} associate member accounts to 'Inactive' status. Admin can now manage Active/Inactive via dashboard toggle.`);
      db.prepare("INSERT INTO system_migrations (key) VALUES (?)").run(migrationKey);
    }
  } catch (migErr) {
    console.warn('Associate status initialization warning:', migErr.message);
  }

  // Ensure default level income settings exist in SQLite central database if empty
  try {
    const countLevels = db.prepare('SELECT COUNT(*) as count FROM level_settings').get().count;
    if (countLevels === 0) {
      const insertLevel = db.prepare('INSERT INTO level_settings (level_number, percentage) VALUES (?, ?)');
      const defaultLevels = [
        [1, 5],
        [2, 1],
        [3, 1],
        [4, 0.8],
        [5, 0.6],
        [6, 0.6],
        [7, 0.5],
        [8, 0.4],
        [9, 0.4],
        [10, 0.2]
      ];
      for (const [lvl, pct] of defaultLevels) {
        insertLevel.run(lvl, pct);
      }
      console.log('✅ Default level income settings seeded in SQLite central database (Levels 1-10)');
    }
  } catch (err) {
    console.error('Error ensuring level settings in SQLite:', err);
  }

  // One-time safe migration to remove dummy reward and royalty settings per user instruction
  try {
    const migrationKey = 'remove_dummy_rewards_and_royalty_v1';
    const alreadyRan = db.prepare("SELECT 1 FROM system_migrations WHERE key = ?").get(migrationKey);
    if (!alreadyRan) {
      // Delete dummy rewards
      const delRewards = db.prepare(`
        DELETE FROM reward_settings 
        WHERE rank_name IN ('Executive Associate', 'Bronze Manager', 'Silver Director', 'Gold Director', 'Diamond Ambassador')
      `).run();

      // Delete dummy royalties
      const delRoyalty = db.prepare(`
        DELETE FROM royalty_settings 
        WHERE title IN (
          'Regional Station Infrastructure Royalty', 
          'State Level Network Performance Share', 
          'National Commercial Fleet Royalty Pool', 
          'Executive Global Clean Energy Pool'
        )
      `).run();

      console.log(`🛡️ [One-Time Migration] Removed ${delRewards.changes} dummy reward tiers and ${delRoyalty.changes} dummy royalty tiers from database.`);
      db.prepare("INSERT INTO system_migrations (key) VALUES (?)").run(migrationKey);
    }
  } catch (cleanErr) {
    console.warn('Remove dummy rewards/royalty warning:', cleanErr.message);
  }

  // One-time atomic migration to restructure Team Tree per admin diagram and remove Vaishnavi Kesharwani
  // Preserves all existing member IDs (employee_id) and passwords (password_hash)
  try {
    const migrationKey = 'restructure_team_tree_remove_vaishnavi_v2';
    const alreadyRan = db.prepare("SELECT 1 FROM system_migrations WHERE key = ?").get(migrationKey);
    if (!alreadyRan) {
      const findMember = (email, empId) =>
        db.prepare(`
          SELECT id, employee_id, name, email, sponsor_code
          FROM users
          WHERE LOWER(TRIM(email)) = LOWER(?) OR UPPER(TRIM(employee_id)) = UPPER(?)
          LIMIT 1
        `).get(email, empId);

      const priya = findMember('divyanshukumar853@gmail.com', 'VT100007');
      const garima = findMember('galaxy.avi84@gmail.com', 'VT100003');
      const suraj = findMember('shubharambh.ent22@gmail.com', 'VT100006');
      const arvind = findMember('galaxy.avi2@gmail.com', 'VT100002');
      const moti = findMember('bhagwandeenahirwar@gmail.com', 'VT100005');
      const richa = findMember('akblog16@gmail.com', 'VT100004');
      const ravikant = db.prepare(`
        SELECT id, employee_id, name, email, sponsor_code
        FROM users
        WHERE REPLACE(LOWER(TRIM(name)), ' ', '') LIKE '%ravikantgupta%'
          AND role != 'Admin'
        LIMIT 1
      `).get();
      const vaishnaviList = db.prepare(`
        SELECT id, employee_id, name, email, sponsor_code
        FROM users
        WHERE (LOWER(TRIM(email)) = 'vaishnavigupta9751@gmail.com'
           OR UPPER(TRIM(employee_id)) = 'VT100008'
           OR REPLACE(LOWER(TRIM(name)), ' ', '') LIKE '%vaishnavikes%arwani%')
          AND role != 'Admin'
          AND employee_id != 'VT000001'
      `).all();

      const setSponsor = db.prepare('UPDATE users SET sponsor_code = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');

      db.exec('BEGIN IMMEDIATE');
      try {
        // Hierarchy: VT000001 -> Priya -> Garima -> Suraj -> Arvind -> {Moti, Ravi Kant Gupta, Richa}
        if (priya) {
          setSponsor.run('VT000001', priya.id);
        }
        if (garima && priya) {
          setSponsor.run(priya.employee_id, garima.id);
        }
        if (suraj && garima) {
          setSponsor.run(garima.employee_id, suraj.id);
        }
        if (arvind && suraj) {
          setSponsor.run(suraj.employee_id, arvind.id);
        }
        if (arvind) {
          for (const child of [moti, ravikant, richa]) {
            if (child && child.id !== arvind.id) {
              setSponsor.run(arvind.employee_id, child.id);
            }
          }
        }

        // Remove Vaishnavi Kesharwani and safely reassign any direct downlines (if any) to her parent sponsor
        for (const vk of vaishnaviList) {
          const fallbackSponsor = vk.sponsor_code && vk.sponsor_code !== vk.employee_id ? vk.sponsor_code : 'VT000001';
          db.prepare('UPDATE users SET sponsor_code = ?, updated_at = CURRENT_TIMESTAMP WHERE UPPER(TRIM(sponsor_code)) = UPPER(?)')
            .run(fallbackSponsor, vk.employee_id);
          db.prepare('DELETE FROM kyc_requests WHERE user_id = ? OR LOWER(TRIM(email)) = LOWER(?)').run(vk.id, vk.email || '');
          db.prepare('DELETE FROM bank_accounts WHERE user_id = ?').run(vk.id);
          db.prepare('DELETE FROM tasks WHERE assigned_to = ?').run(vk.id);
          db.prepare('DELETE FROM users WHERE id = ?').run(vk.id);
          console.log(`🧹 [Team Tree Migration] Removed ${vk.name} (${vk.employee_id}) from database.`);
        }

        db.prepare("INSERT INTO system_migrations (key) VALUES (?)").run(migrationKey);
        db.exec('COMMIT');
        console.log('✅ [Team Tree Migration] Successfully updated Team Tree hierarchy while preserving all member IDs and passwords.');
      } catch (txErr) {
        db.exec('ROLLBACK');
        throw txErr;
      }
    }
  } catch (treeMigErr) {
    console.warn('Team tree restructuring migration warning:', treeMigErr.message);
  }

  // One-time safe migration: assign normalized 10-digit mobile number as referral_id for all registered members
  try {
    const migrationKey = 'set_referral_id_to_phone_v1';
    const alreadyRan = db.prepare("SELECT 1 FROM system_migrations WHERE key = ?").get(migrationKey);
    if (!alreadyRan) {
      const allUsers = db.prepare("SELECT id, employee_id, phone, referral_id FROM users").all();
      const updateRef = db.prepare("UPDATE users SET referral_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?");
      let updatedCount = 0;

      db.exec('BEGIN IMMEDIATE');
      try {
        for (const u of allUsers) {
          const phone10 = normalizePhone10(u.phone);
          const nextRefId = phone10 || u.employee_id;
          if (u.referral_id !== nextRefId) {
            updateRef.run(nextRefId, u.id);
            updatedCount++;
          }
        }
        db.prepare("INSERT INTO system_migrations (key) VALUES (?)").run(migrationKey);
        db.exec('COMMIT');
        console.log(`📱 [Referral ID Migration] Updated referral_id to mobile number for ${updatedCount} registered users.`);
      } catch (txErr) {
        db.exec('ROLLBACK');
        throw txErr;
      }
    }
  } catch (refMigErr) {
    console.warn('Referral ID phone backfill migration warning:', refMigErr.message);
  }

  // Checkpoint WAL to ensure transactions are safely synced to the main database file
  try {
    db.exec('PRAGMA wal_checkpoint(PASSIVE);');
  } catch (err) {
    // Non-fatal
  }
}

export default db;
