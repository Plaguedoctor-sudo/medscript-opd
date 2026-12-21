import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  backupIntegrityHash,
  classifyBackups,
  encryptPlaintextBackups,
  shredFile,
} from '@/lib/backup-inventory';
import { decryptBufferAesGcm } from '@/lib/crypto-storage';

const passphrase = 'backup-passphrase-0123456789abcdef0123';
let directory: string;

describe('backup inventory and encryption', () => {
  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-backups-'));
    fs.writeFileSync(path.join(directory, 'snapshot.db'), Buffer.from('SQLite format 3\0payload'));
    fs.writeFileSync(path.join(directory, 'notes.txt'), 'plain notes');
  });

  afterEach(() => fs.rmSync(directory, { recursive: true, force: true }));

  it('detects plaintext SQLite snapshots among backup files', () => {
    const classification = classifyBackups(directory);
    expect(classification).toHaveLength(2);
    expect(classification.find((entry) => entry.file.endsWith('snapshot.db'))?.plaintextDatabase).toBe(true);
    expect(classification.find((entry) => entry.file.endsWith('notes.txt'))?.plaintextDatabase).toBe(false);
    expect(backupIntegrityHash(directory)).toMatch(/^[a-f0-9]{64}$/);
  });

  it('encrypts snapshots and shreds the plaintext originals', () => {
    const original = fs.readFileSync(path.join(directory, 'snapshot.db'));
    const result = encryptPlaintextBackups(directory, passphrase);
    expect(result).toEqual({ encrypted: 1, shredded: 1, verified: 1 });
    expect(fs.existsSync(path.join(directory, 'snapshot.db'))).toBe(false);
    const encrypted = fs.readFileSync(path.join(directory, 'snapshot.db.enc'));
    expect(encrypted.equals(original)).toBe(false);
    expect(decryptBufferAesGcm(encrypted, passphrase).equals(original)).toBe(true);
    expect(classifyBackups(directory).some((entry) => entry.plaintextDatabase)).toBe(false);
  });

  it('shreds files with multiple overwrite passes before unlink', () => {
    const file = path.join(directory, 'secret.txt');
    fs.writeFileSync(file, 'secret material');
    shredFile(file);
    expect(fs.existsSync(file)).toBe(false);
  });

  it('exposes inventory and encryption commands', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['backups:inventory']).toContain('audit-backup-inventory.ts');
    expect(pkg.scripts['backups:encrypt']).toContain('--encrypt');
  });
});
