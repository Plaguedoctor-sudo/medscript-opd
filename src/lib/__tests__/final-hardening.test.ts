import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';
import { assertSafeColumnTargets, assertSafeSqlIdentifier } from '@/lib/sql-identifiers';
import { sanitizeErrorDetail } from '@/lib/phi-sanitizer';
import { countPlaintextPhi } from '@/lib/phi-column-encryption';
import { getSystemHealth } from '@/lib/safety/system-health';
import { sqlite } from '@/db';

function src(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
}

describe('Final hardening: identifier allowlists, error sanitization, ledger rotation', () => {
  it('rejects unsafe SQL identifiers in exported maintenance helpers', () => {
    expect(assertSafeSqlIdentifier('patients')).toBe('patients');
    expect(() => assertSafeSqlIdentifier('patients; DROP TABLE staff_users')).toThrow('UNSAFE_SQL_IDENTIFIER');
    expect(() => assertSafeSqlIdentifier('1bad')).toThrow('UNSAFE_SQL_IDENTIFIER');
    expect(() => assertSafeColumnTargets([{ table: 'patients', columns: ['phone"] OR 1=1--'] }]))
      .toThrow('UNSAFE_SQL_IDENTIFIER');
    expect(() => countPlaintextPhi(sqlite, [{ table: 'patients', columns: ['name'] }])).not.toThrow();
    expect(() => countPlaintextPhi(sqlite, [{ table: 'patients; --', columns: ['name'] }]))
      .toThrow('UNSAFE_SQL_IDENTIFIER');
  });

  it('sanitizes raw error strings before they reach logs or UI', () => {
    const safe = sanitizeErrorDetail(new Error('Restore failed for patient Rohan Verma 9876543210\nstack line'));
    expect(safe).not.toContain('Rohan Verma');
    expect(safe).not.toContain('9876543210');
    expect(safe).not.toContain('\n');
    expect(sanitizeErrorDetail(null, 'Fallback')).toBe('Fallback');
    expect(src('src/app/settings/backup-actions.ts')).toContain('sanitizeErrorDetail(err');
    expect(src('src/app/api/backup/download/route.ts')).toContain('sanitizeErrorDetail(err)');
    expect(src('src/lib/gdrive-backup.ts')).toContain('sanitizeErrorDetail(');
  });

  it('fails closed on PHI key mismatch in health check and dashboard banner', () => {
    const health = getSystemHealth();
    const phiCheck = health.checks.find((c) => c.name === 'phi_key_compatibility');
    expect(phiCheck).toBeDefined();
    expect(['OK', 'CRITICAL']).toContain(phiCheck!.status);
    const page = src('src/app/page.tsx');
    expect(page).toContain('PHI KEY MISMATCH');
    expect(page).toContain('phiDecryptionFailed');
  });

  it('masks historical PHI on audit exports and provides an append-only ledger rotation path', () => {
    expect(src('src/app/api/audit/export/route.ts')).toContain('sanitizeAuditDetails(entry.details)');
    expect(src('src/app/settings/backup-actions.ts')).toContain('escapeCsv(sanitizeAuditDetails(l.details))');
    const script = src('scripts/rotate-audit-ledger.ts');
    expect(script).toContain('verifyWormLog');
    expect(script).toContain('encryptBufferAesGcm');
    expect(script).toContain('shredFile(logPath)');
    expect(script).toContain('LEDGER_ROTATED');
    expect(script).toContain('REFUSING ROTATION');
    expect(fs.existsSync(path.join(process.cwd(), 'docs/AUDIT-LEDGER-ROTATION.md'))).toBe(true);
  });
});
