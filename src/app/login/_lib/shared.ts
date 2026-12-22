import { headers } from 'next/headers';
import {
  UserRole,
} from '@/lib/auth';
import {
  checkPinRateLimit,
  recordFailedPinAttempt,
  resetPinRateLimit,
} from '@/lib/rate-limiter';
import { logAuditEvent } from '@/lib/audit';
import {
  verifyAndConsumeMfaCode,
  EffectiveMfaState,
} from '@/lib/user-mfa';

export async function isSecureConnection(): Promise<boolean> {
  try {
    const headerList = await headers();
    const proto = headerList.get('x-forwarded-proto');
    if (proto) {
      return proto.toLowerCase() === 'https';
    }
    const referer = headerList.get('referer');
    if (referer && referer.startsWith('https://')) {
      return true;
    }
    const origin = headerList.get('origin');
    if (origin && origin.startsWith('https://')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export interface LoginResult {
  success: boolean;
  error?: string;
  redirectUrl?: string;
  role?: UserRole;
  requiresMfa?: boolean;
  isDefaultPassword?: boolean;
}

export function checkDualRateLimit(clientIp: string, targetKey: string) {
  const ipStatus = checkPinRateLimit(clientIp);
  const targetStatus = checkPinRateLimit(targetKey);
  if (ipStatus.allowed && targetStatus.allowed) return { allowed: true as const };
  return {
    allowed: false as const,
    retryAfterSeconds: Math.max(
      ipStatus.retryAfterSeconds ?? 0,
      targetStatus.retryAfterSeconds ?? 0
    ),
  };
}

export async function verifyDualRateLimitedMfaChallenge(params: {
  mfaCode?: string;
  mfaState: EffectiveMfaState;
  clientIp: string;
  accountRateKey: string;
  contextLabel: string;
  role: UserRole;
}): Promise<{ ok: true; usedBackupCode: boolean } | { ok: false; requiresMfa: true; error?: string }> {
  const [mfaIpKey, mfaUserKey] = [
    `mfa-login:ip:${params.clientIp}`,
    `mfa-login:user:${params.accountRateKey}`,
  ];
  const mfaRateLimit = checkDualRateLimit(mfaIpKey, mfaUserKey);
  if (!mfaRateLimit.allowed) {
    const retrySeconds = mfaRateLimit.retryAfterSeconds ?? 60;
    await logAuditEvent({
      action: 'AUTH_LOCKOUT',
      actorRole: 'DOCTOR',
      details: `${params.contextLabel} 2FA verification rate limited for ${retrySeconds}s`,
      status: 'WARNING',
      ipAddress: params.clientIp,
    });
    return {
      ok: false,
      requiresMfa: true,
      error: `Too many incorrect authenticator codes. Please retry in ${retrySeconds} seconds.`,
    };
  }

  const trimmedMfa = (params.mfaCode || '').trim();
  if (!trimmedMfa) {
    return { ok: false, requiresMfa: true };
  }

  const { valid: isMfaValid, usedBackupCode } = await verifyAndConsumeMfaCode(
    trimmedMfa,
    params.mfaState
  );

  if (!isMfaValid) {
    recordDualRateLimitFailure(mfaIpKey, mfaUserKey);
    await logAuditEvent({
      action: 'AUTH_LOGIN_FAILURE',
      actorRole: 'DOCTOR',
      details: `Failed ${params.contextLabel} 2FA verification (incorrect authenticator or recovery code)`,
      status: 'FAILURE',
      ipAddress: params.clientIp,
    });
    return {
      ok: false,
      requiresMfa: true,
      error: 'Incorrect 6-digit Authenticator code or recovery code. Please check your app.',
    };
  }

  resetDualRateLimit(mfaIpKey, mfaUserKey);

  await logAuditEvent({
    action: 'MFA_VERIFIED',
    actorRole: 'DOCTOR',
    details: usedBackupCode
      ? `${params.contextLabel} 2FA verified using single-use emergency backup recovery code`
      : `${params.contextLabel} 2FA verified using TOTP Authenticator code`,
    status: 'SUCCESS',
    ipAddress: params.clientIp,
  });

  return { ok: true, usedBackupCode };
}

export function recordDualRateLimitFailure(clientIp: string, targetKey: string): void {
  recordFailedPinAttempt(clientIp);
  recordFailedPinAttempt(targetKey);
}

export function resetDualRateLimit(clientIp: string, targetKey: string): void {
  resetPinRateLimit(clientIp);
  resetPinRateLimit(targetKey);
}
