/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Unauthorized reproduction, reverse engineering, or redistribution is strictly prohibited.
 * See LICENSE at project root for full terms.
 */
import crypto from 'crypto';
import { db, sqlite } from '@/db';
import { auditLogs, securityAlerts, clinicSettings } from '@/db/schema';
import { desc, isNull, and, gte, eq } from 'drizzle-orm';
import { logAuditEvent, type AuditAction, type ActorRole, type AuditStatus } from './audit';
import { verifyPinHash } from './auth';
import { verifyTotpToken, verifyAndConsumeBackupCode } from './totp';
import { queueSiemAlert, flushSiemQueue } from './siem-forwarder';
import { decryptPhi } from './crypto-storage';

export type AlertSeverity = 'CRITICAL' | 'WARNING' | 'INFO';
export type AlertCategory =
  | 'BRUTE_FORCE'
  | 'BREAK_GLASS'
  | 'UNUSUAL_TRANSFER'
  | 'ACCESS_VIOLATION'
  | 'INTEGRITY_TAMPER';

export interface SecurityAlertItem {
  id: number;
  severity: AlertSeverity;
  category: AlertCategory;
  title: string;
  description: string;
  ipAddress: string | null;
  metadata?: string | null;
  createdAt: Date | null;
  acknowledgedAt: Date | null;
  acknowledgedBy: string | null;
}

export interface SecurityAlertStats {
  totalActive: number;
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  alerts: SecurityAlertItem[];
}

/**
 * Creates a security alert in the database, with automatic 5-minute deduplication
 * to prevent alert storms from repeated events.
 */
export async function createSecurityAlert({
  severity,
  category,
  title,
  description,
  ipAddress,
  metadata,
}: {
  severity: AlertSeverity;
  category: AlertCategory;
  title: string;
  description: string;
  ipAddress?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

    // Dedup only identical incidents: distinct attacks with the same category/title
    // must never be suppressed (attacker-controlled title dedup bypass).
    const dedupKey = crypto
      .createHash('sha256')
      .update(
        [
          category,
          title,
          description,
          ipAddress || '',
          metadata ? JSON.stringify(metadata) : '',
        ].join('|')
      )
      .digest('hex');
    const existing = await db
      .select({ id: securityAlerts.id })
      .from(securityAlerts)
      .where(
        and(
          eq(securityAlerts.dedupKey, dedupKey),
          gte(securityAlerts.createdAt, fiveMinutesAgo)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      // Duplicate alert already exists recently; avoid alert storming
      return;
    }

    const inserted = await db
      .insert(securityAlerts)
      .values({
        severity,
        category,
        title,
        description,
        ipAddress: ipAddress || null,
        metadata: metadata ? JSON.stringify(metadata) : null,
        dedupKey,
        createdAt: new Date(),
      })
      .returning({ id: securityAlerts.id });

    if (inserted[0]?.id) {
      queueSiemAlert(sqlite, inserted[0].id);
      try {
        await flushSiemQueue(sqlite, process.env.MEDSCRIPT_SIEM_WEBHOOK);
      } catch (err) {
        console.error('SIEM forwarding deferred to retry queue:', err);
      }
    }
  } catch (err) {
    console.error('Failed to create security alert:', err);
  }
}

/**
 * Real-time anomaly detection engine. Evaluates audit logs as they happen
 * and triggers doctor security alerts when suspicious patterns are detected.
 */
export async function evaluateAuditAnomaly({
  action,
  actorRole = 'DOCTOR',
  details,
  status = 'SUCCESS',
  ipAddress,
}: {
  action: AuditAction | string;
  actorRole?: ActorRole | string;
  details?: string | null;
  status?: AuditStatus | string;
  ipAddress?: string;
}): Promise<void> {
  try {
    const safeIp = ipAddress || 'Localhost/Internal';
    const now = new Date();

    // ------------------------------------------------------------------------
    // Heuristic 1: Brute-Force Desk Lockout
    // ------------------------------------------------------------------------
    if (action === 'AUTH_LOCKOUT') {
      await createSecurityAlert({
        severity: 'CRITICAL',
        category: 'BRUTE_FORCE',
        title: 'Brute-Force Lockout Activated',
        description: `Desk security lockout triggered for IP ${safeIp} after repeated invalid PIN entries. Access is temporarily frozen to prevent credential brute-forcing.`,
        ipAddress: safeIp,
        metadata: { action, details, timestamp: now.toISOString() },
      });

      await containBreach({
        reason: `Desk Security Lockout: Multiple invalid PIN attempts from ${safeIp}`,
        ipAddress: safeIp,
      });
      return;
    }

    // ------------------------------------------------------------------------
    // Heuristic 2: Multiple Consecutive Failed Logins in 15 Minutes
    // ------------------------------------------------------------------------
    if (action === 'AUTH_LOGIN_FAILURE') {
      const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
      const recentFailures = await db
        .select({ id: auditLogs.id })
        .from(auditLogs)
        .where(
          and(
            eq(auditLogs.action, 'AUTH_LOGIN_FAILURE'),
            gte(auditLogs.timestamp, fifteenMinutesAgo)
          )
        );

      if (recentFailures.length >= 3) {
        await createSecurityAlert({
          severity: 'CRITICAL',
          category: 'BRUTE_FORCE',
          title: 'Multiple Failed PIN Attempts Detected',
          description: `${recentFailures.length} failed login attempts registered within the last 15 minutes from IP ${safeIp}. Possible unauthorized access attempt or brute-force attack.`,
          ipAddress: safeIp,
          metadata: { failureCount: recentFailures.length, ip: safeIp },
        });

        const shouldFeedDecoy = recentFailures.length >= 5;
        await containBreach({
          reason: `Credential brute-force detected (${recentFailures.length} failed PIN entries)`,
          ipAddress: safeIp,
          enableDeception: shouldFeedDecoy,
        });
      }
      return;
    }

    // ------------------------------------------------------------------------
    // Heuristic 3: Emergency Break-Glass Triage Activated
    // ------------------------------------------------------------------------
    const isBreakGlass =
      (action === 'AUTH_LOGIN_SUCCESS' && actorRole === 'SYSTEM') ||
      (details && /break-glass|emergency triage/i.test(details));

    if (isBreakGlass) {
      await createSecurityAlert({
        severity: 'WARNING',
        category: 'BREAK_GLASS',
        title: 'Emergency Break-Glass Triage Activated',
        description: `Break-glass emergency triage mode was activated without standard Doctor PIN verification. Reason provided: "${details || 'Unspecified emergency'}". Doctor verification required.`,
        ipAddress: safeIp,
        metadata: { reason: details, actorRole, ip: safeIp },
      });
      return;
    }

    // ------------------------------------------------------------------------
    // Heuristic 4: Full Database Snapshot Exfiltration
    // ------------------------------------------------------------------------
    if (action === 'BACKUP_SNAPSHOT_DOWNLOADED') {
      await createSecurityAlert({
        severity: 'CRITICAL',
        category: 'UNUSUAL_TRANSFER',
        title: 'Full Database Snapshot Downloaded',
        description: `A complete raw copy of the clinic SQLite database was exported and downloaded by ${actorRole} from IP ${safeIp}. Verify this data transfer was authorized.`,
        ipAddress: safeIp,
        metadata: { actorRole, action, ip: safeIp },
      });
      return;
    }

    // ------------------------------------------------------------------------
    // Heuristic 5: Unusual Bulk Data Transfer / Exfiltration
    // ------------------------------------------------------------------------
    const exportActions = [
      'DATA_EXPORT_PATIENTS',
      'DATA_EXPORT_CONSULTATIONS',
      'AUDIT_LOG_EXPORTED',
      'BACKUP_SNAPSHOT_DOWNLOADED',
    ];

    if (exportActions.includes(action)) {
      // Check 5a: Off-hours bulk export (between 9:00 PM and 7:00 AM)
      const currentHour = now.getHours();
      const isOffHours = currentHour >= 21 || currentHour < 7;
      if (isOffHours) {
        await createSecurityAlert({
          severity: 'WARNING',
          category: 'UNUSUAL_TRANSFER',
          title: 'Off-Hours Bulk Data Transfer Detected',
          description: `Bulk data export (${action.replace(/_/g, ' ')}) requested outside normal clinic working hours (${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}) by ${actorRole} from IP ${safeIp}.`,
          ipAddress: safeIp,
          metadata: { action, actorRole, hour: currentHour },
        });
      }

      // Check 5b: Rapid successive exports (2+ in 30 minutes)
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
      const recentExports = await db
        .select({ id: auditLogs.id, action: auditLogs.action })
        .from(auditLogs)
        .where(gte(auditLogs.timestamp, thirtyMinutesAgo));

      const bulkCount = recentExports.filter((e) =>
        exportActions.includes(e.action)
      ).length;

      if (bulkCount >= 2) {
        await createSecurityAlert({
          severity: 'CRITICAL',
          category: 'UNUSUAL_TRANSFER',
          title: 'High-Frequency Bulk Data Export (Possible Exfiltration)',
          description: `${bulkCount} bulk clinic exports were performed within 30 minutes from IP ${safeIp}. Verify that patient data is not being exfiltrated.`,
          ipAddress: safeIp,
          metadata: { bulkCount, recentActions: recentExports.map((e) => e.action) },
        });

        await containBreach({
          reason: `High-frequency bulk data export detected (${bulkCount} exports in 30 mins) - Possible exfiltration`,
          ipAddress: safeIp,
          enableDeception: true,
        });
      }

      // Check 5c: Persistent cumulative exports (MITRE T1005 / T1030 slow-and-low evasion: 4+ exports in 24h)
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const dailyExports = await db
        .select({ id: auditLogs.id, action: auditLogs.action })
        .from(auditLogs)
        .where(gte(auditLogs.timestamp, twentyFourHoursAgo));

      const dailyBulkCount = dailyExports.filter((e) =>
        exportActions.includes(e.action)
      ).length;

      if (dailyBulkCount >= 4 && bulkCount < 2) {
        await createSecurityAlert({
          severity: 'CRITICAL',
          category: 'UNUSUAL_TRANSFER',
          title: 'Persistent Cumulative Data Export Spree (Slow-and-Low Exfiltration Detected)',
          description: `Cumulative total of ${dailyBulkCount} bulk clinic exports requested within 24 hours by ${actorRole} from IP ${safeIp}. High probability of slow-and-low automated scraping.`,
          ipAddress: safeIp,
          metadata: { dailyBulkCount, recentActions: dailyExports.map((e) => e.action) },
        });

        if (dailyBulkCount >= 6) {
          await containBreach({
            reason: `Cumulative bulk data export threshold exceeded (${dailyBulkCount} exports in 24h) - Potential slow exfiltration`,
            ipAddress: safeIp,
            enableDeception: true,
          });
        }
      }
    }

    // ------------------------------------------------------------------------
    // Heuristic 6: RBAC & Access Control Violations
    // ------------------------------------------------------------------------
    const isAccessViolation =
      action === 'RBAC_ACCESS_DENIED' ||
      (status === 'FAILURE' &&
        details &&
        /forbidden|unauthorized|doctor role required|privilege/i.test(details));

    if (isAccessViolation) {
      await createSecurityAlert({
        severity: 'CRITICAL',
        category: 'ACCESS_VIOLATION',
        title: 'Unauthorized Privilege Escalation Attempt',
        description: `Actor role ${actorRole} attempted a restricted clinical action: "${details}". Blocked by Role-Based Access Control.`,
        ipAddress: safeIp,
        metadata: { actorRole, action, details },
      });
      return;
    }

    // ------------------------------------------------------------------------
    // Heuristic 7: Prescription Cryptographic Seal Tamper Detection
    // ------------------------------------------------------------------------
    if (action === 'PRESCRIPTION_TAMPER_DETECTED') {
      await createSecurityAlert({
        severity: 'CRITICAL',
        category: 'INTEGRITY_TAMPER',
        title: 'Prescription Digital Seal Tamper Warning',
        description: `Cryptographic HMAC-SHA256 signature verification failed for clinical prescription record. The data may have been altered or corrupted outside MedScript.`,
        ipAddress: safeIp,
        metadata: { details },
      });

      await containBreach({
        reason: 'Prescription cryptographic digital seal tamper detected - System integrity lockdown',
        ipAddress: safeIp,
      });
    }
  } catch (err) {
    console.error('Error evaluating audit anomaly:', err);
  }
}

/**
 * Retrieves unacknowledged or all security alerts with aggregated counts.
 */
export async function getSecurityAlerts(options?: {
  unacknowledgedOnly?: boolean;
  limit?: number;
}): Promise<SecurityAlertStats> {
  try {
    const unackOnly = options?.unacknowledgedOnly ?? true;
    const limit = options?.limit ?? 50;

    const query = db
      .select()
      .from(securityAlerts)
      .orderBy(desc(securityAlerts.createdAt))
      .limit(limit);

    let rows = await query;

    if (unackOnly) {
      rows = rows.filter((r) => r.acknowledgedAt === null);
    }

    const items: SecurityAlertItem[] = rows.map((r) => ({
      id: r.id,
      severity: r.severity as AlertSeverity,
      category: r.category as AlertCategory,
      title: r.title,
      description: r.description,
      ipAddress: r.ipAddress,
      metadata: r.metadata,
      createdAt: r.createdAt,
      acknowledgedAt: r.acknowledgedAt,
      acknowledgedBy: r.acknowledgedBy,
    }));

    const activeList = items.filter((a) => a.acknowledgedAt === null);

    return {
      totalActive: activeList.length,
      criticalCount: activeList.filter((a) => a.severity === 'CRITICAL').length,
      warningCount: activeList.filter((a) => a.severity === 'WARNING').length,
      infoCount: activeList.filter((a) => a.severity === 'INFO').length,
      alerts: items,
    };
  } catch (err) {
    console.error('Failed to get security alerts:', err);
    return {
      totalActive: 0,
      criticalCount: 0,
      warningCount: 0,
      infoCount: 0,
      alerts: [],
    };
  }
}

/**
 * Acknowledges a single security alert.
 */
export async function acknowledgeAlert(
  id: number,
  acknowledgedBy = 'Doctor'
): Promise<boolean> {
  try {
    await db
      .update(securityAlerts)
      .set({
        acknowledgedAt: new Date(),
        acknowledgedBy,
      })
      .where(eq(securityAlerts.id, id));
    return true;
  } catch (err) {
    console.error('Failed to acknowledge alert:', err);
    return false;
  }
}

/**
 * Acknowledges all currently unacknowledged security alerts.
 */
export async function acknowledgeAllAlerts(
  acknowledgedBy = 'Doctor'
): Promise<boolean> {
  try {
    await db
      .update(securityAlerts)
      .set({
        acknowledgedAt: new Date(),
        acknowledgedBy,
      })
      .where(isNull(securityAlerts.acknowledgedAt));
    return true;
  } catch (err) {
    console.error('Failed to acknowledge all alerts:', err);
    return false;
  }
}

/**
 * Helper to trigger a realistic simulated security incident for testing & verification.
 */
export async function triggerSecurityTestIncident(
  type: 'brute_force' | 'data_transfer' | 'break_glass' | 'tamper_seal',
  ipAddress = '192.168.1.105'
): Promise<void> {
  if (type === 'brute_force') {
    await createSecurityAlert({
      severity: 'CRITICAL',
      category: 'BRUTE_FORCE',
      title: 'Brute-Force Lockout Activated (Simulated)',
      description: `Desk security lockout triggered for IP ${ipAddress} after 5 consecutive failed PIN entries. Desk access frozen for 15 minutes.`,
      ipAddress,
      metadata: { test: true, simulationTime: new Date().toISOString() },
    });
  } else if (type === 'data_transfer') {
    await createSecurityAlert({
      severity: 'CRITICAL',
      category: 'UNUSUAL_TRANSFER',
      title: 'High-Frequency Bulk Data Export (Simulated Exfiltration)',
      description: `3 bulk clinic data exports (1,450 records) initiated in under 5 minutes from IP ${ipAddress}. Verify data handler authorization.`,
      ipAddress,
      metadata: { test: true, exportCount: 3, recordsExported: 1450 },
    });
  } else if (type === 'break_glass') {
    await createSecurityAlert({
      severity: 'WARNING',
      category: 'BREAK_GLASS',
      title: 'Emergency Break-Glass Triage Activated (Simulated)',
      description: `Emergency break-glass triage access invoked at front desk without doctor PIN. Justification: "Acute trauma patient emergency intake".`,
      ipAddress,
      metadata: { test: true, justification: 'Acute trauma patient emergency intake' },
    });
  } else if (type === 'tamper_seal') {
    await createSecurityAlert({
      severity: 'CRITICAL',
      category: 'INTEGRITY_TAMPER',
      title: 'Prescription Tamper Seal Mismatch (Simulated)',
      description: `Cryptographic HMAC-SHA256 signature verification failed for Rx #1042. Clinical medication records do not match the digital seal.`,
      ipAddress,
      metadata: { test: true, rxId: 1042 },
    });
  }
}

export interface LockdownStatus {
  lockdownActive: boolean;
  lockdownReason: string | null;
  lockdownTriggeredAt: Date | null;
  deceptionModeActive: boolean;
}

/**
 * Retrieve current system lockdown & active deception status
 */
export async function getLockdownStatus(): Promise<LockdownStatus> {
  try {
    const settings = await db.query.clinicSettings.findFirst();
    return {
      lockdownActive: Boolean(settings?.lockdownActive),
      lockdownReason: settings?.lockdownReason || null,
      lockdownTriggeredAt: settings?.lockdownTriggeredAt ? new Date(settings.lockdownTriggeredAt) : null,
      deceptionModeActive: Boolean(settings?.deceptionModeActive),
    };
  } catch (err) {
    console.error('Failed to get lockdown status:', err);
    return {
      lockdownActive: false,
      lockdownReason: null,
      lockdownTriggeredAt: null,
      deceptionModeActive: false,
    };
  }
}

/**
 * Autonomous Breach Containment:
 * Triggered automatically when severe cyber threats (brute force, bulk exfiltration, cryptographic tamper)
 * are detected. Locks down clinical mutations.
 * If subsequent violations continue or breach cannot be stopped, it automatically arms Deception Mode
 * to feed the adversary false random data.
 */
export async function containBreach({
  reason,
  ipAddress,
  enableDeception = false,
}: {
  reason: string;
  ipAddress?: string;
  enableDeception?: boolean;
}): Promise<void> {
  try {
    const settings = await db.query.clinicSettings.findFirst();
    const alreadyLocked = Boolean(settings?.lockdownActive);

    // If already locked down and another breach occurs, the adversary cannot be stopped:
    // activate Active Deception Mode (feed false random data)
    const shouldActivateDeception = enableDeception || alreadyLocked;

    await db
      .update(clinicSettings)
      .set({
        lockdownActive: true,
        lockdownReason: reason,
        lockdownTriggeredAt: settings?.lockdownTriggeredAt || new Date(),
        deceptionModeActive: shouldActivateDeception ? true : settings?.deceptionModeActive,
      })
      .where(eq(clinicSettings.id, 1));

    await logAuditEvent({
      action: 'SECURITY_LOCKDOWN_TRIGGERED',
      actorRole: 'SYSTEM',
      details: `Breach Containment Activated: ${reason} (Origin IP: ${ipAddress || 'Internal'}${shouldActivateDeception ? ' - Active Deception Mode ARMED' : ''})`,
      status: 'WARNING',
      ipAddress,
    });
  } catch (err) {
    console.error('Failed to contain breach:', err);
  }
}

/**
 * Manual emergency lockdown trigger by Doctor
 */
export async function triggerEmergencyLockdown(reason: string, enableDeception = false): Promise<boolean> {
  try {
    await containBreach({
      reason: `Manual Doctor Emergency Protocol: ${reason}`,
      enableDeception,
    });
    return true;
  } catch (err) {
    console.error('Failed to trigger emergency lockdown:', err);
    return false;
  }
}

/**
 * Lift Emergency Lockdown with Doctor PIN verification
 */
export async function liftEmergencyLockdown(
  doctorPin: string,
  mfaCode?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const settings = await db.query.clinicSettings.findFirst();
    if (!settings) return { success: false, error: 'Clinic settings not found' };

    const cleanPin = (doctorPin || '').trim();
    if (!cleanPin) {
      return { success: false, error: 'Doctor PIN or Account Password required to authorize lockdown removal.' };
    }

    let isAuthorized = Boolean(settings.pinHash && verifyPinHash(cleanPin, settings.pinHash));
    let matchedDoctor:
      | {
          id?: number;
          password_hash?: string;
          mfa_enabled?: number | boolean | null;
          mfa_secret?: string | null;
          mfa_backup_codes?: string | null;
        }
      | undefined;

    // Always verify against an active doctor account, even when no master PIN is configured.
    if (!isAuthorized) {
      try {
        const doctorUsers = sqlite
          .prepare("SELECT id, password_hash, mfa_enabled, mfa_secret, mfa_backup_codes FROM staff_users WHERE LOWER(role) IN ('doctor', 'admin_doctor') AND is_active = 1")
          .all() as Array<{
            id?: number;
            password_hash: string;
            mfa_enabled?: number | boolean | null;
            mfa_secret?: string | null;
            mfa_backup_codes?: string | null;
          }>;
        for (const u of doctorUsers) {
          if (u.password_hash && verifyPinHash(cleanPin, u.password_hash)) {
            isAuthorized = true;
            matchedDoctor = u;
            break;
          }
        }
      } catch {}
    }

    if (!isAuthorized) {
      return { success: false, error: 'Invalid Doctor PIN or Account Password. Lockdown recovery denied.' };
    }

    const useUserMfa = Boolean(matchedDoctor?.mfa_enabled && matchedDoctor?.mfa_secret);
    const effectiveMfaSecret = useUserMfa
      ? decryptPhi(matchedDoctor!.mfa_secret!)
      : settings.mfaEnabled && settings.mfaSecret
      ? decryptPhi(settings.mfaSecret)
      : null;
    const effectiveBackupCodes = useUserMfa
      ? matchedDoctor?.mfa_backup_codes ?? null
      : settings.mfaBackupCodes ?? null;

    if (effectiveMfaSecret) {
      const cleanMfa = (mfaCode || '').trim();
      if (!cleanMfa) {
        return { success: false, error: 'Authenticator code required to lift lockdown.' };
      }

      let isMfaValid = false;
      if (/^\d{6}$/.test(cleanMfa)) {
        isMfaValid = verifyTotpToken(cleanMfa, effectiveMfaSecret);
      }
      if (!isMfaValid && effectiveBackupCodes) {
        const backupResult = verifyAndConsumeBackupCode(cleanMfa, effectiveBackupCodes);
        if (backupResult.valid) {
          isMfaValid = true;
          if (useUserMfa && matchedDoctor?.id) {
            sqlite
              .prepare('UPDATE staff_users SET mfa_backup_codes = ? WHERE id = ?')
              .run(backupResult.remainingHashedCodesJson, matchedDoctor.id);
          } else {
            await db
              .update(clinicSettings)
              .set({ mfaBackupCodes: backupResult.remainingHashedCodesJson })
              .where(eq(clinicSettings.id, 1));
          }
        }
      }
      if (!isMfaValid) {
        return { success: false, error: 'Invalid Authenticator code or recovery code. Lockdown recovery denied.' };
      }

      await logAuditEvent({
        action: 'MFA_VERIFIED',
        actorRole: 'DOCTOR',
        details: 'Doctor second factor verified during emergency lockdown lift',
        status: 'SUCCESS',
      });
    }

    await db
      .update(clinicSettings)
      .set({
        lockdownActive: false,
        lockdownReason: null,
        lockdownTriggeredAt: null,
        deceptionModeActive: false,
      })
      .where(eq(clinicSettings.id, 1));

    await logAuditEvent({
      action: 'SECURITY_LOCKDOWN_LIFTED',
      actorRole: 'DOCTOR',
      details: 'Emergency Lockdown and Breach Containment lifted by Doctor. Normal clinical operations restored.',
      status: 'SUCCESS',
    });

    return { success: true };
  } catch (err: unknown) {
    console.error('Failed to lift lockdown:', err);
    return { success: false, error: err instanceof Error ? err.message : 'Failed to lift lockdown' };
  }
}

/**
 * Explicitly toggle Active Deception (Honeypot Decoy Mode)
 */
export async function toggleDeceptionMode(
  enabled: boolean,
  authorization?: { authorized: boolean; expiresAt?: number }
): Promise<boolean> {
  try {
    if (enabled && !authorization?.authorized) {
      console.warn('Deception arming rejected: missing security officer MFA authorization.');
      return false;
    }
    await db
      .update(clinicSettings)
      .set({
        deceptionModeActive: enabled,
        deceptionExpiresAt: enabled ? authorization?.expiresAt ?? null : null,
      })
      .where(eq(clinicSettings.id, 1));

    await logAuditEvent({
      action: 'DECEPTION_MODE_TOGGLED',
      actorRole: 'DOCTOR',
      details: `Active Deception Engine (Honeypot false random data feeder) set to ${enabled ? 'ENABLED' : 'DISABLED'}`,
      status: 'SUCCESS',
    });

    return true;
  } catch (err) {
    console.error('Failed to toggle deception mode:', err);
    return false;
  }
}

