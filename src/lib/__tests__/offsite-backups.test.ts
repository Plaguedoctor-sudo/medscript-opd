import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { stageOffsiteBackup, verifyOffsiteBackup } from '@/lib/offsite-backups';

const key = 'offsite-key-0123456789abcdef0123456789abcdef';

describe('off-site backup staging', () => {
  it('creates a signed, read-only artifact with a verifiable manifest', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-offsite-'));
    const source = path.join(root, 'backup.db.enc');
    const destination = path.join(root, 'offsite');
    fs.writeFileSync(source, 'encrypted backup bytes');

    const manifest = stageOffsiteBackup(source, destination, key);
    expect(manifest.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(verifyOffsiteBackup(manifest, key, destination)).toBe(true);
    expect(fs.statSync(path.join(destination, manifest.filename)).mode & 0o777).toBe(0o400);
    expect(verifyOffsiteBackup({ ...manifest, bytes: 1 }, key, destination)).toBe(false);
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('exposes a push command', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['offsite:push']).toContain('push-offsite-backup.ts');
  });
});
