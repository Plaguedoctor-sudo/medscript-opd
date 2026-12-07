import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { authorizeDeceptionArming, isDeceptionExpired } from '@/lib/deception-guard';
import { generateBase32Secret, generateTotpCode } from '@/lib/totp';

const secret = generateBase32Secret();
const now = 2_000_000_000_000;

describe('deception activation guard', () => {
  it('requires admin doctor, MFA and a bounded expiry', () => {
    const code = generateTotpCode(secret, now);
    expect(authorizeDeceptionArming({ role: 'doctor', totpCode: code, totpSecret: secret, now }).authorized).toBe(false);
    expect(authorizeDeceptionArming({ role: 'admin_doctor', totpCode: '000000', totpSecret: secret, now }).authorized).toBe(false);
    expect(authorizeDeceptionArming({ role: 'admin_doctor', totpCode: code, totpSecret: null, now }).authorized).toBe(false);
    expect(authorizeDeceptionArming({ role: 'admin_doctor', totpCode: code, totpSecret: secret, durationMinutes: 120, now }).authorized).toBe(false);

    const auth = authorizeDeceptionArming({ role: 'admin_doctor', totpCode: code, totpSecret: secret, durationMinutes: 10, now });
    expect(auth.authorized).toBe(true);
    expect(auth.expiresAt).toBe(now + 10 * 60 * 1000);
    expect(isDeceptionExpired(auth.expiresAt, now)).toBe(false);
    expect(isDeceptionExpired(auth.expiresAt, now + 10 * 60 * 1000)).toBe(true);
  });

  it('enforces the guard in the server action and UI', () => {
    const action = fs.readFileSync(
      path.join(process.cwd(), 'src/app/actions/security-alert-actions.ts'),
      'utf8'
    );
    expect(action).toContain('authorizeDeceptionArming(');
    expect(action).toContain('toggleDeceptionMode(enabled, authorization)');
    const banner = fs.readFileSync(path.join(process.cwd(), 'src/components/LockdownBanner.tsx'), 'utf8');
    expect(banner).toContain('toggleDeceptionModeAction(nextVal, totpCode, 15)');
  });
});
