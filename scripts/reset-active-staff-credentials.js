#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Database = require('better-sqlite3');

const root = path.resolve(__dirname, '..');
const dbPath = process.env.DATABASE_PATH || path.join(root, 'sqlite.db');
const evidenceBase = process.env.EVIDENCE_DIR || path.join('/tmp/opencode', 'medscript-evidence');
const latestPath = path.join(evidenceBase, 'LATEST');
const evidenceDir = fs.existsSync(latestPath)
  ? fs.readFileSync(latestPath, 'utf8').trim()
  : evidenceBase;
const credentialsPath = path.join(evidenceDir, 'step11-credentials.json');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 32, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 32 * 1024 * 1024,
  }).toString('hex');
  return `scrypt:v1:${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.startsWith('scrypt:v1:')) return false;
  const parts = stored.split(':');
  if (parts.length !== 4) return false;
  const derived = crypto.scryptSync(password, parts[2], 32, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 32 * 1024 * 1024,
  }).toString('hex');
  const a = Buffer.from(derived);
  const b = Buffer.from(parts[3]);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function strongPassword() {
  const password = `Rx-${crypto.randomBytes(12).toString('hex')}-${crypto.randomBytes(4).toString('hex')}!`;
  if (password.length < 12 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new Error('Generated credential failed complexity policy');
  }
  return password;
}

if (!fs.existsSync(dbPath)) {
  console.error(`Database not found: ${dbPath}`);
  process.exit(1);
}

const db = new Database(dbPath);
try {
  const activeStaff = db
    .prepare('SELECT id, login_id, role FROM staff_users WHERE is_active = 1 ORDER BY id')
    .all();

  const issued = [];
  const reset = db.transaction(() => {
    const now = Date.now();
    for (const staff of activeStaff) {
      const password = strongPassword();
      const hash = hashPassword(password);
      db.prepare(`
        UPDATE staff_users
        SET password_hash = ?, password_updated_at = ?, sessions_revoked_before = ?
        WHERE id = ?
      `).run(hash, now, now, staff.id);
      db.prepare(`
        INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        now,
        'STAFF_PASSWORD_RESET',
        `Security remediation step 11 rotated credential for active staff ${staff.login_id} (${staff.role}).`,
        '127.0.0.1',
        'SUCCESS',
        'ADMIN_DOCTOR'
      );
      issued.push({ id: staff.id, loginId: staff.login_id, role: staff.role, password });
    }
  });
  reset();

  const failures = [];
  for (const item of issued) {
    const row = db
      .prepare('SELECT password_hash, password_updated_at, sessions_revoked_before FROM staff_users WHERE id = ?')
      .get(item.id);
    if (!verifyPassword(item.password, row.password_hash)) failures.push(`${item.loginId}: hash mismatch`);
    if (!row.password_updated_at || !row.sessions_revoked_before) failures.push(`${item.loginId}: revocation timestamps missing`);
  }

  fs.mkdirSync(evidenceDir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(credentialsPath, JSON.stringify(issued, null, 2), { mode: 0o600 });

  console.log(`Active credentials rotated: ${issued.length}`);
  console.log(`Credentials stored at: ${credentialsPath}`);
  if (failures.length > 0) {
    for (const f of failures) console.error(` - ${f}`);
    process.exit(1);
  }
  console.log('Credential verification PASSED');
} finally {
  db.close();
}
