import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { describe, expect, it } from 'vitest';
import {
  createSessionToken,
  getSessionSecret,
  parseSessionToken,
  SESSION_DURATION_MS,
} from '@/lib/auth';

describe('session subnet binding', () => {
  it('rejects a valid token replayed from a different subnet', () => {
    const token = createSessionToken('doctor', 10048, '192.168.1.10');

    expect(parseSessionToken(token, '192.168.1.25').valid).toBe(true);
    expect(parseSessionToken(token, '192.168.2.10').valid).toBe(false);
  });

  it('rejects a loopback-issued token replayed from the LAN', () => {
    const token = createSessionToken('doctor', 10048, '127.0.0.1');

    expect(parseSessionToken(token, '127.0.0.1').valid).toBe(true);
    expect(parseSessionToken(token, '192.168.1.10').valid).toBe(false);
  });

  it('rejects tokens older than the configured shift window', () => {
    expect(SESSION_DURATION_MS).toBeLessThanOrEqual(8 * 60 * 60 * 1000);
    const staleTimestamp = Date.now() - SESSION_DURATION_MS - 1000;
    const signature = crypto
      .createHmac('sha256', getSessionSecret())
      .update(`session:${staleTimestamp}:doctor:0`)
      .digest('hex');
    const staleToken = `${staleTimestamp}.doctor.0.${signature}`;

    expect(parseSessionToken(staleToken, '127.0.0.1').valid).toBe(false);
  });

  it('passes client IP into token parsing in auth and telemetry routes', () => {
    const authSource = fs.readFileSync(path.join(process.cwd(), 'src/lib/auth.ts'), 'utf8');
    const telemetrySource = fs.readFileSync(
      path.join(process.cwd(), 'src/app/api/devices/telemetry/route.ts'),
      'utf8'
    );

    expect(authSource).not.toMatch(/parseSessionToken\(token\)/);
    expect(authSource).not.toMatch(/verifySessionToken\(token\)/);
    expect(telemetrySource).toContain('parseSessionToken(sessionCookie, clientIp)');
  });
});
