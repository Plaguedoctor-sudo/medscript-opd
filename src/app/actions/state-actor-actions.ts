'use server';

import { requireRole, requirePermission, getCurrentUser, isDoctor } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import {
  admitStateActorEnclave,
  getStateActorEnclaveRecord,
  dischargeStateActorEnclave,
  validateDeviceTelemetryKinetic,
  validateHighAlertMedicationOrder,
  AdmitStateActorInput,
  DeviceTelemetryInput,
} from '@/lib/state-actor-security';
import {
  requestTwoPersonAction,
  authorizeTwoPersonAction,
  consumeTwoPersonTicket,
} from '@/lib/military-fips';
import { sqlite } from '@/db';
import { StateEnclavePatientRecord, DeviceTelemetryValidationResult } from '@/types';
import { revalidatePath } from 'next/cache';

/**
 * Enrolls a patient into the Sovereign State Enclave.
 * Requires `admin_doctor` role.
 */
export async function admitStateActorAction(
  input: Omit<AdmitStateActorInput, 'attendingCmoId' | 'attendingCmoName'>
): Promise<{ success: boolean; aliasCode: string; error?: string }> {
  const role = await requireRole(['admin_doctor'], '/settings');
  if (!isDoctor(role)) {
    return { success: false, aliasCode: '', error: 'Access Denied: Doctor authority required.' };
  }

  const currentUser = await getCurrentUser();
  const cmoId = currentUser?.id || 1;
  const cmoName = currentUser?.name || 'Admin Doctor';

  const result = await admitStateActorEnclave(
    {
      ...input,
      attendingCmoId: cmoId,
      attendingCmoName: cmoName,
    },
    role,
    cmoId
  );

  await logAuditEvent({
    action: 'STATE_ENCLAVE_ADMISSION',
    details: `Admitted patient to Sovereign State Enclave. Alias: ${result.aliasCode}`,
    status: result.success ? 'SUCCESS' : 'FAILURE',
  });

  revalidatePath('/ipd');
  revalidatePath('/patients');
  revalidatePath('/settings');
  return result;
}

/**
 * Retrieves all active State Enclave records.
 * Returns decrypted identity only to Admin Doctor.
 */
export async function getStateActorRecordsAction(): Promise<StateEnclavePatientRecord[]> {
  const role = await requireRole(['admin_doctor', 'doctor'], '/settings');
  try {
    const rows = sqlite
      .prepare('SELECT patient_id FROM state_enclave_records ORDER BY id DESC')
      .all() as Array<{ patient_id: number }>;

    const records: StateEnclavePatientRecord[] = [];
    for (const r of rows) {
      const rec = getStateActorEnclaveRecord(r.patient_id, role);
      if (rec) records.push(rec);
    }
    return records;
  } catch {
    return [];
  }
}

/**
 * Unmasks identity for a specific state actor. Strictly restricted to admin_doctor.
 */
export async function unmaskStateActorAction(
  patientId: number
): Promise<{ success: boolean; record?: StateEnclavePatientRecord; error?: string }> {
  const role = await requireRole(['admin_doctor'], '/settings');
  const record = getStateActorEnclaveRecord(patientId, role);
  if (!record || !record.unmaskedIdentity) {
    return { success: false, error: 'Enclave record not found or decryption failed.' };
  }
  return { success: true, record };
}

/**
 * Initiates Two-Person Integrity ticket for administering a high-alert medication to a State Actor.
 */
export async function requestStateActorMedicationTpiAction(
  patientId: number,
  drugName: string,
  dose: string
): Promise<{ success: boolean; ticketId?: string; expiresAt?: number; error?: string }> {
  const role = await requirePermission('prescription:create');
  const user = await getCurrentUser();
  const initiatorId = user?.id || 1;

  const evalResult = validateHighAlertMedicationOrder(drugName, dose, true);
  const details = `State Actor Patient #${patientId} - Drug: ${drugName} (${dose}). ${evalResult.warning || ''}`;

  const ticket = requestTwoPersonAction(initiatorId, role, 'STATE_ACTOR_MEDICATION', details);

  return {
    success: true,
    ticketId: ticket.ticketId,
    expiresAt: ticket.expiresAt,
  };
}

/**
 * Authorizes a Two-Person Integrity ticket by a second distinct medical officer.
 */
export async function authorizeStateActorMedicationTpiAction(
  ticketId: string
): Promise<{ success: boolean; error?: string }> {
  const role = await requireRole(['admin_doctor', 'doctor']);
  const user = await getCurrentUser();
  const authorizerId = user?.id || 2;

  const result = authorizeTwoPersonAction(ticketId, authorizerId, role);
  return result;
}

/**
 * Executes a high-consequence medication action by consuming the validated TPI ticket.
 */
export async function executeStateActorMedicationAction(
  ticketId: string
): Promise<{ success: boolean; error?: string }> {
  await requireRole(['admin_doctor', 'doctor', 'nurse']);
  const consumed = consumeTwoPersonTicket(ticketId);
  if (!consumed) {
    return {
      success: false,
      error: 'Dual-control authorization failed: Ticket is invalid, expired, or has not been authorized by a second medical officer.',
    };
  }
  return { success: true };
}

/**
 * Discharges a State Actor from the enclave. Restricted to admin_doctor.
 */
export async function dischargeStateActorAction(
  patientId: number
): Promise<{ success: boolean; error?: string }> {
  const role = await requireRole(['admin_doctor'], '/settings');
  const user = await getCurrentUser();
  const authorizerId = user?.id || 1;
  const authorizerName = user?.name || 'Admin Doctor';

  const result = await dischargeStateActorEnclave(patientId, authorizerId, role, authorizerName);

  await logAuditEvent({
    action: 'STATE_ENCLAVE_DISCHARGE',
    details: `Discharged state actor patient ID: ${patientId}`,
    status: result.success ? 'SUCCESS' : 'FAILURE',
  });

  revalidatePath('/ipd');
  revalidatePath('/patients');
  return result;
}

/**
 * Validates inbound device telemetry against kinetic sabotage heuristics.
 */
export async function checkDeviceTelemetryKineticAction(
  telemetry: DeviceTelemetryInput
): Promise<DeviceTelemetryValidationResult> {
  await requirePermission('device:view');
  return validateDeviceTelemetryKinetic(telemetry);
}
