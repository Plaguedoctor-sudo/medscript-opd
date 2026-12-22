import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

describe('dual-key credential rate limiting', () => {
  const loginDir = path.join(process.cwd(), 'src/app/login');
  const libDir = path.join(loginDir, '_lib');
  const files = [
    path.join(loginDir, 'actions.ts'),
    ...fs.readdirSync(libDir).filter((f) => f.endsWith('.ts')).map((f) => path.join(libDir, f)),
  ];
  const source = files.map((file) => fs.readFileSync(file, 'utf8')).join('\n');

  it('checks both client IP and target credential key on every credential path', () => {
    expect(source).toContain("checkDualRateLimit(clientIp, 'pin:master')");
    expect(source).toContain("checkDualRateLimit(clientIp, 'elevate:admin')");
    expect(source).toContain("checkDualRateLimit(clientIp, 'breakglass:approver')");
    expect(source).toContain('checkPinRateLimit(accountKey)');
  });

  it('records failures against both keys', () => {
    expect(source).toContain("recordFailedPinAttempt('pin:master')");
    expect(source).toContain("recordDualRateLimitFailure(clientIp, 'elevate:admin')");
    expect(source).toContain("recordDualRateLimitFailure(clientIp, 'breakglass:approver')");
    expect(source).toContain('recordFailedPinAttempt(accountKey)');
  });
});
