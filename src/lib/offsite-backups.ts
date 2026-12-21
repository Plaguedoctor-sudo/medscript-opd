/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface OffsiteManifest {
  version: 1;
  filename: string;
  sha256: string;
  bytes: number;
  stagedAt: string;
  signature: string;
}

function payload(manifest: Omit<OffsiteManifest, 'signature'>): string {
  return [manifest.filename, manifest.sha256, String(manifest.bytes), manifest.stagedAt].join('|');
}

export function stageOffsiteBackup(
  file: string,
  destinationDirectory: string,
  key: string
): OffsiteManifest {
  if (!key || key.length < 16) throw new Error('OFFSITE_BACKUP_KEY_INVALID');
  fs.mkdirSync(destinationDirectory, { recursive: true, mode: 0o700 });
  const contents = fs.readFileSync(file);
  const filename = path.basename(file);
  const target = path.join(destinationDirectory, filename);
  fs.writeFileSync(target, contents, { mode: 0o600 });
  fs.chmodSync(target, 0o400);

  const base: Omit<OffsiteManifest, 'signature'> = {
    version: 1,
    filename,
    sha256: crypto.createHash('sha256').update(contents).digest('hex'),
    bytes: contents.length,
    stagedAt: new Date().toISOString(),
  };
  const manifest: OffsiteManifest = {
    ...base,
    signature: crypto.createHmac('sha256', key).update(payload(base)).digest('hex'),
  };
  fs.writeFileSync(`${target}.manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o400 });
  return manifest;
}

export function verifyOffsiteBackup(manifest: OffsiteManifest, key: string, destinationDirectory: string): boolean {
  if (!/^[a-f0-9]{64}$/i.test(manifest.signature)) return false;
  const { signature, ...base } = manifest;
  const expected = crypto.createHmac('sha256', key).update(payload(base)).digest('hex');
  const a = Buffer.from(signature, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  const file = path.join(destinationDirectory, manifest.filename);
  if (!fs.existsSync(file)) return false;
  const contents = fs.readFileSync(file);
  return crypto.createHash('sha256').update(contents).digest('hex') === manifest.sha256;
}
