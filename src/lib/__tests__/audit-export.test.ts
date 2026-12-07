import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { signAuditExport, verifyAuditExport } from '@/lib/audit-export';

const key = 'audit-export-key-0123456789abcdef0123456789abcdef';

describe('signed audit exports', () => {
  it('verifies exports and detects tampering', () => {
    const signed = signAuditExport(
      {
        version: 1,
        exportedAt: '2026-11-30T00:00:00.000Z',
        entryCount: 2,
        merkleRoot: 'a'.repeat(64),
        entries: [{ seq: 1, action: 'AUTH_LOGIN_SUCCESS' }, { seq: 2, action: 'PRESCRIPTION_CREATED' }],
      },
      key
    );
    expect(signed.signature).toMatch(/^[a-f0-9]{64}$/);
    expect(verifyAuditExport(signed, key)).toBe(true);
    expect(verifyAuditExport({ ...signed, entryCount: 3 }, key)).toBe(false);
    expect(verifyAuditExport({ ...signed, entries: [] }, key)).toBe(false);
  });

  it('is served by a permission-guarded route handler', () => {
    const route = fs.readFileSync(
      path.join(process.cwd(), 'src/app/api/audit/export/route.ts'),
      'utf8'
    );
    expect(route).toContain("canDo(session.role, 'security:manage')");
    expect(route).toContain('export async function GET');
    expect(route).toContain("status: 403");
  });
});
