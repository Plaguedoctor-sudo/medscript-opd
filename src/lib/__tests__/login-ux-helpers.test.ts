import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';
import {
  isPinKeyAllowed,
  parseLockoutSeconds,
  setupPasswordHints,
} from '@/app/login/_lib/login-ui-helpers';

describe('login UX helpers (client-side convenience only)', () => {
  it('parses server-reported lockout windows without overriding server authority', () => {
    expect(parseLockoutSeconds('Access temporarily locked. Please retry in 43 seconds.')).toBe(43);
    expect(parseLockoutSeconds('Consultation desk locked for 5 minutes due to 5 consecutive incorrect PIN attempts.')).toBe(300);
    expect(parseLockoutSeconds('Invalid Login ID or Password. 3 attempt(s) remaining before lockout.')).toBe(0);
    expect(parseLockoutSeconds(null)).toBe(0);
  });

  it('blocks stray printable characters from the numeric PIN pad while keeping shortcuts', () => {
    expect(isPinKeyAllowed({ key: '7' })).toBe(true);
    expect(isPinKeyAllowed({ key: 'Backspace' })).toBe(true);
    expect(isPinKeyAllowed({ key: 'Enter' })).toBe(true);
    expect(isPinKeyAllowed({ key: 'a' })).toBe(false);
    expect(isPinKeyAllowed({ key: 'a', ctrlKey: true })).toBe(true);
    expect(isPinKeyAllowed({ key: 'v', metaKey: true })).toBe(true);
  });

  it('gives live setup hints without enforcing policy on the client', () => {
    expect(setupPasswordHints('short', 'short').map((h) => h.met)).toEqual([false, false, true]);
    expect(setupPasswordHints('samplevalue1', 'samplevalue1').map((h) => h.met)).toEqual([true, true, true]);
    expect(setupPasswordHints('samplevalue1', 'other').map((h) => h.met)).toEqual([true, true, false]);
  });

  it('keeps server-side authentication controls intact while improving accessibility', () => {
    const form = fs.readFileSync(path.join(process.cwd(), 'src/app/login/LoginForm.tsx'), 'utf8');
    expect(form).toContain('autoComplete="current-password"');
    expect(form).toContain('autoComplete="one-time-code"');
    expect(form).toContain('role="alert"');
    expect(form).toContain('handleCapsLockKey');
    expect(form).toContain('submitLocked');
    expect(form).not.toContain('localStorage');
    expect(form).not.toContain('sessionStorage');
    expect(form).not.toContain('rememberMe');
  });
});
