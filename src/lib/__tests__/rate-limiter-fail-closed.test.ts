import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

describe('rate limiter fail-closed behavior', () => {
  const source = fs.readFileSync(
    path.join(process.cwd(), 'src/lib/rate-limiter.ts'),
    'utf8'
  );

  it('does not allow access from any database-error catch block', () => {
    expect(source).not.toMatch(/catch\s*\{\s*return\s*\{\s*allowed:\s*true/);
  });

  it('removes the unused global desk lockout constant', () => {
    expect(source).not.toContain('GLOBAL_MAX_FAILED_ATTEMPTS');
    expect(source).not.toContain('GLOBAL_DESK_KEY');
  });

  it('returns denied results with a retry hint from error paths', () => {
    expect(source).toContain('return { allowed: false, remainingAttempts: 0, retryAfterSeconds: 60 };');
    expect(source.match(/return \{ allowed: false, retryAfterSeconds: 60 \};/g)?.length).toBeGreaterThanOrEqual(7);
  });
});
