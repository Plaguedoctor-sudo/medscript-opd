/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import crypto from 'crypto';

export interface AuditExport {
  version: 1;
  exportedAt: string;
  entryCount: number;
  merkleRoot: string;
  anchorRoot?: string;
  entries: Array<Record<string, unknown>>;
  signature: string;
}

type SignableExport = Omit<AuditExport, 'signature'>;

function canonicalPayload(exportData: SignableExport): string {
  return JSON.stringify({
    version: exportData.version,
    exportedAt: exportData.exportedAt,
    entryCount: exportData.entryCount,
    merkleRoot: exportData.merkleRoot,
    anchorRoot: exportData.anchorRoot ?? null,
    entries: exportData.entries,
  });
}

export function signAuditExport(exportData: SignableExport, key: string): AuditExport {
  if (!key || key.length < 16) throw new Error('AUDIT_EXPORT_KEY_INVALID');
  return {
    ...exportData,
    signature: crypto.createHmac('sha256', key).update(canonicalPayload(exportData)).digest('hex'),
  };
}

export function verifyAuditExport(exportData: AuditExport, key: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(exportData.signature)) return false;
  const { signature, ...payload } = exportData;
  const expected = crypto.createHmac('sha256', key).update(canonicalPayload(payload)).digest('hex');
  const a = Buffer.from(signature, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
