import fs from 'fs';
import path from 'path';
import { describe, it, expect, vi } from 'vitest';
import { forwardSiemAlert, formatSiemEvent } from '@/lib/siem-forwarder';

function src(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
}

describe('Network & local exposure remediation (M5, M7)', () => {
  it('forwards SIEM alerts only over HTTPS (or explicitly acknowledged loopback)', async () => {
    const alert = { id: 1, severity: 'HIGH', category: 'AUTH', title: 'Test', description: 'Sensitive detail' };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });

    expect(await forwardSiemAlert(alert, 'http://collector.lan:8080/siem', fetchMock)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();

    expect(await forwardSiemAlert(alert, 'https://siem.clinic.local/ingest', fetchMock)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(formatSiemEvent(alert)).toContain('Sensitive detail');

    const original = process.env.MEDSCRIPT_ALLOW_INSECURE_SIEM;
    process.env.MEDSCRIPT_ALLOW_INSECURE_SIEM = 'true';
    try {
      expect(await forwardSiemAlert(alert, 'http://127.0.0.1:8080/siem', fetchMock)).toBe(true);
    } finally {
      if (original === undefined) delete process.env.MEDSCRIPT_ALLOW_INSECURE_SIEM;
      else process.env.MEDSCRIPT_ALLOW_INSECURE_SIEM = original;
    }
  });

  it('removes PHI from PDF response headers and hardens temp snapshot lifecycle', () => {
    const pdf = src('src/app/api/prescription/[id]/pdf/route.ts');
    expect(pdf).toContain('const fileName = `Prescription_${prescription.id}.pdf`;');
    expect(pdf).not.toContain('safeName');

    const backup = src('src/app/api/backup/download/route.ts');
    expect(backup).toContain('fs.chmodSync(tempBackupPath, 0o600)');
    expect(backup).toContain('Temporary plaintext snapshot shred failed');

    const dbIndex = src('src/db/index.ts');
    expect(dbIndex).toContain('fs.lstatSync(entryPath)');
    expect(dbIndex).toContain('stat.isSymbolicLink()');
  });
});
