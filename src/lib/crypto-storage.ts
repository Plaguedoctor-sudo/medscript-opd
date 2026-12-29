/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>
 * SPDX-License-Identifier: Apache-2.0
 * See LICENSE at project root for full terms.
 */
import crypto from 'crypto';
import {
  BASELINE_PHI_KEY_VERSION,
  currentPhiKeyVersion,
  readPhiKey,
  readPhiKeyVersion,
} from './phi-kms';
import { secureWipeBuffer } from './zeroize';

const cachedPhiKeys = new Map<string, string>();
const sensitiveBuffers = new Set<Buffer>();

function trackSensitive(buffer: Buffer): Buffer {
  sensitiveBuffers.add(buffer);
  return buffer;
}

function wipeSensitive(buffer: Buffer): void {
  secureWipeBuffer(buffer);
  sensitiveBuffers.delete(buffer);
}

export function zeroizePhiKeyMaterial(): number {
  let wiped = 0;
  for (const buffer of sensitiveBuffers) {
    secureWipeBuffer(buffer);
    wiped += 1;
  }
  sensitiveBuffers.clear();
  cachedPhiKeys.clear();
  return wiped;
}

process.once('exit', () => {
  zeroizePhiKeyMaterial();
});

export function clearPhiKeyCache(): void {
  cachedPhiKeys.clear();
}

let loggedDecryptFailure = false;

function effectivePhiKey(secret?: string, version: string = BASELINE_PHI_KEY_VERSION): string {
  if (secret) return secret;
  const cached = cachedPhiKeys.get(version);
  if (cached) return cached;
  const key = version === currentPhiKeyVersion() ? readPhiKey() : readPhiKeyVersion(version);
  cachedPhiKeys.set(version, key);
  return key;
}

/**
 * Derives a 256-bit (32-byte) key using SHA-256 (v1 legacy)
 */
function getDerivedKey(secret?: string): Buffer {
  return trackSensitive(crypto.createHash('sha256').update(effectivePhiKey(secret)).digest());
}

/**
 * Derives a domain-separated 256-bit key using RFC 5869 / NIST SP 800-108 HKDF-SHA256
 */
export function deriveKeyHkdf(
  secret?: string,
  salt: string | Buffer = 'medscript-phi-kdf-salt-v2',
  info: string = 'medscript-opd:phi-encryption:v2',
  keyLength: number = 32,
  version: string = BASELINE_PHI_KEY_VERSION
): Buffer {
  const effectiveSecret = effectivePhiKey(secret, version);
  const saltBuf = Buffer.isBuffer(salt) ? salt : Buffer.from(salt, 'utf8');
  const rawKey = crypto.hkdfSync('sha256', Buffer.from(effectiveSecret, 'utf8'), saltBuf, Buffer.from(info, 'utf8'), keyLength);
  return trackSensitive(Buffer.from(rawKey));
}

/**
 * Encrypts a string using AES-256-GCM (Authenticated Encryption - v1)
 * Produces format: `enc:v1:<hex-iv>:<hex-tag>:<hex-data>`
 */
export function encryptPhi(plainText: string | null | undefined, customSecret?: string): string {
  if (!plainText) return '';
  const key = getDerivedKey(customSecret);
  const iv = crypto.randomBytes(12); // Standard 96-bit IV for AES-GCM

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  wipeSensitive(key);
  return `enc:v1:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Encrypts a string using AES-256-GCM with RFC 5869 HKDF domain separation (v2 high-assurance)
 * Produces format: `enc:v2:<hex-salt>:<hex-iv>:<hex-tag>:<hex-data>`
 */
export function encryptPhiV2(plainText: string | null | undefined, customSecret?: string): string {
  if (process.env.PHI_PER_RECORD_DEK === 'true') return encryptPhiV4(plainText, customSecret);
  if (!plainText) return '';
  const salt = crypto.randomBytes(16);
  const key = deriveKeyHkdf(customSecret, salt, 'medscript-opd:phi-encryption:v2');
  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  wipeSensitive(key);
  return `enc:v2:${salt.toString('hex')}:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Encrypts with a unique per-record DEK wrapped by the external KEK (v3).
 * Format: enc:v3:<wrapIv>:<wrapTag>:<wrappedDek>:<dataIv>:<dataTag>:<ciphertext>
 */
export function encryptPhiV3(plainText: string | null | undefined, customSecret?: string): string {
  if (!plainText) return '';
  const dek = crypto.randomBytes(32);
  const wrapKey = deriveKeyHkdf(customSecret, 'medscript-phi-dek-wrap-v3', 'medscript-opd:phi-dek-wrap:v3');
  const wrapIv = crypto.randomBytes(12);
  const wrapCipher = crypto.createCipheriv('aes-256-gcm', wrapKey, wrapIv);
  const wrappedDek = Buffer.concat([wrapCipher.update(dek), wrapCipher.final()]);
  const wrapTag = wrapCipher.getAuthTag();

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  wipeSensitive(dek);
  wipeSensitive(wrapKey);
  return [
    'enc:v3',
    wrapIv.toString('hex'),
    wrapTag.toString('hex'),
    wrappedDek.toString('hex'),
    iv.toString('hex'),
    authTag.toString('hex'),
    encrypted.toString('hex'),
  ].join(':');
}

/**
 * Encrypts with a unique per-record DEK and records the KEK version in the envelope.
 * Format: enc:v4:<version>:<wrapIv>:<wrapTag>:<wrappedDek>:<dataIv>:<dataTag>:<ciphertext>
 */
export function encryptPhiV4(
  plainText: string | null | undefined,
  customSecret?: string,
  versionOverride?: string
): string {
  if (!plainText) return '';
  const version = versionOverride || currentPhiKeyVersion();
  if (!/^v[1-9]\d*$/.test(version)) throw new Error('INVALID_PHI_KEY_VERSION');
  const dek = crypto.randomBytes(32);
  const wrapKey = deriveKeyHkdf(
    customSecret,
    'medscript-phi-dek-wrap-v4',
    'medscript-opd:phi-dek-wrap:v4',
    32,
    version
  );
  const wrapIv = crypto.randomBytes(12);
  const wrapCipher = crypto.createCipheriv('aes-256-gcm', wrapKey, wrapIv);
  const wrappedDek = Buffer.concat([wrapCipher.update(dek), wrapCipher.final()]);
  const wrapTag = wrapCipher.getAuthTag();

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  wipeSensitive(dek);
  wipeSensitive(wrapKey);
  return [
    'enc:v4',
    version,
    wrapIv.toString('hex'),
    wrapTag.toString('hex'),
    wrappedDek.toString('hex'),
    iv.toString('hex'),
    authTag.toString('hex'),
    encrypted.toString('hex'),
  ].join(':');
}

/**
 * Decrypts an AES-256-GCM encrypted string (supporting v1, v2, v3 and versioned v4 envelopes),
 * verifying authentication tag integrity.
 */
export function decryptPhi(encryptedString: string | null | undefined, customSecret?: string): string {
  if (!encryptedString) return '';
  if (
    !encryptedString.startsWith('enc:v1:') &&
    !encryptedString.startsWith('enc:v2:') &&
    !encryptedString.startsWith('enc:v3:') &&
    !encryptedString.startsWith('enc:v4:')
  ) {
    // If not encrypted, return as-is (backward compatibility)
    return encryptedString;
  }

  try {
    if (encryptedString.startsWith('enc:v4:')) {
      const parts = encryptedString.split(':');
      if (parts.length !== 9) throw new Error('Malformed enc:v4 envelope');
      const version = parts[2];
      if (!/^v[1-9]\d*$/.test(version)) throw new Error('PHI envelope has an invalid key version');
      const wrapIv = Buffer.from(parts[3], 'hex');
      const wrapTag = Buffer.from(parts[4], 'hex');
      const wrappedDek = Buffer.from(parts[5], 'hex');
      const iv = Buffer.from(parts[6], 'hex');
      const authTag = Buffer.from(parts[7], 'hex');
      const encrypted = Buffer.from(parts[8], 'hex');
      const wrapKey = deriveKeyHkdf(
        customSecret,
        'medscript-phi-dek-wrap-v4',
        'medscript-opd:phi-dek-wrap:v4',
        32,
        version
      );
      const unwrapper = crypto.createDecipheriv('aes-256-gcm', wrapKey, wrapIv);
      unwrapper.setAuthTag(wrapTag);
      const dek = Buffer.concat([unwrapper.update(wrappedDek), unwrapper.final()]);
      const decipher = crypto.createDecipheriv('aes-256-gcm', dek, iv);
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
      wipeSensitive(dek);
      wipeSensitive(wrapKey);
      return decrypted;
    }

    if (encryptedString.startsWith('enc:v3:')) {
      const parts = encryptedString.split(':');
      if (parts.length !== 8) throw new Error('Malformed enc:v3 envelope');
      const wrapIv = Buffer.from(parts[2], 'hex');
      const wrapTag = Buffer.from(parts[3], 'hex');
      const wrappedDek = Buffer.from(parts[4], 'hex');
      const iv = Buffer.from(parts[5], 'hex');
      const authTag = Buffer.from(parts[6], 'hex');
      const encrypted = Buffer.from(parts[7], 'hex');
      const wrapKey = deriveKeyHkdf(customSecret, 'medscript-phi-dek-wrap-v3', 'medscript-opd:phi-dek-wrap:v3');
      const unwrapper = crypto.createDecipheriv('aes-256-gcm', wrapKey, wrapIv);
      unwrapper.setAuthTag(wrapTag);
      const dek = Buffer.concat([unwrapper.update(wrappedDek), unwrapper.final()]);
      const decipher = crypto.createDecipheriv('aes-256-gcm', dek, iv);
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
      wipeSensitive(dek);
      wipeSensitive(wrapKey);
      return decrypted;
    }

    // v2 HKDF format: enc:v2:<salt>:<iv>:<tag>:<ciphertext>
    if (encryptedString.startsWith('enc:v2:')) {
      const parts = encryptedString.split(':');
      if (parts.length !== 6) throw new Error('Malformed enc:v2 envelope');

      const salt = Buffer.from(parts[2], 'hex');
      const iv = Buffer.from(parts[3], 'hex');
      const authTag = Buffer.from(parts[4], 'hex');
      const encrypted = Buffer.from(parts[5], 'hex');
      const key = deriveKeyHkdf(customSecret, salt, 'medscript-opd:phi-encryption:v2');

      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(authTag);

      const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
      wipeSensitive(key);
      return decrypted.toString('utf8');
    }

    // v1 legacy format: enc:v1:<iv>:<tag>:<ciphertext>
    const parts = encryptedString.split(':');
    if (parts.length !== 5) throw new Error('Malformed enc:v1 envelope');

    const iv = Buffer.from(parts[2], 'hex');
    const authTag = Buffer.from(parts[3], 'hex');
    const encrypted = Buffer.from(parts[4], 'hex');
    const key = getDerivedKey(customSecret);

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    wipeSensitive(key);
    return decrypted.toString('utf8');
  } catch (err) {
    // Log once per process to avoid flooding console with stack traces when a
    // key mismatch affects many historical rows; strict callers still throw.
    if (!loggedDecryptFailure) {
      loggedDecryptFailure = true;
      console.error('Decryption failed or data was tampered with:', err);
    }
    return '[Encrypted PHI - Decryption Failed]';
  }
}

/**
 * Strict PHI/secret decryption that throws on malformed envelopes or AES-GCM authentication failure.
 * Use for secrets, MFA seeds, API tokens, and private keys where silent failure is unsafe.
 */
export function decryptPhiStrict(encryptedString: string | null | undefined, customSecret?: string): string {
  if (!encryptedString) return '';
  if (
    !encryptedString.startsWith('enc:v1:') &&
    !encryptedString.startsWith('enc:v2:') &&
    !encryptedString.startsWith('enc:v3:') &&
    !encryptedString.startsWith('enc:v4:')
  ) {
    return encryptedString;
  }

  const decrypted = decryptPhi(encryptedString, customSecret);
  if (decrypted === '[Encrypted PHI - Decryption Failed]') {
    throw new Error('PHI_DECRYPTION_OR_TAMPER_ERROR');
  }
  return decrypted;
}

/**
 * Validates password/PIN policy:
 * - Minimum length requirement (e.g. 4-12 characters)
 * - Character complexity requirement (digits, letters, symbols)
 * - Common weak patterns check (sequential or repeated characters)
 */
export function validateCredentialPolicy(
  pinOrPassword: string,
  options: {
    minLength?: number;
    requireComplexity?: boolean;
  } = {}
): { valid: boolean; reason?: string } {
  const clean = pinOrPassword.trim();
  const minLength = options.minLength || 4;

  if (clean.length < minLength) {
    return { valid: false, reason: `Passcode must be at least ${minLength} characters long.` };
  }

  if (clean.length > 32) {
    return { valid: false, reason: 'Passcode cannot exceed 32 characters.' };
  }

  // Check trivial sequences and keyboard walks
  if (/^(\d)\1+$/.test(clean) || /^([a-zA-Z])\1+$/.test(clean)) {
    return { valid: false, reason: 'Passcode cannot consist of identical repeated characters.' };
  }
  const trivialPatterns = [
    '1234', '12345', '123456', '12345678', '0123', '9876',
    'qwerty', 'qwertyuiop', 'asdfgh', 'asdfghjkl', 'zxcvbn',
  ];
  if (trivialPatterns.includes(clean.toLowerCase())) {
    return { valid: false, reason: 'Passcode cannot be a trivial sequential sequence or keyboard walk.' };
  }

  if (options.requireComplexity) {
    const hasNumber = /\d/.test(clean);
    const hasAlpha = /[a-zA-Z]/.test(clean);

    if (!hasNumber || !hasAlpha) {
      return {
        valid: false,
        reason: 'Complex credential requires a combination of letters and numbers.',
      };
    }

    // Mitigate Password Spraying: Ban seasonal and predictable year passwords (e.g. Summer2024!, Fall2019!)
    const seasonalRegex = /^(spring|summer|autumn|fall|winter)\d{2,4}[!@#$%^&*?]?$/i;
    if (seasonalRegex.test(clean)) {
      return {
        valid: false,
        reason: 'Passcode cannot use predictable seasonal or year templates (e.g., Fall2019!).',
      };
    }

    // Ban generic spray patterns and default factory passwords
    const commonSprayPatterns = [
      'password123',
      'admin123',
      'admin1234',
      'doctor123',
      'nurse123',
      'reception123',
      'lab123',
      'pharmacy123',
      'pharm123',
      'manager123',
      'welcome123',
      'clinic123',
      'clinic1234',
      'medscript123',
      'opd1234',
      'opd12345',
      'hospital123',
      'pass1234',
      '12345678',
    ];
    if (commonSprayPatterns.includes(clean.toLowerCase())) {
      return {
        valid: false,
        reason: 'Passcode cannot be a commonly sprayed default pattern or default demo password.',
      };
    }
  }

  return { valid: true };
}

/**
 * Encrypts a binary buffer using AES-256-GCM with memory-hard scrypt key derivation (NIST SP 800-38D / SP 800-132)
 * Output structure: [Salt 16B][IV 12B][Tag 16B][Ciphertext]
 */
export function encryptBufferAesGcm(buffer: Buffer, passphrase: string): Buffer {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(passphrase, salt, 32, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 32 * 1024 * 1024,
  });

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const tag = cipher.getAuthTag();

  return Buffer.concat([salt, iv, tag, ciphertext]);
}

/**
 * Decrypts an AES-256-GCM encrypted binary buffer, verifying cryptographic authentication tag integrity
 */
export function decryptBufferAesGcm(encryptedBuffer: Buffer, passphrase: string): Buffer {
  if (encryptedBuffer.length < 16 + 12 + 16) {
    throw new Error('Encrypted buffer is too short to contain valid header, salt, IV, and auth tag');
  }

  const salt = encryptedBuffer.subarray(0, 16);
  const iv = encryptedBuffer.subarray(16, 28);
  const tag = encryptedBuffer.subarray(28, 44);
  const ciphertext = encryptedBuffer.subarray(44);

  const key = crypto.scryptSync(passphrase, salt, 32, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 32 * 1024 * 1024,
  });

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}
