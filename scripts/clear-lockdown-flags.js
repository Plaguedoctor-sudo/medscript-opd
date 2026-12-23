#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const root = path.resolve(__dirname, '..');
const dbPath = process.env.DATABASE_PATH || path.join(root, 'sqlite.db');

if (!fs.existsSync(dbPath)) {
  console.error(`Database not found: ${dbPath}`);
  process.exit(1);
}

const db = new Database(dbPath);
try {
  const before = db
    .prepare('SELECT lockdown_active, deception_mode_active, citadel_active, lockdown_reason FROM clinic_settings WHERE id = 1')
    .get();

  if (!before) {
    console.error('clinic_settings row id=1 not found');
    process.exit(1);
  }

  if (before.lockdown_active || before.deception_mode_active || before.citadel_active) {
    const clear = db.transaction(() => {
      db.prepare(`
        UPDATE clinic_settings
        SET lockdown_active = 0,
            deception_mode_active = 0,
            citadel_active = 0,
            citadel_reason = NULL,
            lockdown_reason = NULL,
            lockdown_triggered_at = NULL
        WHERE id = 1
      `).run();

      db.prepare(`
        INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        Date.now(),
        'SECURITY_LOCKDOWN_LIFTED',
        'Lockdown and deception flags cleared by security remediation step 8 under release freeze.',
        '127.0.0.1',
        'SUCCESS',
        'DOCTOR'
      );
    });
    clear();
    console.log('Lockdown and deception flags cleared and audited.');
  } else {
    console.log('Lockdown and deception flags were already clear.');
  }

  const after = db
    .prepare('SELECT lockdown_active, deception_mode_active, citadel_active FROM clinic_settings WHERE id = 1')
    .get();
  console.log('Current state:', after);
} finally {
  db.close();
}
