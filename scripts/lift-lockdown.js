#!/usr/bin/env node

/**
 * MedScript OPD - Emergency Security Lockdown & Alert Reset Tool
 *
 * Use this CLI utility to recover access if administrative locks,
 * autonomous containment, or security alert floods cannot be lifted via UI.
 */

const path = require('path');
const fs = require('fs');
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

const Database = require('better-sqlite3');

const dbPath = process.env.DATABASE_PATH || path.resolve(__dirname, '..', 'sqlite.db');

try {
  const db = new Database(dbPath, { timeout: 5000 });
  const now = Date.now();

  console.log('=================================================================');
  console.log('       MEDSCRIPT OPD - EMERGENCY LOCKDOWN & ALERT RECOVERY       ');
  console.log('=================================================================');

  // 1. Check current lockdown status
  const currentSettings = db.prepare('SELECT lockdown_active, lockdown_reason, deception_mode_active FROM clinic_settings WHERE id = 1').get();
  console.log('• Current Lockdown Status:', currentSettings?.lockdown_active ? 'ACTIVE' : 'INACTIVE');
  if (currentSettings?.lockdown_reason) {
    console.log('• Trigger Reason:         ', currentSettings.lockdown_reason);
  }

  // 2. Lift Lockdown, Deception, and Citadel flags in clinic_settings
  db.prepare(`
    UPDATE clinic_settings 
    SET lockdown_active = 0, 
        lockdown_reason = NULL, 
        lockdown_triggered_at = NULL, 
        deception_mode_active = 0,
        citadel_active = 0,
        citadel_reason = NULL
    WHERE id = 1
  `).run();

  // 3. Acknowledge all active security alerts
  const alertResult = db.prepare(`
    UPDATE security_alerts 
    SET acknowledged_at = ?, acknowledged_by = 'Emergency CLI Master Recovery' 
    WHERE acknowledged_at IS NULL
  `).run(now);

  // 4. Pardon quarantined loopback/local IPs
  const unquarantineResult = db.prepare(`
    UPDATE quarantined_ips 
    SET pardoned_at = ? 
    WHERE pardoned_at IS NULL
  `).run(now);

  // 5. Append audit log
  try {
    db.prepare(`
      INSERT INTO audit_logs (timestamp, actor_role, action, details, status)
      VALUES (?, 'SYSTEM', 'SECURITY_LOCKDOWN_LIFTED', 'Emergency lockdown and security alerts cleared via CLI recovery tool', 'SUCCESS')
    `).run(now);
  } catch {}

  console.log('');
  console.log('✅ RECOVERY ACTIONS COMPLETE:');
  console.log(' • Emergency Lockdown: DEACTIVATED');
  console.log(' • Deception Decoy Mode: DEACTIVATED');
  console.log(` • Security Alerts Acknowledged: ${alertResult.changes}`);
  console.log(` • Quarantined IPs Pardoned: ${unquarantineResult.changes}`);
  console.log('=================================================================');
  console.log('Normal clinical operations restored. Refresh your browser now.');
  console.log('');
  process.exit(0);
} catch (err) {
  console.error('[ERROR] Failed to execute recovery:', err.message);
  process.exit(1);
}
