import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { monitorAuditTriggers, verifyAuditTriggers } from '@/lib/schema-integrity';

function createDatabase(): Database.Database {
  const database = new Database(':memory:');
  database.exec(`
    CREATE TABLE audit_logs (id INTEGER PRIMARY KEY);
    CREATE TABLE security_alerts (id INTEGER PRIMARY KEY, severity TEXT, category TEXT, title TEXT, description TEXT, ip_address TEXT, created_at INTEGER);
    CREATE TRIGGER prevent_audit_log_delete BEFORE DELETE ON audit_logs BEGIN SELECT RAISE(FAIL, 'immutable'); END;
    CREATE TRIGGER prevent_audit_log_update BEFORE UPDATE ON audit_logs BEGIN SELECT RAISE(FAIL, 'immutable'); END;
  `);
  return database;
}

describe('audit trigger tamper alerting', () => {
  it('raises a critical alert when a trigger is dropped', () => {
    const database = createDatabase();
    expect(verifyAuditTriggers(database).valid).toBe(true);
    expect(monitorAuditTriggers(database)).toEqual({ valid: true, alerted: false });

    database.exec('DROP TRIGGER prevent_audit_log_update');
    const check = verifyAuditTriggers(database);
    expect(check.valid).toBe(false);
    expect(check.issues).toContain('missing:prevent_audit_log_update');
    expect(monitorAuditTriggers(database)).toEqual({ valid: false, alerted: true });

    const alerts = database
      .prepare("SELECT severity, category, title FROM security_alerts WHERE title = 'AUDIT_TRIGGER_ALTERED'")
      .all() as Array<{ severity: string; category: string; title: string }>;
    expect(alerts).toHaveLength(1);
    expect(alerts[0].severity).toBe('CRITICAL');
    database.close();
  });

  it('is enforced during boot validation', () => {
    const boot = fs.readFileSync(path.join(process.cwd(), 'scripts/boot-security-check.ts'), 'utf8');
    expect(boot).toContain('verifyAuditTriggers(sqlite)');
  });
});
