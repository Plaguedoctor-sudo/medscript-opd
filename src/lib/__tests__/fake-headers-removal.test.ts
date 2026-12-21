import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

describe('unverified security header removal', () => {
  it('does not emit X-Defense-Level anywhere', () => {
    for (const file of [
      'server.js',
      'src/proxy.ts',
      'src/app/api/ssl/download-ca/route.ts',
      'src/app/api/apk/route.ts',
    ]) {
      const source = fs.readFileSync(path.join(process.cwd(), file), 'utf8');
      expect(source).not.toContain('X-Defense-Level');
    }
  });
});
