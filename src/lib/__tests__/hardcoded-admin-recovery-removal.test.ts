import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

describe('hardcoded admin recovery removal', () => {
  it('contains no special-case hardcoded admin recovery lookup in login actions', () => {
    const loginDir = path.join(process.cwd(), 'src/app/login');
    const libDir = path.join(loginDir, '_lib');
    const files = [
      path.join(loginDir, 'actions.ts'),
      ...fs.readdirSync(libDir).filter((f) => f.endsWith('.ts')).map((f) => path.join(libDir, f)),
    ];
    const source = files.map((file) => fs.readFileSync(file, 'utf8')).join('\n');
    expect(source).not.toContain("login_id = 'admin'");
    expect(source).not.toContain('default recovery admin');
  });
});
