import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { decryptPhi } from '@/lib/crypto-storage';
import { countPlaintextPhi, encryptPlaintextPhi, PHI_COLUMN_TARGETS } from '@/lib/phi-column-encryption';

const key = 'phi-column-key-0123456789abcdef0123456789abcdef';

function createDatabase(): Database.Database {
  const database = new Database(':memory:');
  for (const { table, columns } of PHI_COLUMN_TARGETS) {
    database.exec(
      `CREATE TABLE ${table} (id INTEGER PRIMARY KEY, ${columns.map((column) => `"${column}" TEXT`).join(', ')})`
    );
    const names = columns.map((column) => `"${column}"`).join(', ');
    const values = columns.map(() => '?').join(', ');
    database
      .prepare(`INSERT INTO ${table} (${names}) VALUES (${values})`)
      .run(...columns.map((column) => `plain-${column}`));
  }
  return database;
}

describe('remaining PHI column encryption', () => {
  it('encrypts plaintext demographics, vitals, notes and summaries', () => {
    const database = createDatabase();
    const expected = PHI_COLUMN_TARGETS.reduce((sum, target) => sum + target.columns.length, 0);
    expect(countPlaintextPhi(database)).toBe(expected);

    const results = encryptPlaintextPhi(database, key, 'v2');
    expect(results).toHaveLength(expected);
    expect(results.reduce((sum, result) => sum + result.encrypted, 0)).toBe(expected);
    expect(results.reduce((sum, result) => sum + result.failures, 0)).toBe(0);
    expect(countPlaintextPhi(database)).toBe(0);

    const row = database.prepare('SELECT name, blood_group FROM patients').get() as {
      name: string;
      blood_group: string;
    };
    expect(row.name).toMatch(/^enc:v4:v2:/);
    expect(decryptPhi(row.name, key)).toBe('plain-name');
    expect(decryptPhi(row.blood_group, key)).toBe('plain-blood_group');
    database.close();
  });

  it('exposes dry-run and apply commands', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['phi:encrypt-columns']).toContain('encrypt-phi-columns.ts');
    expect(pkg.scripts['phi:encrypt-columns:apply']).toContain('--apply');
  });
});
