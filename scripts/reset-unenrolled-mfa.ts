/**
 * Safe recovery for a force-enabled, unenrolled 2FA configuration.
 *
 * Clears `mfa_enabled`, `mfa_secret` and `mfa_backup_codes` ONLY after an
 * authoritative doctor credential is verified against server-side scrypt
 * hashes. Either the consultation-desk PIN or the doctor's individual Login ID
 * password may be used. It never generates or installs a new secret —
 * enrollment must be completed in Settings → "Set Up Two-Factor (2FA)" where
 * a live TOTP code and re-authentication are verified by the server.
 *
 * Usage (choose one credential):
 *   DOCTOR_PIN='<desk pin>' npm run security:reset-mfa-enrollment
 *   DOCTOR_LOGIN_ID='<login id>' DOCTOR_PASSWORD='<password>' npm run security:reset-mfa-enrollment
 */
import { sqlite } from '../src/db';
import { verifyPinHash } from '../src/lib/auth';

const doctorPin = (process.env.DOCTOR_PIN || '').trim();
const loginId = (process.env.DOCTOR_LOGIN_ID || '').trim().toLowerCase();
const password = process.env.DOCTOR_PASSWORD || '';
const force = process.argv.includes('--force');

const settings = sqlite
  .prepare('SELECT pin_hash, mfa_enabled FROM clinic_settings WHERE id = 1')
  .get() as { pin_hash: string | null; mfa_enabled: number | null } | undefined;

if (!settings?.mfa_enabled) {
  console.log('MFA is not enabled. No changes required.');
  process.exit(0);
}

let verified = false;
let credentialUsed = '';
let actorId: number | undefined;

if (doctorPin && settings.pin_hash && verifyPinHash(doctorPin, settings.pin_hash)) {
  verified = true;
  credentialUsed = 'consultation-desk PIN';
} else if (loginId && password) {
  const user = sqlite
    .prepare(
      "SELECT id, role, password_hash, is_active FROM staff_users WHERE LOWER(login_id) = ?"
    )
    .get(loginId) as
    | { id: number; role: string; password_hash: string | null; is_active: number }
    | undefined;

  const isDoctor = user && ['doctor', 'admin_doctor'].includes(user.role.toLowerCase());
  if (isDoctor && Boolean(user.is_active) && user.password_hash && verifyPinHash(password, user.password_hash)) {
    verified = true;
    credentialUsed = `Login ID password for ${loginId}`;
    actorId = user.id;
  }
}

if (!verified) {
  console.error(
    '[ABORT] Doctor credential verification failed. No changes made.\n' +
      'Set DOCTOR_PIN, or set both DOCTOR_LOGIN_ID and DOCTOR_PASSWORD.'
  );
  process.exit(1);
}

// Refuse to downgrade a legitimately enrolled configuration by accident.
const lastEnable = sqlite
  .prepare("SELECT details FROM audit_logs WHERE action = 'MFA_ENABLED' ORDER BY timestamp DESC LIMIT 1")
  .get() as { details: string | null } | undefined;
const wasProgrammatic = /remediation step 20|programmatic|CLI/i.test(lastEnable?.details || '');
if (!wasProgrammatic && !force) {
  console.error(
    '[ABORT] The active MFA configuration does not appear to be an unenrolled programmatic one.\n' +
      'If you are certain it was never scanned into an authenticator app, re-run with --force.'
  );
  process.exit(1);
}

const now = Date.now();
sqlite.transaction(() => {
  sqlite
    .prepare(
      'UPDATE clinic_settings SET mfa_enabled = 0, mfa_secret = NULL, mfa_backup_codes = NULL WHERE id = 1'
    )
    .run();
  sqlite.prepare('DELETE FROM mfa_enrollments').run();
  sqlite
    .prepare(
      'INSERT INTO audit_logs (timestamp, actor_role, action, details, ip_address, status) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(
      now,
      'ADMIN_DOCTOR',
      'MFA_DISABLED',
      `Operator recovery: cleared an unenrolled/force-enabled TOTP configuration after verifying ${credentialUsed}${actorId ? ` (staff user ${actorId})` : ''}. Re-enrollment must use the in-app 2FA flow.`,
      'CLI',
      'WARNING'
    );
})();

console.log('Unenrolled 2FA configuration cleared. Sign in and enroll via Settings → Two-Factor (2FA).');
