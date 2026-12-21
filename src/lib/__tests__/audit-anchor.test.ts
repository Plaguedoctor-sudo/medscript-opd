import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAuditRootAnchor, verifyAuditRootAnchor } from '@/lib/audit-anchor';

const key = 'anchor-test-key-0123456789abcdef0123456789abcdef';
const root = 'a'.repeat(64);

describe('externally signed audit root anchor', () => {
  it('signs and verifies the Merkle root with witness metadata', () => {
    const anchor = createAuditRootAnchor(root, 12, key, 'independent-witness');
    expect(anchor.root).toBe(root);
    expect(anchor.entryCount).toBe(12);
    expect(anchor.signature).toMatch(/^[a-f0-9]{64}$/);
    expect(verifyAuditRootAnchor(anchor, key)).toBe(true);
    expect(verifyAuditRootAnchor({ ...anchor, entryCount: 13 }, key)).toBe(false);
    expect(verifyAuditRootAnchor({ ...anchor, signature: 'bad' }, key)).toBe(false);
  });

  it('exposes anchoring and verification commands', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['audit:root:anchor']).toContain('anchor-merkle-root.ts');
    expect(pkg.scripts['audit:root:verify']).toContain('--verify');
  });
});
