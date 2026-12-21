/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 */
export interface RequestBudget {
  maxBodyBytes: number;
  maxRequestsPerMinute: number;
}

export const EXPORT_ROUTE_BUDGET: RequestBudget = {
  maxBodyBytes: 1024 * 1024,
  maxRequestsPerMinute: 10,
};

const sensitivePrefixes = [
  '/api/fhir',
  '/api/backup',
  '/api/audit/export',
  '/api/reports/export',
  '/api/patients/export',
];

export function budgetForPath(pathname: string): RequestBudget | null {
  return sensitivePrefixes.some((prefix) => pathname.startsWith(prefix))
    ? EXPORT_ROUTE_BUDGET
    : null;
}

export function isBodyTooLarge(contentLength: number | null, budget: RequestBudget): boolean {
  return contentLength != null && Number.isFinite(contentLength) && contentLength > budget.maxBodyBytes;
}

export function isRateExceeded(
  key: string,
  now: number,
  budget: RequestBudget,
  hits: Map<string, number[]>
): boolean {
  const windowStart = now - 60_000;
  const recent = (hits.get(key) || []).filter((timestamp) => timestamp > windowStart);
  hits.set(key, recent);
  if (recent.length >= budget.maxRequestsPerMinute) return true;
  recent.push(now);
  return false;
}
