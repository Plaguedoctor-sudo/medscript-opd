/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Unauthorized reproduction, reverse engineering, or redistribution is strictly prohibited.
 * See LICENSE at project root for full terms.
 */
import { cookies, headers } from 'next/headers';
import { db, sqlite } from '@/db';
import { clinicSettings } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import crypto from 'crypto';

import { SafeStaffUser } from '@/types';
import { getClientIp } from './rate-limiter';
import { readExternalKey } from './external-kms';
import { resolveEffectiveMfa, verifyAndConsumeMfaCode } from './user-mfa';

export const SESSION_COOKIE_NAME = 'medscript_session';
const configuredSessionMs = Number(process.env.SESSION_DURATION_MS);
export const SESSION_DURATION_MS = Number.isFinite(configuredSessionMs) && configuredSessionMs > 0
  ? Math.min(12 * 60 * 60 * 1000, configuredSessionMs)
  : 8 * 60 * 60 * 1000;

export type UserRole =
  | 'admin_doctor'
  | 'doctor'
  | 'nurse'
  | 'receptionist'
  | 'lab_technician'
  | 'pharmacist'
  | 'manager';

export const ROLE_PIN_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface RolePinStatus {
  isActive: boolean;
  lastLoginAt: number | null;
  expiresAt: number | null;
  hoursRemaining: number;
}

/**
 * Checks if a role's desk PIN is authorized under the 24-hour security policy.
 * A role's desk PIN is only active if an authorized user with that role has logged in
 * using their full credentials (Staff ID & Password) within the preceding 24 hours.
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

export function isValidUserRole(role: string): role is UserRole {
  return [
    'admin_doctor',
    'doctor',
    'nurse',
    'receptionist',
    'lab_technician',
    'pharmacist',
    'manager',
  ].includes(role);
}

let cachedSessionSecret: string | null = null;

/**
  * Retrieves the cryptographic master secret from an external root of trust.
  * Priority:
  * 1. Administrator-provided SESSION_SECRET environment variable.
  * 2. External KMS device (or MEDSCRIPT_KMS_KEY for CI/staging).
  * The secret is never stored in the application database.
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
 * Constant-time comparison to prevent timing side-channel attacks (CWE-208 / NIST SP 800-218)
 * Hashes inputs with SHA-256 before timingSafeEqual to eliminate length and prefix timing leakage.
 */
export function safeCompare(a: string | undefined | null, b: string | undefined | null): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  const hashesMatch = crypto.timingSafeEqual(hashA, hashB);
  return hashesMatch && a.length === b.length;
}

/**
 * Hashes PIN or Passcode using memory-hard scrypt KDF (N=16384, r=8, p=1)
 * Format: `scrypt:v1:<salt_hex>:<hash_hex>`
 * Resists GPU and ASIC offline dictionary cracking.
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
 * Constant-time verification of PIN against stored hash.
 * Supports memory-hard scrypt with seamless migration from legacy HMAC.
 * Performs dummy KDF operation on invalid/missing hashes to prevent account enumeration via timing.
 */
export function verifyPinHash(inputPin: string, storedHash: string): boolean {
  if (!inputPin || !storedHash) {
    // Dummy scrypt execution to eliminate timing differences between valid and missing hashes
    crypto.scryptSync('dummy_pin_padding', '0123456789abcdef', 32, {
      N: 16384,
      r: 8,
      p: 1,
      maxmem: 32 * 1024 * 1024,
    });
    return false;
  }
  const clean = inputPin.trim();

  // Modern scrypt KDF hash format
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
      // Support 16-byte decoded Buffer salt (e.g. from external CLI/migration tools)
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

  // Legacy HMAC PIN hashes are no longer accepted. All credentials must be scrypt:v1.
  return false;
}

export function computeSubnetFingerprint(ip?: string | null): string {
  if (!ip) return 'any';
  const clean = ip.trim().replace(/^::ffff:/, '');
  if (clean === '127.0.0.1' || clean === '::1' || clean === 'localhost') return 'loopback';
  let prefix = clean;
  if (clean.includes('.')) {
    // IPv4 /24 subnet
    prefix = clean.split('.').slice(0, 3).join('.');
  } else if (clean.includes(':')) {
    // IPv6 /48 prefix
    prefix = clean.split(':').slice(0, 3).join(':');
  }
  return crypto.createHash('sha256').update(`subnet:${prefix}`).digest('hex').slice(0, 12);
}

/**
 * Creates a cryptographically signed session token encoding the user role, user ID, and optional client subnet
 * Format: `${timestamp}.${role}.${userId}.${signature}` or `${timestamp}.${role}.${userId}.${subnet}.${signature}`
 */
export function createSessionToken(role: UserRole = 'doctor', userId?: number, clientIp?: string): string {
  const secret = getSessionSecret();
  const timestamp = Date.now().toString();
  const uId = userId ? userId.toString() : '0';
  const subnet = clientIp ? computeSubnetFingerprint(clientIp) : '';

  if (subnet && subnet !== 'any') {
    const signature = crypto
      .createHmac('sha256', secret)
      .update(`session:${timestamp}:${role}:${uId}:${subnet}`)
      .digest('hex');
    return `${timestamp}.${role}.${uId}.${subnet}.${signature}`;
  }

  const signature = crypto
    .createHmac('sha256', secret)
    .update(`session:${timestamp}:${role}:${uId}`)
    .digest('hex');
  return `${timestamp}.${role}.${uId}.${signature}`;
}

/**
 * Revokes all currently active sessions server-side by updating session_revoked_before.
 */
export function revokeAllSessions(): void {
  try {
    const now = Date.now();
    sqlite.prepare('UPDATE clinic_settings SET session_revoked_before = ? WHERE id = 1').run(now);
  } catch (err) {
    console.error('Failed to update session_revoked_before:', err);
  }
}

/**
 * Revokes all sessions belonging specifically to a single staff user (MITRE T1078.004 blast radius containment)
 */
export function revokeStaffSessions(userId: number): void {
  try {
    const now = Date.now();
    sqlite.prepare('UPDATE staff_users SET sessions_revoked_before = ? WHERE id = ?').run(now, userId);
  } catch (err) {
    console.error('Failed to update staff_users.sessions_revoked_before:', err);
  }
}

export interface ParsedSessionToken {
  valid: boolean;
  role: UserRole;
  userId?: number;
}

function isSchemaMigrationError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return msg.includes('no such column') || msg.includes('no such table');
}

function isTokenGloballyRevoked(timestamp: number): boolean {
  try {
    const row = sqlite
      .prepare('SELECT session_revoked_before FROM clinic_settings WHERE id = 1')
      .get() as { session_revoked_before?: number | null } | undefined;
    return Boolean(row?.session_revoked_before && timestamp < row.session_revoked_before);
  } catch (err) {
    // Allow standalone schema tests before migration, fail closed on unexpected DB errors
    return !isSchemaMigrationError(err);
  }
}

function validateStaffSessionStatus(
  userId: number,
  timestamp: number,
  fallbackRole: UserRole
): { allowed: boolean; effectiveRole: UserRole } {
  let effectiveRole: UserRole = fallbackRole;
  if (isNaN(userId) || userId <= 0) {
    return { allowed: true, effectiveRole };
  }
  try {
    const staff = sqlite
      .prepare('SELECT role, is_active, password_updated_at, sessions_revoked_before FROM staff_users WHERE id = ?')
      .get(userId) as
      | {
          role?: string;
          is_active?: number;
          password_updated_at?: number | null;
          sessions_revoked_before?: number | null;
        }
      | undefined;
    if (!staff || !Boolean(staff.is_active)) {
      return { allowed: false, effectiveRole: 'receptionist' };
    }
    if (staff.password_updated_at && timestamp < staff.password_updated_at) {
      return { allowed: false, effectiveRole: 'receptionist' };
    }
    if (staff.sessions_revoked_before && timestamp < staff.sessions_revoked_before) {
      return { allowed: false, effectiveRole: 'receptionist' };
    }
    if (staff.role && isValidUserRole(staff.role)) {
      effectiveRole = staff.role as UserRole;
    }
    return { allowed: true, effectiveRole };
  } catch (err) {
    if (isSchemaMigrationError(err)) {
      return { allowed: true, effectiveRole };
    }
    return { allowed: false, effectiveRole: 'receptionist' };
  }
}

function finalizeSessionActivity(token: string, parsed: ParsedSessionToken): ParsedSessionToken {
  if (!parsed.valid) return parsed;
  try {
    const settings = sqlite
      .prepare('SELECT auto_lock_minutes FROM clinic_settings WHERE id = 1')
      .get() as { auto_lock_minutes?: number | null } | undefined;
    const minutes = settings?.auto_lock_minutes ?? 15;
    if (!minutes || minutes <= 0) return parsed;

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const row = sqlite
      .prepare('SELECT last_activity FROM session_activity WHERE token_hash = ?')
      .get(tokenHash) as { last_activity: number } | undefined;
    const now = Date.now();
    if (row && now - row.last_activity > minutes * 60 * 1000) {
      sqlite.prepare('DELETE FROM session_activity WHERE token_hash = ?').run(tokenHash);
      return { valid: false, role: 'receptionist' };
    }

    sqlite
      .prepare(`
        INSERT INTO session_activity (token_hash, user_id, last_activity)
        VALUES (?, ?, ?)
        ON CONFLICT(token_hash) DO UPDATE SET user_id = excluded.user_id, last_activity = excluded.last_activity
      `)
      .run(tokenHash, parsed.userId ?? null, now);
  } catch (err) {
    if (!isSchemaMigrationError(err)) {
      return { valid: false, role: 'receptionist' };
    }
  }
  return parsed;
}

/**
 * Parses and verifies the authenticity and revocation status of a session token
 */
export function parseSessionToken(token: string | undefined | null, clientIp?: string): ParsedSessionToken {
  if (!token || typeof token !== 'string') return { valid: false, role: 'receptionist' };
  const parts = token.split('.');
  const secret = getSessionSecret();

  // Subnet-Bound Format (MITRE T1550.004): timestamp.role.userId.subnet.signature
  if (parts.length === 5) {
    const [timestampStr, roleStr, userIdStr, subnetStr, signature] = parts;
    if (!isValidUserRole(roleStr)) {
      return { valid: false, role: 'receptionist' };
    }
    const role: UserRole = roleStr;
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`session:${timestampStr}:${roleStr}:${userIdStr}:${subnetStr}`)
      .digest('hex');

    if (!safeCompare(signature, expectedSignature)) {
      return { valid: false, role: 'receptionist' };
    }

    const timestamp = parseInt(timestampStr, 10);
    const userId = parseInt(userIdStr, 10);
    if (isNaN(timestamp)) return { valid: false, role: 'receptionist' };

    const age = Date.now() - timestamp;
    if (age < 0 || age > SESSION_DURATION_MS) return { valid: false, role: 'receptionist' };

    // Strict subnet binding: loopback tokens are no longer universally replayable.
    if (clientIp && subnetStr !== computeSubnetFingerprint(clientIp)) {
      return { valid: false, role: 'receptionist' };
    }

    if (isTokenGloballyRevoked(timestamp)) {
      return { valid: false, role: 'receptionist' };
    }

    const staffStatus = validateStaffSessionStatus(userId, timestamp, role);
    if (!staffStatus.allowed) {
      return { valid: false, role: 'receptionist' };
    }

    return finalizeSessionActivity(token, {
      valid: true,
      role: staffStatus.effectiveRole,
      userId: isNaN(userId) || userId === 0 ? undefined : userId,
    });
  }

  // Modern Format: timestamp.role.userId.signature
  if (parts.length === 4) {
    const [timestampStr, roleStr, userIdStr, signature] = parts;
    if (!isValidUserRole(roleStr)) {
      return { valid: false, role: 'receptionist' };
    }
    const role: UserRole = roleStr;
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`session:${timestampStr}:${roleStr}:${userIdStr}`)
      .digest('hex');

    if (!safeCompare(signature, expectedSignature)) {
      return { valid: false, role: 'receptionist' };
    }

    const timestamp = parseInt(timestampStr, 10);
    const userId = parseInt(userIdStr, 10);
    if (isNaN(timestamp)) return { valid: false, role: 'receptionist' };

    const age = Date.now() - timestamp;
    if (age < 0 || age > SESSION_DURATION_MS) return { valid: false, role: 'receptionist' };

    if (isTokenGloballyRevoked(timestamp)) {
      return { valid: false, role: 'receptionist' };
    }

    const staffStatus = validateStaffSessionStatus(userId, timestamp, role);
    if (!staffStatus.allowed) {
      return { valid: false, role: 'receptionist' };
    }

    return finalizeSessionActivity(token, {
      valid: true,
      role: staffStatus.effectiveRole,
      userId: isNaN(userId) || userId === 0 ? undefined : userId,
    });
  }

  // Format: timestamp.role.signature
  if (parts.length === 3) {
    const [timestampStr, roleStr, signature] = parts;
    if (!isValidUserRole(roleStr)) {
      return { valid: false, role: 'receptionist' };
    }
    const role: UserRole = roleStr;
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`session:${timestampStr}:${role}`)
      .digest('hex');

    if (!safeCompare(signature, expectedSignature)) {
      return { valid: false, role: 'receptionist' };
    }

    const timestamp = parseInt(timestampStr, 10);
    if (isNaN(timestamp)) return { valid: false, role: 'receptionist' };

    const age = Date.now() - timestamp;
    if (age < 0 || age > SESSION_DURATION_MS) return { valid: false, role: 'receptionist' };

    if (isTokenGloballyRevoked(timestamp)) {
      return { valid: false, role: 'receptionist' };
    }

    return finalizeSessionActivity(token, { valid: true, role });
  }

  // Legacy format: timestamp.signature (default to doctor)
  if (parts.length === 2) {
    const [timestampStr, signature] = parts;
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`session:${timestampStr}`)
      .digest('hex');

    if (!safeCompare(signature, expectedSignature)) {
      return { valid: false, role: 'receptionist' };
    }

    const timestamp = parseInt(timestampStr, 10);
    if (isNaN(timestamp)) return { valid: false, role: 'receptionist' };

    const age = Date.now() - timestamp;
    if (age < 0 || age > SESSION_DURATION_MS) return { valid: false, role: 'receptionist' };

    if (isTokenGloballyRevoked(timestamp)) {
      return { valid: false, role: 'receptionist' };
    }

    return finalizeSessionActivity(token, { valid: true, role: 'doctor' });
  }

  return { valid: false, role: 'receptionist' };
}

export function verifySessionToken(
  token: string | undefined | null,
  clientIp?: string
): boolean {
  return parseSessionToken(token, clientIp).valid;
}

export async function getSecurityConfig(): Promise<{
  securityEnabled: boolean;
  pinConfigured: boolean;
  staffPinConfigured: boolean;
  rbacEnabled: boolean;
  mfaEnabled: boolean;
  pinExpired: boolean;
  daysSincePinUpdate: number;
  rotationDays: number;
  minPinLength: number;
  enforceComplexity: boolean;
  doctorName: string;
  clinicName: string;
  autoLockMinutes: number;
  isDoctorPinActive24h: boolean;
  isStaffPinActive24h: boolean;
  doctorPinHoursRemaining: number;
  staffPinHoursRemaining: number;
}> {
  try {
    const settings = await db.query.clinicSettings.findFirst({
      where: eq(clinicSettings.id, 1),
    });

    const pinUpdatedAt = settings?.pinUpdatedAt ? new Date(settings.pinUpdatedAt).getTime() : Date.now();
    const daysSincePinUpdate = Math.floor((Date.now() - pinUpdatedAt) / (86400 * 1000));
    const rotationDays = settings?.rotationDays ?? 90;
    const pinExpired = Boolean(settings?.pinHash && daysSincePinUpdate >= rotationDays);

    const doctorPinStatus = getRolePinStatus('admin_doctor');
    const staffPinStatus = getRolePinStatus('receptionist');

    // Eliminating the factory default PIN ('1234') leaves pinHash NULL; if active staff
    // accounts have credentials configured, security must stay active rather than failing open.
    let hasProvisionedStaffCredentials = false;
    try {
      const credRow = sqlite
        .prepare('SELECT 1 FROM staff_users WHERE is_active = 1 AND password_hash IS NOT NULL LIMIT 1')
        .get();
      hasProvisionedStaffCredentials = Boolean(credRow);
    } catch {}

    let mfaEnabled = Boolean(settings?.mfaEnabled && settings?.mfaSecret);
    try {
      const cookieStore = await cookies();
      const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
      if (token) {
        const clientIp = await getClientIp();
        const parsed = parseSessionToken(token, clientIp);
        if (parsed.valid && parsed.userId) {
          mfaEnabled = (await resolveEffectiveMfa(parsed.userId)).enabled;
        }
      }
    } catch {}

    return {
      securityEnabled: Boolean(
        settings?.securityEnabled && (settings?.pinHash || hasProvisionedStaffCredentials)
      ),
      pinConfigured: Boolean(settings?.pinHash),
      staffPinConfigured: Boolean(settings?.staffPinHash),
      rbacEnabled: Boolean(settings?.rbacEnabled && (settings?.staffPinHash || hasProvisionedStaffCredentials)),
      mfaEnabled,
      pinExpired,
      daysSincePinUpdate,
      rotationDays,
      minPinLength: settings?.minPinLength ?? 4,
      enforceComplexity: Boolean(settings?.enforceComplexity),
      doctorName: settings?.doctorName || 'Doctor',
      clinicName: settings?.clinicName || 'MedScript OPD',
      autoLockMinutes: settings?.autoLockMinutes ?? 15,
      isDoctorPinActive24h: doctorPinStatus.isActive,
      isStaffPinActive24h: staffPinStatus.isActive,
      doctorPinHoursRemaining: doctorPinStatus.hoursRemaining,
      staffPinHoursRemaining: staffPinStatus.hoursRemaining,
    };
  } catch {
    return {
      securityEnabled: false,
      pinConfigured: false,
      staffPinConfigured: false,
      rbacEnabled: false,
      mfaEnabled: false,
      pinExpired: false,
      daysSincePinUpdate: 0,
      rotationDays: 90,
      minPinLength: 4,
      enforceComplexity: false,
      doctorName: 'Doctor',
      clinicName: 'MedScript OPD',
      autoLockMinutes: 15,
      isDoctorPinActive24h: false,
      isStaffPinActive24h: false,
      doctorPinHoursRemaining: 0,
      staffPinHoursRemaining: 0,
    };
  }
}

export async function getCurrentUser(): Promise<SafeStaffUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const clientIp = await getClientIp();
  const parsed = parseSessionToken(token, clientIp);

  if (!parsed.valid) {
    const { securityEnabled } = await getSecurityConfig();
    if (!securityEnabled && (await isLocalHostRequest())) {
      try {
        const defaultAdmin = sqlite
          .prepare(
            'SELECT id, login_id as loginId, name, role, sub_role as subRole, department, phone, email, qualifications, reg_number as regNumber, is_active as isActive, password_updated_at as passwordUpdatedAt, created_at as createdAt FROM staff_users WHERE role = ? LIMIT 1'
          )
          .get('admin_doctor') as SafeStaffUser | undefined;
        return defaultAdmin || {
          id: 1,
          loginId: 'admin',
          name: 'Dr. Admin (CMO)',
          role: 'admin_doctor',
          subRole: 'Chief Medical Officer & Hospital Admin',
          department: 'Administration & OPD',
          isActive: true,
        };
      } catch {
        return {
          id: 1,
          loginId: 'admin',
          name: 'Dr. Admin (CMO)',
          role: 'admin_doctor',
          subRole: 'Chief Medical Officer & Hospital Admin',
          department: 'Administration & OPD',
          isActive: true,
        };
      }
    }
    return null;
  }

  // Look up user by ID from session
  if (parsed.userId && parsed.userId > 0) {
    try {
      const user = sqlite
        .prepare(
          'SELECT id, login_id as loginId, name, role, sub_role as subRole, department, phone, email, qualifications, reg_number as regNumber, is_active as isActive, password_updated_at as passwordUpdatedAt, created_at as createdAt FROM staff_users WHERE id = ?'
        )
        .get(parsed.userId) as SafeStaffUser | undefined;
      if (user && Boolean(user.isActive)) {
        return user;
      }
      return null;
    } catch {
      return null;
    }
  }

  // Fallback ONLY for legacy tokens with no userId (e.g. Master PIN doctor session)
  try {
    const userByRole = sqlite
      .prepare(
        'SELECT id, login_id as loginId, name, role, sub_role as subRole, department, phone, email, qualifications, reg_number as regNumber, is_active as isActive, password_updated_at as passwordUpdatedAt, created_at as createdAt FROM staff_users WHERE role = ? AND is_active = 1 LIMIT 1'
      )
      .get(parsed.role) as SafeStaffUser | undefined;
    if (userByRole) return userByRole;
  } catch {}

  return null;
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

async function isLocalHostRequest(): Promise<boolean> {
  try {
    const headerList = await headers();
    // CWE-290 Hardened: Rely solely on the gateway-stamped x-medscript-verified-ip header
    const verifiedIp = headerList.get('x-medscript-verified-ip');
    if (!verifiedIp) return false;

    // SEC-06: When internal gateway secret is configured, require valid gateway signature
    const gatewaySecret = process.env.INTERNAL_GATEWAY_SECRET;
    if (gatewaySecret) {
      const gatewaySig = headerList.get('x-medscript-gateway-sig');
      if (!gatewaySig || !verifyGatewaySignature(verifiedIp, gatewaySig, gatewaySecret)) {
        return false;
      }
    }

    const clean = verifiedIp.trim().replace(/^::ffff:/, '');
    return clean === '127.0.0.1' || clean === '::1' || clean === 'localhost';
  } catch {
    return false;
  }
}

export async function getCurrentUserRole(): Promise<UserRole> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const clientIp = await getClientIp();
  const parsed = parseSessionToken(token, clientIp);
  if (parsed.valid) {
    return parsed.role;
  }

  const { securityEnabled } = await getSecurityConfig();
  // Defense-in-depth: Defaulting to admin_doctor when security is disabled is ONLY permitted on the host loopback PC.
  // Anonymous network traffic over LAN receives guest/receptionist role with zero administrative access.
  if (!securityEnabled && (await isLocalHostRequest())) {
    return 'admin_doctor';
  }

  return 'receptionist';
}

export async function requireAuth(redirectPath = '/'): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const clientIp = await getClientIp();
  if (verifySessionToken(token, clientIp)) {
    return;
  }

  const { securityEnabled } = await getSecurityConfig();
  if (!securityEnabled && (await isLocalHostRequest())) {
    return; // Local desktop session only
  }

  const destination = redirectPath ? `/login?redirect=${encodeURIComponent(redirectPath)}` : '/login';
  redirect(destination);
}

/**
 * Enforces role-based access control.
 * Admin Doctor has full authorities across the entire hospital system.
 */
export async function requireRole(allowedRoles: UserRole[] = ['doctor', 'admin_doctor'], redirectPath = '/'): Promise<UserRole> {
  await requireAuth(redirectPath);
  const role = await getCurrentUserRole();

  // Admin Doctor has full unrestricted authority
  if (role === 'admin_doctor') {
    return role;
  }

  // Exact role match
  if (allowedRoles.includes(role)) {
    return role;
  }

  // If 'doctor' is allowed and role is doctor
  if (allowedRoles.includes('doctor') && role === 'doctor') {
    return role;
  }

  redirect('/?unauthorized=access_denied_role_' + role);
}

export async function isAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const clientIp = await getClientIp();
  if (verifySessionToken(token, clientIp)) return true;

  const { securityEnabled } = await getSecurityConfig();
  // Convenience bypass is strictly isolated to the physical desktop loopback session.
  // Remote LAN traffic (phones, tablets, adjacent terminals) must ALWAYS authenticate.
  if (!securityEnabled && (await isLocalHostRequest())) {
    return true;
  }

  return false;
}

/**
 * Step-up authentication for high-consequence settings, exports and restore operations.
 */
export async function requireStepUpAuth(mfaCode?: string): Promise<void> {
  let activeUserId: number | undefined;
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
      const parsed = parseSessionToken(token, await getClientIp());
      if (parsed.valid && parsed.userId) {
        activeUserId = parsed.userId;
      }
    }
  } catch {}

  const mfaState = await resolveEffectiveMfa(activeUserId);
  if (!mfaState.enabled || !mfaState.secret) return;

  const cleanCode = (mfaCode || '').trim();
  if (!cleanCode) throw new Error('STEP_UP_MFA_REQUIRED');

  const verification = await verifyAndConsumeMfaCode(cleanCode, mfaState);
  if (!verification.valid) throw new Error('STEP_UP_MFA_INVALID');
}

// Role Authority Helpers
export function isAdminDoctor(role: UserRole): boolean {
  return role === 'admin_doctor';
}

export function isDoctor(role: UserRole): boolean {
  return role === 'admin_doctor' || role === 'doctor';
}

export function isNurse(role: UserRole): boolean {
  return role === 'admin_doctor' || role === 'nurse';
}

export function isReceptionist(role: UserRole): boolean {
  return role === 'admin_doctor' || role === 'receptionist';
}

export function isLabTech(role: UserRole): boolean {
  return role === 'admin_doctor' || role === 'lab_technician';
}

export function isPharmacist(role: UserRole): boolean {
  return role === 'admin_doctor' || role === 'pharmacist';
}

export function isHospitalManager(role: UserRole): boolean {
  return role === 'admin_doctor' || role === 'manager';
}

// ── Granular Permissions & Role Scope ──────────────────────────────────────────
import {
  type Permission,
  ROLE_PERMISSIONS,
  canDo,
  type RoleScope,
  getRoleScope,
} from '@/lib/role-scope';

export {
  type Permission,
  ROLE_PERMISSIONS,
  canDo,
  type RoleScope,
  getRoleScope,
};


/**
 * Server action guard: redirects to home if the current user
 * does not have the required permission. Returns the current role on success.
 */
export async function requirePermission(
  permission: Permission,
  redirectPath = '/'
): Promise<UserRole> {
  await requireAuth(redirectPath);
  const role = await getCurrentUserRole();
  if (!canDo(role, permission)) {
    redirect(`/?unauthorized=access_denied_role_${role}`);
  }
  return role;
}

