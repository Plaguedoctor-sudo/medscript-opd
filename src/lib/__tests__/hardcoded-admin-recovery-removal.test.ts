import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

describe('hardcoded admin recovery removal', () => {
  it('contains no special-case nitin recovery lookup in login actions', () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), 'src/app/login/actions.ts'),
      'utf8'
    );
    expect(source).not.toContain("login_id = 'nitin'");
    expect(source).not.toContain('default recovery admin');
  });
});
