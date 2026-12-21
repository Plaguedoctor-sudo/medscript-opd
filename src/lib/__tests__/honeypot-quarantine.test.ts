import fs from 'fs';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { sqlite } from '@/db';
import { POST } from '@/app/api/security/honeypot/route';

const secret = 'honeypot-gateway-secret-0123456789abcdef';
const original = process.env.INTERNAL_GATEWAY_SECRET;

function request(ip: string, providedSecret: string): Request {
  return new Request('http://localhost:3000/api/security/honeypot', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-medscript-internal': providedSecret,
    },
    body: JSON.stringify({ ip, reason: 'Honeypot path probe: /.env' }),
  });
}

describe('honeypot to quarantine integration', () => {
  afterEach(() => {
    if (original === undefined) delete process.env.INTERNAL_GATEWAY_SECRET;
    else process.env.INTERNAL_GATEWAY_SECRET = original;
    sqlite.prepare('DELETE FROM quarantined_ips WHERE ip_address = ?').run('203.0.113.5');
  });

  it('rejects unauthenticated internal reports', async () => {
    process.env.INTERNAL_GATEWAY_SECRET = secret;
    const response = await POST(request('203.0.113.5', 'wrong'));
    expect(response.status).toBe(403);
  });

  it('quarantines the source of an authenticated honeypot hit', async () => {
    process.env.INTERNAL_GATEWAY_SECRET = secret;
    const response = await POST(request('203.0.113.5', secret));
    expect(response.status).toBe(200);
    const row = sqlite
      .prepare('SELECT ip_address, reason FROM quarantined_ips WHERE ip_address = ?')
      .get('203.0.113.5') as { ip_address: string; reason: string } | undefined;
    expect(row?.reason).toContain('Honeypot');
  });

  it('is called from the proxy on canary and payload probes', () => {
    const proxy = fs.readFileSync(path.join(process.cwd(), 'src/proxy.ts'), 'utf8');
    expect(proxy).toContain('reportHoneypotHit(request');
    expect(proxy).toContain('/api/security/honeypot');
    expect(proxy.match(/reportHoneypotHit\(request/g)?.length).toBeGreaterThanOrEqual(2);
  });
});
