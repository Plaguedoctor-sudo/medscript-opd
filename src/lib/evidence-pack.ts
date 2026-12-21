/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import crypto from 'crypto';

export interface EvidencePack {
  version: 1;
  createdAt: string;
  recordType: string;
  recordId: number;
  clinicalSeal: string;
  keyFingerprint: string;
  auditPath: string[];
  merkleRoot: string;
  anchorSignature?: string;
  signature: string;
}

type SignablePack = Omit<EvidencePack, 'signature'>;

function canonical(pack: SignablePack): string {
  return JSON.stringify({
    version: pack.version,
    createdAt: pack.createdAt,
    recordType: pack.recordType,
    recordId: pack.recordId,
    clinicalSeal: pack.clinicalSeal,
    keyFingerprint: pack.keyFingerprint,
    auditPath: pack.auditPath,
    merkleRoot: pack.merkleRoot,
    anchorSignature: pack.anchorSignature ?? null,
  });
}

export function createEvidencePack(
  pack: Omit<SignablePack, 'version' | 'createdAt'>,
  key: string
): EvidencePack {
  if (!key || key.length < 16) throw new Error('EVIDENCE_PACK_KEY_INVALID');
  if (!/^[a-f0-9]{16,}$/i.test(pack.keyFingerprint)) throw new Error('EVIDENCE_FINGERPRINT_INVALID');
  const complete: SignablePack = { ...pack, version: 1, createdAt: new Date().toISOString() };
  return {
    ...complete,
    signature: crypto.createHmac('sha256', key).update(canonical(complete)).digest('hex'),
  };
}

export function verifyEvidencePack(pack: EvidencePack, key: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(pack.signature)) return false;
  const { signature, ...payload } = pack;
  const expected = crypto.createHmac('sha256', key).update(canonical(payload)).digest('hex');
  const a = Buffer.from(signature, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
