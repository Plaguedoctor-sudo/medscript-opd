import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';
import { shredFile } from '@/lib/backup-inventory';

describe('NIST SP 800-88 shred verification', () => {
  it('overwrites with random bytes before zero-fill and unlink', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-shred-'));
    const file = path.join(directory, 'secret.tmp');
    fs.writeFileSync(file, 'sensitive export snapshot');

    const writes: Buffer[] = [];
    const spy = vi.spyOn(fs, 'writeSync').mockImplementation(((_fd: number, buffer: Buffer | Uint8Array) => {
      writes.push(Buffer.from(buffer));
      return buffer.length;
    }) as typeof fs.writeSync);
    try {
      shredFile(file);
    } finally {
      spy.mockRestore();
    }

    expect(writes.length).toBeGreaterThanOrEqual(3);
    const first = writes[0];
    const last = writes[writes.length - 1];
    expect(first.equals(Buffer.alloc(first.length))).toBe(false);
    expect(first.equals(Buffer.alloc(first.length, 0xff))).toBe(false);
    expect(last.equals(Buffer.alloc(last.length))).toBe(true);
    expect(fs.existsSync(file)).toBe(false);
    fs.rmSync(directory, { recursive: true, force: true });
  });
});
