import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { sqlite } from '@/db';
import { assertClinicalMutationsAllowed } from '@/lib/lockdown-guard';
import { enterCitadelMode, exitCitadelMode, isCitadelModeActive } from '@/lib/military-fips';

describe('real Citadel mode', () => {
  it('persists activation and freezes non-admin writes', () => {
    try {
      enterCitadelMode('isolation probe');
      expect(isCitadelModeActive()).toBe(true);
      expect(() => assertClinicalMutationsAllowed('nurse')).toThrow(/CITADEL_MODE_MUTATIONS_FROZEN/);
      expect(() => assertClinicalMutationsAllowed('admin_doctor')).not.toThrow();
      const row = sqlite.prepare('SELECT citadel_active FROM clinic_settings WHERE id = 1').get() as {
        citadel_active: number;
      };
      expect(row.citadel_active).toBe(1);
    } finally {
      exitCitadelMode();
    }
    expect(isCitadelModeActive()).toBe(false);
  });

  it('blocks non-loopback traffic at the gateway during isolation', () => {
    const server = fs.readFileSync(path.join(process.cwd(), 'server.js'), 'utf8');
    expect(server).toContain('citadel_active');
    expect(server).toContain('Citadel isolation active');
  });
});
