'use server';

import type { AuditAction, AuditStatus } from '@/lib/audit';
import type { SafeStaffUser } from '@/types';
import type { LoginResult } from './_lib/shared';
import type { SecurityUpdateResult } from './_lib/security-mfa';
import type { CreateStaffUserInput, UpdateStaffUserInput } from './_lib/staff-management';
import {
  loginWithPinImpl,
  lockDeskImpl,
  breakGlassEmergencyImpl,
  elevateToAdminDoctorImpl,
} from './_lib/pin-auth';
import {
  updateSecuritySettingsImpl,
  setupMfaImpl,
  confirmAndEnableMfaImpl,
  disableMfaImpl,
  logClinicalAuditImpl,
  runDatabaseDiagnosticsImpl,
} from './_lib/security-mfa';
import {
  loginWithCredentialsImpl,
  loginWithCredentialsFormImpl,
  loginWithPinFormImpl,
  logoutUserImpl,
  getSetupStatusImpl,
  setupInitialAdminAccountImpl,
  changeOwnPasswordImpl,
} from './_lib/credential-auth';
import {
  getStaffUsersImpl,
  getActiveStaffUsersForLoginImpl,
  createStaffUserImpl,
  updateStaffUserImpl,
  toggleStaffUserStatusImpl,
  deleteStaffUserImpl,
  revokeStaffSessionImpl,
} from './_lib/staff-management';

export type { LoginResult, SecurityUpdateResult, CreateStaffUserInput, UpdateStaffUserInput };

export async function loginWithPin(pin: string, targetRedirect?: string, mfaCode?: string, staffLoginId?: string): Promise<LoginResult> {
  return loginWithPinImpl(pin, targetRedirect, mfaCode, staffLoginId);
}

export async function lockDeskAction(): Promise<void> {
  return lockDeskImpl();
}

export async function breakGlassEmergencyAction(
  reason: string,
  approverLoginId?: string,
  approverPassword?: string,
  approverMfaCode?: string
) {
  return breakGlassEmergencyImpl(reason, approverLoginId, approverPassword, approverMfaCode);
}

export async function updateSecuritySettings(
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
  return updateSecuritySettingsImpl(
    enabled,
    pin,
    confirmPin,
    autoLockMinutes,
    staffPin,
    confirmStaffPin,
    rbacEnabled,
    rotationDays,
    minPinLength,
    enforceComplexity,
    mfaCode
  );
}

export async function setupMfaAction() {
  return setupMfaImpl();
}

export async function confirmAndEnableMfaAction(
  enrollmentToken: string,
  verificationCode: string,
  pin?: string
) {
  return confirmAndEnableMfaImpl(enrollmentToken, verificationCode, pin);
}

export async function disableMfaAction(pin: string) {
  return disableMfaImpl(pin);
}

export async function logClinicalAuditAction(
  action: AuditAction,
  details: string,
  status: AuditStatus = 'SUCCESS'
): Promise<void> {
  return logClinicalAuditImpl(action, details, status);
}

export async function runDatabaseDiagnostics() {
  return runDatabaseDiagnosticsImpl();
}

export async function loginWithCredentials(
  loginId: string,
  password: string,
  targetRedirect?: string,
  mfaCode?: string
): Promise<LoginResult & { user?: SafeStaffUser }> {
  return loginWithCredentialsImpl(loginId, password, targetRedirect, mfaCode);
}

export async function loginWithCredentialsForm(formData: FormData): Promise<void> {
  return loginWithCredentialsFormImpl(formData);
}

export async function loginWithPinForm(formData: FormData): Promise<void> {
  return loginWithPinFormImpl(formData);
}

export async function logoutUser(): Promise<{ success: boolean }> {
  return logoutUserImpl();
}

export async function getStaffUsers(): Promise<SafeStaffUser[]> {
  return getStaffUsersImpl();
}

export async function getActiveStaffUsersForLogin(): Promise<SafeStaffUser[]> {
  return getActiveStaffUsersForLoginImpl();
}

export async function getSetupStatus(): Promise<{ setupRequired: boolean; doctorName: string }> {
  return getSetupStatusImpl();
}

export async function setupInitialAdminAccount(
  loginId: string,
  password: string,
  confirmPassword: string,
  doctorName?: string
) {
  return setupInitialAdminAccountImpl(loginId, password, confirmPassword, doctorName);
}

export async function createStaffUser(input: CreateStaffUserInput) {
  return createStaffUserImpl(input);
}

export async function updateStaffUser(id: number, input: UpdateStaffUserInput) {
  return updateStaffUserImpl(id, input);
}

export async function changeOwnPasswordAction(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
) {
  return changeOwnPasswordImpl(currentPassword, newPassword, confirmPassword);
}

export async function toggleStaffUserStatus(id: number, isActive: boolean) {
  return toggleStaffUserStatusImpl(id, isActive);
}

export async function deleteStaffUser(id: number) {
  return deleteStaffUserImpl(id);
}

export async function revokeStaffSessionAction(userId: number) {
  return revokeStaffSessionImpl(userId);
}

export async function elevateToAdminDoctorAction(credential: string, mfaCode?: string) {
  return elevateToAdminDoctorImpl(credential, mfaCode);
}
