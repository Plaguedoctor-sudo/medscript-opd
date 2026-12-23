import { cookies } from 'next/headers';
import { db, sqlite } from '@/db';
import { clinicSettings } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import {
  hashPin,
  verifyPinHash,
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_DURATION_MS,
  UserRole,
  isDoctor,
  getRolePinStatus,
} from '@/lib/auth';
import {
  getClientIp,
  recordFailedPinAttempt,
  checkBreakGlassRateLimit,
  recordBreakGlassAttempt,
} from '@/lib/rate-limiter';
import { logAuditEvent } from '@/lib/audit';
import {
  resolveEffectiveMfa,
  verifyAndConsumeMfaCode,
} from '@/lib/user-mfa';
import {
  LoginResult,
  isSecureConnection,
  checkDualRateLimit,
  verifyDualRateLimitedMfaChallenge,
  recordDualRateLimitFailure,
  resetDualRateLimit,
} from './shared';

export async function loginWithPinImpl(
  pin: string,
  targetRedirect?: string,
  mfaCode?: string,
  staffLoginId?: string
): Promise<LoginResult> {
  const trimmedPin = pin.trim();
  const clientIp = await getClientIp();

  if (!trimmedPin) {
    return { success: false, error: 'Please enter your consultation desk PIN.' };
  }

  // 1. Check rate limit on both client IP and target credential domain
  const rateLimitStatus = checkDualRateLimit(clientIp, 'pin:master');
  if (!rateLimitStatus.allowed) {
    const retrySeconds = rateLimitStatus.retryAfterSeconds ?? 60;
    await logAuditEvent({
      action: 'AUTH_LOCKOUT',
      details: `Rate limit triggered: IP locked out for ${retrySeconds}s`,
      status: 'WARNING',
      ipAddress: clientIp,
    });
    return {
      success: false,
      error: `Consultation desk temporarily locked due to repeated incorrect attempts. Please retry in ${retrySeconds} seconds.`,
    };
  }

  const settings = await db.query.clinicSettings.findFirst({
    where: eq(clinicSettings.id, 1),
  });

  if (!settings || !settings.pinHash) {
    return { success: false, error: 'No PIN has been configured in Clinic Settings.' };
  }

  // 2. Check Doctor PIN vs Staff PIN (Multi-Role Access Control)
  let userRole: UserRole | null = null;

  if (verifyPinHash(trimmedPin, settings.pinHash)) {
    userRole = 'admin_doctor';
    if (!settings.pinHash.startsWith('scrypt:v1:')) {
      try {
        const upgraded = hashPin(trimmedPin);
        sqlite.prepare('UPDATE clinic_settings SET pin_hash = ? WHERE id = 1').run(upgraded);
      } catch {}
    }
  } else if (settings.staffPinHash && verifyPinHash(trimmedPin, settings.staffPinHash)) {
    userRole = 'receptionist';
    if (!settings.staffPinHash.startsWith('scrypt:v1:')) {
      try {
        const upgraded = hashPin(trimmedPin);
        sqlite.prepare('UPDATE clinic_settings SET staff_pin_hash = ? WHERE id = 1').run(upgraded);
      } catch {}
    }
  }

  if (!userRole) {
    const failedResult = recordFailedPinAttempt(clientIp);
    recordFailedPinAttempt('pin:master');

    await logAuditEvent({
      action: 'AUTH_LOGIN_FAILURE',
      details: `Failed PIN entry attempt. Remaining attempts: ${failedResult.remainingAttempts}`,
      status: 'FAILURE',
      ipAddress: clientIp,
    });

    if (failedResult.isLocked) {
      return {
        success: false,
        error: `Consultation desk locked for 5 minutes due to 5 consecutive incorrect PIN attempts.`,
      };
    }

    return {
      success: false,
      error: `Incorrect PIN. ${failedResult.remainingAttempts} attempt(s) remaining before 5-minute lockout.`,
    };
  }

  // 2a. Resolve bound staff identity and verify 24-Hour Role Authorization Policy
  let boundStaffUser: { id: number; role: string } | undefined;
  const cleanStaffLoginId = staffLoginId?.trim();
  if (cleanStaffLoginId) {
    boundStaffUser = sqlite
      .prepare('SELECT id, role FROM staff_users WHERE login_id = ? AND is_active = 1 LIMIT 1')
      .get(cleanStaffLoginId) as { id: number; role: string } | undefined;
    if (!boundStaffUser) {
      return {
        success: false,
        error: 'Specified Staff Login ID is inactive or unknown.',
      };
    }
    const roleMatches = isDoctor(userRole)
      ? isDoctor(boundStaffUser.role as UserRole)
      : !isDoctor(boundStaffUser.role as UserRole);
    if (!roleMatches) {
      return {
        success: false,
        error: 'Desk PIN role does not match the specified Staff Login ID.',
      };
    }
    userRole = boundStaffUser.role as UserRole;
  } else if (userRole === 'admin_doctor') {
    boundStaffUser = sqlite
      .prepare("SELECT id, role FROM staff_users WHERE role = 'admin_doctor' AND is_active = 1 ORDER BY id ASC LIMIT 1")
      .get() as { id: number; role: string } | undefined;
  } else {
    const receptionistMatches = sqlite
      .prepare("SELECT id, role FROM staff_users WHERE role = 'receptionist' AND is_active = 1 ORDER BY id ASC LIMIT 2")
      .all() as { id: number; role: string }[];
    if (receptionistMatches.length === 1) {
      boundStaffUser = receptionistMatches[0];
    }
  }

  // For security reasons, desk PIN can only be used if a user with that role has logged in with full credentials within 24 hours
  const rolePinStatus = getRolePinStatus(userRole);
  if (!rolePinStatus.isActive) {
    const roleTitle = isDoctor(userRole) ? 'Doctor' : 'Staff';
    await logAuditEvent({
      action: 'AUTH_LOGIN_FAILURE',
      actorRole: isDoctor(userRole) ? 'DOCTOR' : 'RECEPTIONIST',
      details: `Desk PIN login rejected: 24-hour authorization window expired for ${roleTitle} role. Full credential authentication required.`,
      status: 'WARNING',
      ipAddress: clientIp,
    });

    return {
      success: false,
      error: `Desk PIN access for ${roleTitle} has expired for security reasons (valid for 24 hours after credential login). Please log in with your Staff ID and Password to re-authorize desk PIN access.`,
    };
  }

  // 2b. If Doctor or per-user MFA is enabled, verify 2nd factor with dual rate limiting
  if (isDoctor(userRole) || boundStaffUser?.id) {
    const pinMfaState = await resolveEffectiveMfa(boundStaffUser?.id);
    if (pinMfaState.enabled && pinMfaState.secret) {
      const mfaOutcome = await verifyDualRateLimitedMfaChallenge({
        mfaCode,
        mfaState: pinMfaState,
        clientIp,
        accountRateKey: `pin:${userRole}`,
        contextLabel: 'PIN-login',
        role: userRole,
      });
      if (!mfaOutcome.ok) {
        return {
          success: false,
          requiresMfa: true,
          role: userRole,
          ...(mfaOutcome.error ? { error: mfaOutcome.error } : {}),
        };
      }
    }
  }

  // 3. Reset failed attempts counter on success
  resetDualRateLimit(clientIp, 'pin:master');

  // User requirement: "remove the default pins after first log in"
  // If the default PIN '1234' was used, permanently eliminate the default PIN from the database
  if (trimmedPin === '1234') {
    if (userRole === 'admin_doctor') {
      sqlite.prepare('UPDATE clinic_settings SET pin_hash = NULL WHERE id = 1').run();
    } else if (userRole === 'receptionist') {
      sqlite.prepare('UPDATE clinic_settings SET staff_pin_hash = NULL WHERE id = 1').run();
    }
    await logAuditEvent({
      action: 'SECURITY_SETTINGS_UPDATED',
      actorRole: isDoctor(userRole) ? 'DOCTOR' : 'RECEPTIONIST',
      details: 'Default consultation desk PIN (1234) permanently eliminated after initial login.',
      status: 'SUCCESS',
      ipAddress: clientIp,
    });
  }

  await logAuditEvent({
    action: 'AUTH_LOGIN_SUCCESS',
    actorRole: isDoctor(userRole) ? 'DOCTOR' : 'RECEPTIONIST',
    details: isDoctor(userRole)
      ? 'Doctor authenticated with full clinical prescribing authority'
      : 'Front desk staff authenticated with triage and patient intake role',
    status: 'SUCCESS',
    ipAddress: clientIp,
  });

  // 4. Create cryptographically signed role session token and set secure HTTP-only cookie
  const userIdToUse = boundStaffUser?.id;
  const token = createSessionToken(userRole, userIdToUse, clientIp);
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: await isSecureConnection(),
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(SESSION_DURATION_MS / 1000), // 12 hours clinical shift window
  });

  const destination = targetRedirect && targetRedirect.startsWith('/') && !targetRedirect.startsWith('//')
    ? targetRedirect
    : '/';

  return { success: true, redirectUrl: destination, role: userRole };
}

export async function lockDeskImpl(): Promise<void> {
  const clientIp = await getClientIp();
  await logAuditEvent({
    action: 'AUTH_LOGOUT',
    details: 'Consultation desk screen locked by user',
    status: 'SUCCESS',
    ipAddress: clientIp,
  });

  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  redirect('/login');
}

/**
 * Emergency Break-Glass access for life-threatening triage (CWE-306 Hardened)
 */
export async function breakGlassEmergencyImpl(
  reason?: string,
  emergencyPin?: string,
  approverCredential?: string,
  approverMfaCode?: string
): Promise<{ success: boolean; redirectUrl?: string; error?: string }> {
  const clientIp = await getClientIp();
  const cleanReason = (reason || '').trim();

  // Enforce mandatory documented justification
  if (cleanReason.length < 15) {
    return {
      success: false,
      error: 'Emergency break-glass access requires a documented clinical justification (minimum 15 characters).',
    };
  }

  // Enforce rate limiting: maximum 2 uses per 60 minutes
  const rateLimit = checkBreakGlassRateLimit(clientIp);
  if (!rateLimit.allowed) {
    await logAuditEvent({
      action: 'AUTH_LOCKOUT',
      actorRole: 'SYSTEM',
      details: `Emergency break-glass rate limit exceeded from ${clientIp}. Access blocked.`,
      status: 'WARNING',
      ipAddress: clientIp,
    });
    return {
      success: false,
      error: `Emergency break-glass limit reached. Retry after ${rateLimit.retryAfterMinutes} minutes or authenticate with Doctor PIN.`,
    };
  }

  const credentialRateLimit = checkDualRateLimit(clientIp, 'breakglass:approver');
  if (!credentialRateLimit.allowed) {
    return {
      success: false,
      error: `Too many failed break-glass credential attempts. Retry after ${credentialRateLimit.retryAfterSeconds} seconds.`,
    };
  }

  // Check clinic security settings
  const settings = await db.query.clinicSettings.findFirst({
    where: eq(clinicSettings.id, 1),
  });

  if (settings?.securityEnabled) {
    const cleanPin = (emergencyPin || '').trim();
    if (!cleanPin) {
      return {
        success: false,
        error: 'Security enabled: Emergency break-glass protocol requires a valid Staff or Doctor PIN.',
      };
    }

    const isStaffValid = settings.staffPinHash ? verifyPinHash(cleanPin, settings.staffPinHash) : false;
    const isDoctorValid = settings.pinHash ? verifyPinHash(cleanPin, settings.pinHash) : false;

    if (!isStaffValid && !isDoctorValid) {
      recordDualRateLimitFailure(clientIp, 'breakglass:approver');
      await logAuditEvent({
        action: 'AUTH_LOGIN_FAILURE',
        actorRole: 'SYSTEM',
        details: `⚠️ UNAUTHORIZED BREAK-GLASS ATTEMPT: Invalid emergency PIN supplied for reason "${cleanReason}"`,
        status: 'FAILURE',
        ipAddress: clientIp,
      });
      return {
        success: false,
        error: 'Invalid emergency PIN. Access denied and unauthorized attempt logged.',
      };
    }
  } else {
    // If security is disabled, verify that system has PIN configured; otherwise deny emergency session elevation
    const cleanPin = (emergencyPin || '').trim();
    const hasAnyPin = Boolean(settings?.pinHash || settings?.staffPinHash);
    if (!hasAnyPin) {
      return {
        success: false,
        error: 'Emergency break-glass access is unavailable until system security credentials are configured.',
      };
    }
    const isStaffValid = settings?.staffPinHash ? verifyPinHash(cleanPin, settings.staffPinHash) : false;
    const isDoctorValid = settings?.pinHash ? verifyPinHash(cleanPin, settings.pinHash) : false;
    if (!isStaffValid && !isDoctorValid) {
      recordDualRateLimitFailure(clientIp, 'breakglass:approver');
      return {
        success: false,
        error: 'Emergency break-glass protocol requires a valid Staff or Doctor PIN.',
      };
    }
  }

  const approverCredentialClean = (approverCredential || '').trim();
  const approverMfaClean = (approverMfaCode || '').trim();
  if (!approverCredentialClean || !approverMfaClean) {
    return {
      success: false,
      error: 'Emergency break-glass requires a second doctor credential and authenticator code.',
    };
  }

  const doctorAccounts = sqlite
    .prepare("SELECT id, password_hash FROM staff_users WHERE LOWER(role) IN ('doctor', 'admin_doctor') AND is_active = 1")
    .all() as Array<{ id: number; password_hash: string }>;
  let approverId: number | undefined;
  for (const account of doctorAccounts) {
    if (account.password_hash && verifyPinHash(approverCredentialClean, account.password_hash)) {
      approverId = account.id;
      break;
    }
  }
  if (!approverId) {
    recordDualRateLimitFailure(clientIp, 'breakglass:approver');
    await logAuditEvent({
      action: 'AUTH_LOGIN_FAILURE',
      actorRole: 'SYSTEM',
      details: `Unauthorized break-glass attempt: second doctor credential failed for reason "${cleanReason}"`,
      status: 'FAILURE',
      ipAddress: clientIp,
    });
    return { success: false, error: 'Second doctor approval credential is invalid.' };
  }

  const approverMfaState = await resolveEffectiveMfa(approverId);
  if (approverMfaState.enabled && approverMfaState.secret) {
    const { valid: approvalMfaValid } = await verifyAndConsumeMfaCode(
      approverMfaClean,
      approverMfaState
    );
    if (!approvalMfaValid) {
      recordDualRateLimitFailure(clientIp, 'breakglass:approver');
      await logAuditEvent({
        action: 'AUTH_LOGIN_FAILURE',
        actorRole: 'SYSTEM',
        details: `Unauthorized break-glass attempt: second-factor verification failed for approver ${approverId}`,
        status: 'FAILURE',
        ipAddress: clientIp,
      });
      return { success: false, error: 'Second doctor authenticator code is invalid.' };
    }
  }

  resetDualRateLimit(clientIp, 'breakglass:approver');
  recordBreakGlassAttempt(clientIp);

  await logAuditEvent({
    action: 'AUTH_LOGIN_SUCCESS',
    actorRole: 'SYSTEM',
    details: `⚠️ EMERGENCY BREAK-GLASS TRIGGERED: Reason: "${cleanReason}". Second doctor approval by user ${approverId}. Direct patient history view granted for 30 minutes.`,
    status: 'WARNING',
    ipAddress: clientIp,
  });

  const token = createSessionToken('receptionist', undefined, clientIp);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: await isSecureConnection(),
    sameSite: 'lax',
    path: '/',
    maxAge: 30 * 60, // 30-minute emergency access window
  });

  return { success: true, redirectUrl: '/patients' };
}


/**
 * Allows an authenticated Doctor or Staff member on the local terminal to elevate
 * their active session to Admin Doctor by verifying the Doctor Master PIN or Admin Doctor Password.
 */
export async function elevateToAdminDoctorImpl(
  credential: string,
  mfaCode?: string
): Promise<{ success: boolean; error?: string; requiresMfa?: boolean }> {
  const cleanCred = credential.trim();
  if (!cleanCred) {
    return { success: false, error: 'Please enter the Doctor Master PIN or Admin Password.' };
  }

  const clientIp = await getClientIp();
  const rateLimitStatus = checkDualRateLimit(clientIp, 'elevate:admin');
  if (!rateLimitStatus.allowed) {
    return {
      success: false,
      error: `Too many failed elevation attempts. Please wait ${rateLimitStatus.retryAfterSeconds ?? 60} seconds.`,
    };
  }

  const settings = sqlite
    .prepare('SELECT pin_hash, mfa_enabled, mfa_secret, mfa_backup_codes FROM clinic_settings WHERE id = 1')
    .get() as
    | {
        pin_hash?: string | null;
        mfa_enabled?: number | null;
        mfa_secret?: string | null;
        mfa_backup_codes?: string | null;
      }
    | undefined;

  let isValid = false;
  let adminUserId: number | undefined = undefined;

  // 1. Verify against Doctor Master PIN (if configured)
  if (settings?.pin_hash && verifyPinHash(cleanCred, settings.pin_hash)) {
    isValid = true;
    const adminUser = sqlite
      .prepare("SELECT id FROM staff_users WHERE role = 'admin_doctor' AND is_active = 1 LIMIT 1")
      .get() as { id: number } | undefined;
    if (adminUser?.id) adminUserId = adminUser.id;
  }

  // 2. Verify against any active Admin Doctor account's password in staff_users
  if (!isValid) {
    const adminUsers = sqlite
      .prepare("SELECT id, password_hash, login_id FROM staff_users WHERE role = 'admin_doctor' AND is_active = 1")
      .all() as { id: number; password_hash?: string | null; login_id: string }[];

    for (const admin of adminUsers) {
      if (admin.password_hash && verifyPinHash(cleanCred, admin.password_hash)) {
        isValid = true;
        adminUserId = admin.id;
        break;
      }
    }
  }

  if (!isValid) {
    recordDualRateLimitFailure(clientIp, 'elevate:admin');
    await logAuditEvent({
      action: 'AUTH_LOGIN_FAILURE',
      actorRole: 'DOCTOR',
      details: 'Failed elevation attempt to Admin Doctor authority (incorrect PIN/password)',
      status: 'FAILURE',
      ipAddress: clientIp,
    });
    return {
      success: false,
      error: 'Invalid Doctor Master PIN or Admin Password. Elevation denied.',
    };
  }

  const elevateMfaState = await resolveEffectiveMfa(adminUserId);
  if (elevateMfaState.enabled && elevateMfaState.secret) {
    const mfaOutcome = await verifyDualRateLimitedMfaChallenge({
      mfaCode,
      mfaState: elevateMfaState,
      clientIp,
      accountRateKey: `elevate:${adminUserId ?? 'master'}`,
      contextLabel: 'Admin elevation',
      role: 'admin_doctor',
    });
    if (!mfaOutcome.ok) {
      return {
        success: false,
        requiresMfa: true,
        error:
          mfaOutcome.error ||
          'Two-Factor Authentication code is required to elevate privileges to Admin Doctor.',
      };
    }
  }

  // Reset rate limits on success
  resetDualRateLimit(clientIp, 'elevate:admin');

  // Mint cryptographically signed admin_doctor session token
  const token = createSessionToken('admin_doctor', adminUserId, clientIp);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: await isSecureConnection(),
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(SESSION_DURATION_MS / 1000),
  });

  await logAuditEvent({
    action: 'AUTH_LOGIN_SUCCESS',
    actorRole: 'ADMIN_DOCTOR',
    details: 'Session elevated to Chief Medical Officer (Admin Doctor) authority',
    status: 'SUCCESS',
    ipAddress: clientIp,
  });

  try {
    revalidatePath('/settings');
    revalidatePath('/', 'layout');
  } catch {}
  return { success: true };
}

