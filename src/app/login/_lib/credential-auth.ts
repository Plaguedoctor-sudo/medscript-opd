import { cookies } from 'next/headers';
import { sqlite } from '@/db';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import {
  hashPin,
  verifyPinHash,
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_DURATION_MS,
  getCurrentUser,
  getCurrentUserRole,
  UserRole,
  isDoctor,
} from '@/lib/auth';
import { SafeStaffUser } from '@/types';
import {
  getClientIp,
  checkPinRateLimit,
  recordFailedPinAttempt,
  resetPinRateLimit,
} from '@/lib/rate-limiter';
import { logAuditEvent } from '@/lib/audit';
import {
  resolveEffectiveMfa,
} from '@/lib/user-mfa';
import { validateCredentialPolicy } from '@/lib/crypto-storage';
import {
  LoginResult,
  isSecureConnection,
  verifyDualRateLimitedMfaChallenge,
} from './shared';
import { loginWithPinImpl } from './pin-auth';

/**
 * Authenticates an individual staff member using their Login ID and Password
 */
export async function loginWithCredentialsImpl(
  loginId: string,
  password: string,
  targetRedirect?: string,
  mfaCode?: string
): Promise<LoginResult & { user?: SafeStaffUser }> {
  const cleanLoginId = loginId.trim().toLowerCase();
  const cleanPassword = password.trim();
  const clientIp = await getClientIp();

  if (!cleanLoginId || !cleanPassword) {
    return { success: false, error: 'Please enter both your Login ID and Password.' };
  }

  // 1. Check rate limit on both Client IP and Target Account (Anti-Distributed Brute Force)
  const rateLimitStatus = checkPinRateLimit(clientIp);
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
      error: `Access temporarily locked due to repeated incorrect attempts. Please retry in ${retrySeconds} seconds.`,
    };
  }

  const accountKey = `user:${cleanLoginId}`;
  const accountRateLimit = checkPinRateLimit(accountKey);
  if (!accountRateLimit.allowed) {
    const accountRetrySeconds = accountRateLimit.retryAfterSeconds ?? 60;
    await logAuditEvent({
      action: 'AUTH_LOCKOUT',
      details: `Account rate limit triggered: Account '${cleanLoginId}' locked out for ${accountRetrySeconds}s`,
      status: 'WARNING',
      ipAddress: clientIp,
    });
    return {
      success: false,
      error: `This account has been temporarily locked due to repeated incorrect attempts. Please retry in ${accountRetrySeconds} seconds.`,
    };
  }

  // 2. Fetch user by login_id
  const user = sqlite
    .prepare('SELECT * FROM staff_users WHERE LOWER(login_id) = ?')
    .get(cleanLoginId) as {
      id: number;
      login_id: string;
      password_hash: string;
      name: string;
      role: UserRole;
      sub_role?: string | null;
      department?: string | null;
      phone?: string | null;
      email?: string | null;
      qualifications?: string | null;
      reg_number?: string | null;
      is_active: number;
      password_updated_at?: number | null;
    } | undefined;

  if (!user) {
    // Constant-time execution against dummy hash to prevent timing side-channel and user enumeration (OWASP WSTG-IDNT-04, WSTG-ATHN-02)
    const DUMMY_SCRYPT_HASH =
      'scrypt:v1:00000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000';
    verifyPinHash(cleanPassword, DUMMY_SCRYPT_HASH);

    const failedResult = recordFailedPinAttempt(clientIp);
    recordFailedPinAttempt(accountKey);
    await logAuditEvent({
      action: 'AUTH_LOGIN_FAILURE',
      details: `Failed login attempt for unknown Login ID '${cleanLoginId}'. Remaining attempts: ${failedResult.remainingAttempts}`,
      status: 'FAILURE',
      ipAddress: clientIp,
    });

    if (failedResult.isLocked) {
      return {
        success: false,
        error: 'Consultation desk locked for 5 minutes due to consecutive incorrect login attempts.',
      };
    }

    return {
      success: false,
      error: `Invalid Login ID or Password. ${failedResult.remainingAttempts} attempt(s) remaining before lockout.`,
    };
  }

  if (!Boolean(user.is_active)) {
    return {
      success: false,
      error: 'This account has been deactivated. Please contact your Chief Medical Officer (Admin Doctor).',
    };
  }

  // 2b. Block un-provisioned accounts and banned default passwords (CWE-798 compliance)
  if (!user.password_hash) {
    return {
      success: false,
      error: 'This account has not been provisioned with a secure password. Please contact your Administrator.',
    };
  }

  const BANNED_DEFAULT_PASSWORDS = [
    'admin123',
    'doctor123',
    'nurse123',
    'reception123',
    'lab123',
    'pharmacy123',
    'pharm123',
    'manager123',
    'password123',
    'admin1234',
    '12345678',
  ];

  if (BANNED_DEFAULT_PASSWORDS.includes(cleanPassword.toLowerCase())) {
    await logAuditEvent({
      action: 'SECURITY_ALERT_TRIGGERED',
      actorRole: 'ANONYMOUS',
      details: `Authentication blocked: Attempt to log in with decommissioned default password on account '${cleanLoginId}'`,
      status: 'FAILURE',
      ipAddress: clientIp,
    });
    return {
      success: false,
      error: 'Default passwords are permanently prohibited by system security policy. Please use your custom private credentials.',
    };
  }

  // 3. Verify password
  if (!verifyPinHash(cleanPassword, user.password_hash)) {
    const failedResult = recordFailedPinAttempt(clientIp);
    recordFailedPinAttempt(accountKey);
    await logAuditEvent({
      action: 'AUTH_LOGIN_FAILURE',
      details: `Failed password attempt for '${user.name}' (${cleanLoginId}). Remaining attempts: ${failedResult.remainingAttempts}`,
      status: 'FAILURE',
      ipAddress: clientIp,
    });

    if (failedResult.isLocked) {
      return {
        success: false,
        error: 'Consultation desk locked for 5 minutes due to consecutive incorrect login attempts.',
      };
    }

    return {
      success: false,
      error: `Invalid Login ID or Password. ${failedResult.remainingAttempts} attempt(s) remaining before lockout.`,
    };
  }

  // 3b. Enforce MFA whenever enabled on the user account (all roles) or legacy clinic-wide MFA for doctors.
  //     No session, desk-PIN authorization, or login side effects are granted until verified.
  const userMfaState = await resolveEffectiveMfa(user.id);
  if (userMfaState.enabled && userMfaState.secret && (userMfaState.source === 'user' || isDoctor(user.role))) {
    const mfaOutcome = await verifyDualRateLimitedMfaChallenge({
      mfaCode,
      mfaState: userMfaState,
      clientIp,
      accountRateKey: accountKey,
      contextLabel: 'Password-login',
      role: user.role,
    });
    if (!mfaOutcome.ok) {
      return {
        success: false,
        requiresMfa: true,
        role: user.role,
        ...(mfaOutcome.error ? { error: mfaOutcome.error } : {}),
      };
    }
  }

  // 4. Success: reset rate limit & update last login
  resetPinRateLimit(clientIp);
  resetPinRateLimit(accountKey);
  sqlite.prepare('UPDATE staff_users SET last_login_at = ? WHERE id = ?').run(Date.now(), user.id);

  // User requirement: "remove the default pins after first log in"
  // If the factory default PIN '1234' is still configured in clinic settings, eliminate it permanently
  try {
    const clinic = sqlite.prepare('SELECT pin_hash, staff_pin_hash FROM clinic_settings WHERE id = 1').get() as {
      pin_hash?: string | null;
      staff_pin_hash?: string | null;
    } | undefined;
    if (clinic?.pin_hash && verifyPinHash('1234', clinic.pin_hash)) {
      sqlite.prepare('UPDATE clinic_settings SET pin_hash = NULL WHERE id = 1').run();
      await logAuditEvent({
        action: 'SECURITY_SETTINGS_UPDATED',
        actorRole: user.role === 'admin_doctor' ? 'DOCTOR' : 'STAFF',
        details: 'Default consultation desk PIN (1234) permanently eliminated upon staff login.',
        status: 'SUCCESS',
        ipAddress: clientIp,
      });
    }
    if (clinic?.staff_pin_hash && verifyPinHash('1234', clinic.staff_pin_hash)) {
      sqlite.prepare('UPDATE clinic_settings SET staff_pin_hash = NULL WHERE id = 1').run();
    }
  } catch {}

  // 5. Create and set cryptographic session token
  const sessionToken = createSessionToken(user.role, user.id, clientIp);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    secure: await isSecureConnection(),
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(SESSION_DURATION_MS / 1000), // 12 hours max shift
  });

  await logAuditEvent({
    action: 'AUTH_LOGIN_SUCCESS',
    actorRole: user.role.toUpperCase(),
    details: `Staff member '${user.name}' logged in successfully as ${user.role} (${cleanLoginId}). Authorized 24-hour desk PIN access for ${user.role}.`,
    status: 'SUCCESS',
    ipAddress: clientIp,
  });

  const safeUser: SafeStaffUser = {
    id: user.id,
    loginId: user.login_id,
    name: user.name,
    role: user.role,
    subRole: user.sub_role,
    department: user.department,
    phone: user.phone,
    email: user.email,
    qualifications: user.qualifications,
    regNumber: user.reg_number,
    isActive: Boolean(user.is_active),
    passwordUpdatedAt: user.password_updated_at || null,
  };

  return {
    success: true,
    redirectUrl: targetRedirect || '/',
    role: user.role,
    user: safeUser,
    isDefaultPassword: false,
  };
}

export async function loginWithCredentialsFormImpl(formData: FormData): Promise<void> {
  const loginId = (formData.get('loginId') as string) || '';
  const password = (formData.get('password') as string) || '';
  const redirectTarget = (formData.get('redirect') as string) || '/';
  const mfaCode = (formData.get('mfaCode') as string) || undefined;

  const result = await loginWithCredentialsImpl(loginId, password, redirectTarget, mfaCode);
  if (!result.success) {
    const errorParam = encodeURIComponent(result.error || 'Authentication failed. Please check your credentials.');
    redirect(`/login?error=${errorParam}&redirect=${encodeURIComponent(redirectTarget)}`);
  }
  redirect(result.redirectUrl || '/');
}

export async function loginWithPinFormImpl(formData: FormData): Promise<void> {
  const pin = (formData.get('pin') as string) || '';
  const redirectTarget = (formData.get('redirect') as string) || '/';
  const mfaCode = (formData.get('mfaCode') as string) || undefined;

  const result = await loginWithPinImpl(pin, redirectTarget, mfaCode);
  if (!result.success) {
    const errorParam = encodeURIComponent(result.error || 'PIN authentication failed.');
    redirect(`/login?error=${errorParam}&redirect=${encodeURIComponent(redirectTarget)}`);
  }
  redirect(result.redirectUrl || '/');
}

/**
 * Logs out the active user session and redirects to /login
 */
export async function logoutUserImpl(): Promise<{ success: boolean }> {
  const clientIp = await getClientIp();
  const currentRole = await getCurrentUserRole();
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);

  await logAuditEvent({
    action: 'AUTH_LOGOUT',
    actorRole: currentRole.toUpperCase(),
    details: 'User logged out of consultation desk',
    status: 'SUCCESS',
    ipAddress: clientIp,
  });

  redirect('/login');
}


/**
 * Checks whether the clinic system requires initial sovereign administrator provisioning.
 * Returns true if no staff accounts exist, or if the primary admin has no password configured.
 */
export async function getSetupStatusImpl(): Promise<{ setupRequired: boolean; doctorName: string }> {
  try {
    const adminUser = sqlite
      .prepare("SELECT id, name, login_id, password_hash FROM staff_users WHERE role = 'admin_doctor' AND is_active = 1 LIMIT 1")
      .get() as { id: number; name: string; login_id: string; password_hash: string | null } | undefined;

    const clinic = sqlite
      .prepare('SELECT doctor_name FROM clinic_settings WHERE id = 1')
      .get() as { doctor_name?: string } | undefined;

    const doctorName = clinic?.doctor_name || 'Plaguedoctor-sudo';

    if (!adminUser || !adminUser.password_hash || adminUser.password_hash.startsWith('DISABLED:')) {
      return { setupRequired: true, doctorName };
    }

    return { setupRequired: false, doctorName };
  } catch {
    return { setupRequired: true, doctorName: 'Doctor' };
  }
}

/**
 * Initializes the Sovereign Administrator (CMO) account with custom credentials.
 * Only callable when no active administrator password exists (CWE-306 protection).
 * Hardened: completely blocks default passwords (CWE-798 compliance).
 */
export async function setupInitialAdminAccountImpl(
  loginId: string,
  password: string,
  confirmPassword: string,
  doctorName?: string
): Promise<{ success: boolean; error?: string; redirectUrl?: string }> {
  const clientIp = await getClientIp();

  // 1. Verify that setup is required
  const { setupRequired } = await getSetupStatusImpl();
  if (!setupRequired) {
    await logAuditEvent({
      action: 'SECURITY_ALERT_TRIGGERED',
      actorRole: 'ANONYMOUS',
      details: 'Rejected attempt to call initial admin setup when admin account is already provisioned',
      status: 'FAILURE',
      ipAddress: clientIp,
    });
    return { success: false, error: 'System administrator account is already provisioned.' };
  }

  const cleanLoginId = loginId.trim().toLowerCase();
  const cleanPassword = password.trim();

  // 2. Validate Login ID
  if (!cleanLoginId || cleanLoginId.length < 3) {
    return { success: false, error: 'Login ID must be at least 3 characters long.' };
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(cleanLoginId)) {
    return { success: false, error: 'Login ID can only contain letters, numbers, hyphens, and underscores.' };
  }

  // 3. Reject confirm mismatch
  if (cleanPassword !== confirmPassword.trim()) {
    return { success: false, error: 'Password and Confirm Password do not match.' };
  }

  // 4. Validate credential complexity policy
  const policy = validateCredentialPolicy(cleanPassword, { minLength: 8, requireComplexity: true });
  if (!policy.valid) {
    return { success: false, error: policy.reason || 'Password does not meet security criteria.' };
  }

  // 5. Explicitly reject any factory defaults
  const BANNED_DEFAULT_PASSWORDS = [
    'admin123',
    'doctor123',
    'nurse123',
    'reception123',
    'lab123',
    'pharmacy123',
    'pharm123',
    'manager123',
    'password123',
    'admin1234',
    '12345678',
  ];
  if (BANNED_DEFAULT_PASSWORDS.includes(cleanPassword.toLowerCase()) || cleanPassword.toLowerCase() === `${cleanLoginId}123`) {
    return {
      success: false,
      error: 'Cannot use a factory default or predictable password. Please choose a strong private passphrase.',
    };
  }

  const passwordHash = hashPin(cleanPassword);
  const now = Date.now();
  const effectiveName = (doctorName || '').trim() || 'Plaguedoctor-sudo';

  try {
    const existingAdmin = sqlite
      .prepare("SELECT id FROM staff_users WHERE role = 'admin_doctor' LIMIT 1")
      .get() as { id: number } | undefined;

    let adminId: number;

    if (existingAdmin) {
      sqlite
        .prepare(`
          UPDATE staff_users
          SET login_id = ?, password_hash = ?, name = ?, password_updated_at = ?, is_active = 1
          WHERE id = ?
        `)
        .run(cleanLoginId, passwordHash, effectiveName, now, existingAdmin.id);
      adminId = existingAdmin.id;
    } else {
      const info = sqlite
        .prepare(`
          INSERT INTO staff_users (login_id, password_hash, name, role, sub_role, department, is_active, password_updated_at, created_at)
          VALUES (?, ?, ?, 'admin_doctor', 'Chief Medical Officer & Hospital Admin', 'Administration & OPD', 1, ?, ?)
        `)
        .run(cleanLoginId, passwordHash, effectiveName, now, now);
      adminId = Number(info.lastInsertRowid);
    }

    try {
      sqlite
        .prepare('UPDATE clinic_settings SET doctor_name = ?, security_enabled = 1, rbac_enabled = 1 WHERE id = 1')
        .run(effectiveName);
    } catch {}

    await logAuditEvent({
      action: 'SECURITY_SETTINGS_UPDATED',
      actorRole: 'ADMIN_DOCTOR',
      details: `Primary Administrator account '${cleanLoginId}' successfully provisioned with custom credentials. Default credentials eliminated.`,
      status: 'SUCCESS',
      ipAddress: clientIp,
    });

    const sessionToken = createSessionToken('admin_doctor', adminId, clientIp);
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: await isSecureConnection(),
      sameSite: 'lax',
      path: '/',
      maxAge: Math.floor(SESSION_DURATION_MS / 1000),
    });

    return { success: true, redirectUrl: '/' };
  } catch (err) {
    console.error('Failed to setup admin account:', err);
    return { success: false, error: 'Failed to configure administrator account. Please check server logs.' };
  }
}


/**
 * Allows the currently authenticated staff member or doctor to update their own password.
 * Revokes any stale sessions and enforces credential complexity requirements.
 */
export async function changeOwnPasswordImpl(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
): Promise<{ success: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Authentication required. Please log in first.' };
  }

  const cleanCurrent = currentPassword.trim();
  const cleanNew = newPassword.trim();
  const cleanConfirm = confirmPassword.trim();

  if (!cleanCurrent || !cleanNew || !cleanConfirm) {
    return { success: false, error: 'Current password, new password, and confirmation are required.' };
  }

  if (cleanNew !== cleanConfirm) {
    return { success: false, error: 'New password and confirmation do not match.' };
  }

  // Retrieve user record including current password_hash
  const dbUser = sqlite
    .prepare('SELECT id, password_hash, name, role, login_id FROM staff_users WHERE id = ?')
    .get(user.id) as {
      id: number;
      password_hash: string;
      name: string;
      role: UserRole;
      login_id: string;
    } | undefined;

  if (!dbUser) {
    return { success: false, error: 'Staff account not found.' };
  }

  // Verify current password
  if (!verifyPinHash(cleanCurrent, dbUser.password_hash)) {
    const clientIp = await getClientIp();
    await logAuditEvent({
      action: 'SECURITY_ALERT_TRIGGERED',
      actorRole: user.role.toUpperCase(),
      details: `Failed password change attempt: incorrect current password for '${user.name}' (${user.loginId})`,
      status: 'FAILURE',
      ipAddress: clientIp,
    });
    return { success: false, error: 'Current password does not match.' };
  }

  // Check complexity and length policy
  const policy = validateCredentialPolicy(cleanNew, { minLength: 8, requireComplexity: true });
  if (!policy.valid) {
    return { success: false, error: policy.reason || 'New password does not meet security criteria.' };
  }

  // Block default seed passwords
  const forbidden = [
    'admin123',
    'doctor123',
    'nurse123',
    'reception123',
    'lab123',
    'password123',
    `${dbUser.login_id}123`,
  ];
  if (forbidden.includes(cleanNew.toLowerCase())) {
    return {
      success: false,
      error: 'Cannot use a known default or trivial password. Please choose a strong unique passphrase.',
    };
  }

  const now = Date.now();
  const newHash = hashPin(cleanNew);

  sqlite
    .prepare('UPDATE staff_users SET password_hash = ?, password_updated_at = ? WHERE id = ?')
    .run(newHash, now, user.id);

  const clientIp = await getClientIp();

  // Update session cookie with the new timestamp so current user is not logged out
  const newToken = createSessionToken(dbUser.role, user.id, clientIp);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, newToken, {
    httpOnly: true,
    secure: await isSecureConnection(),
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(SESSION_DURATION_MS / 1000),
  });
  await logAuditEvent({
    action: 'PASSWORD_ROTATED',
    actorRole: user.role.toUpperCase(),
    details: `Staff member '${user.name}' successfully changed their password. Default credentials revoked.`,
    status: 'SUCCESS',
    ipAddress: clientIp,
  });

  revalidatePath('/');
  return { success: true };
}

