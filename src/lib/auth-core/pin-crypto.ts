import crypto from 'crypto';
import { sqlite } from '@/db';
import { readExternalKey } from '../external-kms';

export const ROLE_PIN_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface RolePinStatus {
  isActive: boolean;
  lastLoginAt: number | null;
  expiresAt: number | null;
  hoursRemaining: number;
}

let cachedSessionSecret: string | null = null;

/**
 * Retrieves the cryptographic master secret from an external root of trust.
 */
export function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
    return process.env.SESSION_SECRET.trim();
  }
  if (cachedSessionSecret) {
    return cachedSessionSecret;
  }

  const externalKey = readExternalKey();
  cachedSessionSecret = externalKey;
  return externalKey;
}

/**
 * Constant-time string comparison (SHA-256 prehashed before timingSafeEqual to eliminate length timing leaks).
 */
export function safeCompare(a: string | undefined | null, b: string | undefined | null): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  const hashesMatch = crypto.timingSafeEqual(hashA, hashB);
  return hashesMatch && a.length === b.length;
}

/**
 * Hashes a PIN or passcode using memory-hard scrypt KDF (N=16384, r=8, p=1).
 */
export function hashPin(pin: string): string {
  const clean = pin.trim();
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(clean, salt, 32, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 32 * 1024 * 1024,
  });
  return `scrypt:v1:${salt}:${derived.toString('hex')}`;
}

/**
 * Constant-time verification of PIN against stored scrypt:v1 hash.
 */
export function verifyPinHash(inputPin: string, storedHash: string): boolean {
  if (!inputPin || !storedHash) {
    crypto.scryptSync('dummy_pin_padding', '0123456789abcdef', 32, {
      N: 16384,
      r: 8,
      p: 1,
      maxmem: 32 * 1024 * 1024,
    });
    return false;
  }
  const clean = inputPin.trim();

  if (storedHash.startsWith('scrypt:v1:')) {
    const parts = storedHash.split(':');
    if (parts.length === 4) {
      const salt = parts[2];
      const expectedHex = parts[3];
      const derived = crypto.scryptSync(clean, salt, 32, {
        N: 16384,
        r: 8,
        p: 1,
        maxmem: 32 * 1024 * 1024,
      });
      if (safeCompare(derived.toString('hex'), expectedHex)) {
        return true;
      }
      try {
        const bufSalt = Buffer.from(salt, 'hex');
        const derivedBuf = crypto.scryptSync(clean, bufSalt, 32, {
          N: 16384,
          r: 8,
          p: 1,
          maxmem: 32 * 1024 * 1024,
        });
        if (safeCompare(derivedBuf.toString('hex'), expectedHex)) {
          return true;
        }
      } catch {}
      return false;
    }
    return false;
  }

  return false;
}

/**
 * Checks if a role's desk PIN is authorized under the 24-hour credential login window.
 */
export function getRolePinStatus(role: string): RolePinStatus {
  try {
    const isDoc = role === 'admin_doctor' || role === 'doctor' || role === 'ADMIN_DOCTOR' || role === 'DOCTOR';
    const roleCondition = isDoc
      ? "LOWER(role) IN ('admin_doctor', 'doctor')"
      : "LOWER(role) IN ('receptionist', 'nurse', 'manager', 'lab_technician', 'pharmacist')";

    const row = sqlite
      .prepare(`SELECT MAX(last_login_at) as maxLastLogin FROM staff_users WHERE ${roleCondition} AND is_active = 1`)
      .get() as { maxLastLogin: number | null } | undefined;

    const lastLogin = row?.maxLastLogin ? Number(row.maxLastLogin) : null;
    if (!lastLogin) {
      return { isActive: false, lastLoginAt: null, expiresAt: null, hoursRemaining: 0 };
    }

    const now = Date.now();
    const expiresAt = lastLogin + ROLE_PIN_WINDOW_MS;
    const diff = expiresAt - now;

    if (diff > 0) {
      const hoursRemaining = Math.max(1, Math.ceil(diff / (60 * 60 * 1000)));
      return { isActive: true, lastLoginAt: lastLogin, expiresAt, hoursRemaining };
    }

    return { isActive: false, lastLoginAt: lastLogin, expiresAt, hoursRemaining: 0 };
  } catch {
    return { isActive: false, lastLoginAt: null, expiresAt: null, hoursRemaining: 0 };
  }
}

export function signGatewayIp(ip: string, secret?: string): string {
  const s = secret || process.env.INTERNAL_GATEWAY_SECRET || '';
  if (!s) return '';
  return crypto.createHmac('sha256', s).update(`gateway:${ip}`).digest('hex');
}

export function verifyGatewaySignature(ip: string, sig?: string | null, secret?: string): boolean {
  const s = secret || process.env.INTERNAL_GATEWAY_SECRET || '';
  if (!s || !sig) return false;
  const expected = crypto.createHmac('sha256', s).update(`gateway:${ip}`).digest('hex');
  return safeCompare(sig, expected);
}
