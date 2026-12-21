/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * RFC 6962 Certificate Transparency Merkle tree for append-only audit proofs.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { wormDirectory } from './audit-worm';

export type MerkleSide = 'left' | 'right';
export interface MerkleProofStep {
  hash: string;
  side: MerkleSide;
}

function sha256(buffer: Buffer): Buffer {
  return crypto.createHash('sha256').update(buffer).digest();
}

export function merkleLeafHash(data: Buffer | string): Buffer {
  const bytes = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
  return sha256(Buffer.concat([Buffer.from([0x00]), bytes]));
}

export function merkleParentHash(left: Buffer, right: Buffer): Buffer {
  return sha256(Buffer.concat([Buffer.from([0x01]), left, right]));
}

export interface MerkleTree {
  root: string;
  leaves: Buffer[];
  levels: Buffer[][];
}

export function buildMerkleTree(data: Array<Buffer | string>): MerkleTree {
  const leaves = data.map(merkleLeafHash);
  const levels: Buffer[][] = [leaves];
  let current = leaves;
  while (current.length > 1) {
    const next: Buffer[] = [];
    for (let i = 0; i < current.length; i += 2) {
      if (i + 1 < current.length) next.push(merkleParentHash(current[i], current[i + 1]));
      else next.push(current[i]);
    }
    levels.push(next);
    current = next;
  }
  return { root: current[0]?.toString('hex') ?? sha256(Buffer.alloc(0)).toString('hex'), leaves, levels };
}

export function merkleInclusionProof(
  data: Array<Buffer | string>,
  index: number
): MerkleProofStep[] {
  const tree = buildMerkleTree(data);
  if (!Number.isInteger(index) || index < 0 || index >= tree.leaves.length) {
    throw new Error('MERKLE_INDEX_OUT_OF_RANGE');
  }
  const proof: MerkleProofStep[] = [];
  let position = index;
  for (const level of tree.levels.slice(0, -1)) {
    const sibling = position % 2 === 0 ? position + 1 : position - 1;
    if (sibling < level.length) {
      proof.push({
        hash: level[sibling].toString('hex'),
        side: position % 2 === 0 ? 'right' : 'left',
      });
    }
    position = Math.floor(position / 2);
  }
  return proof;
}

export function verifyMerkleInclusion(
  data: Buffer | string,
  root: string,
  index: number,
  totalLeaves: number,
  proof: MerkleProofStep[]
): boolean {
  if (!Number.isInteger(index) || !Number.isInteger(totalLeaves) || totalLeaves <= 0) {
    return false;
  }
  if (index < 0 || index >= totalLeaves) return false;
  let hash = merkleLeafHash(data);
  let position = index;
  let levelSize = totalLeaves;
  let proofIdx = 0;

  while (levelSize > 1) {
    const siblingIndex = position % 2 === 0 ? position + 1 : position - 1;
    if (siblingIndex < levelSize) {
      if (proofIdx >= proof.length) return false;
      const step = proof[proofIdx++];
      if (!/^[a-f0-9]{64}$/i.test(step.hash)) return false;
      const expectedSide = position % 2 === 0 ? 'right' : 'left';
      if (step.side !== expectedSide) return false;
      const sibling = Buffer.from(step.hash, 'hex');
      if (sibling.length !== 32) return false;
      hash = expectedSide === 'left' ? merkleParentHash(sibling, hash) : merkleParentHash(hash, sibling);
    }
    position = Math.floor(position / 2);
    levelSize = Math.ceil(levelSize / 2);
  }

  return proofIdx === proof.length && hash.toString('hex') === root;
}

export function verifyMerkleNonInclusion(
  data: Buffer | string,
  root: string,
  leaves: Array<Buffer | string>
): boolean {
  const tree = buildMerkleTree(leaves);
  if (tree.root !== root) return false;
  const target = merkleLeafHash(data).toString('hex');
  return !tree.leaves.some((leaf) => leaf.toString('hex') === target);
}

export function auditMerkleRoot(directory: string = wormDirectory()): string {
  const file = path.join(directory, 'audit.log');
  if (!fs.existsSync(file)) return buildMerkleTree([]).root;
  const leaves = fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => (JSON.parse(line) as { hash: string }).hash);
  return buildMerkleTree(leaves).root;
}
