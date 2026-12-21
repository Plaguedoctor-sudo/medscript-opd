import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { assertNoRealPatientsInDecoy } from '@/lib/decoy-isolation';

function productionDatabase(): Database.Database {
  const database = new Database(':memory:');
  database.exec('CREATE TABLE patients (id INTEGER PRIMARY KEY, reg_no TEXT)');
  database.prepare('INSERT INTO patients (id, reg_no) VALUES (?, ?)').run(1, 'REG-REAL-1');
  return database;
}

describe('decoy database isolation', () => {
  it('rejects decoy records that reuse real patient identifiers', () => {
    const database = productionDatabase();
    expect(() => assertNoRealPatientsInDecoy(database, [{ id: 90001, regNo: 'DECOY-1' }])).not.toThrow();
    expect(() => assertNoRealPatientsInDecoy(database, [{ id: 1 }])).toThrow(/id overlaps/);
    expect(() => assertNoRealPatientsInDecoy(database, [{ regNo: 'REG-REAL-1' }])).toThrow(/registration number overlaps/);
    database.close();
  });

  it('generates decoys in an isolated in-memory database', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/lib/decoy-engine.ts'), 'utf8');
    expect(source).toContain("new Database(':memory:')");
    expect(source).toContain('SYNTHETIC');
  });
});
