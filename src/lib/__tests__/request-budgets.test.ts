import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { budgetForPath, isBodyTooLarge, isRateExceeded, EXPORT_ROUTE_BUDGET } from '@/lib/request-budgets';
import { proxy } from '@/proxy';

describe('per-route request budgets', () => {
  it('applies export budgets only to high-risk endpoints', () => {
    expect(budgetForPath('/api/fhir/Patient')).toEqual(EXPORT_ROUTE_BUDGET);
    expect(budgetForPath('/api/backup/download')).toEqual(EXPORT_ROUTE_BUDGET);
    expect(budgetForPath('/api/patients')).toBeNull();
  });

  it('enforces size and sliding-window limits', () => {
    expect(isBodyTooLarge(EXPORT_ROUTE_BUDGET.maxBodyBytes + 1, EXPORT_ROUTE_BUDGET)).toBe(true);
    expect(isBodyTooLarge(100, EXPORT_ROUTE_BUDGET)).toBe(false);
    const hits = new Map<string, number[]>();
    const now = 2_000_000;
    let exceeded = false;
    for (let i = 0; i < EXPORT_ROUTE_BUDGET.maxRequestsPerMinute; i += 1) {
      exceeded = isRateExceeded('ip:/api/fhir', now + i, EXPORT_ROUTE_BUDGET, hits);
    }
    expect(exceeded).toBe(false);
    expect(isRateExceeded('ip:/api/fhir', now + 60_001, EXPORT_ROUTE_BUDGET, hits)).toBe(false);
  });

  it('returns 413 and 429 from the proxy', async () => {
    const original = process.env.INTERNAL_GATEWAY_SECRET;
    process.env.INTERNAL_GATEWAY_SECRET = 'budget-gateway-secret-0123456789abcdef';
    try {
      const oversized = new NextRequest('http://localhost:3000/api/fhir/Patient', {
        headers: { 'content-length': String(EXPORT_ROUTE_BUDGET.maxBodyBytes + 1) },
      });
      expect((await proxy(oversized)).status).toBe(413);

      let lastStatus = 200;
      for (let i = 0; i < EXPORT_ROUTE_BUDGET.maxRequestsPerMinute + 1; i += 1) {
        lastStatus = (await proxy(new NextRequest('http://localhost:3000/api/audit/export'))).status;
      }
      expect(lastStatus).toBe(429);
    } finally {
      if (original === undefined) delete process.env.INTERNAL_GATEWAY_SECRET;
      else process.env.INTERNAL_GATEWAY_SECRET = original;
    }
  });
});
