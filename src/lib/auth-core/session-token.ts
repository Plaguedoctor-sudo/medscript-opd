import crypto from 'crypto';
import { sqlite } from '@/db';
import { getSessionSecret, safeCompare } from './pin-crypto';
import { type UserRole, isValidUserRole } from './roles';

export type { UserRole } from './roles';
export { isValidUserRole } from './roles';

export const SESSION_COOKIE_NAME = 'medscript_session';
const configuredSessionMs = Number(process.env.SESSION_DURATION_MS);
export const SESSION_DURATION_MS = Number.isFinite(configuredSessionMs) && configuredSessionMs > 0
  ? Math.min(4 * 60 * 60 * 1000, configuredSessionMs)
  : 1 * 60 * 60 * 1000;

export interface ParsedSessionToken {
  valid: boolean;
  role: UserRole;
  userId?: number;
}

export function computeSubnetFingerprint(ip?: string | null): string {
  if (!ip) return 'any';
  const clean = ip.trim().replace(/^::ffff:/, '');
  if (clean === '127.0.0.1' || clean === '::1' || clean === 'localhost') return 'loopback';
  let prefix = clean;
  if (clean.includes('.')) {
    prefix = clean.split('.').slice(0, 3).join('.');
  } else if (clean.includes(':')) {
    prefix = clean.split(':').slice(0, 3).join(':');
  }
  return crypto.createHash('sha256').update(`subnet:${prefix}`).digest('hex').slice(0, 12);
}

export function createSessionToken(role: UserRole = 'doctor', userId?: number, clientIp?: string): string {
  const secret = getSessionSecret();
  const timestamp = Date.now().toString();
  const uId = userId ? userId.toString() : '0';
  const subnet = clientIp ? computeSubnetFingerprint(clientIp) : '';

  let token: string;
  if (subnet && subnet !== 'any') {
    const signature = crypto
      .createHmac('sha256', secret)
      .update(`session:${timestamp}:${role}:${uId}:${subnet}`)
      .digest('hex');
    token = `${timestamp}.${role}.${uId}.${subnet}.${signature}`;
  } else {
    const signature = crypto
      .createHmac('sha256', secret)
      .update(`session:${timestamp}:${role}:${uId}`)
      .digest('hex');
    token = `${timestamp}.${role}.${uId}.${signature}`;
  }

  // Persist a per-token session record so individual tokens can be revoked (P0-C)
  // and idle timeouts enforced. Fail closed if persistence fails.
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = Date.now() + SESSION_DURATION_MS;
  const now = Date.now();
  sqlite
    .prepare(
      `INSERT INTO sessions (token_hash, user_id, user_role, ip_address, expires_at, created_at, last_used_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(token_hash) DO UPDATE SET
         expires_at = excluded.expires_at,
         revoked_at = NULL,
         last_used_at = excluded.last_used_at`
    )
    .run(tokenHash, userId ?? null, role, clientIp ?? null, expiresAt, now, now);

  return token;
}

export function revokeSession(token: string): void {
  try {
    // Accept either a raw session token or a pre-computed sha256 token hash.
    const tokenHash = token.includes('.')
      ? crypto.createHash('sha256').update(token).digest('hex')
      : token;
    sqlite
      .prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL')
      .run(Date.now(), tokenHash);
  } catch (err) {
    console.error('Failed to revoke session:', err);
  }
}

export function revokeAllSessions(): void {
  try {
    sqlite.prepare('UPDATE clinic_settings SET session_revoked_before = ? WHERE id = 1').run(Date.now());
    sqlite
      .prepare('UPDATE sessions SET revoked_at = ? WHERE revoked_at IS NULL')
      .run(Date.now());
  } catch (err) {
    console.error('Failed to revoke all sessions:', err);
  }
}

export function revokeStaffSessions(userId: number): void {
  try {
    sqlite.prepare('UPDATE staff_users SET sessions_revoked_before = ? WHERE id = ?').run(Date.now(), userId);
    sqlite
      .prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL')
      .run(Date.now(), userId);
  } catch (err) {
    console.error('Failed to revoke staff sessions:', err);
  }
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
    return !isSchemaMigrationError(err);
  }
}

function isSessionRevoked(tokenHash: string): boolean {
  try {
    const row = sqlite
      .prepare('SELECT revoked_at, expires_at FROM sessions WHERE token_hash = ?')
      .get(tokenHash) as
        | { revoked_at?: number | null; expires_at?: number | null }
        | undefined;
    // Fail closed: any token not backed by an active row in `sessions` is rejected.
    if (!row) return true;
    if (row.revoked_at) return true;
    if (row.expires_at && Date.now() > row.expires_at) return true;
    return false;
  } catch {
    return true;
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
      effectiveRole = staff.role;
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
      .prepare('SELECT last_used_at FROM sessions WHERE token_hash = ?')
      .get(tokenHash) as { last_used_at?: number | null } | undefined;
    if (!row || row.last_used_at == null) {
      return { valid: false, role: 'receptionist' };
    }
    const now = Date.now();
    const idleLimitMs = minutes * 60 * 1000;
    const lastUsed = row.last_used_at;
    if (now - lastUsed > idleLimitMs) {
      sqlite
        .prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL')
        .run(now, tokenHash);
      return { valid: false, role: 'receptionist' };
    }

    sqlite
      .prepare('UPDATE sessions SET last_used_at = ? WHERE token_hash = ?')
      .run(now, tokenHash);
  } catch (err) {
    if (!isSchemaMigrationError(err)) {
      return { valid: false, role: 'receptionist' };
    }
  }
  return parsed;
}

function verifyTimestampWindow(timestampStr: string): number | null {
  const timestamp = parseInt(timestampStr, 10);
  if (isNaN(timestamp)) return null;
  const age = Date.now() - timestamp;
  if (age < 0 || age > SESSION_DURATION_MS) return null;
  if (isTokenGloballyRevoked(timestamp)) return null;
  return timestamp;
}

export function parseSessionToken(token: string | undefined | null, clientIp?: string): ParsedSessionToken {
  if (!token || typeof token !== 'string') return { valid: false, role: 'receptionist' };
  const parts = token.split('.');
  const secret = getSessionSecret();
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  if (parts.length === 5) {
    const [timestampStr, roleStr, userIdStr, subnetStr, signature] = parts;
    if (!isValidUserRole(roleStr)) return { valid: false, role: 'receptionist' };
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`session:${timestampStr}:${roleStr}:${userIdStr}:${subnetStr}`)
      .digest('hex');
    if (!safeCompare(signature, expectedSignature)) return { valid: false, role: 'receptionist' };

    const timestamp = verifyTimestampWindow(timestampStr);
    const userId = parseInt(userIdStr, 10);
    if (timestamp === null) return { valid: false, role: 'receptionist' };
    if (clientIp && subnetStr !== computeSubnetFingerprint(clientIp)) {
      return { valid: false, role: 'receptionist' };
    }
    if (isSessionRevoked(tokenHash)) return { valid: false, role: 'receptionist' };

    const staffStatus = validateStaffSessionStatus(userId, timestamp, roleStr);
    if (!staffStatus.allowed) return { valid: false, role: 'receptionist' };

    return finalizeSessionActivity(token, {
      valid: true,
      role: staffStatus.effectiveRole,
      userId: isNaN(userId) || userId === 0 ? undefined : userId,
    });
  }

  if (parts.length === 4) {
    // Unbound 4-part tokens are never accepted when a request clientIp is present.
    if (clientIp) return { valid: false, role: 'receptionist' };
    const [timestampStr, roleStr, userIdStr, signature] = parts;
    if (!isValidUserRole(roleStr)) return { valid: false, role: 'receptionist' };
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`session:${timestampStr}:${roleStr}:${userIdStr}`)
      .digest('hex');
    if (!safeCompare(signature, expectedSignature)) return { valid: false, role: 'receptionist' };

    const timestamp = verifyTimestampWindow(timestampStr);
    const userId = parseInt(userIdStr, 10);
    if (timestamp === null) return { valid: false, role: 'receptionist' };
    if (isSessionRevoked(tokenHash)) return { valid: false, role: 'receptionist' };

    const staffStatus = validateStaffSessionStatus(userId, timestamp, roleStr);
    if (!staffStatus.allowed) return { valid: false, role: 'receptionist' };

    return finalizeSessionActivity(token, {
      valid: true,
      role: staffStatus.effectiveRole,
      userId: isNaN(userId) || userId === 0 ? undefined : userId,
    });
  }

  return { valid: false, role: 'receptionist' };
}

export function verifySessionToken(
  token: string | undefined | null,
  clientIp?: string
): boolean {
  return parseSessionToken(token, clientIp).valid;
}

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
