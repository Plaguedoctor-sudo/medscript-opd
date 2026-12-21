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
import { SafeStaffUser } from '@/types';
import { getClientIp } from './rate-limiter';
import { resolveEffectiveMfa, verifyAndConsumeMfaCode } from './user-mfa';

import {
  ROLE_PIN_WINDOW_MS,
  type RolePinStatus,
  getRolePinStatus,
  getSessionSecret,
  safeCompare,
  hashPin,
  verifyPinHash,
  signGatewayIp,
  verifyGatewaySignature,
} from './auth-core/pin-crypto';
import {
  SESSION_COOKIE_NAME,
  SESSION_DURATION_MS,
  type UserRole,
  type ParsedSessionToken,
  isValidUserRole,
  computeSubnetFingerprint,
  createSessionToken,
  revokeAllSessions,
  revokeStaffSessions,
  parseSessionToken,
  verifySessionToken,
  isAdminDoctor,
  isDoctor,
  isNurse,
  isReceptionist,
  isLabTech,
  isPharmacist,
  isHospitalManager,
} from './auth-core/session-token';
import {
  type Permission,
  ROLE_PERMISSIONS,
  canDo,
  type RoleScope,
  getRoleScope,
} from '@/lib/role-scope';

export {
  ROLE_PIN_WINDOW_MS,
  type RolePinStatus,
  getRolePinStatus,
  getSessionSecret,
  safeCompare,
  hashPin,
  verifyPinHash,
  signGatewayIp,
  verifyGatewaySignature,
  SESSION_COOKIE_NAME,
  SESSION_DURATION_MS,
  type UserRole,
  type ParsedSessionToken,
  isValidUserRole,
  computeSubnetFingerprint,
  createSessionToken,
  revokeAllSessions,
  revokeStaffSessions,
  parseSessionToken,
  verifySessionToken,
  isAdminDoctor,
  isDoctor,
  isNurse,
  isReceptionist,
  isLabTech,
  isPharmacist,
  isHospitalManager,
  type Permission,
  ROLE_PERMISSIONS,
  canDo,
  type RoleScope,
  getRoleScope,
};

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
      minPinLength: settings?.minPinLength ?? 6,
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
      minPinLength: 6,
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

async function isLocalHostRequest(): Promise<boolean> {
  try {
    const headerList = await headers();
    const verifiedIp = headerList.get('x-medscript-verified-ip');
    if (!verifiedIp) return false;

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
    return;
  }

  const destination = redirectPath ? `/login?redirect=${encodeURIComponent(redirectPath)}` : '/login';
  redirect(destination);
}

export async function requireRole(allowedRoles: UserRole[] = ['doctor', 'admin_doctor'], redirectPath = '/'): Promise<UserRole> {
  await requireAuth(redirectPath);
  const role = await getCurrentUserRole();

  if (role === 'admin_doctor') return role;
  if (allowedRoles.includes(role)) return role;
  if (allowedRoles.includes('doctor') && role === 'doctor') return role;

  redirect('/?unauthorized=access_denied_role_' + role);
}

export async function isAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const clientIp = await getClientIp();
  if (verifySessionToken(token, clientIp)) return true;

  const { securityEnabled } = await getSecurityConfig();
  if (!securityEnabled && (await isLocalHostRequest())) {
    return true;
  }

  return false;
}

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
