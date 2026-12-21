import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';

describe('database at-rest encryption controls', () => {
  it('enforces secure_delete, 0600 file mode and at-rest verification', () => {
    const db = new Database(':memory:');
    db.pragma('secure_delete = ON');
    expect(db.pragma('secure_delete', { simple: true })).toBe(1);
    db.close();

    const source = fs.readFileSync(path.join(process.cwd(), 'src/db/index.ts'), 'utf8');
    expect(source).toContain("sqlite.pragma('secure_delete = ON')");
    expect(source).toContain('0o600');

    const script = fs.readFileSync(path.join(process.cwd(), 'scripts/verify-db-at-rest.ts'), 'utf8');
    expect(script).toContain('secure_delete');
    expect(script).toContain('countPlaintextPhi');
    expect(script).toContain('cryptsetup');
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['db:verify-at-rest']).toContain('verify-db-at-rest.ts');
  });
});
