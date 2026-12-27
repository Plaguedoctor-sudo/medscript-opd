/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD (Apache-2.0).
 * Asymmetric Doctor Public Key Infrastructure (PKI) & Statutory Digital Signature Engine.
 * Conforms to:
 * - India Information Technology Act 2000 (Section 3: Digital Signature Standards)
 * - Bhartiya Sakshya Adhiniyam (BSA) 2023 / Section 65B Electronic Records Admissibility
 * - NIST SP 800-57 / FIPS 186-5 (Digital Signature Standard - ECDSA Curve P-256 / secp256r1)
 * Eliminates symmetric HMAC non-repudiation deficiencies by binding clinical documents
 * (Prescriptions, Medical Certificates, Discharge Summaries) to individual Doctor Asymmetric Keypairs.
 */

import crypto from 'crypto';
import { sqlite } from '@/db';

import { decryptPhiStrict } from '@/lib/crypto-storage';
import {
  readDoctorPrivateKey,
  writeDoctorPrivateKey,
} from '@/lib/doctor-key-store';
import { logAuditEvent } from '@/lib/audit';

// Ensure doctor_signing_keys storage table exists
try {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS doctor_signing_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_user_id INTEGER NOT NULL UNIQUE,
      doctor_reg_no TEXT NOT NULL,
      public_key_pem TEXT NOT NULL,
      encrypted_private_key TEXT NOT NULL,
      key_algorithm TEXT NOT NULL DEFAULT 'ECDSA-P256',
      fingerprint_sha256 TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_doc_keys_user ON doctor_signing_keys(doctor_user_id);
    CREATE INDEX IF NOT EXISTS idx_doc_keys_reg ON doctor_signing_keys(doctor_reg_no);
    CREATE INDEX IF NOT EXISTS idx_doc_keys_fp ON doctor_signing_keys(fingerprint_sha256);
  `);
} catch {}

export interface DoctorKeyPair {
  publicKeyPem: string;
  privateKeyPem: string;
  fingerprintSha256: string;
  algorithm: 'ECDSA-P256';
}

/**
 * Generates a NIST P-256 (secp256r1) ECDSA asymmetric keypair for an individual Doctor.
 */
export function generateDoctorKeyPair(): DoctorKeyPair {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'prime256v1', // NIST P-256 / secp256r1
    publicKeyEncoding: {
      type: 'spki',
      format: 'pem',
    },
    privateKeyEncoding: {
      type: 'pkcs8',
      format: 'pem',
    },
  });

  const fingerprintSha256 = crypto
    .createHash('sha256')
    .update(publicKey)
    .digest('hex')
    .slice(0, 16);

  return {
    publicKeyPem: publicKey,
    privateKeyPem: privateKey,
    fingerprintSha256,
    algorithm: 'ECDSA-P256',
  };
}

/**
 * Provisions or retrieves the encrypted asymmetric keypair for an authorized Doctor.
 */
function fingerprintOfPublicKey(publicKeyPem: string): string {
  return crypto
    .createHash('sha256')
    .update(publicKeyPem)
    .digest('hex')
    .slice(0, 16);
}

export function getOrCreateDoctorSigningKeys(
  doctorUserId: number,
  doctorRegNo: string = 'MCI-DEFAULT'
): { publicKeyPem: string; privateKeyPem: string; fingerprintSha256: string } {
  const existing = sqlite
    .prepare('SELECT public_key_pem, encrypted_private_key, fingerprint_sha256 FROM doctor_signing_keys WHERE doctor_user_id = ?')
    .get(doctorUserId) as { public_key_pem: string; encrypted_private_key: string; fingerprint_sha256: string } | undefined;
  const externalPrivate = readDoctorPrivateKey(doctorUserId);

  if (existing && externalPrivate) {
    const derivedPublic = crypto
      .createPublicKey(externalPrivate)
      .export({ type: 'spki', format: 'pem' })
      .toString();
    if (
      fingerprintOfPublicKey(derivedPublic) !== existing.fingerprint_sha256 ||
      derivedPublic !== existing.public_key_pem
    ) {
      throw new Error('DOCTOR_KEY_STORE_MISMATCH');
    }
    if (existing.encrypted_private_key) {
      sqlite
        .prepare('UPDATE doctor_signing_keys SET encrypted_private_key = ? WHERE doctor_user_id = ?')
        .run('', doctorUserId);
    }
    return {
      publicKeyPem: existing.public_key_pem,
      privateKeyPem: externalPrivate,
      fingerprintSha256: existing.fingerprint_sha256,
    };
  }

  if (existing && !externalPrivate) {
    // Fail closed: an existing key record without a recoverable private key must
    // never be silently replaced — that would invalidate every prior clinical seal.
    let legacyPrivate: string | null = null;
    if (existing.encrypted_private_key) {
      try {
        legacyPrivate = decryptPhiStrict(existing.encrypted_private_key);
      } catch {
        legacyPrivate = null;
      }
    }
    if (legacyPrivate && legacyPrivate.startsWith('-----BEGIN PRIVATE KEY-----')) {
      const derivedPublic = crypto
        .createPublicKey(legacyPrivate)
        .export({ type: 'spki', format: 'pem' })
        .toString();
      if (fingerprintOfPublicKey(derivedPublic) !== existing.fingerprint_sha256) {
        throw new Error('DOCTOR_KEY_STORE_MISMATCH');
      }
      writeDoctorPrivateKey(doctorUserId, legacyPrivate);
      sqlite
        .prepare('UPDATE doctor_signing_keys SET encrypted_private_key = ? WHERE doctor_user_id = ?')
        .run('', doctorUserId);
      return {
        publicKeyPem: existing.public_key_pem,
        privateKeyPem: legacyPrivate,
        fingerprintSha256: existing.fingerprint_sha256,
      };
    }
    logAuditEvent({
      action: 'SECURITY_SETTINGS_UPDATED',
      actorRole: 'SYSTEM',
      details: `Refused to regenerate missing doctor signing key for user=${doctorUserId}; clinical sealing halted`,
      status: 'FAILURE',
    });
    throw new Error('DOCTOR_KEY_STORE_MISMATCH');
  }

  const newPair = generateDoctorKeyPair();
  writeDoctorPrivateKey(doctorUserId, newPair.privateKeyPem);

  sqlite
    .prepare(`
      INSERT INTO doctor_signing_keys (
        doctor_user_id, doctor_reg_no, public_key_pem, encrypted_private_key,
        key_algorithm, fingerprint_sha256, created_at
      ) VALUES (?, ?, ?, ?, 'ECDSA-P256', ?, ?)
      ON CONFLICT(doctor_user_id) DO UPDATE SET
        public_key_pem = excluded.public_key_pem,
        encrypted_private_key = excluded.encrypted_private_key,
        fingerprint_sha256 = excluded.fingerprint_sha256,
        created_at = excluded.created_at
    `)
    .run(
      doctorUserId,
      doctorRegNo,
      newPair.publicKeyPem,
      '',
      newPair.fingerprintSha256,
      Date.now()
    );

  logAuditEvent({
    action: 'SECURITY_SETTINGS_UPDATED',
    actorRole: 'SYSTEM',
    details: `Provisioned NIST P-256 ECDSA digital signing key for Doctor user=${doctorUserId} (FP: ${newPair.fingerprintSha256}) in external key store`,
    status: 'SUCCESS',
  });

  return {
    publicKeyPem: newPair.publicKeyPem,
    privateKeyPem: newPair.privateKeyPem,
    fingerprintSha256: newPair.fingerprintSha256,
  };
}

/**
 * Signs a canonical document string using the Doctor's ECDSA P-256 private key.
 * Produces a cryptographically verifiable DER signature.
 */
export function signDocumentAsymmetric(canonicalPayload: string, privateKeyPem: string): string {
  const sign = crypto.createSign('SHA256');
  sign.update(canonicalPayload);
  sign.end();
  return sign.sign(privateKeyPem, 'hex');
}

/**
 * Verifies an asymmetric ECDSA P-256 signature against the canonical document payload.
 */
export function verifyDocumentAsymmetric(
  canonicalPayload: string,
  signatureHex: string,
  publicKeyPem: string
): boolean {
  try {
    const verify = crypto.createVerify('SHA256');
    verify.update(canonicalPayload);
    verify.end();
    return verify.verify(publicKeyPem, signatureHex, 'hex');
  } catch {
    return false;
  }
}

/**
 * Generates an authoritative asymmetric digital seal. Symmetric HMAC-only seals are
 * never issued for clinical documents because they cannot provide non-repudiation.
 * Format: `ecdsa:v3:<doctorUserId>:<fingerprint>:<signatureHex>`
 * Legacy `ecdsa:v1`/`ecdsa:v2` seals remain verifiable without identity binding.
 */
export function generateAuthoritativeClinicalSeal(
  canonicalPayload: string,
  doctorUserId?: number,
  doctorRegNo?: string
): { seal: string; algorithm: 'ECDSA-P256-SHA256'; fingerprint?: string } {
  if (!doctorUserId || doctorUserId <= 0) {
    throw new Error('DOCTOR_SIGNING_KEY_REQUIRED');
  }
  const keys = getOrCreateDoctorSigningKeys(doctorUserId, doctorRegNo);
  const boundPayload = [
    canonicalPayload,
    `DOCUSER:${doctorUserId}`,
    `DOCREG:${doctorRegNo || ''}`,
    `DOCFP:${keys.fingerprintSha256}`,
  ].join('||');
  const ecdsaSignature = signDocumentAsymmetric(boundPayload, keys.privateKeyPem);
  return {
    seal: `ecdsa:v3:${doctorUserId}:${keys.fingerprintSha256}:${ecdsaSignature}`,
    algorithm: 'ECDSA-P256-SHA256',
    fingerprint: keys.fingerprintSha256,
  };
}

/**
 * Verifies clinical seals using the doctor's ECDSA P-256 public key only.
 * HMAC-only seals are rejected; no symmetric fallback is accepted for legal documents.
 */
export function verifyAuthoritativeClinicalSeal(
  canonicalPayload: string,
  seal?: string | null,
  doctorPublicKeyPem?: string | null,
  expectedDoctorUserId?: number | null
): { valid: boolean; isAsymmetric: boolean; algorithm: string; error?: string } {
  if (!seal || typeof seal !== 'string') {
    return { valid: false, isAsymmetric: false, algorithm: 'NONE', error: 'Missing digital seal' };
  }

  if (seal.startsWith('ecdsa:v3:')) {
    const parts = seal.split(':');
    if (parts.length === 5) {
      const [, , embeddedUserId, fingerprint, signatureHex] = parts;
      const userId = Number(embeddedUserId);
      if (
        !Number.isSafeInteger(userId) ||
        userId <= 0 ||
        (expectedDoctorUserId != null && userId !== expectedDoctorUserId)
      ) {
        return {
          valid: false,
          isAsymmetric: true,
          algorithm: 'ECDSA-P256-SHA256',
          error: 'Doctor identity binding mismatch',
        };
      }
      const keyRow = sqlite
        .prepare('SELECT doctor_reg_no FROM doctor_signing_keys WHERE doctor_user_id = ? AND fingerprint_sha256 = ?')
        .get(userId, fingerprint) as { doctor_reg_no: string } | undefined;
      if (!keyRow) {
        return {
          valid: false,
          isAsymmetric: true,
          algorithm: 'ECDSA-P256-SHA256',
          error: 'Doctor signing key fingerprint is not registered',
        };
      }
      const boundPayload = [
        canonicalPayload,
        `DOCUSER:${userId}`,
        `DOCREG:${keyRow.doctor_reg_no || ''}`,
        `DOCFP:${fingerprint}`,
      ].join('||');
      if (doctorPublicKeyPem) {
        if (
          fingerprintOfPublicKey(doctorPublicKeyPem) === fingerprint &&
          verifyDocumentAsymmetric(boundPayload, signatureHex, doctorPublicKeyPem)
        ) {
          return { valid: true, isAsymmetric: true, algorithm: 'ECDSA-P256-SHA256' };
        }
        return {
          valid: false,
          isAsymmetric: true,
          algorithm: 'ECDSA-P256-SHA256',
          error: 'Provided public key does not match seal fingerprint or signature',
        };
      }
      const registered = sqlite
        .prepare('SELECT public_key_pem FROM doctor_signing_keys WHERE doctor_user_id = ? AND fingerprint_sha256 = ?')
        .get(userId, fingerprint) as { public_key_pem: string } | undefined;
      if (registered?.public_key_pem && verifyDocumentAsymmetric(boundPayload, signatureHex, registered.public_key_pem)) {
        return { valid: true, isAsymmetric: true, algorithm: 'ECDSA-P256-SHA256' };
      }
    }
    return {
      valid: false,
      isAsymmetric: true,
      algorithm: 'ECDSA-P256-SHA256',
      error: 'Asymmetric signature verification failed',
    };
  }

  if (seal.startsWith('ecdsa:v1:') || seal.startsWith('ecdsa:v2:')) {
    if (expectedDoctorUserId != null) {
      return {
        valid: false,
        isAsymmetric: true,
        algorithm: 'ECDSA-P256-SHA256',
        error: 'Legacy seal is not bound to a doctor identity',
      };
    }
    const parts = seal.split(':');
    const expectedParts = seal.startsWith('ecdsa:v1:') ? 5 : 4;
    if (parts.length === expectedParts) {
      const fingerprint = parts[2];
      const signatureHex = parts[3];

      if (doctorPublicKeyPem) {
        if (
          fingerprintOfPublicKey(doctorPublicKeyPem) === fingerprint &&
          verifyDocumentAsymmetric(canonicalPayload, signatureHex, doctorPublicKeyPem)
        ) {
          return { valid: true, isAsymmetric: true, algorithm: 'ECDSA-P256-SHA256' };
        }
        return {
          valid: false,
          isAsymmetric: true,
          algorithm: 'ECDSA-P256-SHA256',
          error: 'Provided public key does not match seal fingerprint or signature',
        };
      }

      const keyRow = sqlite
        .prepare('SELECT public_key_pem FROM doctor_signing_keys WHERE fingerprint_sha256 = ?')
        .get(fingerprint) as { public_key_pem: string } | undefined;

      if (keyRow?.public_key_pem && verifyDocumentAsymmetric(canonicalPayload, signatureHex, keyRow.public_key_pem)) {
        return { valid: true, isAsymmetric: true, algorithm: 'ECDSA-P256-SHA256' };
      }
    }
    return {
      valid: false,
      isAsymmetric: true,
      algorithm: 'ECDSA-P256-SHA256',
      error: 'Asymmetric signature verification failed',
    };
  }

  return {
    valid: false,
    isAsymmetric: false,
    algorithm: 'NONE',
    error: 'HMAC-only clinical seals are not accepted for legal documents',
  };
}
