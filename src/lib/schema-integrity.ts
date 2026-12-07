/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
import type Database from 'better-sqlite3';

const REQUIRED_TRIGGERS = ['prevent_audit_log_delete', 'prevent_audit_log_update'];

export interface TriggerCheck {
  valid: boolean;
  issues: string[];
}

export function verifyAuditTriggers(database: Database.Database): TriggerCheck {
  const rows = database
    .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'audit_logs'")
    .all() as Array<{ name: string; sql: string }>;
  const issues: string[] = [];
  for (const name of REQUIRED_TRIGGERS) {
    const trigger = rows.find((row) => row.name === name);
    if (!trigger) {
      issues.push(`missing:${name}`);
    } else if (!/RAISE\s*\(\s*FAIL/i.test(trigger.sql || '')) {
      issues.push(`altered:${name}`);
    }
  }
  return { valid: issues.length === 0, issues };
}

export function raiseTriggerTamperAlert(database: Database.Database, issues: string[]): void {
  database
    .prepare(`
      INSERT INTO security_alerts (severity, category, title, description, ip_address, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      'CRITICAL',
      'TAMPERING',
      'AUDIT_TRIGGER_ALTERED',
      `Audit immutability triggers were removed or altered: ${issues.join(', ')}`,
      '127.0.0.1',
      Date.now()
    );
}

export function monitorAuditTriggers(database: Database.Database): { valid: boolean; alerted: boolean } {
  const check = verifyAuditTriggers(database);
  if (!check.valid) raiseTriggerTamperAlert(database, check.issues);
  return { valid: check.valid, alerted: !check.valid };
}
