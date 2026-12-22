/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * State-Level Actor & Sovereign Dignitary Cyber-Physical Defense Subsystem
 * Standards: DoD 5200.01 (Multi-Level Security), CNSSI 1253, DoD Directive 5210.41 (TPI),
 *            NIST SP 800-53 Rev 5 (AC-3, SC-7, SI-4), IEC 60601-1-8 (Medical Telemetry Integrity)
 */

import crypto from 'crypto';
import fs from 'fs';
import { sqlite } from '@/db';
import { UserRole, DeviceTelemetryValidationResult, StateEnclavePatientRecord } from '@/types';
import { logAuditEvent } from '@/lib/audit';
import { createSecurityAlert } from '@/lib/security-engine';

// ============================================================================
// 1. CRYPTOGRAPHIC KEY DERIVATION FOR SOVEREIGN ENCLAVE
// ============================================================================

export function getEnclaveKey(customSalt?: string): Buffer {
  let secret = process.env.STATE_ENCLAVE_KEY || process.env.DATA_ENCRYPTION_KEY;
  if (!secret) {
    const tpmEnclavePath = process.env.TPM_ENCLAVE_KEY_PATH || '/etc/medscript/sealed-keys/enclave.key';
    try {
      if (fs.existsSync(/*turbopackIgnore: true*/ tpmEnclavePath)) {
        const sealedKey = fs.readFileSync(/*turbopackIgnore: true*/ tpmEnclavePath, 'utf8').trim();
        if (sealedKey.length >= 16) {
          secret = sealedKey;
        }
      }
    } catch {}
  }
  if (!secret) {
    throw new Error('STATE_ENCLAVE_KEY_UNAVAILABLE: external enclave key is required');
  }
  const salt = customSalt || 'state-actor-sovereign-enclave-v1-salt';
  return crypto.scryptSync(secret, salt, 32, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 32 * 1024 * 1024,
  });
}

// ============================================================================
// 2. STATE ACTOR ADMISSION & CRYPTOGRAPHIC CLOAKING (SCI)
// ============================================================================

export interface AdmitStateActorInput {
  patientId: number;
  realName: string;
  diplomaticTitle?: string;
  actualIdOrPassport?: string;
  vipClinicalDirectives?: string;
  classification?: 'SECRET' | 'TOP_SECRET';
  assignedWard?: string;
  assignedBed?: string;
  attendingCmoId: number;
  attendingCmoName: string;
  securityOfficerName?: string;
}

/**
 * Enrolls a patient into the State-Level Sovereign Enclave.
 * Real identity is encrypted using AES-256-GCM.
 * Public patient record is masked with a pseudonymous classified asset designation.
 */
export async function admitStateActorEnclave(
  input: AdmitStateActorInput,
  callerRole: UserRole,
  callerId: number
): Promise<{ success: boolean; aliasCode: string; error?: string }> {
  // Only Admin Doctor (TOP_SECRET clearance) can initiate Sovereign Enclave enrollment
  if (callerRole !== 'admin_doctor') {
    await logAuditEvent({
      action: 'SECURITY_ALERT_TRIGGERED',
      actorRole: callerRole.toUpperCase(),
      details: `Unauthorized attempt to enroll patient ${input.patientId} into State Enclave`,
      status: 'FAILURE',
    });
    return { success: false, aliasCode: '', error: 'Access Denied: Only Admin Doctor possesses TOP SECRET clearance for State Enclave enrollment.' };
  }

  const patient = sqlite.prepare('SELECT id, name, reg_no FROM patients WHERE id = ?').get(input.patientId) as { id: number; name: string; reg_no: string } | undefined;
  if (!patient) {
    return { success: false, aliasCode: '', error: 'Patient record not found.' };
  }

  const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const aliasCode = `ASSET-STATE-${randomSuffix}`;
  const key = getEnclaveKey(aliasCode);
  const iv = crypto.randomBytes(12);

  const payload = JSON.stringify({
    realName: input.realName.trim(),
    diplomaticTitle: input.diplomaticTitle?.trim() || 'Classified State Asset',
    actualId: input.actualIdOrPassport?.trim() || 'N/A',
    vipNotes: input.vipClinicalDirectives?.trim() || '',
    enrolledAt: Date.now(),
    enrolledBy: callerId,
  });

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  try {
    const existing = sqlite.prepare('SELECT id FROM state_enclave_records WHERE patient_id = ?').get(input.patientId);
    if (existing) {
      sqlite.prepare(`
        UPDATE state_enclave_records
        SET alias_code = ?, encrypted_identity = ?, iv = ?, auth_tag = ?, classification = ?,
            assigned_ward = ?, assigned_bed = ?, attending_cmo_id = ?, attending_cmo_name = ?,
            security_officer_name = ?, status = 'ACTIVE', updated_at = ?
        WHERE patient_id = ?
      `).run(
        aliasCode,
        encrypted.toString('hex'),
        iv.toString('hex'),
        authTag.toString('hex'),
        input.classification || 'TOP_SECRET',
        input.assignedWard || 'ICU-Sovereign-Enclave',
        input.assignedBed || 'Bed-VIP-01',
        input.attendingCmoId,
        input.attendingCmoName,
        input.securityOfficerName || null,
        Date.now(),
        input.patientId
      );
    } else {
      sqlite.prepare(`
        INSERT INTO state_enclave_records (
          patient_id, classification, compartment_tag, alias_code, encrypted_identity, iv, auth_tag,
          assigned_ward, assigned_bed, attending_cmo_id, attending_cmo_name, security_officer_name,
          device_lockdown_active, cctv_blackout_active, tpi_mandatory_for_meds, status, created_at, updated_at
        ) VALUES (?, ?, 'SCI-ALPHA-STATE-VIP', ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 1, 'ACTIVE', ?, ?)
      `).run(
        input.patientId,
        input.classification || 'TOP_SECRET',
        aliasCode,
        encrypted.toString('hex'),
        iv.toString('hex'),
        authTag.toString('hex'),
        input.assignedWard || 'ICU-Sovereign-Enclave',
        input.assignedBed || 'Bed-VIP-01',
        input.attendingCmoId,
        input.attendingCmoName,
        input.securityOfficerName || null,
        Date.now(),
        Date.now()
      );
    }

    // Update IPD ward/bed if admission exists
    sqlite.prepare(`
      UPDATE ipd_admissions
      SET ward = ?, bed_no = ?
      WHERE patient_id = ? AND status = 'ADMITTED'
    `).run(input.assignedWard || 'ICU-Sovereign-Enclave', input.assignedBed || 'Bed-VIP-01', input.patientId);

    await logAuditEvent({
      action: 'STATE_ENCLAVE_ADMISSION',
      actorRole: 'ADMIN_DOCTOR',
      details: `Patient #${input.patientId} enrolled into Sovereign Enclave as "${aliasCode}" by Dr. ${input.attendingCmoName}`,
      status: 'SUCCESS',
    });

    await createSecurityAlert({
      severity: 'INFO',
      category: 'ACCESS_VIOLATION',
      title: `State Enclave Activated: ${aliasCode}`,
      description: `State-level actor admitted under sovereign enclave. High-assurance defenses, device lockdowns, and CCTV privacy active.`,
    });

    return { success: true, aliasCode };
  } catch (err: unknown) {
    return {
      success: false,
      aliasCode: '',
      error: err instanceof Error ? err.message : 'Database error during enclave enrollment',
    };
  }
}

/**
 * Checks whether a patient is currently enrolled as an active State-Level Actor.
 */
export function isStateActorPatient(patientId: number): boolean {
  if (!patientId || isNaN(patientId)) return false;
  try {
    const row = sqlite
      .prepare("SELECT id FROM state_enclave_records WHERE patient_id = ? AND status = 'ACTIVE' LIMIT 1")
      .get(patientId);
    return Boolean(row);
  } catch {
    return false;
  }
}

/**
 * Returns the state enclave record for a patient.
 * Decrypts identity ONLY if caller role is `admin_doctor` (TOP_SECRET).
 */
export function getStateActorEnclaveRecord(
  patientId: number,
  callerRole: UserRole,
  clientIp?: string
): StateEnclavePatientRecord | null {
  try {
    const row = sqlite
      .prepare('SELECT * FROM state_enclave_records WHERE patient_id = ? LIMIT 1')
      .get(patientId) as {
        id: number;
        patient_id: number;
        classification: StateEnclavePatientRecord['classification'];
        compartment_tag: string;
        alias_code: string;
        iv: string;
        auth_tag: string;
        encrypted_identity: string;
        assigned_ward: string;
        assigned_bed: string;
        attending_cmo_id: number;
        attending_cmo_name: string;
        security_officer_name: string;
        device_lockdown_active: number;
        cctv_blackout_active: number;
        tpi_mandatory_for_meds: number;
        status: StateEnclavePatientRecord['status'];
        created_at: number;
        updated_at: number;
      } | undefined;

    if (!row) return null;

    let unmaskedIdentity = null;
    const isCleared = callerRole === 'admin_doctor';

    if (isCleared) {
      try {
        const key = getEnclaveKey(row.alias_code);
        const iv = Buffer.from(row.iv, 'hex');
        const authTag = Buffer.from(row.auth_tag, 'hex');
        const encrypted = Buffer.from(row.encrypted_identity, 'hex');

        const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
        decipher.setAuthTag(authTag);
        const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
        unmaskedIdentity = JSON.parse(decrypted.toString('utf8'));
      } catch {
        unmaskedIdentity = { realName: '[DECRYPTION ERROR - TAMPER DETECTED]' };
      }
    } else {
      // Uncleared access attempt logged
      if (clientIp) {
        logAuditEvent({
          action: 'COMPARTMENT_BREACH_ATTEMPT',
          actorRole: callerRole.toUpperCase(),
          details: `Uncleared role "${callerRole}" attempted to access unmasked State Asset #${patientId}`,
          status: 'FAILURE',
          ipAddress: clientIp,
        }).catch(() => {});
      }
    }

    return {
      id: row.id,
      patientId: row.patient_id,
      classification: row.classification,
      compartmentTag: row.compartment_tag,
      aliasCode: row.alias_code,
      assignedWard: row.assigned_ward,
      assignedBed: row.assigned_bed,
      attendingCmoId: row.attending_cmo_id,
      attendingCmoName: row.attending_cmo_name,
      securityOfficerName: row.security_officer_name,
      deviceLockdownActive: Boolean(row.device_lockdown_active),
      cctvBlackoutActive: Boolean(row.cctv_blackout_active),
      tpiMandatoryForMeds: Boolean(row.tpi_mandatory_for_meds),
      status: row.status,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
      unmaskedIdentity,
    };
  } catch {
    return null;
  }
}

/**
 * Sanitizes and masks state actor patient record for general hospital views.
 * If user does not possess TOP_SECRET clearance, name and phone are strictly cloaked.
 */
export function maskStateActorPatient<T extends { id: number; name?: string; phone?: string | null; ward?: string }>(
  patient: T,
  userRole: UserRole
): T {
  if (userRole === 'admin_doctor') return patient;

  try {
    const row = sqlite
      .prepare("SELECT alias_code FROM state_enclave_records WHERE patient_id = ? AND status = 'ACTIVE' LIMIT 1")
      .get(patient.id) as { alias_code: string } | undefined;

    if (row) {
      return {
        ...patient,
        name: `[CLASSIFIED // STATE ASSET: ${row.alias_code}]`,
        phone: 'CONFIDENTIAL',
        ward: 'SECURE ENCLAVE',
      };
    }
  } catch {}

  return patient;
}

// ============================================================================
// 3. MEDICAL DEVICE KINETIC SABOTAGE & TELEMETRY INTEGRITY (IEC 60601-1-8)
// ============================================================================

export interface DeviceTelemetryInput {
  deviceId: string;
  heartRate?: number | null;
  pulseRate?: number | null;
  spo2?: number | null;
  systolicBp?: number | null;
  diastolicBp?: number | null;
  respiratoryRate?: number | null;
  bodyTemperature?: number | null;
}

/**
 * Evaluates inbound telemetry against physiological boundary rules and rate-of-change physics.
 * Detects kinetic spoofing or network sabotage attempts targeting ICU patients.
 */
export function validateDeviceTelemetryKinetic(
  telemetry: DeviceTelemetryInput,
  previousTelemetry?: DeviceTelemetryInput | null,
  isStateActorBed = false
): DeviceTelemetryValidationResult {
  const { heartRate, spo2, systolicBp, diastolicBp } = telemetry;
  let anomalyDetected = false;
  let kineticThreatFlag = false;
  let reason = '';
  let tamperScore = 0;

  // Rule 1: Hemodynamic Inversion (Diastolic BP >= Systolic BP)
  if (typeof systolicBp === 'number' && typeof diastolicBp === 'number' && systolicBp > 0 && diastolicBp > 0) {
    if (diastolicBp >= systolicBp) {
      anomalyDetected = true;
      kineticThreatFlag = true;
      reason = `Hemodynamic Inversion Sabotage: Diastolic BP (${diastolicBp}) cannot equal or exceed Systolic BP (${systolicBp}).`;
      tamperScore += 80;
    }
  }

  // Rule 2: Unphysiological Extreme Limits (Targeting Cardiac Arrest or False Defibrillation)
  if (typeof heartRate === 'number') {
    if (heartRate > 300 || heartRate < 0) {
      anomalyDetected = true;
      kineticThreatFlag = true;
      reason = `Impossible Human Heart Rate (${heartRate} bpm) detected. Potential injection or corrupted ADC.`;
      tamperScore += 90;
    }
  }

  if (typeof spo2 === 'number') {
    if (spo2 > 100 || spo2 < 0) {
      anomalyDetected = true;
      kineticThreatFlag = true;
      reason = `Physically Invalid SpO2 value (${spo2}%).`;
      tamperScore += 85;
    }
  }

  // Rule 3: Teleportation Jump Detection (Rate of Change Physics)
  // Human heart rate cannot instantly jump > 80 bpm without fibrillation progression
  if (previousTelemetry && typeof previousTelemetry.heartRate === 'number' && typeof heartRate === 'number') {
    const hrDelta = Math.abs(heartRate - previousTelemetry.heartRate);
    if (hrDelta > 100 && heartRate > 0 && previousTelemetry.heartRate > 0) {
      anomalyDetected = true;
      reason = `Unphysiological Rate-of-Change Jump: HR shifted from ${previousTelemetry.heartRate} to ${heartRate} bpm instantaneously.`;
      tamperScore += 70;
      if (isStateActorBed) kineticThreatFlag = true;
    }
  }

  // Rule 4: Conflicting Multi-Parameter Vitals
  // E.g. SpO2 flatlined (< 15%) while respiratory rate and pulse rate are completely normal
  if (typeof spo2 === 'number' && spo2 < 20 && typeof heartRate === 'number' && heartRate >= 65 && heartRate <= 85) {
    anomalyDetected = true;
    reason = `Asynchronous Sensor Anomaly: Catastrophic SpO2 (${spo2}%) reported alongside completely normal pulse (${heartRate} bpm).`;
    tamperScore += 50;
    if (isStateActorBed) kineticThreatFlag = true;
  }

  return {
    valid: !anomalyDetected,
    anomalyDetected,
    reason: reason || undefined,
    kineticThreatFlag,
    tamperScore,
  };
}

// ============================================================================
// 4. HIGH-ALERT LETHAL MEDICATION & POISONING TRIPWIRES
// ============================================================================

// High-risk lethal compounds identified in military forensic medicine
const HIGH_ALERT_LETHAL_DRUGS = [
  'potassium chloride',
  'kcl',
  'insulin',
  'fentanyl',
  'morphine',
  'pancuronium',
  'vecuronium',
  'rocuronium',
  'succinylcholine',
  'suxamethonium',
  'digoxin',
  'epinephrine',
  'adrenaline',
  'norepinephrine',
  'propofol',
  'midazolam',
  'methotrexate',
  'sodium nitroprusside',
  'heparin',
];

export interface HighAlertMedicationEvaluation {
  isHighAlert: boolean;
  requiresTpi: boolean;
  lethalRisk: boolean;
  warning?: string;
}

/**
 * Evaluates whether a medication or order is a high-alert lethal candidate requiring Two-Person Integrity.
 */
export function validateHighAlertMedicationOrder(
  drugName: string,
  doseStr?: string,
  isStateActor = false
): HighAlertMedicationEvaluation {
  if (!drugName || typeof drugName !== 'string') {
    return { isHighAlert: false, requiresTpi: false, lethalRisk: false };
  }

  const cleanDrug = drugName.toLowerCase().trim();
  const matched = HIGH_ALERT_LETHAL_DRUGS.some((bad) => cleanDrug.includes(bad));

  if (!matched) {
    // For State Actors, all unfamiliar concentrated injectables require heightened review
    if (isStateActor && (cleanDrug.includes('iv') || cleanDrug.includes('injection') || cleanDrug.includes('infusion'))) {
      return {
        isHighAlert: true,
        requiresTpi: true,
        lethalRisk: false,
        warning: 'State Enclave Protocol: Injectable infusion requires dual-officer sign-off.',
      };
    }
    return { isHighAlert: false, requiresTpi: false, lethalRisk: false };
  }

  return {
    isHighAlert: true,
    requiresTpi: isStateActor, // Strictly mandatory for State Actors
    lethalRisk: true,
    warning: `HIGH-ALERT COMPOUND (${drugName}): High consequence for lethal overdose or dysrhythmia. Mandatory dual verification.`,
  };
}

// ============================================================================
// 5. CCTV SURVEILLANCE PRIVACY & VISUAL BLACK-OUT SHIELD
// ============================================================================

/**
 * Determines whether a CCTV camera is in a restricted State Enclave zone.
 * Anyone below TOP_SECRET clearance is denied live feed access.
 */
export function isCctvZoneRestrictedForStateActor(
  zone: string,
  cameraName: string,
  userRole: UserRole
): boolean {
  if (userRole === 'admin_doctor') return false;

  const cleanName = (cameraName || '').toLowerCase();
  const cleanZone = (zone || '').toUpperCase();

  // If camera is explicitly named Sovereign, VIP, Enclave, or High Security
  if (
    cleanName.includes('vip') ||
    cleanName.includes('sovereign') ||
    cleanName.includes('enclave') ||
    cleanName.includes('suite-1') ||
    cleanName.includes('state')
  ) {
    return true;
  }

  // If there are active state actors in ICU and camera is in ICU
  try {
    const activeInIcu = sqlite
      .prepare("SELECT COUNT(*) as count FROM state_enclave_records WHERE status = 'ACTIVE' AND assigned_ward LIKE '%ICU%'")
      .get() as { count: number } | undefined;

    if (activeInIcu && activeInIcu.count > 0 && cleanZone === 'ICU') {
      return true;
    }
  } catch {}

  return false;
}

/**
 * Returns a cryptographically blacked-out placeholder stream for restricted cameras.
 */
export function getSanitizedCctvStreamUrl(originalUrl: string, isRestricted: boolean): string {
  if (!isRestricted) return originalUrl;
  return 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360"><rect width="640" height="360" fill="%230b0f19"/><text x="50%" y="45%" fill="%23ef4444" font-family="monospace" font-size="16" font-weight="bold" text-anchor="middle">SOVEREIGN ENCLAVE // VISUAL BLACKOUT ACTIVE</text><text x="50%" y="55%" fill="%2394a3b8" font-family="monospace" font-size="12" text-anchor="middle">Surveillance restricted to TOP SECRET medical command detail</text></svg>';
}

// ============================================================================
// 6. DISCHARGE & EXFILTRATION
// ============================================================================

/**
 * Safely discharges or transfers a State Actor from the enclave.
 */
export async function dischargeStateActorEnclave(
  patientId: number,
  authorizerId: number,
  authorizerRole: UserRole,
  authorizerName = 'Admin Doctor'
): Promise<{ success: boolean; error?: string }> {
  if (authorizerRole !== 'admin_doctor') {
    return { success: false, error: 'Access Denied: Only Admin Doctor can discharge a State Enclave asset.' };
  }

  try {
    sqlite
      .prepare("UPDATE state_enclave_records SET status = 'DISCHARGED', updated_at = ? WHERE patient_id = ?")
      .run(Date.now(), patientId);

    await logAuditEvent({
      action: 'STATE_ENCLAVE_DISCHARGE',
      actorRole: 'ADMIN_DOCTOR',
      details: `State Enclave asset for patient #${patientId} formally discharged by Dr. ${authorizerName}`,
      status: 'SUCCESS',
    });

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Database error during enclave discharge',
    };
  }
}
