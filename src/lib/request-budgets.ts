/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD (Apache-2.0).
 */
export interface RequestBudget {
  maxBodyBytes: number;
  maxRequestsPerMinute: number;
}

export const EXPORT_ROUTE_BUDGET: RequestBudget = {
  maxBodyBytes: 1024 * 1024,
  maxRequestsPerMinute: 10,
};

export const DEVICE_INGEST_ROUTE_BUDGET: RequestBudget = {
  maxBodyBytes: 16 * 1024 * 1024,
  maxRequestsPerMinute: 60,
};

export const LAN_SYNC_ROUTE_BUDGET: RequestBudget = {
  maxBodyBytes: 64 * 1024 * 1024,
  maxRequestsPerMinute: 20,
};

const sensitivePrefixes = [
  '/api/fhir',
  '/api/backup',
  '/api/audit/export',
  '/api/reports/export',
  '/api/patients/export',
];
const deviceIngestPrefixes = [
  '/api/devices/telemetry',
  '/api/lan-mirror/heartbeat',
  '/api/mesh/delta-sync',
  '/api/device-import',
];

export function budgetForPath(pathname: string): RequestBudget | null {
  if (pathname.startsWith('/api/lan-mirror/sync')) return LAN_SYNC_ROUTE_BUDGET;
  if (deviceIngestPrefixes.some((prefix) => pathname.startsWith(prefix))) return DEVICE_INGEST_ROUTE_BUDGET;
  return sensitivePrefixes.some((prefix) => pathname.startsWith(prefix))
    ? EXPORT_ROUTE_BUDGET
    : null;
}

export function isBodyTooLarge(contentLength: number | null, budget: RequestBudget): boolean {
  return contentLength != null && Number.isFinite(contentLength) && contentLength > budget.maxBodyBytes;
}

const MAX_TRACKED_KEYS = 4096;

export function isRateExceeded(
  key: string,
  now: number,
  budget: RequestBudget,
  hits: Map<string, number[]>
): boolean {
  const windowStart = now - 60_000;
  if (hits.size >= MAX_TRACKED_KEYS) {
    for (const [existingKey, timestamps] of hits.entries()) {
      const pruned = timestamps.filter((t) => t > windowStart);
      if (pruned.length === 0) hits.delete(existingKey);
      else hits.set(existingKey, pruned);
    }
    if (hits.size >= MAX_TRACKED_KEYS) {
      const oldestKey = hits.keys().next().value;
      if (oldestKey !== undefined) hits.delete(oldestKey);
    }
  }
  const recent = (hits.get(key) || []).filter((timestamp) => timestamp > windowStart);
  hits.set(key, recent);
  if (recent.length >= budget.maxRequestsPerMinute) return true;
  recent.push(now);
  return false;
}
