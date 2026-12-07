import { decryptPhi, encryptPhiV4 } from '../src/lib/crypto-storage';
import { sqlite } from '../src/db';

const targets: Array<{ table: string; column: string }> = [
  { table: 'patients', column: 'phone' },
  { table: 'patients', column: 'abha_id' },
  { table: 'patients', column: 'abha_address' },
  { table: 'prescriptions', column: 'diagnosis' },
  { table: 'prescriptions', column: 'medications' },
  { table: 'prescriptions', column: 'advice' },
  { table: 'prescriptions', column: 'lab_tests' },
  { table: 'clinic_settings', column: 'gdrive_private_key' },
  { table: 'clinic_settings', column: 'gdrive_encryption_key' },
  { table: 'clinic_settings', column: 'whatsapp_cloud_token' },
  { table: 'clinic_settings', column: 'cloud_sync_api_key' },
  { table: 'doctor_signing_keys', column: 'encrypted_private_key' },
];

let migrated = 0;
const migrate = sqlite.transaction(() => {
  for (const { table, column } of targets) {
    const rows = sqlite
      .prepare(`SELECT id, ${column} AS value FROM ${table} WHERE ${column} LIKE 'enc:v1:%' OR ${column} LIKE 'enc:v2:%'`)
      .all() as Array<{ id: number; value: string }>;
    for (const row of rows) {
      const plaintext = decryptPhi(row.value);
      if (plaintext.startsWith('[Encrypted PHI - Decryption Failed]')) {
        throw new Error(`Failed to decrypt ${table}.${column} id=${row.id}`);
      }
      sqlite
        .prepare(`UPDATE ${table} SET ${column} = ? WHERE id = ?`)
        .run(encryptPhiV4(plaintext), row.id);
      migrated += 1;
    }
  }
  sqlite
    .prepare(`
      INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      Date.now(),
      'SECURITY_SETTINGS_UPDATED',
      `Security remediation step 30 wrapped ${migrated} PHI fields with unique per-record DEKs.`,
      '127.0.0.1',
      'SUCCESS',
      'ADMIN_DOCTOR'
    );
});
migrate();

let remaining = 0;
for (const { table, column } of targets) {
  const row = sqlite
    .prepare(`SELECT COUNT(*) AS c FROM ${table} WHERE ${column} LIKE 'enc:v1:%' OR ${column} LIKE 'enc:v2:%'`)
    .get() as { c: number };
  remaining += row.c;
}
if (remaining > 0) {
  console.error(`Per-record DEK migration incomplete: ${remaining} legacy envelopes remain.`);
  process.exit(1);
}

console.log(`Per-record DEK migration PASSED: ${migrated} fields wrapped.`);
