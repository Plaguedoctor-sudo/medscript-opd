import crypto from 'crypto';
import { authenticator } from 'otplib';

export const SESSION_DURATION_MS = 12 * 60 * 60 * 1000; // 12 hours

/**
 * Constant-time string comparison to defeat timing attacks (CWE-208)
 */
export function safeCompare(a: string | undefined | null, b: string | undefined | null): boolean {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Memory-hard password hashing using scrypt (N=16384, r=8, p=1)
 */
export async function hashCredentialScrypt(plainText: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  return new Promise((resolve, reject) => {
    crypto.scrypt(plainText.normalize('NFKC'), salt, 64, { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 }, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(`scrypt:v1:${salt}:${derivedKey.toString('hex')}`);
    });
  });
}

/**
 * Verifies password against stored scrypt hash in constant time
 */
export async function verifyCredentialScrypt(plainText: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 4 || parts[0] !== 'scrypt' || parts[1] !== 'v1') return false;
  const salt = parts[2];
  const expectedKey = Buffer.from(parts[3], 'hex');

  return new Promise((resolve) => {
    crypto.scrypt(plainText.normalize('NFKC'), salt, expectedKey.length, { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 }, (err, derivedKey) => {
      if (err) return resolve(false);
      resolve(derivedKey.length === expectedKey.length && crypto.timingSafeEqual(derivedKey, expectedKey));
    });
  });
}

/**
 * Validates password complexity and rejects dictionary/seasonal patterns
 */
export function validateCredentialPolicy(password: string, facilityKeywords: string[] = []): { valid: boolean; error?: string } {
  if (!password || password.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return { valid: false, error: 'Password must contain both letters and numbers.' };
  }

  // Reject seasonal dictionary patterns (e.g. Summer2024!, Fall2025#)
  if (/^(Spring|Summer|Fall|Autumn|Winter)\d{4}[!@#$%^&*]?$/i.test(password)) {
    return { valid: false, error: 'Password matches a prohibited seasonal spray pattern.' };
  }

  // Reject sequential characters
  if (/12345|abcdef|qwerty/i.test(password)) {
    return { valid: false, error: 'Password cannot contain sequential sequences (e.g. 12345, qwerty).' };
  }

  // Reject organization spray words
  const lower = password.toLowerCase();
  for (const word of facilityKeywords) {
    if (word && word.length >= 4 && lower.includes(word.toLowerCase())) {
      return { valid: false, error: `Password cannot contain the keyword "${word}".` };
    }
  }

  return { valid: true };
}

/**
 * Generates an RFC 6238 TOTP Multi-Factor Authentication Secret
 */
export function generateMfaSecret(): string {
  return authenticator.generateSecret();
}

/**
 * Verifies a 6-digit TOTP token against secret
 */
export function verifyMfaToken(token: string, secret: string): boolean {
  if (!token || !secret) return false;
  try {
    return authenticator.verify({ token: token.trim(), secret });
  } catch {
    return false;
  }
}

/**
 * Creates a signed cryptographic session token: userId.role.timestamp.signature
 */
export function createSessionToken(userId: number | string, role: string, secret: string): string {
  const timestamp = Date.now();
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`session:${userId}:${role}:${timestamp}`)
    .digest('hex');

  return `${userId}.${role}.${timestamp}.${signature}`;
}

/**
 * Verifies and parses a cryptographic session token in constant time
 */
export function parseSessionToken(token: string | undefined | null, secret: string): { valid: boolean; userId?: string; role?: string } {
  if (!token || typeof token !== 'string') return { valid: false };
  const parts = token.split('.');
  if (parts.length !== 4) return { valid: false };

  const [userId, role, timestampStr, signature] = parts;
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(`session:${userId}:${role}:${timestampStr}`)
    .digest('hex');

  if (!safeCompare(signature, expectedSignature)) {
    return { valid: false };
  }

  const timestamp = parseInt(timestampStr, 10);
  if (isNaN(timestamp)) return { valid: false };

  const age = Date.now() - timestamp;
  if (age < 0 || age > SESSION_DURATION_MS) return { valid: false };

  return { valid: true, userId, role };
}
