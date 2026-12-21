import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const proxy = fs.readFileSync(path.join(process.cwd(), 'src/proxy.ts'), 'utf8');

describe('nonce-based content security policy', () => {
  it('generates a per-request nonce and applies it to the CSP header', () => {
    expect(proxy).toContain("requestHeaders.set('x-nonce', nonce)");
    expect(proxy).toContain("requestHeaders.set('Content-Security-Policy', csp)");
    expect(proxy).toContain("response.headers.set('Content-Security-Policy', csp)");
    expect(proxy).toContain("'nonce-${nonce}'");
    expect(proxy).toContain("crypto.randomUUID()");
  });

  it('does not allow inline scripts through unsafe-inline', () => {
    const scriptDirective = proxy.match(/script-src[^"']*/)?.[0] || '';
    expect(scriptDirective).not.toContain('unsafe-inline');
  });
});

describe('CSP eval tightening', () => {
  const config = fs.readFileSync(path.join(process.cwd(), 'next.config.ts'), 'utf8');
  it('removes wasm-unsafe-eval entirely', () => {
    expect(config).not.toContain('wasm-unsafe-eval');
  });
  it('has no eval allowance in the production CSP', () => {
    const productionCsp = config.split('?')[1]?.split(':')[0] || '';
    expect(productionCsp).not.toContain('unsafe-eval');
  });
});
