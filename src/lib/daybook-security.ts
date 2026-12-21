/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Cryptographic Digital Audit Seal for Hospital Daybook Closures
 * Compliant with DoD STIG / NIST SP 800-88 & Tamper-Evident HMAC-SHA256 standards.
 */

import crypto from 'crypto';
import { getClinicalSealKey } from '@/lib/key-domains';
import { HospitalDaybookClosure } from '@/types';

/**
 * Computes deterministic HMAC-SHA256 digital seal for a Daybook Financial & Operations Closure.
 */
export function calculateDaybookDigitalSeal(data: {
  closureDate: string;
  totalRevenue: number;
  totalCogs: number;
  netDayGain: number;
  expectedClosingCash: number;
  actualCashCounted: number;
  cashVariance: number;
  auditedByName: string;
  closedAt?: Date | number | string | null;
}): string {
  const secret = getClinicalSealKey();
  let dateIso = (data.closureDate || '').slice(0, 10);
  if (data.closedAt) {
    try {
      if (data.closedAt instanceof Date) {
        dateIso = data.closedAt.toISOString().slice(0, 10);
      } else {
        const num = Number(data.closedAt);
        if (Number.isFinite(num) && num > 0) {
          const ms = num < 10000000000 ? num * 1000 : num;
          dateIso = new Date(ms).toISOString().slice(0, 10);
        } else if (typeof data.closedAt === 'string') {
          dateIso = data.closedAt.slice(0, 10);
        }
      }
    } catch {
      dateIso = (data.closureDate || '').slice(0, 10);
    }
  }

  const canonical = [
    data.closureDate.trim(),
    Number(data.totalRevenue).toFixed(2),
    Number(data.totalCogs).toFixed(2),
    Number(data.netDayGain).toFixed(2),
    Number(data.expectedClosingCash).toFixed(2),
    Number(data.actualCashCounted).toFixed(2),
    Number(data.cashVariance).toFixed(2),
    data.auditedByName.trim(),
    dateIso,
  ].join('::');

  return crypto.createHmac('sha256', secret).update(canonical).digest('hex');
}

/**
 * Verifies the integrity and authenticity of a Daybook Audit seal in constant time (CWE-208).
 */
export function verifyDaybookDigitalSeal(closure: HospitalDaybookClosure): boolean {
  if (!closure.digitalSealHash) return false;

  const expectedSeal = calculateDaybookDigitalSeal({
    closureDate: closure.closureDate,
    totalRevenue: closure.totalRevenue,
    totalCogs: closure.totalCogs,
    netDayGain: closure.netDayGain,
    expectedClosingCash: closure.expectedClosingCash,
    actualCashCounted: closure.actualCashCounted,
    cashVariance: closure.cashVariance,
    auditedByName: closure.auditedByName,
    closedAt: closure.closedAt || closure.closureDate,
  });

  const a = Buffer.from(closure.digitalSealHash.trim());
  const b = Buffer.from(expectedSeal.trim());

  if (a.length !== b.length) {
    return false;
  }

  return crypto.timingSafeEqual(a, b);
}
