import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { signUpgradeArtifact, verifyUpgradeArtifact } from '@/lib/upgrade-signature';

const key = 'upgrade-key-0123456789abcdef0123456789abcdef';

describe('signed system upgrades', () => {
  it('verifies artifact signatures and detects tampering', () => {
    const signature = signUpgradeArtifact('core-app', '1.2.0', key);
    expect(verifyUpgradeArtifact('core-app', '1.2.0', signature, key)).toBe(true);
    expect(verifyUpgradeArtifact('core-app', '1.2.1', signature, key)).toBe(false);
    expect(verifyUpgradeArtifact('other-app', '1.2.0', signature, key)).toBe(false);
  });

  it('replaces the upgrade simulation with a signature gate', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/lib/system-upgrade.ts'), 'utf8');
    expect(source).toContain('verifyUpgradeArtifact(');
    expect(source).toContain('UPGRADE_SIGNATURE_REQUIRED');
    expect(source).not.toContain('Preparing to unpack');
    expect(source).not.toContain('upgrade simulation');
  });
});
