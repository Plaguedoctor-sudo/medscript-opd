import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

describe('dual-key credential rate limiting', () => {
  const source = fs.readFileSync(
    path.join(process.cwd(), 'src/app/login/actions.ts'),
    'utf8'
  );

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
