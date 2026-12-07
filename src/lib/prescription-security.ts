/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Unauthorized reproduction, reverse engineering, or redistribution is strictly prohibited.
 * See LICENSE at project root for full terms.
 */
import {
  generateAuthoritativeClinicalSeal,
  verifyAuthoritativeClinicalSeal,
} from '@/lib/doctor-pki';

export interface PrescriptionSignaturePayload {
  id: number;
  patientId: number;
  regNo?: string | null;
  doctorRegNo?: string | null;
  doctorId?: number | null;
  diagnosis?: string | null;
  medications: string;
  createdAt: Date | number | string | null;
}

/**
 * Computes an HMAC-SHA256 cryptographic digital signature for a prescription
 * Ensures medical-legal tamper evidence and authenticity verification.
 */
export function generatePrescriptionSignature(data: PrescriptionSignaturePayload): string {
  const payload = [
    `RX:${data.id}`,
    `PT:${data.patientId}`,
    `REG:${data.regNo || ''}`,
    `DOC:${data.doctorRegNo || ''}`,
    `DX:${(data.diagnosis || '').trim()}`,
    `MEDS:${data.medications.trim()}`,
    `TS:${data.createdAt ? new Date(data.createdAt).toISOString() : ''}`,
  ].join('||');

  if (!data.doctorId || data.doctorId <= 0) {
    throw new Error('DOCTOR_SIGNING_KEY_REQUIRED');
  }
  return generateAuthoritativeClinicalSeal(
    payload,
    data.doctorId,
    data.doctorRegNo || undefined
  ).seal;
}

/**
 * Computes a high-assurance ECDSA P-256 asymmetric signature conforming to IT Act 2000 Section 3
 */
export function generateAuthoritativePrescriptionSeal(
  data: PrescriptionSignaturePayload,
  doctorId: number
): { seal: string; algorithm: string; fingerprint?: string } {
  const payload = [
    `RX:${data.id}`,
    `PT:${data.patientId}`,
    `REG:${data.regNo || ''}`,
    `DOC:${data.doctorRegNo || ''}`,
    `DX:${(data.diagnosis || '').trim()}`,
    `MEDS:${data.medications.trim()}`,
    `TS:${data.createdAt ? new Date(data.createdAt).toISOString() : ''}`,
  ].join('||');

  return generateAuthoritativeClinicalSeal(payload, doctorId, data.doctorRegNo || undefined);
}

/**
 * Verifies if an existing prescription's clinical data has been altered or tampered with
 */
export function verifyPrescriptionIntegrity(
  prescription: {
    id: number;
    patientId: number;
    diagnosis?: string | null;
    medications: string;
    signatureHash?: string | null;
    createdAt?: Date | number | string | null;
  },
  doctorRegNo?: string | null,
  patientRegNo?: string | null
): {
  valid: boolean;
  isSigned: boolean;
  isAsymmetric?: boolean;
  signature: string | null;
  computedSignature: string;
} {
  if (!prescription.signatureHash) {
    return {
      valid: false,
      isSigned: false,
      signature: null,
      computedSignature: '',
    };
  }

  // 1. Authoritative Asymmetric ECDSA & Hybrid Seal Verification (IT Act 2000 Section 3)
  const canonicalPayload = [
    `RX:${prescription.id}`,
    `PT:${prescription.patientId}`,
    `REG:${patientRegNo || ''}`,
    `DOC:${doctorRegNo || ''}`,
    `DX:${(prescription.diagnosis || '').trim()}`,
    `MEDS:${prescription.medications.trim()}`,
    `TS:${prescription.createdAt ? new Date(prescription.createdAt).toISOString() : ''}`,
  ].join('||');

  const authoritativeCheck = verifyAuthoritativeClinicalSeal(canonicalPayload, prescription.signatureHash);
  return {
    valid: authoritativeCheck.valid,
    isSigned: true,
    isAsymmetric: authoritativeCheck.isAsymmetric,
    signature: prescription.signatureHash,
    computedSignature: prescription.signatureHash,
  };
}

export { formatDigitalSealCode } from '@/lib/seal-formatter';
