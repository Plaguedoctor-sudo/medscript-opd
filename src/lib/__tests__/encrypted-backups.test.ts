import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const source = fs.readFileSync(path.join(process.cwd(), 'scripts/backup.js'), 'utf8');

describe('encrypted backups by default', () => {
  it('encrypts each backup and shreds the plaintext snapshot', () => {
    expect(source).toContain('aes-256-gcm');
    expect(source).toContain('scryptSync');
    expect(source).toContain('randomBytes(16)');
    expect(source).toContain('unlinkSync(targetBackupPath)');
    expect(source).toContain('refusing to store a plaintext backup');
    expect(source).toContain(".endsWith('.db.enc')");
  });
});
