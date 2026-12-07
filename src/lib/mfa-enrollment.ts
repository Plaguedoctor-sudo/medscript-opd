/**
 * Server-authoritative, short-lived TOTP enrollment state.
 *
 * The browser is never allowed to decide which secret or recovery codes are
 * activated. `setupMfaAction` creates a pending enrollment here and only hands
 * the browser an opaque, single-purpose token plus the QR material needed to
 * enroll an authenticator app. `confirmAndEnableMfaAction` must present that
 * token and the live 6-digit code; the secret and hashed backup codes are read
 * back from this table, never from client input.
 *
 * Hardened per SECURITY-PROTOCOLS.md §2 (dual-keyed lockout, session-bound
 * state) and §4 (SQLite secure_delete is enabled globally in @/db).
 */
import crypto from 'crypto';
import { sqlite } from '@/db';
import { getSessionSecret, safeCompare } from './auth';
import { decryptPhi, encryptPhiV4 } from './crypto-storage';

const ENROLLMENT_TTL_MS = 10 * 60 * 1000; // Enrollment must complete within 10 minutes
const MAX_ENROLLMENT_ATTEMPTS = 5;
const ENROLLMENT_LOCKOUT_MS = 5 * 60 * 1000;

export interface MfaEnrollmentRow {
  token_hash: string;
  owner_key: string;
  session_hash: string;
  secret: string;
  backup_codes: string;
  created_at: number;
  expires_at: number;
  attempts: number;
  locked_until: number;
}

try {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS mfa_enrollments (
      token_hash TEXT PRIMARY KEY,
      owner_key TEXT NOT NULL,
      session_hash TEXT NOT NULL,
      secret TEXT NOT NULL,
      backup_codes TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER NOT NULL DEFAULT 0
    );
  `);
} catch {
  // Table initialization is also attempted at database bootstrap.
}

function hmac(value: string): string {
  const secret = getSessionSecret() || 'medscript-mfa-enrollment-fallback';
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

/** Hashes the opaque enrollment token before it is persisted. */
export function hashEnrollmentToken(token: string): string {
  return hmac(`mfa-enrollment:${token}`);
}

/**
 * Binds an enrollment to the current authenticated session so a token stolen
 * from one browser/session cannot be confirmed from another one.
 */
export function hashSessionToken(token: string | undefined | null): string {
  return hmac(`mfa-session:${token || ''}`);
}

/**
 * Creates a pending enrollment and invalidates any prior enrollment for the
 * same doctor identity. Returns the opaque token given to the client.
 */
export function createMfaEnrollment(input: {
  ownerKey: string;
  sessionHash: string;
  secret: string;
  backupCodes: string[];
}): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();

  sqlite.prepare('DELETE FROM mfa_enrollments WHERE owner_key = ? OR expires_at < ?').run(
    input.ownerKey,
    now
  );

  sqlite
    .prepare(
      `INSERT INTO mfa_enrollments
        (token_hash, owner_key, session_hash, secret, backup_codes, created_at, expires_at, attempts, locked_until)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0)`
    )
    .run(
      hashEnrollmentToken(token),
      input.ownerKey,
      input.sessionHash,
      // TOTP secrets are sensitive credentials — encrypt at rest (AES-256-GCM).
      encryptPhiV4(input.secret),
      JSON.stringify(input.backupCodes),
      now,
      now + ENROLLMENT_TTL_MS
    );

  return token;
}

export function getMfaEnrollment(token: string): MfaEnrollmentRow | undefined {
  return sqlite
    .prepare('SELECT * FROM mfa_enrollments WHERE token_hash = ?')
    .get(hashEnrollmentToken(token)) as MfaEnrollmentRow | undefined;
}

/** Returns the decrypted TOTP secret for a pending enrollment. */
export function getMfaEnrollmentSecret(enrollment: MfaEnrollmentRow): string {
  return decryptPhi(enrollment.secret);
}

export function getMfaEnrollmentByOwner(ownerKey: string): MfaEnrollmentRow | undefined {
  return sqlite
    .prepare('SELECT * FROM mfa_enrollments WHERE owner_key = ? ORDER BY created_at DESC LIMIT 1')
    .get(ownerKey) as MfaEnrollmentRow | undefined;
}

/**
 * Validates that an enrollment is live, belongs to this doctor, and was
 * created by this exact session. Returns null when acceptable, otherwise a
 * user-safe error message.
 */
export function validateEnrollmentBinding(
  enrollment: MfaEnrollmentRow | undefined,
  ownerKey: string,
  sessionHash: string,
  now = Date.now()
): string | null {
  if (!enrollment) return 'MFA setup session expired. Please reopen 2FA setup and scan a new code.';
  if (!safeCompare(enrollment.owner_key, ownerKey) || !safeCompare(enrollment.session_hash, sessionHash)) {
    return 'MFA setup session could not be verified. Please reopen 2FA setup and scan a new code.';
  }
  if (enrollment.expires_at <= now) {
    deleteMfaEnrollment(enrollment.token_hash);
    return 'MFA setup session expired. Please reopen 2FA setup and scan a new code.';
  }
  if (enrollment.locked_until > now) {
    const retry = Math.ceil((enrollment.locked_until - now) / 1000);
    return `Too many incorrect verification codes. Please retry in ${retry} seconds.`;
  }
  return null;
}

/**
 * Increments failed verification attempts for a pending enrollment and locks
 * it after the threshold. Callers must ALSO apply the dual-keyed IP/account
 * rate limit (see @/lib/rate-limiter).
 */
export function recordEnrollmentFailure(enrollment: MfaEnrollmentRow): {
  isLocked: boolean;
  remainingAttempts: number;
} {
  const now = Date.now();
  const attempts = enrollment.attempts + 1;
  const isLocked = attempts >= MAX_ENROLLMENT_ATTEMPTS;

  sqlite
    .prepare('UPDATE mfa_enrollments SET attempts = ?, locked_until = ? WHERE token_hash = ?')
    .run(attempts, isLocked ? now + ENROLLMENT_LOCKOUT_MS : 0, enrollment.token_hash);

  return { isLocked, remainingAttempts: Math.max(0, MAX_ENROLLMENT_ATTEMPTS - attempts) };
}

export function deleteMfaEnrollment(tokenHash: string): void {
  sqlite.prepare('DELETE FROM mfa_enrollments WHERE token_hash = ?').run(tokenHash);
}

export function clearEnrollmentsForOwner(ownerKey: string): void {
  sqlite.prepare('DELETE FROM mfa_enrollments WHERE owner_key = ?').run(ownerKey);
}
