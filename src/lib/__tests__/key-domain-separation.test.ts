import fs from 'fs';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { getSessionSecret } from '@/lib/auth';
import { clearPhiKeyCache } from '@/lib/crypto-storage';
import {
  getAuditIntegrityKey,
  getBackupArchiveKey,
  getClinicalSealKey,
  getDeviceIngestSecret,
  getEncryptionMasterKey,
  getMfaEnrollmentKey,
} from '@/lib/key-domains';

const MANAGED_VARS = [
  'SESSION_SECRET',
  'ENCRYPTION_MASTER_KEY',
  'CLINICAL_SEAL_KEY',
  'AUDIT_HMAC_KEY',
  'BACKUP_ENCRYPTION_KEY',
  'DEVICE_INGEST_SECRET',
  'MFA_ENROLLMENT_KEY',
  'MEDSCRIPT_PHI_KEY',
  'MEDSCRIPT_KMS_KEY',
];

const snapshots = new Map<string, string | undefined>(
  MANAGED_VARS.map((key) => [key, process.env[key]])
);

afterEach(() => {
  for (const key of MANAGED_VARS) {
    const prev = snapshots.get(key);
    if (prev === undefined) delete process.env[key];
    else process.env[key] = prev;
  }
  clearPhiKeyCache();
});

describe('Domain-Separated Cryptographic Key Material', () => {
  it('derives mutually distinct keys across all subsystems when only root secret exists', () => {
    delete process.env.CLINICAL_SEAL_KEY;
    delete process.env.AUDIT_HMAC_KEY;
    delete process.env.BACKUP_ENCRYPTION_KEY;
    delete process.env.DEVICE_INGEST_SECRET;
    delete process.env.MFA_ENROLLMENT_KEY;

    const keys = [
      getSessionSecret(),
      getEncryptionMasterKey(),
      getClinicalSealKey(),
      getAuditIntegrityKey(),
      getBackupArchiveKey(),
      getDeviceIngestSecret(),
      getMfaEnrollmentKey(),
    ];

    expect(new Set(keys).size).toBe(keys.length);
  });

  it('honors explicit ENCRYPTION_MASTER_KEY, CLINICAL_SEAL_KEY, and SESSION_SECRET independently', () => {
    process.env.SESSION_SECRET = 'explicit-session-secret-0123456789abcdef';
    process.env.ENCRYPTION_MASTER_KEY = 'explicit-encryption-key-fedcba9876543210';
    process.env.CLINICAL_SEAL_KEY = 'explicit-clinical-seal-0011223344556677';

    expect(getSessionSecret()).toBe('explicit-session-secret-0123456789abcdef');
    expect(getEncryptionMasterKey()).toBe('explicit-encryption-key-fedcba9876543210');
    expect(getClinicalSealKey()).toBe('explicit-clinical-seal-0011223344556677');
  });

  it('rejects reusing SESSION_SECRET as ENCRYPTION_MASTER_KEY or CLINICAL_SEAL_KEY', () => {
    process.env.SESSION_SECRET = 'shared-dangerous-secret-0123456789abcdef';
    process.env.ENCRYPTION_MASTER_KEY = 'shared-dangerous-secret-0123456789abcdef';
    process.env.CLINICAL_SEAL_KEY = 'shared-dangerous-secret-0123456789abcdef';

    expect(() => getEncryptionMasterKey()).toThrow('ENCRYPTION_MASTER_KEY_MUST_DIFFER_FROM_SESSION_SECRET');
    expect(() => getClinicalSealKey()).toThrow('CLINICAL_SEAL_KEY_MUST_DIFFER_FROM_SESSION_SECRET');
  });

  it('ensures clinical, backup, audit, and device modules no longer fall back to raw getSessionSecret', () => {
    const separatedModules = [
      'src/lib/military-crypto.ts',
      'src/lib/consent-security.ts',
      'src/lib/daybook-security.ts',
      'src/lib/requisition-security.ts',
      'src/lib/clinical/referral-letter.ts',
      'src/lib/clinical/diagnostics-crypto.ts',
      'src/lib/pharmacy/schedule-h1.ts',
      'src/lib/ot/surgical-checklist.ts',
      'src/lib/audit.ts',
      'src/lib/gdrive-backup.ts',
      'src/lib/mfa-enrollment.ts',
      'src/app/actions/certificate-actions.ts',
      'src/app/actions/ipd-discharge-actions.ts',
      'src/app/api/backup/download/route.ts',
      'src/app/api/devices/telemetry/route.ts',
      'src/app/ipd/device-actions.ts',
    ];

    for (const relPath of separatedModules) {
      const content = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
      expect(content, `${relPath} still calls getSessionSecret`).not.toContain('getSessionSecret');
    }
  });
});
