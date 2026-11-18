/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Unauthorized reproduction, reverse engineering, or redistribution is strictly prohibited.
 * See LICENSE at project root for full terms.
 */
import crypto from 'crypto';
import { getSessionSecret } from '@/lib/auth';
import {
  generateAuthoritativeClinicalSeal,
  verifyAuthoritativeClinicalSeal,
} from '@/lib/doctor-pki';

function getPrescriptionSecret(): string {
  if (process.env.PRESCRIPTION_SECRET && process.env.PRESCRIPTION_SECRET.trim().length >= 16) {
    return process.env.PRESCRIPTION_SECRET.trim();
  }
  return getSessionSecret();
}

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

  if (data.doctorId && data.doctorId > 0) {
    const sealResult = generateAuthoritativeClinicalSeal(payload, data.doctorId, data.doctorRegNo || undefined);
    return sealResult.seal;
  }

  const secret = getPrescriptionSecret();
  return crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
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
  const computed = generatePrescriptionSignature({
    id: prescription.id,
    patientId: prescription.patientId,
    regNo: patientRegNo,
    doctorRegNo,
    diagnosis: prescription.diagnosis,
    medications: prescription.medications,
    createdAt: prescription.createdAt ?? null,
  });

  if (!prescription.signatureHash) {
    return {
      valid: false,
      isSigned: false,
      signature: null,
      computedSignature: computed,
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
  if (authoritativeCheck.valid) {
    return {
      valid: true,
      isSigned: true,
      isAsymmetric: authoritativeCheck.isAsymmetric,
      signature: prescription.signatureHash,
      computedSignature: computed,
    };
  }

  // 2. Direct HMAC Constant-Time Comparison
  const bufA = Buffer.from(prescription.signatureHash, 'utf8');
  const bufB = Buffer.from(computed, 'utf8');

  if (bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB)) {
    return {
      valid: true,
      isSigned: true,
      signature: prescription.signatureHash,
      computedSignature: computed,
    };
  }

  // Fallback check for legacy signatures generated with initial application secret
  const legacySecrets = ['medscript-opd-clinical-seal-2026'];
  const regVariants = [
    { regNo: patientRegNo, doctorRegNo },
    { regNo: '', doctorRegNo: '' },
  ];

  for (const legSecret of legacySecrets) {
    for (const v of regVariants) {
      const legPayload = [
        `RX:${prescription.id}`,
        `PT:${prescription.patientId}`,
        `REG:${v.regNo || ''}`,
        `DOC:${v.doctorRegNo || ''}`,
        `DX:${(prescription.diagnosis || '').trim()}`,
        `MEDS:${prescription.medications.trim()}`,
        `TS:${prescription.createdAt ? new Date(prescription.createdAt).toISOString() : ''}`,
      ].join('||');

      const legComputed = crypto
        .createHmac('sha256', legSecret)
        .update(legPayload)
        .digest('hex');

      const bufLeg = Buffer.from(legComputed, 'utf8');
      if (bufA.length === bufLeg.length && crypto.timingSafeEqual(bufA, bufLeg)) {
        return {
          valid: true,
          isSigned: true,
          signature: prescription.signatureHash,
          computedSignature: legComputed,
        };
      }
    }
  }

  return {
    valid: false,
    isSigned: true,
    signature: prescription.signatureHash,
    computedSignature: computed,
  };
}

export { formatDigitalSealCode } from '@/lib/seal-formatter';
