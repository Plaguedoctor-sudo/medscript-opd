'use server';

/**
 * MedScript OPD - System Component Upgrade Server Actions
 *
 * Exposes server actions for inspecting, verifying, and executing Linux-style
 * modular upgrades on system packages and clinical subsystems.
 *
 * Security: Enforces strict RBAC (isDoctor / admin_doctor), pre-upgrade snapshots,
 * and immutable audit trail logging.
 */

import { revalidatePath } from 'next/cache';
import { requirePermission, getCurrentUser, isDoctor } from '@/lib/auth';
import {
  getSystemComponents,
  checkForComponentUpdates,
  upgradeSingleComponent,
  upgradeAllComponents,
  getUpgradeHistory,
  SystemComponent,
  UpgradeCheckResult,
  UpgradeExecutionResult,
  UpgradeLogRecord,
} from '@/lib/system-upgrade';

export async function getSystemComponentsAction(): Promise<SystemComponent[]> {
  await requirePermission('settings:clinic', '/settings');
  return getSystemComponents();
}

export async function checkComponentUpdatesAction(): Promise<UpgradeCheckResult> {
  const role = await requirePermission('settings:clinic', '/settings');
  if (!isDoctor(role)) {
    throw new Error('Unauthorized: Only a verified Doctor / Administrator can check for component updates.');
  }

  const result = await checkForComponentUpdates();
  revalidatePath('/settings');
  return result;
}

export async function upgradeSingleComponentAction(
  componentId: string,
  signature?: string
): Promise<UpgradeExecutionResult> {
  const role = await requirePermission('settings:clinic', '/settings');
  if (!isDoctor(role)) {
    throw new Error('Unauthorized: Only a verified Doctor / Administrator can upgrade system components.');
  }

  const user = await getCurrentUser();
  const performedBy = user?.name || (role === 'admin_doctor' ? 'Chief Medical Officer' : 'Doctor');
  const result = await upgradeSingleComponent(componentId, performedBy, signature);

  revalidatePath('/settings');
  return result;
}

export async function upgradeAllComponentsAction(
  signatures?: Record<string, string>
): Promise<UpgradeExecutionResult> {
  const role = await requirePermission('settings:clinic', '/settings');
  if (!isDoctor(role)) {
    throw new Error('Unauthorized: Only a verified Doctor / Administrator can upgrade system components.');
  }

  const user = await getCurrentUser();
  const performedBy = user?.name || (role === 'admin_doctor' ? 'Chief Medical Officer' : 'Doctor');
  const result = await upgradeAllComponents(performedBy, signatures);

  revalidatePath('/settings');
  return result;
}

export async function getUpgradeHistoryAction(limit = 10): Promise<UpgradeLogRecord[]> {
  await requirePermission('settings:clinic', '/settings');
  return getUpgradeHistory(limit);
}
