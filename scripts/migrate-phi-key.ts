import { readExternalKey } from '../src/lib/external-kms';
import { readPhiKey, writePhiKey, generatePhiKey } from '../src/lib/phi-kms';
import { decryptPhi, encryptPhiV2 } from '../src/lib/crypto-storage';
import { sqlite } from '../src/db';

const sessionKey = readExternalKey();
const oldKeys = (process.env.PHI_MIGRATION_OLD_KEYS || sessionKey)
  .split(',')
  .map((key) => key.trim())
  .filter(Boolean);
let newKey: string;
try {
  newKey = readPhiKey();
} catch {
  newKey = generatePhiKey();
  writePhiKey(newKey);
  process.env.MEDSCRIPT_PHI_KEY = newKey;
}
if (oldKeys.includes(newKey) || newKey === sessionKey) {
  newKey = generatePhiKey();
  writePhiKey(newKey);
  process.env.MEDSCRIPT_PHI_KEY = newKey;
}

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
      .prepare(`SELECT id, ${column} AS value FROM ${table} WHERE ${column} LIKE 'enc:%'`)
      .all() as Array<{ id: number; value: string }>;
    for (const row of rows) {
      let plaintext: string | null = null;
      for (const candidate of oldKeys) {
        const decrypted = decryptPhi(row.value, candidate);
        if (!decrypted.startsWith('[Encrypted PHI - Decryption Failed]')) {
          plaintext = decrypted;
          break;
        }
      }
      if (!plaintext) {
        throw new Error(`Failed to decrypt ${table}.${column} id=${row.id}`);
      }
      sqlite
        .prepare(`UPDATE ${table} SET ${column} = ? WHERE id = ?`)
        .run(encryptPhiV2(plaintext, newKey), row.id);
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
      `Security remediation step 28 re-encrypted ${migrated} PHI/credential fields under a separate external PHI key.`,
      '127.0.0.1',
      'SUCCESS',
      'ADMIN_DOCTOR'
    );
});
migrate();

for (const { table, column } of targets) {
  const rows = sqlite
    .prepare(`SELECT id, ${column} AS value FROM ${table} WHERE ${column} LIKE 'enc:%'`)
    .all() as Array<{ id: number; value: string }>;
  for (const row of rows) {
    const plaintext = decryptPhi(row.value);
    if (plaintext.startsWith('[Encrypted PHI - Decryption Failed]')) {
      console.error(`Post-migration decrypt failed for ${table}.${column} id=${row.id}`);
      process.exit(1);
    }
  }
}

console.log(`PHI key separation PASSED: ${migrated} fields re-encrypted.`);
console.log('PHI master key is stored on the external device, separate from the session master key.');
