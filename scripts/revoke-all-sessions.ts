import crypto from 'crypto';
import {
  createSessionToken,
  getSessionSecret,
  parseSessionToken,
  revokeAllSessions,
} from '../src/lib/auth';
import { sqlite } from '../src/db';

revokeAllSessions();

const row = sqlite
  .prepare('SELECT session_revoked_before FROM clinic_settings WHERE id = 1')
  .get() as { session_revoked_before?: number | null } | undefined;
const revokedBefore = row?.session_revoked_before;

if (!revokedBefore) {
  console.error('Session revocation horizon was not persisted.');
  process.exit(1);
}

sqlite
  .prepare(`
    INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  .run(
    Date.now(),
    'SECURITY_SETTINGS_UPDATED',
    `Security remediation step 13 revoked all sessions issued before ${revokedBefore}.`,
    '127.0.0.1',
    'SUCCESS',
    'ADMIN_DOCTOR'
  );

const staleTimestamp = revokedBefore - 1000;
const secret = getSessionSecret();
const staleSignature = crypto
  .createHmac('sha256', secret)
  .update(`session:${staleTimestamp}:doctor:0`)
  .digest('hex');
const staleToken = `${staleTimestamp}.doctor.0.${staleSignature}`;
const freshToken = createSessionToken('doctor');

const staleParsed = parseSessionToken(staleToken);
const freshParsed = parseSessionToken(freshToken);

console.log(`Revocation horizon: ${revokedBefore}`);
console.log(`Stale token rejected: ${!staleParsed.valid}`);
console.log(`Fresh token accepted: ${freshParsed.valid}`);
process.exit(staleParsed.valid || !freshParsed.valid ? 1 : 0);
