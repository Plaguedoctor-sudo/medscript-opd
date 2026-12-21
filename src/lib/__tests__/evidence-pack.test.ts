import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { createEvidencePack, verifyEvidencePack } from '@/lib/evidence-pack';

const key = 'evidence-key-0123456789abcdef0123456789abcdef';

describe('legal evidence packs', () => {
  it('bundles seal, fingerprint, audit path and verifies offline', () => {
    const pack = createEvidencePack(
      {
        recordType: 'PRESCRIPTION',
        recordId: 42,
        clinicalSeal: 'ecdsa:v3:7:abcdef0123456789:signature',
        keyFingerprint: 'abcdef0123456789',
        auditPath: ['hash1', 'hash2'],
        merkleRoot: 'a'.repeat(64),
        anchorSignature: 'b'.repeat(64),
      },
      key
    );
    expect(pack.version).toBe(1);
    expect(pack.signature).toMatch(/^[a-f0-9]{64}$/);
    expect(verifyEvidencePack(pack, key)).toBe(true);
    expect(verifyEvidencePack({ ...pack, auditPath: ['tampered'] }, key)).toBe(false);
    expect(verifyEvidencePack({ ...pack, clinicalSeal: 'forged' }, key)).toBe(false);
  });

  it('rejects malformed fingerprints and provides a pack CLI', () => {
    expect(() =>
      createEvidencePack(
        { recordType: 'RX', recordId: 1, clinicalSeal: 'x', keyFingerprint: 'bad', auditPath: [], merkleRoot: 'a'.repeat(64) },
        key
      )
    ).toThrow('EVIDENCE_FINGERPRINT_INVALID');
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['evidence:pack']).toContain('create-evidence-pack.ts');
  });
});
