import { readExternalKey } from '../src/lib/external-kms';
import {
  BASELINE_PHI_KEY_VERSION,
  currentPhiKeyVersion,
  readPhiKey,
  readPhiKeyVersion,
} from '../src/lib/phi-kms';
import {
  getAuditIntegrityKey,
  getBackupArchiveKey,
  getCctvStorageKey,
  getClinicalSealKey,
} from '../src/lib/key-domains';
import { sqlite } from '../src/db';
import { verifyAuditTriggers } from '../src/lib/schema-integrity';

const knownWeakKeys = new Set([
  '12345678901234567890123456789012',
  '00000000000000000000000000000000',
]);

function validate(label: string, key: string): void {
  const normalized = key.toLowerCase();
  if (
    key.length < 32 ||
    !/^[0-9a-fA-F]+$/.test(key) ||
    knownWeakKeys.has(normalized) ||
    /clinical-seal|legacy-salt|default-pin/.test(normalized)
  ) {
    console.error(`BOOT CHECK FAILED: ${label} is missing, too short, or a known weak value.`);
    process.exit(1);
  }
}

if (process.env.NODE_ENV === 'production' && process.env.PHI_PER_RECORD_DEK !== 'true') {
  console.error('BOOT CHECK FAILED: PHI_PER_RECORD_DEK=true is required in production.');
  process.exit(1);
}

if (process.env.NODE_ENV === 'production' && process.env.MEDSCRIPT_ALLOW_LOCALHOST_AUTO_ADMIN === 'true') {
  console.error('BOOT CHECK FAILED: MEDSCRIPT_ALLOW_LOCALHOST_AUTO_ADMIN=true is prohibited in production.');
  process.exit(1);
}

// File-backed software keys (security/local-kms.env) are a development convenience.
// Production appliances must use host-bound keys or an external KMS device; an explicit
// opt-in is required to acknowledge the degraded posture.
if (
  process.env.NODE_ENV === 'production' &&
  process.env.MEDSCRIPT_HOST_BOUND_KEYS !== 'true' &&
  process.env.MEDSCRIPT_ALLOW_FILE_KMS !== 'true' &&
  (process.env.MEDSCRIPT_KMS_KEY || process.env.MEDSCRIPT_PHI_KEY)
) {
  console.error(
    'BOOT CHECK FAILED: file-backed software KMS keys are prohibited in production. ' +
    'Provision host-bound keys (MEDSCRIPT_HOST_BOUND_KEYS=true) or an external KMS device, ' +
    'or explicitly acknowledge the degraded posture with MEDSCRIPT_ALLOW_FILE_KMS=true.'
  );
  process.exit(1);
}

const forbiddenSecrets = new Set([
  'secret', 'password', 'changeme', 'default', 'admin', 'test', 'letmein', 'medscript',
]);
const configuredSecrets: Record<string, string | undefined> = {
  SESSION_SECRET: process.env.SESSION_SECRET,
  ENCRYPTION_MASTER_KEY: process.env.ENCRYPTION_MASTER_KEY,
  CLINICAL_SEAL_KEY: process.env.CLINICAL_SEAL_KEY,
  AUDIT_HMAC_KEY: process.env.AUDIT_HMAC_KEY,
  BACKUP_ENCRYPTION_KEY: process.env.BACKUP_ENCRYPTION_KEY,
  DEVICE_INGEST_SECRET: process.env.DEVICE_INGEST_SECRET,
  INTERNAL_GATEWAY_SECRET: process.env.INTERNAL_GATEWAY_SECRET,
  PRESCRIPTION_SECRET: process.env.PRESCRIPTION_SECRET,
  MEDSCRIPT_LAN_CLUSTER_SECRET: process.env.MEDSCRIPT_LAN_CLUSTER_SECRET,
  MEDSCRIPT_MESH_SECRET: process.env.MEDSCRIPT_MESH_SECRET,
};
for (const [label, value] of Object.entries(configuredSecrets)) {
  if (!value) continue;
  const clean = value.trim();
  if (
    clean.length < 32 ||
    forbiddenSecrets.has(clean.toLowerCase()) ||
    /^(secret|password|changeme|default|admin|test|letmein)\d*!?$/i.test(clean)
  ) {
    console.error(`BOOT CHECK FAILED: ${label} is a default, predictable, or too-short secret.`);
    process.exit(1);
  }
}

const sessionKey = readExternalKey();
const phiKey = readPhiKey();
validate('session master key', sessionKey);
validate('PHI data encryption key', phiKey);

const keyVersion = currentPhiKeyVersion();
const baselineKey = readPhiKeyVersion(BASELINE_PHI_KEY_VERSION);
validate('baseline PHI key (v1)', baselineKey);
if (keyVersion !== BASELINE_PHI_KEY_VERSION && baselineKey === phiKey) {
  console.error('BOOT CHECK FAILED: a rotated PHI key version requires a distinct baseline v1 key for legacy envelopes.');
  process.exit(1);
}

if (sessionKey === phiKey) {
  console.error('BOOT CHECK FAILED: PHI key must differ from the session master key.');
  process.exit(1);
}

const explicitClinicalSeal = process.env.CLINICAL_SEAL_KEY?.trim();
if (explicitClinicalSeal && explicitClinicalSeal === sessionKey) {
  console.error('BOOT CHECK FAILED: CLINICAL_SEAL_KEY must differ from the session master key.');
  process.exit(1);
}

const domainKeys = [
  sessionKey,
  phiKey,
  getClinicalSealKey(),
  getAuditIntegrityKey(),
  getBackupArchiveKey(),
  getCctvStorageKey(),
];
if (new Set(domainKeys).size !== domainKeys.length) {
  console.error('BOOT CHECK FAILED: key domains must be mutually distinct.');
  process.exit(1);
}

const row = sqlite
  .prepare('SELECT session_secret FROM clinic_settings WHERE id = 1')
  .get() as { session_secret?: string | null } | undefined;
if (row?.session_secret) {
  console.error('BOOT CHECK FAILED: master secret must not be stored in the database.');
  process.exit(1);
}

const triggerCheck = verifyAuditTriggers(sqlite);
if (!triggerCheck.valid) {
  console.error(`BOOT CHECK FAILED: audit immutability triggers invalid (${triggerCheck.issues.join(', ')}).`);
  process.exit(1);
}

console.log('BOOT SECURITY CHECK PASSED');
console.log('External session and PHI keys are present and distinct; database stores no master key.');
