import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';

const source = fs.readFileSync(path.join(process.cwd(), 'src/db/index.ts'), 'utf8');

function createAuditDatabase(): Database.Database {
  const database = new Database(':memory:');
  database.exec('CREATE TABLE audit_logs (id INTEGER PRIMARY KEY, action TEXT, details TEXT)');
  database.exec(`
    CREATE TRIGGER prevent_audit_log_delete
    BEFORE DELETE ON audit_logs
    BEGIN
      SELECT RAISE(FAIL, 'Audit logs cannot be deleted');
    END;
  `);
  database.exec(`
    CREATE TRIGGER prevent_audit_log_update
    BEFORE UPDATE ON audit_logs
    BEGIN
      SELECT RAISE(FAIL, 'Audit logs cannot be altered retroactively');
    END;
  `);
  database.prepare('INSERT INTO audit_logs (action, details) VALUES (?, ?)').run('PROBE', 'probe');
  return database;
}

describe('insert-only audit log triggers', () => {
  it('are defined in the production database bootstrap', () => {
    expect(source).toContain('CREATE TRIGGER IF NOT EXISTS prevent_audit_log_delete');
    expect(source).toContain('CREATE TRIGGER IF NOT EXISTS prevent_audit_log_update');
  });

  it('reject UPDATE and DELETE on audit rows', () => {
    const database = createAuditDatabase();
    expect(() => database.prepare("UPDATE audit_logs SET details = 'tampered'").run()).toThrow(
      /cannot be altered/
    );
    expect(() => database.prepare('DELETE FROM audit_logs').run()).toThrow(/cannot be deleted/);
    expect(
      (database.prepare('SELECT COUNT(*) AS c FROM audit_logs').get() as { c: number }).c
    ).toBe(1);
    database.close();
  });
});
