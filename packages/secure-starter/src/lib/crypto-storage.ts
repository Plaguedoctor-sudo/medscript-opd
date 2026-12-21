import crypto from 'crypto';
import fs from 'fs';

/**
 * Encrypts string using AES-256-GCM with scrypt key derivation (AEAD)
 * Output Format: v1:<salt_hex>:<iv_hex>:<tag_hex>:<cipher_hex>
 */
export function encryptDataAesGcm(plainText: string, secretKey: string): string {
  const iv = crypto.randomBytes(12); // 96-bit IV recommended for GCM
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(secretKey, salt, 32);

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag(); // 128-bit authentication tag

  return `v1:${salt.toString('hex')}:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypts string using AES-256-GCM and verifies authenticity
 */
export function decryptDataAesGcm(payload: string, secretKey: string): string {
  const parts = payload.split(':');
  if (parts.length !== 5 || parts[0] !== 'v1') {
    throw new Error('Malformed or unsupported encryption payload envelope.');
  }

  const salt = Buffer.from(parts[1], 'hex');
  const iv = Buffer.from(parts[2], 'hex');
  const tag = Buffer.from(parts[3], 'hex');
  const cipherText = Buffer.from(parts[4], 'hex');

  const key = crypto.scryptSync(secretKey, salt, 32);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);

  try {
    const decrypted = Buffer.concat([decipher.update(cipherText), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    throw new Error('Decryption failed: Authentication tag verification failure (data tampered or incorrect key).');
  }
}

/**
 * Encrypts binary Buffer using AES-256-GCM
 */
export function encryptBufferAesGcm(buffer: Buffer, secretKey: string): Buffer {
  const iv = crypto.randomBytes(12);
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(secretKey, salt, 32);

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const tag = cipher.getAuthTag();

  // 1-byte version (1) + 16-byte salt + 12-byte IV + 16-byte tag + cipher
  return Buffer.concat([Buffer.from([0x01]), salt, iv, tag, encrypted]);
}

/**
 * NIST SP 800-88 Compliant Media Zeroization:
 * Overwrites file with cryptographically secure random bytes prior to unlinking.
 */
export function shredAndUnlinkFile(filePath: string): void {
  try {
    if (fs.existsSync(filePath)) {
      const stats = fs.statSync(filePath);
      if (stats.size > 0) {
        fs.writeFileSync(filePath, crypto.randomBytes(stats.size));
      }
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.error(`[SECURE-ZEROIZE] Failed to shred file ${filePath}:`, err);
  }
}
