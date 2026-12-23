import { cookies } from 'next/headers';
import { db, sqlite } from '@/db';
import { clinicSettings } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import {
  hashPin,
  verifyPinHash,
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_DURATION_MS,
  getSecurityConfig,
  getCurrentUser,
  getCurrentUserRole,
  isAuthenticated,
  UserRole,
  isDoctor,
  requireStepUpAuth,
} from '@/lib/auth';
import {
  getClientIp,
} from '@/lib/rate-limiter';
import { logAuditEvent, AuditAction, AuditStatus } from '@/lib/audit';
import {
  generateBase32Secret,
  getOtpAuthUrl,
  generateEmergencyBackupCodes,
  generateQrCodeDataUrl,
} from '@/lib/totp';
import {
  resolveEffectiveMfa,
  verifyAndConsumeMfaCode,
  enablePerUserMfa,
  disablePerUserMfa,
} from '@/lib/user-mfa';
import { validateCredentialPolicy } from '@/lib/crypto-storage';
import {
  createMfaEnrollment,
  getMfaEnrollment,
  getMfaEnrollmentSecret,
  validateEnrollmentBinding,
  recordEnrollmentFailure,
  deleteMfaEnrollment,
  clearEnrollmentsForOwner,
  hashSessionToken,
} from '@/lib/mfa-enrollment';
import {
  isSecureConnection,
  checkDualRateLimit,
  recordDualRateLimitFailure,
  resetDualRateLimit,
} from './shared';

export interface SecurityUpdateResult {
  success: boolean;
  message: string;
}

export async function updateSecuritySettingsImpl(
  enabled: boolean,
  pin?: string,
  confirmPin?: string,
  autoLockMinutes?: number,
  staffPin?: string,
  confirmStaffPin?: string,
  rbacEnabled?: boolean,
  rotationDays?: number,
  minPinLength?: number,
  enforceComplexity?: boolean,
  mfaCode?: string
): Promise<SecurityUpdateResult> {
  const currentRole = await getCurrentUserRole();
  const isAuthed = await isAuthenticated();
  const { pinConfigured } = await getSecurityConfig();

  // Security settings require an authenticated Doctor session (on unconfigured local desks,
  // isAuthenticated() + getCurrentUserRole() enforce loopback-only admin setup).
  if (!isAuthed || !isDoctor(currentRole)) {
    return {
      success: false,
      message: 'Unauthorized: Verified Doctor session required to modify consultation desk security.',
    };
  }

  try {
    await requireStepUpAuth(mfaCode);
  } catch {
    return {
      success: false,
      message: 'Step-up MFA verification is required to modify security settings.',
    };
  }

  const validAutoLock = autoLockMinutes !== undefined && [0, 5, 10, 15, 30, 60].includes(autoLockMinutes)
    ? autoLockMinutes
    : 15;
  const validRotationDays = rotationDays !== undefined && [30, 60, 90, 180, 365].includes(rotationDays)
    ? rotationDays
    : 90;
  const validMinLength = minPinLength !== undefined && minPinLength >= 4 && minPinLength <= 16
    ? minPinLength
    : 4;

  const updatePayload: {
    securityEnabled: boolean;
    autoLockMinutes: number;
    rbacEnabled: boolean;
    rotationDays: number;
    minPinLength: number;
    enforceComplexity: boolean;
    pinHash?: string;
    pinUpdatedAt?: Date;
    staffPinHash?: string;
  } = {
    securityEnabled: enabled,
    autoLockMinutes: validAutoLock,
    rbacEnabled: Boolean(rbacEnabled),
    rotationDays: validRotationDays,
    minPinLength: validMinLength,
    enforceComplexity: Boolean(enforceComplexity),
  };

  // If setting/updating Doctor Master PIN:
  if (pin && pin.trim().length > 0) {
    const cleanPin = pin.trim();
    const policyResult = validateCredentialPolicy(cleanPin, {
      minLength: validMinLength,
      requireComplexity: Boolean(enforceComplexity),
    });

    if (!policyResult.valid) {
      return { success: false, message: policyResult.reason || 'Passcode does not meet policy requirements.' };
    }

    if (cleanPin !== confirmPin?.trim()) {
      return { success: false, message: 'Doctor PIN/Passcode and Confirm PIN do not match.' };
    }

    updatePayload.pinHash = hashPin(cleanPin);
    updatePayload.pinUpdatedAt = new Date();

    await logAuditEvent({
      action: 'PASSWORD_ROTATED',
      actorRole: 'DOCTOR',
      details: `Doctor master passcode rotated/updated. Next rotation in ${validRotationDays} days.`,
      status: 'SUCCESS',
    });
  }

  // If setting/updating Staff / Receptionist PIN:
  if (staffPin && staffPin.trim().length > 0) {
    const cleanStaffPin = staffPin.trim();

    if (cleanStaffPin.length < 4 || cleanStaffPin.length > 16) {
      return { success: false, message: 'Staff PIN must be between 4 and 16 characters.' };
    }
    if (cleanStaffPin !== confirmStaffPin?.trim()) {
      return { success: false, message: 'Staff PIN and Confirm Staff PIN do not match.' };
    }

    updatePayload.staffPinHash = hashPin(cleanStaffPin);
  }

  // Ensure Doctor PIN is configured before enabling security
  if (enabled && !pinConfigured && !updatePayload.pinHash) {
    return {
      success: false,
      message: 'Please set a Doctor PIN before enabling consultation desk security.',
    };
  }

  await db
    .update(clinicSettings)
    .set(updatePayload)
    .where(eq(clinicSettings.id, 1));

  await logAuditEvent({
    action: 'SECURITY_SETTINGS_UPDATED',
    actorRole: 'DOCTOR',
    details: `Security updated: Active: ${enabled}, RBAC: ${Boolean(rbacEnabled)}, AutoLock: ${validAutoLock}m, Rotation: ${validRotationDays}d`,
    status: 'SUCCESS',
  });

  // Keep current active session authenticated with appropriate authoritative role
  const clientIp = await getClientIp();
  const currentUser = await getCurrentUser();
  const adminUser = sqlite
    .prepare("SELECT id FROM staff_users WHERE role = 'admin_doctor' AND is_active = 1 LIMIT 1")
    .get() as { id: number } | undefined;
  const effectiveUserId = currentUser?.id || adminUser?.id;
  const isDocAdmin = currentRole === 'admin_doctor' || currentUser?.role === 'admin_doctor';
  const roleToKeep: UserRole = isDocAdmin ? 'admin_doctor' : 'doctor';
  const token = createSessionToken(roleToKeep, effectiveUserId, clientIp);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: await isSecureConnection(),
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(SESSION_DURATION_MS / 1000),
  });

  try {
    revalidatePath('/', 'layout');
  } catch {}
  return {
    success: true,
    message: enabled
      ? 'Medical security settings saved! Multi-Role protection is active.'
      : 'PIN protection disabled. Direct clinic access restored.',
  };
}

/**
 * Stable identity + session fingerprint used to bind a pending enrollment to
 * the doctor who started it. The secret/recovery codes stay server-side.
 */
async function getMfaEnrollmentContext() {
  const role = await getCurrentUserRole();
  const currentUser = await getCurrentUser();
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? '';
  return {
    role,
    ownerKey: currentUser?.id ? `user:${currentUser.id}` : `role:${role}`,
    sessionHash: hashSessionToken(sessionToken),
  };
}

/**
 * Re-authentication for 2FA enrollment changes. A doctor may authorize with
 * either the consultation-desk PIN or their individual Login ID password —
 * both are authoritative credentials verified against server-side scrypt hashes.
 */
async function verifyDoctorReauthentication(
  credential: string | undefined | null,
  pinHash: string | null | undefined
): Promise<boolean> {
  const clean = (credential || '').trim();
  if (!clean) return false;

  if (pinHash && verifyPinHash(clean, pinHash)) return true;

  const currentUser = await getCurrentUser();
  if (currentUser?.id && isDoctor(currentUser.role)) {
    const row = sqlite
      .prepare('SELECT password_hash FROM staff_users WHERE id = ? AND is_active = 1')
      .get(currentUser.id) as { password_hash?: string | null } | undefined;
    if (row?.password_hash && verifyPinHash(clean, row.password_hash)) return true;
  }

  return false;
}

/**
 * Dual-keyed rate limit for enrollment verification: never let an attacker
 * brute-force the 6-digit code, and never let one desk lock out another.
 */
function mfaEnrollmentRateKeys(ownerKey: string, clientIp: string): [string, string] {
  return [`mfa-enroll:ip:${clientIp}`, `mfa-enroll:target:${ownerKey}`];
}

/**
 * Initializes Two-Factor Authentication setup. Generates the Base32 secret,
 * OTP URI, QR Code and 5 emergency recovery codes, but stores the enrollment
 * server-side until a live TOTP code proves the authenticator was enrolled.
 */
export async function setupMfaImpl(): Promise<{
  success: boolean;
  enrollmentToken?: string;
  secret?: string;
  otpAuthUrl?: string;
  qrCodeDataUrl?: string;
  backupCodes?: string[];
  error?: string;
}> {
  const { role, ownerKey, sessionHash } = await getMfaEnrollmentContext();
  if (!isDoctor(role)) {
    return { success: false, error: 'Unauthorized: Doctor credentials required to configure MFA.' };
  }

  const currentUser = await getCurrentUser();
  const settings = await db.query.clinicSettings.findFirst({
    where: eq(clinicSettings.id, 1),
  });
  const currentMfa = await resolveEffectiveMfa(currentUser?.id);

  if (currentMfa.enabled && currentMfa.secret) {
    clearEnrollmentsForOwner(ownerKey);
    return {
      success: false,
      error: 'Two-Factor Authentication is already active. Deactivate it before enrolling a new authenticator.',
    };
  }

  const secret = generateBase32Secret(20);
  const { rawCodes, hashedCodes } = generateEmergencyBackupCodes(5);
  const otpAuthUrl = getOtpAuthUrl({
    issuer: 'MedScript OPD',
    accountName: currentUser?.loginId || currentUser?.name || settings?.doctorName || 'Doctor',
    secret,
  });
  const qrCodeDataUrl = await generateQrCodeDataUrl(otpAuthUrl);
  const enrollmentToken = createMfaEnrollment({
    ownerKey,
    sessionHash,
    secret,
    backupCodes: hashedCodes,
  });

  await logAuditEvent({
    action: 'MFA_SETUP',
    actorRole: 'DOCTOR',
    details: 'TOTP enrollment initiated; QR code and 5 emergency recovery codes generated (pending verification).',
    status: 'SUCCESS',
    ipAddress: await getClientIp(),
  });

  return {
    success: true,
    enrollmentToken,
    secret,
    otpAuthUrl,
    qrCodeDataUrl,
    backupCodes: rawCodes,
  };
}

/**
 * Confirms and activates Two-Factor Authentication. The secret and recovery
 * codes are taken ONLY from the server-side pending enrollment — never from
 * client input. Requires Doctor PIN re-authentication and a live TOTP code.
 */
export async function confirmAndEnableMfaImpl(
  enrollmentToken: string,
  verificationCode: string,
  pin?: string
): Promise<{ success: boolean; message: string }> {
  const { role, ownerKey, sessionHash } = await getMfaEnrollmentContext();
  if (!isDoctor(role)) {
    return { success: false, message: 'Unauthorized: Doctor credentials required to configure MFA.' };
  }

  const clientIp = await getClientIp();
  const [ipKey, targetKey] = mfaEnrollmentRateKeys(ownerKey, clientIp);
  const rateLimitStatus = checkDualRateLimit(ipKey, targetKey);
  if (!rateLimitStatus.allowed) {
    const retrySeconds = rateLimitStatus.retryAfterSeconds ?? 60;
    await logAuditEvent({
      action: 'AUTH_LOCKOUT',
      actorRole: 'DOCTOR',
      details: `MFA activation rate limited for ${retrySeconds}s`,
      status: 'WARNING',
      ipAddress: clientIp,
    });
    return {
      success: false,
      message: `Too many failed verification attempts. Please retry in ${retrySeconds} seconds.`,
    };
  }

  const enrollment = getMfaEnrollment(enrollmentToken || '');
  const bindingError = validateEnrollmentBinding(enrollment, ownerKey, sessionHash);
  if (bindingError || !enrollment) {
    return {
      success: false,
      message: bindingError || 'MFA setup session expired. Please reopen 2FA setup and scan a new code.',
    };
  }

  const currentUser = await getCurrentUser();
  const settings = await db.query.clinicSettings.findFirst({
    where: eq(clinicSettings.id, 1),
  });
  const existingMfa = await resolveEffectiveMfa(currentUser?.id);

  if (existingMfa.enabled && existingMfa.secret) {
    deleteMfaEnrollment(enrollment.token_hash);
    return { success: false, message: 'Two-Factor Authentication is already active.' };
  }

  // Re-authentication with Doctor PIN or account password is ALWAYS required before activation.
  if (!(await verifyDoctorReauthentication(pin, settings?.pinHash))) {
    recordDualRateLimitFailure(ipKey, targetKey);
    const attempts = recordEnrollmentFailure(enrollment);
    await logAuditEvent({
      action: 'AUTH_LOGIN_FAILURE',
      actorRole: 'DOCTOR',
      details: 'MFA activation rejected: Doctor PIN/password re-authentication failed',
      status: 'FAILURE',
      ipAddress: clientIp,
    });
    return {
      success: false,
      message: attempts.isLocked
        ? 'Too many incorrect attempts. MFA setup locked; please retry in 5 minutes.'
        : `Incorrect Doctor PIN. ${attempts.remainingAttempts} attempt(s) remaining.`,
    };
  }

  const cleanCode = (verificationCode || '').trim();
  const enrolledSecret = getMfaEnrollmentSecret(enrollment);
  const { valid: isValid } = await verifyAndConsumeMfaCode(cleanCode, {
    enabled: true,
    secret: enrolledSecret,
    backupCodesJson: null,
    source: 'none',
    sourceUserId: currentUser?.id ?? null,
  });

  if (!isValid) {
    recordDualRateLimitFailure(ipKey, targetKey);
    const attempts = recordEnrollmentFailure(enrollment);
    await logAuditEvent({
      action: 'AUTH_LOGIN_FAILURE',
      actorRole: 'DOCTOR',
      details: 'MFA activation rejected: incorrect TOTP verification code',
      status: 'FAILURE',
      ipAddress: clientIp,
    });
    return {
      success: false,
      message: attempts.isLocked
        ? 'Too many incorrect verification codes. MFA setup locked; please retry in 5 minutes.'
        : `Verification code incorrect. ${attempts.remainingAttempts} attempt(s) remaining.`,
    };
  }

  resetDualRateLimit(ipKey, targetKey);

  await enablePerUserMfa({
    userId: currentUser?.id,
    role,
    secret: enrolledSecret,
    backupCodesJson: enrollment.backup_codes,
  });

  deleteMfaEnrollment(enrollment.token_hash);

  await logAuditEvent({
    action: 'MFA_ENABLED',
    actorRole: 'DOCTOR',
    details: 'Two-Factor Authentication (MFA) successfully activated after live TOTP verification and Doctor PIN re-authentication',
    status: 'SUCCESS',
    ipAddress: clientIp,
  });

  try {
    revalidatePath('/', 'layout');
  } catch {}
  revalidatePath('/settings');

  return {
    success: true,
    message: 'Multi-Factor Authentication (MFA) activated! 2FA verification will now be required on login.',
  };
}

/**
 * Disables Two-Factor Authentication after verifying Doctor Master PIN.
 * Also discards any pending enrollment for this doctor.
 */
export async function disableMfaImpl(pin: string): Promise<{ success: boolean; message: string }> {
  const { role, ownerKey } = await getMfaEnrollmentContext();
  if (!isDoctor(role)) {
    return { success: false, message: 'Unauthorized: Doctor credentials required to disable MFA.' };
  }

  const clientIp = await getClientIp();
  const [ipKey, targetKey] = mfaEnrollmentRateKeys(ownerKey, clientIp);
  const rateLimitStatus = checkDualRateLimit(ipKey, targetKey);
  if (!rateLimitStatus.allowed) {
    return {
      success: false,
      message: `Too many failed attempts. Please retry in ${rateLimitStatus.retryAfterSeconds ?? 60} seconds.`,
    };
  }

  const settings = await db.query.clinicSettings.findFirst({
    where: eq(clinicSettings.id, 1),
  });

  if (!(await verifyDoctorReauthentication(pin, settings?.pinHash))) {
    recordDualRateLimitFailure(ipKey, targetKey);
    await logAuditEvent({
      action: 'AUTH_LOGIN_FAILURE',
      actorRole: 'DOCTOR',
      details: 'MFA deactivation rejected: incorrect Doctor PIN or password',
      status: 'FAILURE',
      ipAddress: clientIp,
    });
    return { success: false, message: 'Incorrect Doctor PIN.' };
  }

  resetDualRateLimit(ipKey, targetKey);
  clearEnrollmentsForOwner(ownerKey);

  const currentUser = await getCurrentUser();
  await disablePerUserMfa({ userId: currentUser?.id, role });

  await logAuditEvent({
    action: 'MFA_DISABLED',
    actorRole: 'DOCTOR',
    details: 'Two-Factor Authentication (MFA) was deactivated',
    status: 'WARNING',
    ipAddress: clientIp,
  });

  try {
    revalidatePath('/', 'layout');
  } catch {}
  revalidatePath('/settings');

  return {
    success: true,
    message: 'Multi-Factor Authentication (MFA) has been disabled.',
  };
}

const CLIENT_LOGGABLE_ACTIONS: ReadonlySet<AuditAction> = new Set([
  'PRESCRIPTION_VIEWED',
  'PRESCRIPTION_PRINTED',
  'PRESCRIPTION_PDF_DOWNLOADED',
  'PRESCRIPTION_DISPATCHED_WHATSAPP',
  'PRESCRIPTION_DISPATCHED_SMS',
  'PATIENT_VIEWED',
  'LAB_REPORT_PRINTED',
  'LAB_REPORT_DISPATCHED',
  'LETTERHEAD_PRINTED',
]);

/**
 * Lightweight action to record authenticated clinical viewing, printing, and dispatch events.
 */
export async function logClinicalAuditImpl(
  action: AuditAction,
  details: string,
  status: AuditStatus = 'SUCCESS'
): Promise<void> {
  if (!(await isAuthenticated())) {
    return;
  }
  if (!CLIENT_LOGGABLE_ACTIONS.has(action)) {
    return;
  }
  const role = await getCurrentUserRole();
  const actorRole = role.toUpperCase();
  await logAuditEvent({
    action,
    actorRole,
    details: details.slice(0, 500),
    status,
  });
}

/**
 * Runs SQLite live integrity verification diagnostics (Doctor only)
 */
export async function runDatabaseDiagnosticsImpl(): Promise<{
  healthy: boolean;
  integrityResult: string;
  foreignKeyResult: string;
  journalMode: string;
  pageSize: number;
  pageCount: number;
  totalSizeBytes: number;
}> {
  const authed = await isAuthenticated();
  const role = await getCurrentUserRole();
  if (!authed || !isDoctor(role)) {
    return {
      healthy: false,
      integrityResult: 'Unauthorized: Doctor credentials required',
      foreignKeyResult: 'Unauthorized',
      journalMode: 'UNKNOWN',
      pageSize: 0,
      pageCount: 0,
      totalSizeBytes: 0,
    };
  }

  try {
    const integrity = sqlite.pragma('integrity_check') as { integrity_check?: string }[];
    const foreignKeys = sqlite.pragma('foreign_key_check') as unknown[];
    const journalMode = sqlite.pragma('journal_mode') as { journal_mode?: string }[];
    const pageSize = sqlite.pragma('page_size', { simple: true }) as number;
    const pageCount = sqlite.pragma('page_count', { simple: true }) as number;

    const integrityText = integrity && integrity.length > 0 ? String(integrity[0].integrity_check) : 'ok';
    const isHealthy = integrityText.toLowerCase() === 'ok' && foreignKeys.length === 0;

    return {
      healthy: isHealthy,
      integrityResult: integrityText,
      foreignKeyResult: foreignKeys.length === 0 ? 'OK (0 violations)' : `${foreignKeys.length} FK violations`,
      journalMode: journalMode && journalMode.length > 0 ? String(journalMode[0].journal_mode).toUpperCase() : 'WAL',
      pageSize: Number(pageSize) || 4096,
      pageCount: Number(pageCount) || 0,
      totalSizeBytes: (Number(pageSize) || 4096) * (Number(pageCount) || 0),
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Error running check';
    return {
      healthy: false,
      integrityResult: errorMsg,
      foreignKeyResult: 'Error',
      journalMode: 'UNKNOWN',
      pageSize: 4096,
      pageCount: 0,
      totalSizeBytes: 0,
    };
  }
}

