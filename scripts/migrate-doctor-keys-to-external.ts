import { sqlite } from '../src/db';
import { decryptPhi } from '../src/lib/crypto-storage';
import { writeDoctorPrivateKey } from '../src/lib/doctor-key-store';

const rows = sqlite
  .prepare('SELECT doctor_user_id, encrypted_private_key FROM doctor_signing_keys WHERE encrypted_private_key != ?')
  .all('') as Array<{ doctor_user_id: number; encrypted_private_key: string }>;

let migrated = 0;
const migrate = sqlite.transaction(() => {
  for (const row of rows) {
    const privateKey = decryptPhi(row.encrypted_private_key);
    if (!privateKey.startsWith('-----BEGIN PRIVATE KEY-----')) {
      throw new Error(`Failed to migrate doctor key for user ${row.doctor_user_id}`);
    }
    writeDoctorPrivateKey(row.doctor_user_id, privateKey);
    sqlite
      .prepare('UPDATE doctor_signing_keys SET encrypted_private_key = ? WHERE doctor_user_id = ?')
      .run('', row.doctor_user_id);
    migrated += 1;
  }
  sqlite
    .prepare(`
      INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      Date.now(),
      'SECURITY_SETTINGS_UPDATED',
      `Migrated ${migrated} doctor private keys from SQLite into the external key store.`,
      '127.0.0.1',
      'SUCCESS',
      'ADMIN_DOCTOR'
    );
});
migrate.immediate();

const remaining = sqlite
  .prepare("SELECT COUNT(*) AS c FROM doctor_signing_keys WHERE encrypted_private_key != ''")
  .get() as { c: number };
if (remaining.c > 0) {
  console.error(`Doctor key migration incomplete: ${remaining.c} decryptable keys remain in SQLite.`);
  process.exit(1);
}

console.log(`Doctor key migration PASSED: ${migrated} keys moved to external custody.`);
