import crypto from 'crypto';
import { getClinicalSealKey } from '@/lib/key-domains';
import { EcgRecord, XrayRecord } from '@/types';

/**
 * Computes deterministic HMAC-SHA256 digital seal for an ECG Record.
 */
export function computeEcgSeal(record: {
  recordNo: string;
  patientId: number;
  testDate: Date | number | string;
  heartRate: number;
  rhythm: string;
  prInterval?: number | null;
  qrsDuration?: number | null;
  qtInterval?: number | null;
  qtcInterval?: number | null;
  interpretation: string;
  urgentFinding: boolean | number;
  reportingDoctor: string;
}): string {
  const secret = getClinicalSealKey();
  const dateStr =
    record.testDate instanceof Date
      ? record.testDate.toISOString().slice(0, 10)
      : typeof record.testDate === 'number'
      ? new Date(record.testDate).toISOString().slice(0, 10)
      : String(record.testDate).slice(0, 10);

  const canonical = [
    `ECG:${record.recordNo.trim()}`,
    `PID:${record.patientId}`,
    `DATE:${dateStr}`,
    `HR:${record.heartRate}`,
    `RHYTHM:${record.rhythm.trim()}`,
    `PR:${record.prInterval ?? ''}`,
    `QRS:${record.qrsDuration ?? ''}`,
    `QT:${record.qtInterval ?? ''}`,
    `QTC:${record.qtcInterval ?? ''}`,
    `INTERP:${record.interpretation.trim()}`,
    `URGENT:${record.urgentFinding ? '1' : '0'}`,
    `DOC:${record.reportingDoctor.trim()}`,
  ].join('::');

  return crypto.createHmac('sha256', secret).update(canonical).digest('hex');
}

/**
 * Verifies the HMAC-SHA256 digital seal for an ECG record.
 */
export function verifyEcgSeal(record: EcgRecord): boolean {
  if (!record.digitalSeal) return false;
  const expected = computeEcgSeal({
    recordNo: record.recordNo,
    patientId: record.patientId,
    testDate: record.testDate,
    heartRate: record.heartRate,
    rhythm: record.rhythm,
    prInterval: record.prInterval,
    qrsDuration: record.qrsDuration,
    qtInterval: record.qtInterval,
    qtcInterval: record.qtcInterval,
    interpretation: record.interpretation,
    urgentFinding: record.urgentFinding,
    reportingDoctor: record.reportingDoctor,
  });

  const a = Buffer.from(record.digitalSeal.trim());
  const b = Buffer.from(expected.trim());
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Computes deterministic HMAC-SHA256 digital seal for an X-Ray Examination Record.
 */
export function computeXraySeal(record: {
  studyNo: string;
  patientId: number;
  studyDate: Date | number | string;
  anatomicalRegion: string;
  viewPosition: string;
  findings: string;
  impression: string;
  urgentFinding: boolean | number;
  reportingDoctor: string;
}): string {
  const secret = getClinicalSealKey();
  const dateStr =
    record.studyDate instanceof Date
      ? record.studyDate.toISOString().slice(0, 10)
      : typeof record.studyDate === 'number'
      ? new Date(record.studyDate).toISOString().slice(0, 10)
      : String(record.studyDate).slice(0, 10);

  const canonical = [
    `XRAY:${record.studyNo.trim()}`,
    `PID:${record.patientId}`,
    `DATE:${dateStr}`,
    `REGION:${record.anatomicalRegion.trim()}`,
    `VIEW:${record.viewPosition.trim()}`,
    `FINDINGS:${record.findings.trim()}`,
    `IMPRESSION:${record.impression.trim()}`,
    `URGENT:${record.urgentFinding ? '1' : '0'}`,
    `DOC:${record.reportingDoctor.trim()}`,
  ].join('::');

  return crypto.createHmac('sha256', secret).update(canonical).digest('hex');
}

/**
 * Verifies the HMAC-SHA256 digital seal for an X-Ray record.
 */
export function verifyXraySeal(record: XrayRecord): boolean {
  if (!record.digitalSeal) return false;
  const expected = computeXraySeal({
    studyNo: record.studyNo,
    patientId: record.patientId,
    studyDate: record.studyDate,
    anatomicalRegion: record.anatomicalRegion,
    viewPosition: record.viewPosition,
    findings: record.findings,
    impression: record.impression,
    urgentFinding: record.urgentFinding,
    reportingDoctor: record.reportingDoctor,
  });

  const a = Buffer.from(record.digitalSeal.trim());
  const b = Buffer.from(expected.trim());
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
