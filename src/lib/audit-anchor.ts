/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import crypto from 'crypto';

export interface AuditRootAnchor {
  root: string;
  anchoredAt: string;
  entryCount: number;
  witness: string;
  signature: string;
}

function anchorPayload(anchor: Omit<AuditRootAnchor, 'signature'>): string {
  return [
    anchor.root,
    anchor.anchoredAt,
    String(anchor.entryCount),
    anchor.witness,
  ].join('|');
}

export function createAuditRootAnchor(
  root: string,
  entryCount: number,
  key: string,
  witness: string = process.env.AUDIT_WITNESS_ID?.trim() || 'local-device-witness'
): AuditRootAnchor {
  if (!/^[a-f0-9]{64}$/i.test(root)) throw new Error('AUDIT_ROOT_INVALID');
  if (!key || key.length < 16) throw new Error('AUDIT_ANCHOR_KEY_INVALID');
  const base: Omit<AuditRootAnchor, 'signature'> = {
    root,
    anchoredAt: new Date().toISOString(),
    entryCount,
    witness,
  };
  return {
    ...base,
    signature: crypto.createHmac('sha256', key).update(anchorPayload(base)).digest('hex'),
  };
}

export function verifyAuditRootAnchor(anchor: AuditRootAnchor, key: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(anchor.signature)) return false;
  const { signature, ...base } = anchor;
  const expected = crypto.createHmac('sha256', key).update(anchorPayload(base)).digest('hex');
  const a = Buffer.from(signature, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
