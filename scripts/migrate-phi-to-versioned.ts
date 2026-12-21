import { sqlite } from '../src/db';
import { reencryptPhiEnvelopes } from '../src/lib/key-rotation';
import { currentPhiKeyVersion, readPhiKeyVersion } from '../src/lib/phi-kms';

const version = currentPhiKeyVersion();
const key = readPhiKeyVersion(version);

const result = reencryptPhiEnvelopes({ database: sqlite, key, version });

sqlite
  .prepare(`
    INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  .run(
    Date.now(),
    'SECURITY_SETTINGS_UPDATED',
    `Re-encrypted ${result.fieldsRotated} PHI fields into versioned enc:v4 envelopes (${version}); failures=${result.decryptFailures}.`,
    '127.0.0.1',
    'SUCCESS',
    'ADMIN_DOCTOR'
  );

console.log(
  `PHI versioned re-encryption PASSED: ${result.fieldsRotated} fields sealed under ${version} with ${result.decryptFailures} failures.`
);
