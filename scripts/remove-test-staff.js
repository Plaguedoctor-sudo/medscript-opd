#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const root = path.resolve(__dirname, '..');
const dbPath = process.env.DATABASE_PATH || path.join(root, 'sqlite.db');
const testLogins = [
  'test_pharm_101',
  'test_doc_102',
  'test_nurse_103',
  'test_nurse_104',
  'test_mgr_105',
  'test_rec_106',
];

if (!fs.existsSync(dbPath)) {
  console.error(`Database not found: ${dbPath}`);
  process.exit(1);
}

const db = new Database(dbPath);
try {
  const placeholders = testLogins.map(() => '?').join(',');
  const before = db
    .prepare(`SELECT id, login_id, role FROM staff_users WHERE login_id IN (${placeholders}) ORDER BY id`)
    .all(...testLogins);

  if (before.length > 0) {
    const replacement = db
      .prepare("SELECT id, login_id FROM staff_users WHERE role = 'admin_doctor' AND is_active = 1 ORDER BY id LIMIT 1")
      .get();
    if (!replacement) {
      console.error('No active admin doctor available to absorb test-account references.');
      process.exit(1);
    }

    const removedIds = before.map((u) => u.id);
    const idPlaceholders = removedIds.map(() => '?').join(',');

    const remove = db.transaction(() => {
      const appointments = db
        .prepare(`UPDATE appointments SET doctor_id = ? WHERE doctor_id IN (${idPlaceholders})`)
        .run(replacement.id, ...removedIds).changes;
      const dispensations = db
        .prepare(`UPDATE prescription_dispensations SET dispensed_by_user_id = ? WHERE dispensed_by_user_id IN (${idPlaceholders})`)
        .run(replacement.id, ...removedIds).changes;

      db.prepare(`DELETE FROM staff_users WHERE login_id IN (${placeholders})`).run(...testLogins);
      db.prepare(`
        INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        Date.now(),
        'STAFF_USER_DELETED',
        `Removed ${before.length} test staff accounts by security remediation step 9: ${before.map((u) => u.login_id).join(', ')}. Reassigned ${appointments} appointments and ${dispensations} dispensations to admin user ${replacement.login_id}.`,
        '127.0.0.1',
        'SUCCESS',
        'ADMIN_DOCTOR'
      );
    });
    remove();
  }

  const after = db
    .prepare(`SELECT id, login_id FROM staff_users WHERE login_id IN (${placeholders}) ORDER BY id`)
    .all(...testLogins);

  console.log(`Removed test staff: ${before.length}`);
  console.log(`Remaining test staff: ${after.length}`);
  if (after.length > 0) process.exit(1);
} finally {
  db.close();
}
