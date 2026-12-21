/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Cryptographic Digital Seal for Official Hospital Material Requisitions
 * Compliant with DoD STIG / NIST SP 800-88 & Tamper-Evident HMAC-SHA256 standards.
 */

import crypto from 'crypto';
import { getClinicalSealKey } from '@/lib/key-domains';
import { HospitalMaterialRequisition } from '@/types';

/**
 * Computes deterministic HMAC-SHA256 digital seal for an Official Material Requirement Indent.
 */
export function calculateRequisitionDigitalSeal(data: {
  indentNo: string;
  recipientName: string;
  department: string;
  totalEstimatedAmount: number;
  itemCount: number;
  requestedByName: string;
  createdAt: Date | number | string;
}): string {
  const secret = getClinicalSealKey();
  let dateIso = '';
  try {
    if (data.createdAt instanceof Date) {
      dateIso = data.createdAt.toISOString().slice(0, 10);
    } else {
      const num = Number(data.createdAt);
      if (Number.isFinite(num) && num > 0) {
        const ms = num < 10000000000 ? num * 1000 : num;
        dateIso = new Date(ms).toISOString().slice(0, 10);
      } else if (typeof data.createdAt === 'string') {
        dateIso = data.createdAt.slice(0, 10);
      } else {
        dateIso = new Date().toISOString().slice(0, 10);
      }
    }
  } catch {
    dateIso = new Date().toISOString().slice(0, 10);
  }

  const canonical = [
    data.indentNo.trim().toUpperCase(),
    data.recipientName.trim().toLowerCase(),
    data.department.trim().toUpperCase(),
    Number(data.totalEstimatedAmount).toFixed(2),
    data.itemCount,
    data.requestedByName.trim(),
    dateIso,
  ].join('::');

  return crypto.createHmac('sha256', secret).update(canonical).digest('hex');
}

/**
 * Verifies the integrity and authenticity of a Material Requisition seal in constant time (CWE-208).
 */
export function verifyRequisitionDigitalSeal(req: HospitalMaterialRequisition): boolean {
  if (!req.digitalSealHash) return false;

  let itemCount = 0;
  try {
    const parsed = req.items || JSON.parse(req.itemsJson || '[]');
    itemCount = parsed.length;
  } catch {
    itemCount = 0;
  }

  const expectedSeal = calculateRequisitionDigitalSeal({
    indentNo: req.indentNo,
    recipientName: req.recipientName,
    department: req.department,
    totalEstimatedAmount: req.totalEstimatedAmount,
    itemCount,
    requestedByName: req.requestedByName,
    createdAt: req.createdAt || new Date(),
  });

  const a = Buffer.from(req.digitalSealHash.trim());
  const b = Buffer.from(expectedSeal.trim());

  if (a.length !== b.length) {
    return false;
  }

  return crypto.timingSafeEqual(a, b);
}
