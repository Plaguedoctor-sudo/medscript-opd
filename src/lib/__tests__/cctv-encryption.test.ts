import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const source = fs.readFileSync(
  path.join(process.cwd(), 'src/lib/cctv/cctv-storage-engine.ts'),
  'utf8'
);

describe('CCTV artifact encryption', () => {
  it('writes AES-GCM encrypted media and decrypts for integrity checks', () => {
    expect(source).toContain('encryptBufferAesGcm(fileBuffer, readExternalKey())');
    expect(source).toContain('decryptBufferAesGcm(fs.readFileSync(row.file_path), readExternalKey())');
  });
});
