import { sqlite } from '../src/db';
import { isRotationDue, nextKeyVersion, rotatePhiKeyEnvelopes } from '../src/lib/key-rotation';
import { currentPhiKeyVersion, readPhiKeyVersion } from '../src/lib/phi-kms';

const incident = process.argv.includes('--incident');
const checkOnly = process.argv.includes('--check');
const intervalDays = Number(process.env.PHI_KEY_ROTATION_DAYS || 90);

const fromVersion = currentPhiKeyVersion();
const toVersion = nextKeyVersion(fromVersion);

const lastRotation = sqlite
  .prepare("SELECT timestamp FROM audit_logs WHERE action = 'PHI_KEY_ROTATED' ORDER BY timestamp DESC LIMIT 1")
  .get() as { timestamp?: number } | undefined;
const lastRotatedAt = lastRotation?.timestamp ? Number(lastRotation.timestamp) : null;
const due = isRotationDue(lastRotatedAt, Date.now(), intervalDays);

if (checkOnly) {
  console.log(due || incident ? 'PHI KEY ROTATION DUE' : 'PHI KEY ROTATION NOT DUE');
  process.exit(due || incident ? 0 : 1);
}

if (!due && !incident) {
  console.log(`PHI key rotation not due (interval ${intervalDays} days). Use --incident to force.`);
  process.exit(0);
}

const oldKey = readPhiKeyVersion(fromVersion);
const newKey = process.env.MEDSCRIPT_PHI_KEY_NEXT?.trim() || '';
if (!/^[0-9a-fA-F]{32,}$/.test(newKey)) {
  console.error('ROTATION BLOCKED: MEDSCRIPT_PHI_KEY_NEXT must be a new 32+ byte hex key.');
  process.exit(1);
}

const result = rotatePhiKeyEnvelopes({
  database: sqlite,
  oldKey,
  newKey,
  fromVersion,
  toVersion,
});

sqlite
  .prepare(`
    INSERT INTO audit_logs (timestamp, action, details, ip_address, status, actor_role)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  .run(
    Date.now(),
    'PHI_KEY_ROTATED',
    `PHI KEK rotated ${fromVersion} -> ${toVersion}; ${result.fieldsRotated} envelopes rewrapped; incident=${incident}.`,
    '127.0.0.1',
    'SUCCESS',
    'ADMIN_DOCTOR'
  );

console.log(
  `PHI key rotation PASSED: ${result.fieldsRotated} fields rewrapped ${fromVersion} -> ${toVersion} with ${result.decryptFailures} failures.`
);
console.log(
  `Deploy new key material: MEDSCRIPT_PHI_KEY_VERSION=${toVersion}, MEDSCRIPT_PHI_KEY=<new key>, MEDSCRIPT_PHI_KEY_${fromVersion.toUpperCase()}=<old key>.`
);
