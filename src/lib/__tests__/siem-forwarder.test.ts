import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  ensureSiemQueue,
  flushSiemQueue,
  formatSiemEvent,
  forwardSiemAlert,
  queueSiemAlert,
} from '@/lib/siem-forwarder';

const alert = {
  id: 7,
  severity: 'CRITICAL',
  category: 'TAMPERING',
  title: 'AUDIT_TRIGGER_ALTERED',
  description: 'Audit trigger removed',
  ipAddress: '127.0.0.1',
  createdAt: 1_800_000_000_000,
};

function createDatabase(): Database.Database {
  const database = new Database(':memory:');
  database.exec(`
    CREATE TABLE security_alerts (id INTEGER PRIMARY KEY, severity TEXT, category TEXT, title TEXT, description TEXT, ip_address TEXT, created_at INTEGER, metadata TEXT);
    INSERT INTO security_alerts (id, severity, category, title, description, ip_address, created_at)
    VALUES (7, 'CRITICAL', 'TAMPERING', 'AUDIT_TRIGGER_ALTERED', 'Audit trigger removed', '127.0.0.1', 1800000000000);
  `);
  return database;
}

describe('SIEM alert forwarding', () => {
  it('formats alerts and posts them to a configured webhook', async () => {
    const payload = JSON.parse(formatSiemEvent(alert));
    expect(payload.schema).toBe('medscript.security.alert.v1');
    expect(payload.title).toBe('AUDIT_TRIGGER_ALTERED');

    const fetchMock = (async (_url: string | URL | Request, init?: RequestInit) => {
      expect(JSON.parse(String(init?.body)).title).toBe('AUDIT_TRIGGER_ALTERED');
      return new Response('{}', { status: 200 });
    }) as typeof fetch;
    expect(await forwardSiemAlert(alert, 'https://siem.example.test/hook', fetchMock)).toBe(true);
    expect(await forwardSiemAlert(alert, undefined, fetchMock)).toBe(false);
  });

  it('queues undelivered alerts and flushes them with retry accounting', async () => {
    const database = createDatabase();
    ensureSiemQueue(database);
    queueSiemAlert(database, 7, 1_800_000_000_001);
    const failFetch = (async () => new Response('', { status: 503 })) as typeof fetch;
    expect(await flushSiemQueue(database, 'https://siem.example.test/hook', failFetch)).toEqual({ sent: 0, failed: 1 });

    const okFetch = (async () => new Response('{}', { status: 200 })) as typeof fetch;
    expect(await flushSiemQueue(database, 'https://siem.example.test/hook', okFetch, 1_800_000_000_002)).toEqual({ sent: 1, failed: 0 });
    const row = database.prepare('SELECT forwarded_at FROM siem_forward_queue WHERE alert_id = 7').get() as { forwarded_at: number };
    expect(row.forwarded_at).toBe(1_800_000_000_002);
    database.close();
  });

  it('is wired into alert creation and has a flush command', () => {
    const engine = fs.readFileSync(path.join(process.cwd(), 'src/lib/security-engine.ts'), 'utf8');
    expect(engine).toContain('queueSiemAlert(sqlite');
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['siem:flush']).toContain('flush-siem.ts');
  });
});
