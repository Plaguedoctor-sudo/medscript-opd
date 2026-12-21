import { sqlite } from '../src/db';
import { currentPhiKeyVersion, readPhiKeyVersion } from '../src/lib/phi-kms';
import { countPlaintextPhi, encryptPlaintextPhi } from '../src/lib/phi-column-encryption';

const apply = process.argv.includes('--apply');
const before = countPlaintextPhi(sqlite);
console.log(`Plaintext PHI fields detected: ${before}`);

if (!apply) {
  console.log('Dry run. Pass --apply to encrypt remaining PHI columns.');
  process.exit(before === 0 ? 0 : 1);
}

const version = currentPhiKeyVersion();
const key = readPhiKeyVersion(version);
const results = encryptPlaintextPhi(sqlite, key, version);
const encrypted = results.reduce((sum, result) => sum + result.encrypted, 0);
const remaining = countPlaintextPhi(sqlite);

sqlite
  .prepare(`
    INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  .run(
    Date.now(),
    'SECURITY_SETTINGS_UPDATED',
    `Encrypted ${encrypted} remaining PHI fields under ${version}; ${remaining} plaintext fields remain.`,
    '127.0.0.1',
    'SUCCESS',
    'ADMIN_DOCTOR'
  );

console.log(`PHI column encryption PASSED: ${encrypted} fields sealed, ${remaining} plaintext remain.`);
if (remaining > 0) process.exit(1);
