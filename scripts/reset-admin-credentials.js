#!/usr/bin/env node

/**
 * MedScript OPD - Admin Credential & Consultation Desk Reset Utility
 *
 * Use this utility to recover access when locked out, reset credentials,
 * or toggle the browser-based first-time setup wizard.
 *
 * Usage:
 *   node scripts/reset-admin-credentials.js --password "<strong password>" --pin "<strong PIN>"
 *   node scripts/reset-admin-credentials.js --wizard
 *   node scripts/reset-admin-credentials.js --unlock
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

// Auto-switch to bundled Node 20 LTS if system Node is older (<20.9.0)
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 9)) {
  const localNode = path.join(__dirname, '..', 'runtime', 'node', 'bin', 'node');
  if (fs.existsSync(localNode)) {
    const runtimeBin = path.dirname(localNode);
    const result = spawnSync(localNode, [__filename, ...process.argv.slice(2)], {
      stdio: 'inherit',
      env: { ...process.env, PATH: `${runtimeBin}:${process.env.PATH || ''}` },
    });
    process.exit(result.status ?? 0);
  }
}

const crypto = require('crypto');
const Database = require('better-sqlite3');

const dbPath = process.env.DATABASE_PATH || path.resolve(__dirname, '..', 'sqlite.db');

function hashCredential(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plain).trim(), salt, 32, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 32 * 1024 * 1024,
  });
  return `scrypt:v1:${salt}:${derived.toString('hex')}`;
}

const args = process.argv.slice(2);
const isWizard = args.includes('--wizard');
const isUnlockOnly = args.includes('--unlock');

let customLoginId = 'nitin';
let customPassword = '';
let customPin = '';

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--login' && args[i + 1]) customLoginId = args[++i];
  if (args[i] === '--password' && args[i + 1]) customPassword = args[++i];
  if (args[i] === '--pin' && args[i + 1]) customPin = args[++i];
}

console.log('=================================================================');
console.log('       MEDSCRIPT OPD - ADMINISTRATIVE RECOVERY & RESET TOOL      ');
console.log('=================================================================');

try {
  const db = new Database(dbPath, { timeout: 5000 });
  const now = Date.now();

  // 1. Lift any active lockdown and clear rate limits
  db.prepare(`
    UPDATE clinic_settings 
    SET lockdown_active = 0, 
        lockdown_reason = NULL, 
        lockdown_triggered_at = NULL, 
        deception_mode_active = 0,
        session_revoked_before = NULL
    WHERE id = 1
  `).run();

  try {
    db.prepare('DELETE FROM rate_limits').run();
  } catch {}

  try {
    db.prepare('UPDATE quarantined_ips SET pardoned_at = ? WHERE pardoned_at IS NULL').run(now);
  } catch {}

  try {
    db.prepare(`
      UPDATE security_alerts 
      SET acknowledged_at = ?, acknowledged_by = 'Admin Credential Reset' 
      WHERE acknowledged_at IS NULL
    `).run(now);
  } catch {}

  // 2. Remove test persona accounts created by automated test runs
  try {
    db.prepare("DELETE FROM staff_users WHERE login_id LIKE 'test_%'").run();
  } catch {}

  if (isUnlockOnly) {
    console.log('✅ Access unlocked successfully.');
    console.log(' • Lockdowns lifted, rate limits cleared, quarantined IPs pardoned.');
    process.exit(0);
  }

  if (isWizard) {
    // Put admin user in setup pending state so web UI launches setup wizard
    db.prepare("UPDATE staff_users SET password_hash = 'DISABLED:SETUP_PENDING' WHERE role = 'admin_doctor'").run();
    console.log('✅ Browser Setup Wizard Enabled!');
    console.log(' • Refresh http://localhost:3000/login to set up your administrator credentials in your browser.');
    process.exit(0);
  }

  if (!customPassword || !customPin) {
    console.error('[ERROR] --password and --pin are required for credential reset.');
    process.exit(1);
  }
  if (customPassword.length < 12 || customPin.length < 8 || !/\d/.test(customPin) || !/[a-zA-Z]/.test(customPin)) {
    console.error('[ERROR] Password must be 12+ characters and PIN must be 8+ characters with letters and numbers.');
    process.exit(1);
  }

  // 3. Set operator-supplied credentials for admin_doctor
  const existingAdmin = db.prepare("SELECT id FROM staff_users WHERE role = 'admin_doctor' LIMIT 1").get();
  const passwordHash = hashCredential(customPassword);
  const pinHash = hashCredential(customPin);

  if (existingAdmin) {
    db.prepare(`
      UPDATE staff_users 
      SET login_id = ?, password_hash = ?, is_active = 1, password_updated_at = ?
      WHERE id = ?
    `).run(customLoginId, passwordHash, now, existingAdmin.id);
  } else {
    db.prepare(`
      INSERT INTO staff_users (login_id, password_hash, name, role, is_active, created_at, password_updated_at)
      VALUES (?, ?, 'Dr. Nitin Hiralal Sonare', 'admin_doctor', 1, ?, ?)
    `).run(customLoginId, passwordHash, now, now);
  }

  // 4. Update clinic settings Desk PIN
  db.prepare(`
    UPDATE clinic_settings 
    SET pin_hash = ?, security_enabled = 1, pin_updated_at = ?
    WHERE id = 1
  `).run(pinHash, Math.floor(now / 1000));

  // 5. Audit log
  try {
    db.prepare(`
      INSERT INTO audit_logs (timestamp, actor_role, action, details, status)
      VALUES (?, 'SYSTEM', 'ADMIN_CREDENTIALS_RESET', 'Administrator credentials and consultation desk PIN reset via CLI utility', 'SUCCESS')
    `).run(now);
  } catch {}

  console.log('✅ CREDENTIALS SUCCESSFULLY CONFIGURED:');
  console.log('');
  console.log(' 🩺 [Option 1: Staff Credential Login]');
  console.log(`    • Login ID / Username : ${customLoginId}`);
  console.log('    • Password            : <operator-supplied - not logged>');
  console.log('');
  console.log(' 🔢 [Option 2: Consultation Desk Quick PIN]');
  console.log('    • Desk PIN            : <operator-supplied - not logged>');
  console.log('');
  console.log(' • Consultation Desk URL  : http://localhost:3000');
  console.log('=================================================================');
  console.log('Open http://localhost:3000 in your browser and log in with either option above.');
} catch (err) {
  console.error('[ERROR] Failed to reset credentials:', err.message);
  process.exit(1);
}
