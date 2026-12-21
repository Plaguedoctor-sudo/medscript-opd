import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { generateRuntimeAttestationManifest, verifyRuntimeAttestation } from '@/lib/military-fips';

describe('signed runtime attestation', () => {
  it('signs the manifest and detects tampering', () => {
    const report = generateRuntimeAttestationManifest();
    expect(report.signature).toMatch(/^[a-f0-9]{64}$/);
    expect(verifyRuntimeAttestation(report)).toBe(true);
    expect(verifyRuntimeAttestation({ ...report, manifestHash: 'a'.repeat(64) })).toBe(false);
  });

  it('has a signing command', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['attestation:sign']).toContain('sign-runtime-attestation.ts');
  });
});
