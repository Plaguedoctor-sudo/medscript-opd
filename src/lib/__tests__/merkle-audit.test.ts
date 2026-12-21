import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  auditMerkleRoot,
  buildMerkleTree,
  merkleInclusionProof,
  merkleLeafHash,
  merkleParentHash,
  verifyMerkleInclusion,
  verifyMerkleNonInclusion,
} from '@/lib/merkle-audit';
import { appendWormEvent } from '@/lib/audit-worm';

const key = 'merkle-test-key-0123456789abcdef0123456789abcdef';
const originalDir = process.env.MEDSCRIPT_AUDIT_WORM_DIR;
let directory: string;

describe('RFC 6962 Merkle audit tree', () => {
  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-merkle-'));
    process.env.MEDSCRIPT_AUDIT_WORM_DIR = directory;
  });
  afterEach(() => {
    if (originalDir === undefined) delete process.env.MEDSCRIPT_AUDIT_WORM_DIR;
    else process.env.MEDSCRIPT_AUDIT_WORM_DIR = originalDir;
    fs.rmSync(directory, { recursive: true, force: true });
  });

  it('uses RFC 6962 domain-separated leaf and parent hashes', () => {
    expect(merkleLeafHash('').toString('hex')).toBe(
      require('crypto').createHash('sha256').update(Buffer.concat([Buffer.from([0]), Buffer.alloc(0)])).digest('hex')
    );
    const a = merkleLeafHash('a');
    const b = merkleLeafHash('b');
    const parent = merkleParentHash(a, b);
    expect(parent.length).toBe(32);
    expect(parent.equals(merkleParentHash(b, a))).toBe(false);
  });

  it('proves inclusion and non-inclusion of audit leaves', () => {
    const records = ['event-1', 'event-2', 'event-3', 'event-4', 'event-5'];
    const tree = buildMerkleTree(records);
    expect(tree.root).toMatch(/^[a-f0-9]{64}$/);

    for (let index = 0; index < records.length; index += 1) {
      const proof = merkleInclusionProof(records, index);
      expect(verifyMerkleInclusion(records[index], tree.root, index, records.length, proof)).toBe(true);
      expect(verifyMerkleInclusion('tampered', tree.root, index, records.length, proof)).toBe(false);
    }
    expect(verifyMerkleNonInclusion('absent-event', tree.root, records)).toBe(true);
    expect(verifyMerkleNonInclusion('event-2', tree.root, records)).toBe(false);
    expect(buildMerkleTree(['a']).root).toBe(merkleLeafHash('a').toString('hex'));
  });

  it('anchors the WORM audit log with a Merkle root', () => {
    expect(auditMerkleRoot()).toBe(buildMerkleTree([]).root);
    appendWormEvent({ timestamp: 1, action: 'AUTH_LOGIN_SUCCESS', actorRole: 'DOCTOR' }, key);
    appendWormEvent({ timestamp: 2, action: 'PRESCRIPTION_CREATED', actorRole: 'DOCTOR' }, key);
    const root = auditMerkleRoot();
    expect(root).toMatch(/^[a-f0-9]{64}$/);
    expect(root).not.toBe(buildMerkleTree(['wrong']).root);
  });
});
