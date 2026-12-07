import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { sqlite } from '@/db';
import { assertClinicalMutationsAllowed, ClinicalLockdownError } from '@/lib/lockdown-guard';

describe('global clinical lockdown enforcement', () => {
  it('blocks mutations when the lockdown flag is active', () => {
    const before = sqlite
      .prepare('SELECT lockdown_active FROM clinic_settings WHERE id = 1')
      .get() as { lockdown_active: number };
    try {
      expect(() => assertClinicalMutationsAllowed()).not.toThrow();
      sqlite.prepare('UPDATE clinic_settings SET lockdown_active = 1 WHERE id = 1').run();
      expect(() => assertClinicalMutationsAllowed()).toThrow(ClinicalLockdownError);
    } finally {
      sqlite.prepare('UPDATE clinic_settings SET lockdown_active = ? WHERE id = 1').run(before.lockdown_active ?? 0);
    }
  });

  it('is wired into clinical mutation actions', () => {
    for (const file of [
      'src/app/labs/actions.ts',
      'src/app/patients/register/actions.ts',
      'src/app/actions/nursing/emar-actions.ts',
    ]) {
      const source = fs.readFileSync(path.join(process.cwd(), file), 'utf8');
      expect(source).toContain('assertClinicalMutationsAllowed()');
    }
  });
});
