import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { ensureFeeMaster, getApprovedFee } from '@/lib/fee-master';

describe('approved billing fee master', () => {
  it('provides versioned approved prices and fails closed for unknown codes', () => {
    const database = new Database(':memory:');
    ensureFeeMaster(database);
    expect(getApprovedFee(database, 'LAB_REPORT')).toBe(1200);
    expect(() => getApprovedFee(database, 'UNKNOWN_SERVICE')).toThrow('APPROVED_FEE_MISSING');
    database.close();
  });

  it('replaces simulated billing price lookups', () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), 'src/app/actions/billing/consolidated-billing-actions.ts'),
      'utf8'
    );
    expect(source).toContain('getApprovedFee(');
    expect(source).not.toContain('Simulated avg cost');
  });
});
