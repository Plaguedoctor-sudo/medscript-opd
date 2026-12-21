import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import { sqlite } from '@/db';
import { createSecurityAlert } from '@/lib/security-engine';

const suffix = crypto.randomBytes(6).toString('hex');

function countAlerts(title: string): number {
  return (
    sqlite.prepare('SELECT COUNT(*) AS c FROM security_alerts WHERE title = ?').get(title) as {
      c: number;
    }
  ).c;
}

describe('hardened alert deduplication', () => {
  it('dedups identical incidents but preserves distinct attacks with the same title', async () => {
    const title = `DEDUP_PROBE_${suffix}`;
    const base = {
      severity: 'INFO' as const,
      category: 'ACCESS_VIOLATION' as const,
      title,
      description: 'same incident',
      ipAddress: '10.0.0.1',
    };
    await createSecurityAlert(base);
    await createSecurityAlert(base);
    expect(countAlerts(title)).toBe(1);

    await createSecurityAlert({ ...base, description: 'different incident', ipAddress: '10.0.0.2' });
    expect(countAlerts(title)).toBe(2);

    const keys = sqlite
      .prepare('SELECT dedup_key FROM security_alerts WHERE title = ? ORDER BY id')
      .all(title) as Array<{ dedup_key: string }>;
    expect(keys).toHaveLength(2);
    expect(keys[0].dedup_key).toMatch(/^[a-f0-9]{64}$/);
    expect(keys[0].dedup_key).not.toBe(keys[1].dedup_key);
  });
});
