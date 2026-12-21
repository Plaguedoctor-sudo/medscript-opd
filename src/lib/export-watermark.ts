/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import crypto from 'crypto';

export interface ExportWatermark {
  version: 1;
  userId: string;
  ipAddress: string;
  exportedAt: string;
  caseId: string;
  signature: string;
}

type SignableWatermark = Omit<ExportWatermark, 'signature'>;

function payload(watermark: SignableWatermark): string {
  return [watermark.userId, watermark.ipAddress, watermark.exportedAt, watermark.caseId].join('|');
}

export function createExportWatermark(
  context: Omit<SignableWatermark, 'version' | 'exportedAt'>,
  key: string
): ExportWatermark {
  if (!key || key.length < 16) throw new Error('WATERMARK_KEY_INVALID');
  const base: SignableWatermark = {
    ...context,
    version: 1,
    exportedAt: new Date().toISOString(),
  };
  return {
    ...base,
    signature: crypto.createHmac('sha256', key).update(payload(base)).digest('hex'),
  };
}

export function verifyExportWatermark(watermark: ExportWatermark, key: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(watermark.signature)) return false;
  const { signature, ...base } = watermark;
  const expected = crypto.createHmac('sha256', key).update(payload(base)).digest('hex');
  const a = Buffer.from(signature, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function watermarkCsv(csv: string, watermark: ExportWatermark): string {
  return `# MEDSCRIPT_FORENSIC_WATERMARK:${JSON.stringify(watermark)}\n${csv}`;
}

export function stripCsvWatermark(csv: string): { csv: string; watermark?: ExportWatermark } {
  const firstLineEnd = csv.indexOf('\n');
  const firstLine = firstLineEnd === -1 ? csv : csv.slice(0, firstLineEnd);
  if (!firstLine.startsWith('# MEDSCRIPT_FORENSIC_WATERMARK:')) return { csv };
  try {
    const watermark = JSON.parse(
      firstLine.slice('# MEDSCRIPT_FORENSIC_WATERMARK:'.length)
    ) as ExportWatermark;
    return { csv: firstLineEnd === -1 ? '' : csv.slice(firstLineEnd + 1), watermark };
  } catch {
    return { csv };
  }
}
