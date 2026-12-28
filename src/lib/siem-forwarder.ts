/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD (Apache-2.0).
 * Durable SIEM forwarding queue for security alerts.
 */
import type Database from 'better-sqlite3';

export interface SiemAlert {
  id: number;
  severity: string;
  category: string;
  title: string;
  description: string;
  ipAddress?: string | null;
  createdAt?: number | Date | null;
  metadata?: string | null;
}

export function formatSiemEvent(alert: SiemAlert): string {
  return JSON.stringify({
    schema: 'medscript.security.alert.v1',
    source: 'medscript-opd',
    id: alert.id,
    severity: alert.severity,
    category: alert.category,
    title: alert.title,
    description: alert.description,
    ipAddress: alert.ipAddress ?? null,
    timestamp: alert.createdAt ? new Date(alert.createdAt).toISOString() : new Date().toISOString(),
    metadata: alert.metadata ?? null,
  });
}

export async function forwardSiemAlert(
  alert: SiemAlert,
  webhook?: string,
  fetchImpl: typeof fetch = fetch
): Promise<boolean> {
  if (!webhook) return false;
  let parsed: URL;
  try {
    parsed = new URL(webhook);
  } catch {
    return false;
  }
  // Security alerts may contain sensitive clinical context: never send over
  // plaintext HTTP unless explicitly acknowledged for a loopback collector.
  if (parsed.protocol === 'https:') {
    // allowed
  } else if (
    parsed.protocol === 'http:' &&
    process.env.MEDSCRIPT_ALLOW_INSECURE_SIEM === 'true' &&
    (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost' || parsed.hostname === '::1')
  ) {
    // explicitly acknowledged loopback-only collector
  } else {
    return false;
  }
  const response = await fetchImpl(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: formatSiemEvent(alert),
  });
  return response.ok;
}

export function ensureSiemQueue(database: Database.Database): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS siem_forward_queue (
      alert_id INTEGER PRIMARY KEY,
      attempts INTEGER NOT NULL DEFAULT 0,
      queued_at INTEGER NOT NULL,
      forwarded_at INTEGER
    )
  `);
}

export function queueSiemAlert(database: Database.Database, alertId: number, now = Date.now()): void {
  ensureSiemQueue(database);
  database
    .prepare('INSERT OR IGNORE INTO siem_forward_queue (alert_id, queued_at) VALUES (?, ?)')
    .run(alertId, now);
}

export async function flushSiemQueue(
  database: Database.Database,
  webhook: string | undefined,
  fetchImpl: typeof fetch = fetch,
  now = Date.now()
): Promise<{ sent: number; failed: number }> {
  ensureSiemQueue(database);
  if (!webhook || !/^https?:\/\//i.test(webhook)) return { sent: 0, failed: 0 };
  const pending = database
    .prepare('SELECT alert_id, attempts FROM siem_forward_queue WHERE forwarded_at IS NULL ORDER BY queued_at')
    .all() as Array<{ alert_id: number; attempts: number }>;
  let sent = 0;
  let failed = 0;
  for (const item of pending) {
    const alert = database
      .prepare('SELECT id, severity, category, title, description, ip_address, created_at, metadata FROM security_alerts WHERE id = ?')
      .get(item.alert_id) as
      | {
          id: number;
          severity: string;
          category: string;
          title: string;
          description: string;
          ip_address?: string | null;
          created_at?: number | null;
          metadata?: string | null;
        }
      | undefined;
    if (!alert) {
      database.prepare('DELETE FROM siem_forward_queue WHERE alert_id = ?').run(item.alert_id);
      continue;
    }
    const ok = await forwardSiemAlert(
      {
        id: alert.id,
        severity: alert.severity,
        category: alert.category,
        title: alert.title,
        description: alert.description,
        ipAddress: alert.ip_address,
        createdAt: alert.created_at,
        metadata: alert.metadata,
      },
      webhook,
      fetchImpl
    );
    if (ok) {
      database.prepare('UPDATE siem_forward_queue SET forwarded_at = ? WHERE alert_id = ?').run(now, item.alert_id);
      sent += 1;
    } else {
      database.prepare('UPDATE siem_forward_queue SET attempts = attempts + 1 WHERE alert_id = ?').run(item.alert_id);
      failed += 1;
    }
  }
  return { sent, failed };
}
