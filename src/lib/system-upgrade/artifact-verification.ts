/**
 * M16: Asymmetric signed update verification + rollback-point rehearsal.
 *
 * Release manifests (see scripts/build-deb.sh) contain { packageName, version,
 * architecture, artifactFilename, sha256, sizeBytes, issuedAt }. The manifest
 * is signed with Ed25519; the artifact digest and size must match it.
 * Fail closed on any mismatch.
 */
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import Database from 'better-sqlite3';

export interface ReleaseManifest {
  format?: string;
  packageName?: string;
  version?: string;
  architecture?: string;
  artifactFilename?: string;
  sha256?: string;
  sizeBytes?: number;
  issuedAt?: string;
  [key: string]: unknown;
}

export interface VerificationResult {
  ok: boolean;
  reason?: string;
  sha256?: string;
}

export function canonicalManifest(manifest: ReleaseManifest): string {
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(manifest).sort()) sorted[key] = manifest[key];
  return JSON.stringify(sorted);
}

function decodeSignature(sig: string): Buffer | null {
  const s = sig.trim();
  if (/^[a-fA-F0-9]{128}$/.test(s)) return Buffer.from(s, 'hex');
  try {
    const buf = Buffer.from(s, 'base64');
    return buf.length === 64 ? buf : null;
  } catch {
    return null;
  }
}

export function verifyReleaseArtifact(input: {
  artifactPath: string;
  manifestPath: string;
  signature: string;
  publicKeyPem: string;
}): VerificationResult {
  if (!input.publicKeyPem?.includes('BEGIN PUBLIC KEY')) {
    return { ok: false, reason: 'Ed25519 public key missing or invalid' };
  }
  if (!fs.existsSync(input.artifactPath) || !fs.existsSync(input.manifestPath)) {
    return { ok: false, reason: 'Artifact or manifest file missing' };
  }
  let manifest: ReleaseManifest;
  try {
    manifest = JSON.parse(fs.readFileSync(input.manifestPath, 'utf8')) as ReleaseManifest;
  } catch {
    return { ok: false, reason: 'Manifest is not valid JSON' };
  }
  if (!/^[a-fA-F0-9]{64}$/.test(manifest.sha256 || '') || !Number.isSafeInteger(manifest.sizeBytes)) {
    return { ok: false, reason: 'Manifest missing valid sha256/sizeBytes' };
  }
  const sig = decodeSignature(input.signature);
  if (!sig) return { ok: false, reason: 'Signature must be 64-byte Ed25519 (hex or base64)' };

  let sigValid = false;
  try {
    sigValid = crypto.verify(null, Buffer.from(canonicalManifest(manifest)), input.publicKeyPem, sig);
  } catch {
    return { ok: false, reason: 'Ed25519 verification error' };
  }
  if (!sigValid) return { ok: false, reason: 'Ed25519 signature mismatch' };

  const bytes = fs.readFileSync(input.artifactPath);
  if (bytes.length !== manifest.sizeBytes) return { ok: false, reason: 'Artifact size mismatch' };
  const actual = crypto.createHash('sha256').update(bytes).digest('hex');
  if (actual.toLowerCase() !== manifest.sha256!.toLowerCase()) {
    return { ok: false, reason: 'Artifact SHA-256 mismatch' };
  }
  return { ok: true, sha256: actual };
}

/** Verifies a pre-upgrade DB snapshot can actually be restored in isolation. */
export function verifyRollbackPoint(snapshotPath: string): {
  ok: boolean;
  tableCount: number;
  detail: string;
} {
  if (!fs.existsSync(snapshotPath)) return { ok: false, tableCount: 0, detail: 'Snapshot missing' };
  const staging = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-upgrade-verify-'));
  const stagedDb = path.join(staging, 'sqlite.db');
  try {
    fs.copyFileSync(snapshotPath, stagedDb);
    const db = new Database(stagedDb, { readonly: true, fileMustExist: true });
    try {
      const quick = (db.pragma('quick_check') as Array<{ quick_check: string }>)[0]?.quick_check;
      const fk = (db.pragma('foreign_key_check') as unknown[]).length;
      const tableCount = (db.prepare("SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get() as { c: number }).c;
      const ok = quick === 'ok' && fk === 0 && tableCount > 0;
      return { ok, tableCount, detail: ok ? `quick_check ok, 0 FK violations, ${tableCount} tables` : `quick_check=${quick}, FK violations=${fk}` };
    } finally { db.close(); }
  } catch (err) {
    return { ok: false, tableCount: 0, detail: (err as Error).message };
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
}
