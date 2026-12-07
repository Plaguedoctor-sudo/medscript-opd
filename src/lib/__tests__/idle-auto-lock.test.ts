import crypto from 'crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { createSessionToken, parseSessionToken } from '@/lib/auth';
import { sqlite } from '@/db';

const createdHashes: string[] = [];

describe('server-side idle auto-lock', () => {
  afterEach(() => {
    for (const hash of createdHashes) {
      sqlite.prepare('DELETE FROM session_activity WHERE token_hash = ?').run(hash);
    }
    createdHashes.length = 0;
  });

  it('invalidates a session after the configured idle window', () => {
    sqlite.prepare('UPDATE clinic_settings SET auto_lock_minutes = 15 WHERE id = 1').run();
    const token = createSessionToken('doctor', 10048, '192.168.1.10');
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    createdHashes.push(hash);

    expect(parseSessionToken(token, '192.168.1.10').valid).toBe(true);

    sqlite
      .prepare('UPDATE session_activity SET last_activity = ? WHERE token_hash = ?')
      .run(Date.now() - 16 * 60 * 1000, hash);

    expect(parseSessionToken(token, '192.168.1.10').valid).toBe(false);
  });
});
