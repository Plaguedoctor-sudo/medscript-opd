import { writeExternalKey, readExternalKey } from '../src/lib/external-kms';
import { sqlite } from '../src/db';

const existing = sqlite
  .prepare('SELECT session_secret FROM clinic_settings WHERE id = 1')
  .get() as { session_secret?: string | null } | undefined;

if (!existing?.session_secret || existing.session_secret.length < 16) {
  console.error('No existing master secret found in the database to migrate.');
  process.exit(1);
}

const key = existing.session_secret;
writeExternalKey(key);
const verified = readExternalKey();
if (verified !== key) {
  console.error('External key verification failed; database was not modified.');
  process.exit(1);
}

const migrate = sqlite.transaction(() => {
  sqlite.prepare('UPDATE clinic_settings SET session_secret = NULL WHERE id = 1').run();
  sqlite
    .prepare(`
      INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      Date.now(),
      'SECURITY_SETTINGS_UPDATED',
      'Security remediation step 27 migrated the master key to the external KMS device; the database no longer stores key material.',
      '127.0.0.1',
      'SUCCESS',
      'ADMIN_DOCTOR'
    );
});
migrate();

const after = sqlite
  .prepare('SELECT session_secret FROM clinic_settings WHERE id = 1')
  .get() as { session_secret?: string | null } | undefined;
if (after?.session_secret) {
  console.error('Database still contains a session secret.');
  process.exit(1);
}

console.log('External KMS migration PASSED');
console.log('Master key now resides on the external device; database key column is null.');
