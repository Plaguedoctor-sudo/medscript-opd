/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD - Domain-Separated Cryptographic Key Material
 *
 * Prevents key confusion (CWE-321 / NIST SP 800-108) by giving each subsystem
 * an independent key domain (`ENCRYPTION_MASTER_KEY`, `CLINICAL_SEAL_KEY`,
 * `AUDIT_HMAC_KEY`, `BACKUP_ENCRYPTION_KEY`, `DEVICE_INGEST_SECRET`, `MFA_ENROLLMENT_KEY`)
 * rather than sharing raw `SESSION_SECRET` across unrelated security boundaries.
 */
import crypto from 'crypto';
import { getSessionSecret } from './auth';
import { readPhiKey } from './phi-kms';

const MIN_SECRET_LENGTH = 16;

function normalizeEnvSecret(name: string): string | null {
  const raw = process.env[name]?.trim();
  if (!raw || raw.length < MIN_SECRET_LENGTH) return null;
  return raw;
}

function assertDistinctFromSessionRoot(domainName: string, key: string): string {
  const explicitSession = normalizeEnvSecret('SESSION_SECRET') || normalizeEnvSecret('MEDSCRIPT_KMS_KEY');
  if (explicitSession && key === explicitSession) {
    throw new Error(`${domainName}_MUST_DIFFER_FROM_SESSION_SECRET`);
  }
  return key;
}

function deriveDomainHexKeyFromRoot(root: string, salt: string, info: string): string {
  if (!root || root.length < MIN_SECRET_LENGTH) {
    throw new Error('KEY_DOMAIN_ROOT_UNAVAILABLE');
  }
  const derived = crypto.hkdfSync(
    'sha256',
    Buffer.from(root, 'utf8'),
    Buffer.from(salt, 'utf8'),
    Buffer.from(info, 'utf8'),
    32
  );
  return Buffer.from(derived).toString('hex');
}

function deriveDomainHexKey(salt: string, info: string): string {
  return deriveDomainHexKeyFromRoot(getSessionSecret(), salt, info);
}

/**
 * Encryption key for PHI at rest (AES-256-GCM master secret / external KEK).
 */
export function getEncryptionMasterKey(): string {
  const key = readPhiKey();
  return assertDistinctFromSessionRoot('ENCRYPTION_MASTER_KEY', key);
}

/**
 * Dedicated HMAC key for medico-legal clinical seals (certificates, discharges,
 * lab reports, consents, daybook, requisitions, ECG/X-Ray, referrals, Schedule H1, OT checklists).
 */
export function getClinicalSealKey(): string {
  const explicit = normalizeEnvSecret('CLINICAL_SEAL_KEY');
  if (explicit) {
    return assertDistinctFromSessionRoot('CLINICAL_SEAL_KEY', explicit);
  }
  return deriveDomainHexKey(
    'medscript-clinical-seal-salt-v1',
    'medscript-opd:domain:clinical-seal:v1'
  );
}

/**
 * Dedicated HMAC key for the tamper-evident audit ledger chain.
 */
export function getAuditIntegrityKey(): string {
  const explicit = normalizeEnvSecret('AUDIT_HMAC_KEY');
  if (explicit) {
    return assertDistinctFromSessionRoot('AUDIT_HMAC_KEY', explicit);
  }
  return deriveDomainHexKey(
    'medscript-audit-hmac-salt-v1',
    'medscript-opd:domain:audit-integrity:v1'
  );
}

/**
 * Dedicated passphrase/key for encrypted backup archives (local export & GDrive).
 */
export function getBackupArchiveKey(): string {
  const explicitBackup = normalizeEnvSecret('BACKUP_ENCRYPTION_KEY');
  if (explicitBackup) {
    return assertDistinctFromSessionRoot('BACKUP_ENCRYPTION_KEY', explicitBackup);
  }
  const explicitMaster = normalizeEnvSecret('ENCRYPTION_MASTER_KEY');
  if (explicitMaster) {
    assertDistinctFromSessionRoot('ENCRYPTION_MASTER_KEY', explicitMaster);
    return deriveDomainHexKeyFromRoot(
      explicitMaster,
      'medscript-backup-archive-salt-v1',
      'medscript-opd:domain:backup-archive:v1'
    );
  }
  return deriveDomainHexKey(
    'medscript-backup-archive-salt-v1',
    'medscript-opd:domain:backup-archive:v1'
  );
}

/**
 * Dedicated global pre-shared secret for medical device telemetry ingestion.
 */
export function getDeviceIngestSecret(): string {
  const explicit = normalizeEnvSecret('DEVICE_INGEST_SECRET');
  if (explicit) {
    return assertDistinctFromSessionRoot('DEVICE_INGEST_SECRET', explicit);
  }
  return deriveDomainHexKey(
    'medscript-device-ingest-salt-v1',
    'medscript-opd:domain:device-ingest:v1'
  );
}

/**
 * Dedicated HMAC key for short-lived server-authoritative TOTP enrollment bindings.
 */
export function getMfaEnrollmentKey(): string {
  const explicit = normalizeEnvSecret('MFA_ENROLLMENT_KEY');
  if (explicit) {
    return assertDistinctFromSessionRoot('MFA_ENROLLMENT_KEY', explicit);
  }
  return deriveDomainHexKey(
    'medscript-mfa-enrollment-salt-v1',
    'medscript-opd:domain:mfa-enrollment:v1'
  );
}

/**
 * Dedicated encryption key for CCTV surveillance media segments.
 */
export function getCctvStorageKey(): string {
  const explicit = normalizeEnvSecret('CCTV_STORAGE_KEY');
  if (explicit) {
    return assertDistinctFromSessionRoot('CCTV_STORAGE_KEY', explicit);
  }
  return deriveDomainHexKey(
    'medscript-cctv-storage-salt-v1',
    'medscript-opd:domain:cctv-storage:v1'
  );
}
