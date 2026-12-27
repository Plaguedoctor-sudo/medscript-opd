"use server";

import { revalidatePath } from "next/cache";
import {
  getSecurityAlerts,
  acknowledgeAlert,
  acknowledgeAllAlerts,
  triggerSecurityTestIncident,
  getLockdownStatus,
  triggerEmergencyLockdown,
  liftEmergencyLockdown,
  toggleDeceptionMode,
  SecurityAlertStats,
} from "@/lib/security-engine";
import { getCurrentUser, isDoctor, requirePermission } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { sqlite } from "@/db";
import { authorizeDeceptionArming } from "@/lib/deception-guard";
import { resolveEffectiveMfa } from "@/lib/user-mfa";

export async function getSecurityAlertsAction(): Promise<SecurityAlertStats> {
  try {
    await requirePermission('security:view', '/security');
    return await getSecurityAlerts({ unacknowledgedOnly: false, limit: 40 });
  } catch (err) {
    console.error("Failed to load security alerts:", err);
    return {
      totalActive: 0,
      criticalCount: 0,
      warningCount: 0,
      infoCount: 0,
      alerts: [],
    };
  }
}

export async function acknowledgeAlertAction(
  id: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const role = await requirePermission('security:manage');
    const currentUser = await getCurrentUser();
    const actorName = currentUser?.name || (role === "admin_doctor" ? "Admin Doctor" : role === "doctor" ? "Doctor" : "Authorized Staff");

    const ok = await acknowledgeAlert(id, actorName);
    if (ok) {
      await logAuditEvent({
        action: "SECURITY_ALERT_ACKNOWLEDGED",
        actorRole: role.toUpperCase(),
        details: `Alert #${id} acknowledged and reviewed by ${actorName}`,
        status: "SUCCESS",
      });
      revalidatePath("/", "layout");
      return { success: true };
    }
    return { success: false, error: "Failed to update alert" };
  } catch (err) {
    console.error("Failed to acknowledge alert:", err);
    return { success: false, error: "Server error acknowledging alert" };
  }
}

export async function acknowledgeAllAlertsAction(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const role = await requirePermission('security:manage');
    const currentUser = await getCurrentUser();
    const actorName = currentUser?.name || (role === "admin_doctor" ? "Admin Doctor" : role === "doctor" ? "Doctor" : "Authorized Staff");

    const ok = await acknowledgeAllAlerts(actorName);
    if (ok) {
      await logAuditEvent({
        action: "SECURITY_ALERT_ACKNOWLEDGED",
        actorRole: role.toUpperCase(),
        details: `All active security alerts acknowledged and reviewed by ${actorName}`,
        status: "SUCCESS",
      });
      revalidatePath("/", "layout");
      return { success: true };
    }
    return { success: false, error: "Failed to acknowledge alerts" };
  } catch (err) {
    console.error("Failed to acknowledge all alerts:", err);
    return { success: false, error: "Server error acknowledging alerts" };
  }
}

export async function triggerSecurityTestIncidentAction(
  type: "brute_force" | "data_transfer" | "break_glass" | "tamper_seal" | "containment_breach"
): Promise<{ success: boolean; error?: string }> {
  try {
    const role = await requirePermission('security:manage');
    if (!isDoctor(role)) {
      return { success: false, error: "Forbidden: Only verified Doctor accounts can trigger security incident simulations." };
    }

    if (type === "containment_breach") {
      // Trigger critical intrusion alert and immediate autonomous breach containment
      await triggerEmergencyLockdown(
        "Autonomous Sentinel Breach Containment: Persistent unauthorized penetration attempt detected",
        true
      );
    } else {
      await triggerSecurityTestIncident(type);
    }
    revalidatePath("/", "layout");
    return { success: true };
  } catch (err) {
    console.error("Failed to trigger security test incident:", err);
    return { success: false, error: "Could not trigger test incident" };
  }
}

function rethrowIfNextRedirect(err: unknown): void {
  if (
    err instanceof Error &&
    (err.name === 'RedirectInterrupt' ||
      err.message.startsWith('NEXT_REDIRECT') ||
      (err as { digest?: string }).digest?.startsWith('NEXT_REDIRECT'))
  ) {
    throw err;
  }
}

export async function getLockdownStatusAction() {
  try {
    await requirePermission('security:view');
    return await getLockdownStatus();
  } catch (err) {
    rethrowIfNextRedirect(err);
    console.error("Failed to fetch lockdown status:", err);
    return {
      lockdownActive: false,
      lockdownReason: null,
      lockdownTriggeredAt: null,
      deceptionModeActive: false,
    };
  }
}

export async function triggerEmergencyLockdownAction(
  reason: string,
  enableDeception = false
): Promise<{ success: boolean; error?: string }> {
  try {
    const role = await requirePermission('security:manage');
    if (!isDoctor(role)) {
      return { success: false, error: "Doctor authorization required to trigger emergency lockdown." };
    }
    const ok = await triggerEmergencyLockdown(reason, enableDeception);
    if (ok) {
      revalidatePath("/", "layout");
      return { success: true };
    }
    return { success: false, error: "Failed to trigger lockdown." };
  } catch (err) {
    rethrowIfNextRedirect(err);
    console.error("Failed to trigger lockdown:", err);
    return { success: false, error: "Internal error triggering lockdown." };
  }
}

export async function liftEmergencyLockdownAction(
  pin: string,
  mfaCode?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const role = await requirePermission('security:manage');
    if (!isDoctor(role)) {
      return { success: false, error: 'Doctor authorization required to lift lockdown.' };
    }

    // Lockdown lifting requires a high-entropy PIN verified by the security engine
    const res = await liftEmergencyLockdown(pin, mfaCode);
    if (res.success) {
      revalidatePath("/", "layout");
    }
    return res;
  } catch (err) {
    rethrowIfNextRedirect(err);
    console.error("Failed to lift lockdown:", err);
    return { success: false, error: "Internal error lifting lockdown." };
  }
}

export async function toggleDeceptionModeAction(
  enabled: boolean,
  totpCode?: string,
  durationMinutes?: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const role = await requirePermission('security:manage');
    if (!isDoctor(role)) {
      return { success: false, error: "Doctor authorization required." };
    }
    if (enabled) {
      const currentUser = await getCurrentUser();
      const mfaState = await resolveEffectiveMfa(currentUser?.id);
      const authorization = authorizeDeceptionArming({
        role,
        totpCode,
        totpSecret: mfaState.secret,
        durationMinutes,
      });
      if (!authorization.authorized) {
        return { success: false, error: authorization.error };
      }
      const ok = await toggleDeceptionMode(enabled, authorization);
      if (ok) {
        revalidatePath("/", "layout");
        return { success: true };
      }
      return { success: false, error: "Failed to update deception mode." };
    }
    const ok = await toggleDeceptionMode(false);
    if (ok) {
      revalidatePath("/", "layout");
      return { success: true };
    }
    return { success: false, error: "Failed to update deception mode." };
  } catch (err) {
    rethrowIfNextRedirect(err);
    console.error("Failed to toggle deception mode:", err);
    return { success: false, error: "Internal error updating deception mode." };
  }
}

export async function getLuksVaultStatusAction(): Promise<{
  isMounted: boolean;
  isMapped: boolean;
  mountPoint: string;
}> {
  await requirePermission('security:view');
  const fs = await import('fs');
  const isMapped = fs.existsSync('/dev/mapper/medscript_secure');
  let isMounted = false;
  try {
    const { execSync } = await import('child_process');
    const mountOutput = execSync('mount', { encoding: 'utf8' });
    isMounted = mountOutput.includes('/mnt/medscript-secure');
  } catch {}
  return { isMounted, isMapped, mountPoint: '/mnt/medscript-secure' };
}

export async function lockLuksVaultAction(): Promise<{ success: boolean; error?: string }> {
  const role = await requirePermission('security:manage');
  if (!isDoctor(role)) {
    return { success: false, error: 'Unauthorized: Doctor or CMO authorization required to lock hardware vault.' };
  }

  try {
    const { execFileSync } = await import('child_process');
    const path = await import('path');
    // Cleanly checkpoint SQLite WAL before unmounting
    try {
      sqlite.pragma('wal_checkpoint(TRUNCATE)');
    } catch {}

    // Execute project lock script relative to repository root without shell interpolation
    const lockScriptPath = path.join(process.cwd(), 'scripts', 'lock-vault.sh');
    execFileSync('sudo', [lockScriptPath], { timeout: 10000 });

    await logAuditEvent({
      action: 'SECURITY_LOCKDOWN_TRIGGERED',
      actorRole: role.toUpperCase(),
      details: 'One-Click In-App Hardware LUKS Vault Lock executed by Doctor. Volume sealed and unmounted.',
      status: 'WARNING',
    });

    revalidatePath('/', 'layout');
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to lock encrypted vault';
    return { success: false, error: msg };
  }
}
