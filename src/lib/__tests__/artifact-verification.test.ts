import { describe, it, expect, afterEach } from 'vitest';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import Database from 'better-sqlite3';
import { canonicalManifest, verifyReleaseArtifact, verifyRollbackPoint } from '@/lib/system-upgrade/artifact-verification';

const temps: string[] = [];
function tmpDir(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'artifact-verify-'));
  temps.push(d);
  return d;
}
afterEach(() => { while (temps.length) fs.rmSync(temps.pop()!, { recursive: true, force: true }); });

describe('M16 signed update verification', () => {
  it('accepts a valid Ed25519-signed artifact and rejects tampering', () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    const pubPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
    const dir = tmpDir();
    const artifact = path.join(dir, 'update.tar.gz');
    const manifestPath = path.join(dir, 'update.manifest.json');
    const bytes = Buffer.from('signed-clinical-update-payload');
    fs.writeFileSync(artifact, bytes);
    const manifest = {
      format: 'medscript-linux-update-v1',
      packageName: 'medscript-opd',
      version: '1.2.0',
      artifactFilename: 'update.tar.gz',
      sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
      sizeBytes: bytes.length,
      issuedAt: '2026-12-25T00:00:00Z',
    };
    fs.writeFileSync(manifestPath, JSON.stringify(manifest));
    const sig = crypto.sign(null, Buffer.from(canonicalManifest(manifest)), privateKey).toString('hex');
    const input = { artifactPath: artifact, manifestPath, signature: sig, publicKeyPem: pubPem };
    expect(verifyReleaseArtifact(input).ok).toBe(true);

    fs.writeFileSync(artifact, Buffer.concat([bytes, Buffer.from('!')]));
    expect(verifyReleaseArtifact(input).reason).toContain('size mismatch');

    fs.writeFileSync(artifact, bytes);
    fs.writeFileSync(manifestPath, JSON.stringify({ ...manifest, version: '1.2.1' }));
    expect(verifyReleaseArtifact(input).reason).toContain('signature mismatch');

    const other = crypto.generateKeyPairSync('ed25519');
    expect(verifyReleaseArtifact({ ...input, publicKeyPem: other.publicKey.export({ type: 'spki', format: 'pem' }).toString() }).ok)
      .toBe(false);
  });

  it('rehearses a pre-upgrade rollback snapshot in isolation', () => {
    const dir = tmpDir();
    const snap = path.join(dir, 'pre-upgrade-snapshot.db');
    const db = new Database(snap);
    db.exec("CREATE TABLE patients (id INTEGER PRIMARY KEY, name TEXT); INSERT INTO patients VALUES (1, 'Synthetic');");
    db.close();
    expect(verifyRollbackPoint(snap)).toMatchObject({ ok: true, tableCount: 1 });
    const bad = path.join(dir, 'corrupt.db');
    fs.writeFileSync(bad, 'not a sqlite database');
    expect(verifyRollbackPoint(bad).ok).toBe(false);
  });
});
