const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('../src/config/db');
const { PERMISSIONS, ROLES } = require('../src/config/permissions');

async function syncRolesAndPermissions() {
  for (const [code, [moduleName, description]] of Object.entries(PERMISSIONS)) {
    await db.query(
      `INSERT INTO permissions (code, module, description) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE module = VALUES(module), description = VALUES(description)`,
      [code, moduleName, description]
    );
  }

  for (const [name, meta] of Object.entries(ROLES)) {
    await db.query(
      `INSERT INTO roles (name, label, description) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE label = VALUES(label), description = VALUES(description)`,
      [name, meta.label, meta.description]
    );
  }

  const roleRows = await db.query('SELECT id, name FROM roles');
  const permRows = await db.query('SELECT id, code FROM permissions');
  const roleMap = new Map(roleRows.map((r) => [r.name, r.id]));
  const permMap = new Map(permRows.map((p) => [p.code, p.id]));

  for (const [roleName, meta] of Object.entries(ROLES)) {
    const roleId = roleMap.get(roleName);
    if (!roleId) continue;
    await db.query('DELETE FROM role_permissions WHERE role_id = ?', [roleId]);
    const pairs = meta.permissions
      .map((code) => permMap.get(code))
      .filter(Boolean)
      .map((pid) => [roleId, pid]);
    if (pairs.length) {
      await db.query('INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES ?', [pairs]);
    }
  }

  // Ensure proposal demo accounts exist for non-destructive development/pilot testing
  const demoUsers = [
    { role: 'hostel_admin', name: 'Hostel Administrator', email: 'hostel.admin@demo.college.edu', phone: '9876543201', designation: 'Hostel Administrator', pwd: 'HostelAdmin@123' },
    { role: 'accounts', name: 'Accounts Officer', email: 'accounts@demo.college.edu', phone: '9876543202', designation: 'Accounts Personnel', pwd: 'Accounts@123' },
    { role: 'management', name: 'Institutional Management', email: 'management@demo.college.edu', phone: '9876543203', designation: 'Principal / Management', pwd: 'Management@123' },
    { role: 'parent', name: 'S. Subramanian (Parent)', email: 'parent.711123104001@demo.college.edu', phone: '9876543204', designation: 'Parent / Guardian', pwd: 'Parent@123' },
  ];

  for (const u of demoUsers) {
    const existing = await db.one('SELECT id FROM users WHERE email = ?', [u.email]);
    const roleId = roleMap.get(u.role);
    if (!existing && roleId) {
      const hash = await bcrypt.hash(u.pwd, 10);
      const [res] = await db.pool.query(
        'INSERT INTO users (role_id, name, email, phone, password_hash, designation) VALUES (?, ?, ?, ?, ?, ?)',
        [roleId, u.name, u.email, u.phone, hash, u.designation]
      );
      if (u.role === 'parent') {
        const student = await db.one("SELECT id FROM students WHERE register_number = '711123104001' AND deleted_at IS NULL LIMIT 1");
        if (student) {
          await db.query('INSERT IGNORE INTO parent_students (parent_user_id, student_id, relation, is_primary) VALUES (?, ?, ?, 1)', [res.insertId, student.id, 'Father']);
        }
      }
    } else if (existing && u.role === 'parent') {
      const student = await db.one("SELECT id FROM students WHERE register_number = '711123104001' AND deleted_at IS NULL LIMIT 1");
      if (student) {
        await db.query('INSERT IGNORE INTO parent_students (parent_user_id, student_id, relation, is_primary) VALUES (?, ?, ?, 1)', [existing.id, student.id, 'Father']);
      }
    }
  }
}

async function run() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      migration_name VARCHAR(255) NOT NULL UNIQUE,
      applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  const dir = path.join(__dirname, 'migrations');
  if (fs.existsSync(dir)) {
    const files = fs.readdirSync(dir)
      .filter((f) => f.endsWith('.sql') && !f.endsWith('.rollback.sql'))
      .sort();

    for (const file of files) {
      const existing = await db.one('SELECT id FROM schema_migrations WHERE migration_name = ?', [file]);
      if (existing) {
        console.log(`Skipping already applied migration: ${file}`);
        continue;
      }

      console.log(`Applying migration: ${file}...`);
      const sql = fs.readFileSync(path.join(dir, file), 'utf8');
      const statements = sql
        .split(';')
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && !s.split('\n').every((l) => l.trim() === '' || l.trim().startsWith('--')));

      for (const statement of statements) {
        await db.query(statement);
      }

      await db.query('INSERT INTO schema_migrations (migration_name) VALUES (?)', [file]);
      console.log(`Successfully applied: ${file}`);
    }
  }

  console.log('Syncing roles, permissions, and demo accounts...');
  await syncRolesAndPermissions();
  console.log('All migrations and role permissions up to date.');
  process.exit(0);
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
