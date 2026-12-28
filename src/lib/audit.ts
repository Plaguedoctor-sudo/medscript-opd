/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>
 * SPDX-License-Identifier: Apache-2.0
 * See LICENSE at project root for full terms.
 */
import crypto from 'crypto';
import { db, sqlite } from '@/db';
import { auditLogs } from '@/db/schema';
import { desc } from 'drizzle-orm';
import { getClientIp } from './rate-limiter';
import { getAuditIntegrityKey } from './key-domains';
import { appendWormEvent } from './audit-worm';
import { sanitizeAuditDetails } from './phi-sanitizer';

export type AuditAction =
  | 'AUTH_LOGIN_SUCCESS'
  | 'AUTH_LOGIN_FAILURE'
  | 'AUTH_LOCKOUT'
  | 'AUTH_LOGOUT'
  | 'MFA_SETUP'
  | 'MFA_ENABLED'
  | 'MFA_DISABLED'
  | 'MFA_VERIFIED'
  | 'PASSWORD_ROTATED'
  | 'SECURITY_SETTINGS_UPDATED'
  | 'PRESCRIPTION_CREATED'
  | 'PRESCRIPTION_UPDATED'
  | 'PRESCRIPTION_DELETED'
  | 'ABDM_CARE_CONTEXT_LINKED'
  | 'PRESCRIPTION_VIEWED'
  | 'PRESCRIPTION_PRINTED'
  | 'PRESCRIPTION_PDF_DOWNLOADED'
  | 'PRESCRIPTION_DISPATCHED_WHATSAPP'
  | 'PRESCRIPTION_DISPATCHED_SMS'
  | 'PATIENT_CREATED'
  | 'PATIENT_UPDATED'
  | 'PATIENT_DELETED'
  | 'PATIENT_VIEWED'
  | 'INVOICE_CREATED'
  | 'IPD_INVOICE_GENERATED'
  | 'INVOICE_UPDATED'
  | 'INVOICE_DELETED'
  | 'DATA_EXPORT_CONSULTATIONS'
  | 'DATA_EXPORT_PATIENTS'
  | 'IPD_ADMISSION_CREATED'
  | 'IPD_ADMISSION_UPDATED'
  | 'IPD_PATIENT_DISCHARGED'
  | 'IPD_ROUND_ADDED'
  | 'IPD_ROUND_DELETED'
  | 'LAB_REPORT_CREATED'
  | 'LAB_REPORT_UPDATED'
  | 'LAB_REPORT_COMPLETED'
  | 'LAB_REPORT_DELETED'
  | 'LAB_REPORT_PRINTED'
  | 'LAB_REPORT_DISPATCHED'
  | 'AUDIT_LOG_EXPORTED'
  | 'BACKUP_SNAPSHOT_DOWNLOADED'
  | 'BACKUP_SNAPSHOT_CREATED'
  | 'SETTINGS_SAVED'
  | 'RBAC_ACCESS_DENIED'
  | 'PRESCRIPTION_TAMPER_DETECTED'
  | 'SECURITY_ALERT_TRIGGERED'
  | 'SECURITY_ALERT_ACKNOWLEDGED'
  | 'SECURITY_LOCKDOWN_TRIGGERED'
  | 'SECURITY_LOCKDOWN_LIFTED'
  | 'DECEPTION_DATA_SERVED'
  | 'DECEPTION_MODE_TOGGLED'
  | 'STAFF_USER_CREATED'
  | 'STAFF_USER_UPDATED'
  | 'STAFF_USER_DELETED'
  | 'STAFF_PASSWORD_RESET'
  | 'APPOINTMENT_TOKEN_CREATED'
  | 'APPOINTMENT_STATUS_UPDATED'
  | 'QUEUE_TOKEN_CALLED'
  | 'PHARMACY_STOCK_ADDED'
  | 'PHARMACY_STOCK_INWARD'
  | 'PHARMACY_STOCK_DISPENSED'
  | 'PHARMACY_POS_DISPENSE'
  | 'EMAR_DOSE_SCHEDULED'
  | 'EMAR_DOSE_ADMINISTERED'
  | 'EMAR_DOSE_DELETED'
  | 'CLINICAL_CONSENT_SIGNED'
  | 'IPD_DEPOSIT_COLLECTED'
  | 'IPD_FLUID_BALANCE_RECORDED'
  | 'IPD_FLUID_BALANCE_DELETED'
  | 'IPD_HANDOVER_RECORDED'
  | 'IPD_HANDOVER_DELETED'
  | 'IPD_CLINICAL_SERVICE_LOGGED'
  | 'IPD_CLINICAL_SERVICE_DELETED'
  | 'GOOGLE_DRIVE_CONFIG_UPDATED'
  | 'GOOGLE_DRIVE_BACKUP_COMPLETED'
  | 'GOOGLE_DRIVE_BACKUP_FAILED'
  | 'MEDICAL_CERTIFICATE_ISSUED'
  | 'PATIENT_DOCUMENT_UPLOADED'
  | 'PATIENT_DOCUMENT_DELETED'
  | 'PRESCRIPTION_TEMPLATE_CREATED'
  | 'PRESCRIPTION_TEMPLATE_DELETED'
  | 'PATIENTS_BULK_IMPORTED'
  | 'IPD_DISCHARGE_SUMMARY_SAVED'
  | 'LETTERHEAD_PRINTED'
  | 'IPD_NURSING_NOTE_ADDED'
  | 'IPD_NURSING_NOTE_DELETED'
  | 'CLOUD_BACKUP_SYNCED'
  | 'PATIENT_SELF_CHECKIN'
  | 'DEVICE_ATTACHED'
  | 'DEVICE_DETACHED'
  | 'DEVICE_REGISTERED'
  | 'DEVICE_THRESHOLDS_UPDATED'
  | 'TELEMETRY_SYNCED_TO_CHART'
  | 'SYSTEM_CONFIG_UPDATED'
  | 'MEDICATION_DISPENSED_PHARMACY'
  | 'HOSPITAL_ASSET_ADDED'
  | 'HOSPITAL_ASSET_UPDATED'
  | 'HOSPITAL_SERVICE_LOGGED'
  | 'PROCUREMENT_ORDER_CREATED'
  | 'PROCUREMENT_ORDER_RECEIVED'
  | 'DEPARTMENT_DISPATCH_RECORDED'
  | 'CCTV_CAMERA_ADDED'
  | 'CCTV_CAMERA_UPDATED'
  | 'CCTV_CAMERA_DELETED'
  | 'CCTV_INCIDENT_FLAGGED'
  | 'CCTV_INCIDENT_ACKNOWLEDGED'
  | 'CCTV_PTZ_COMMAND'
  | 'CCTV_SNAPSHOT_CAPTURED'
  | 'MATERIAL_REQUISITION_CREATED'
  | 'MATERIAL_REQUISITION_UPDATED'
  | 'MATERIAL_REQUISITION_ISSUED'
  | 'MATERIAL_REQUISITION_STATUS_CHANGED'
  | 'MATERIAL_REQUISITION_RECEIVED'
  | 'MATERIAL_REQUISITION_DELETED'
  | 'HOSPITAL_EXPENSE_RECORDED'
  | 'HOSPITAL_EXPENSE_DELETED'
  | 'DAYBOOK_AUDIT_CLOSED'
  | 'SPECIALIST_REFERRAL_ISSUED'
  | 'STATE_ENCLAVE_ADMISSION'
  | 'STATE_ENCLAVE_DISCHARGE'
  | 'COMPARTMENT_BREACH_ATTEMPT'
  | 'ECG_RECORD_CREATED'
  | 'ECG_RECORD_DELETED'
  | 'XRAY_RECORD_CREATED'
  | 'XRAY_RECORD_DELETED'
  | 'SSL_CERTIFICATE_DOWNLOADED'
  | 'SYSTEM_COMPONENT_UPGRADED'
  | 'SYSTEM_COMPONENT_CHECKED'
  | 'DEVICE_DOCUMENT_IMPORTED'
  | 'SECONDARY_BACKUP_COMPLETED'
  | 'SECONDARY_BACKUP_FAILED'
  | 'FHIR_QUERY'
  | 'HL7_ORDER_FORWARDED'
  | 'ENCOUNTER_CREATED'
  | 'OBSERVATION_RECORDED'
  | 'DISASTER_RECOVERY_DRILLED'
  | 'UPGRADE_ARTIFACT_VERIFICATION';

export type AuditStatus = 'SUCCESS' | 'FAILURE' | 'WARNING';

export type ActorRole =
  | 'ADMIN_DOCTOR'
  | 'DOCTOR'
  | 'NURSE'
  | 'RECEPTIONIST'
  | 'LAB_TECHNICIAN'
  | 'PHARMACIST'
  | 'MANAGER'
  | 'SYSTEM'
  | string;

export interface AuditLogItem {
  id: number;
  timestamp: Date | null;
  action: string;
  actorRole?: string | null;
  details: string | null;
  ipAddress: string | null;
  status: string;
}

export function formatActorRole(role?: string | null): ActorRole {
  if (!role) return 'DOCTOR';
  switch (role.toLowerCase()) {
    case 'admin_doctor':
      return 'ADMIN_DOCTOR';
    case 'doctor':
      return 'DOCTOR';
    case 'nurse':
      return 'NURSE';
    case 'receptionist':
      return 'RECEPTIONIST';
    case 'lab_technician':
      return 'LAB_TECHNICIAN';
    case 'pharmacist':
      return 'PHARMACIST';
    case 'manager':
      return 'MANAGER';
    default:
      return role.toUpperCase();
  }
}

export async function logAuditEvent({
  action,
  actorRole = 'DOCTOR',
  details,
  status = 'SUCCESS',
  ipAddress,
}: {
  action: AuditAction;
  actorRole?: ActorRole;
  details?: string;
  status?: AuditStatus;
  ipAddress?: string;
}): Promise<void> {
  try {
    const ip = ipAddress || (await getClientIp());
    const normalizedRole = formatActorRole(actorRole);
    const safeDetails = sanitizeAuditDetails(details);

    await db.insert(auditLogs).values({
      timestamp: new Date(),
      action,
      actorRole: normalizedRole,
      details: safeDetails,
      ipAddress: ip,
      status,
    });

    try {
      appendWormEvent(
        {
          timestamp: Date.now(),
          action,
          actorRole: normalizedRole,
          details: safeDetails,
          status,
          ipAddress: ip,
        },
        getAuditIntegrityKey()
      );
    } catch (err) {
      console.error('Failed to append WORM audit mirror:', err);
    }

    // Evaluate in real-time for security anomalies and threat alerts
    const { evaluateAuditAnomaly } = await import('./security-engine');
    await evaluateAuditAnomaly({
      action,
      actorRole: normalizedRole,
      details: safeDetails || undefined,
      status,
      ipAddress: ip,
    });
  } catch (err) {
    // Audit logging should not crash the main thread, but log to stderr
    console.error('Failed to write audit log:', err);
  }
}

export async function getRecentAuditLogs(limit = 20): Promise<AuditLogItem[]> {
  try {
    const records = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.timestamp))
      .limit(limit);

    return records.map((r) => ({
      id: r.id,
      timestamp: r.timestamp,
      action: r.action,
      actorRole: r.actorRole,
      details: r.details,
      ipAddress: r.ipAddress,
      status: r.status,
    }));
  } catch {
    return [];
  }
}

/**
 * Computes a cryptographic hash chain over all chronological audit events (NIST SP 800-92 / ISO 27799 / HIPAA § 164.312(b)).
 * Any tampering, row deletion, or retroactive alteration will break the computed chain hash.
 */
export function computeAuditTrailIntegrityHash(): { logCount: number; chainHash: string; verifiedAt: string } {
  try {
    const rows = sqlite
      .prepare('SELECT id, timestamp, action, actor_role, details, ip_address, status FROM audit_logs ORDER BY id ASC')
      .all() as Array<{
        id: number;
        timestamp: number | string | null;
        action: string;
        actor_role: string | null;
        details: string | null;
        ip_address: string | null;
        status: string | null;
      }>;

    let chain = 'MEDSCRIPT_GENESIS_ROOT_V1';
    const secret = getAuditIntegrityKey();

    for (const r of rows) {
      const entryPayload = `${chain}||${r.id}||${r.timestamp}||${r.action}||${r.actor_role || ''}||${r.details || ''}||${r.ip_address || ''}||${r.status || ''}`;
      chain = crypto
        .createHmac('sha256', secret)
        .update(entryPayload)
        .digest('hex');
    }

    return {
      logCount: rows.length,
      chainHash: chain,
      verifiedAt: new Date().toISOString(),
    };
  } catch {
    return {
      logCount: 0,
      chainHash: 'UNABLE_TO_COMPUTE',
      verifiedAt: new Date().toISOString(),
    };
  }
}

