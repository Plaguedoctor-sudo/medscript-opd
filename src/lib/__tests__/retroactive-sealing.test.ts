import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { sealAllUnsealedRecords } from '@/lib/military-crypto';

describe('retroactive resealing ban', () => {
  it('refuses to reseal historical records', async () => {
    await expect(sealAllUnsealedRecords()).rejects.toThrow('RETROACTIVE_SEALING_DISABLED');
  });

  it('removes the privileged bulk reseal action', () => {
    const actions = fs.readFileSync(
      path.join(process.cwd(), 'src/app/settings/military-actions.ts'),
      'utf8'
    );
    expect(actions).not.toContain('sealAllLegacyRecordsAction');
    expect(actions).not.toContain('sealAllUnsealedRecords');
    const clinical = fs.readFileSync(
      path.join(process.cwd(), 'src/lib/clinical-crypto.ts'),
      'utf8'
    );
    expect(clinical).toContain('sealAllUnsealedRecords');
  });
});
