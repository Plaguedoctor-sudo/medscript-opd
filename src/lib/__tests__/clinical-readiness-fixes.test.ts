import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { encryptPhiV2, encryptPhiV4 } from '@/lib/crypto-storage';
import { decryptPatientFields, matchesPatientQuery } from '@/lib/patient-phi';
import { sqlite } from '@/db';
import { proxy } from '@/proxy';

let mockCookies: Record<string, string> = {};
let mockVerifiedIp = '127.0.0.1';

vi.mock('next/headers', () => ({
  cookies: vi.fn().mockImplementation(async () => ({
    get: vi.fn().mockImplementation((name: string) =>
      mockCookies[name] ? { value: mockCookies[name] } : undefined
    ),
    set: vi.fn(),
    delete: vi.fn(),
  })),
  headers: vi.fn().mockImplementation(async () => ({
    get: vi.fn().mockImplementation((name: string) => {
      if (name === 'x-medscript-verified-ip') return mockVerifiedIp;
      return null;
    }),
  })),
}));

import { getCurrentUser, getCurrentUserRole, isAuthenticated } from '@/lib/auth';

describe('Clinical readiness & security hardening fixes', () => {
  const prevAutoAdmin = process.env.MEDSCRIPT_ALLOW_LOCALHOST_AUTO_ADMIN;

  afterEach(() => {
    mockCookies = {};
    mockVerifiedIp = '127.0.0.1';
    if (prevAutoAdmin === undefined) delete process.env.MEDSCRIPT_ALLOW_LOCALHOST_AUTO_ADMIN;
    else process.env.MEDSCRIPT_ALLOW_LOCALHOST_AUTO_ADMIN = prevAutoAdmin;
  });

  it('does not auto-authenticate localhost as admin_doctor without explicit opt-in', async () => {
    delete process.env.MEDSCRIPT_ALLOW_LOCALHOST_AUTO_ADMIN;
    const prev = sqlite
      .prepare('SELECT security_enabled FROM clinic_settings WHERE id = 1')
      .get() as { security_enabled?: number } | undefined;

    sqlite.prepare('UPDATE clinic_settings SET security_enabled = 0 WHERE id = 1').run();
    try {
      expect(await isAuthenticated()).toBe(false);
      expect(await getCurrentUser()).toBeNull();
      expect(await getCurrentUserRole()).toBe('receptionist');
    } finally {
      sqlite
        .prepare('UPDATE clinic_settings SET security_enabled = ? WHERE id = 1')
        .run(prev?.security_enabled ?? 1);
    }
  });

  it('decrypts encrypted patient PHI columns and matches search queries accurately', () => {
    const encrypted = {
      name: encryptPhiV4('Meera Kulkarni'),
      phone: encryptPhiV2('9822012345'),
      abhaId: encryptPhiV2('14-1234-5678-9012'),
      abhaAddress: encryptPhiV2('meera@abdm'),
      bloodGroup: encryptPhiV4('O+'),
      allergies: encryptPhiV4('Penicillin'),
      regNo: '20261222-7',
    };

    const decrypted = decryptPatientFields(encrypted);
    expect(decrypted.name).toBe('Meera Kulkarni');
    expect(decrypted.phone).toBe('9822012345');
    expect(decrypted.abhaId).toBe('14-1234-5678-9012');
    expect(decrypted.bloodGroup).toBe('O+');
    expect(decrypted.allergies).toBe('Penicillin');

    expect(matchesPatientQuery(decrypted, 'kulkarni')).toBe(true);
    expect(matchesPatientQuery(decrypted, '9822012345')).toBe(true);
    expect(matchesPatientQuery(decrypted, '5678-9012')).toBe(true);
    expect(matchesPatientQuery(decrypted, '202612227')).toBe(true);
    expect(matchesPatientQuery(decrypted, 'nonexistent')).toBe(false);
  });

  it('rejects malicious request bodies in proxy without quarantining the clinic IP', async () => {
    const before = sqlite
      .prepare('SELECT COUNT(*) AS c FROM quarantined_ips WHERE ip_address = ?')
      .get('127.0.0.1') as { c: number };

    const req = new NextRequest('http://localhost:3000/api/patients/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes: '<script>alert(1)</script>' }),
    });
    const res = await proxy(req);
    expect(res.status).toBe(403);

    const after = sqlite
      .prepare('SELECT COUNT(*) AS c FROM quarantined_ips WHERE ip_address = ?')
      .get('127.0.0.1') as { c: number };
    expect(after.c).toBe(before.c);
  });

  it('gates bootstrap demo seeding and removes insecure launcher flags', () => {
    const dbIndex = fs.readFileSync(path.join(process.cwd(), 'src/db/index.ts'), 'utf8');
    expect(dbIndex).toContain("process.env.MEDSCRIPT_DEMO_SEED === 'true'");

    const launcher = fs.readFileSync(path.join(process.cwd(), 'start-linux.sh'), 'utf8');
    expect(launcher).not.toContain('npm run db:seed');
    expect(launcher).not.toContain('--ignore-certificate-errors');

    for (const deployPath of [
      'Dockerfile',
      'install.sh',
      'install-autostart.sh',
      'install.bat',
      'scripts/medscript-launcher.sh',
      'packaging/flatpak/medscript-opd-runner.sh',
      'packaging/flathub-pr-ready/medscript-opd-runner.sh',
    ]) {
      const content = fs.readFileSync(path.join(process.cwd(), deployPath), 'utf8');
      expect(content).not.toContain('scripts/seed.js');
      expect(content).not.toContain('npm run db:seed');
      expect(content).not.toContain('--ignore-certificate-errors');
    }

    const ipdActions = fs.readFileSync(path.join(process.cwd(), 'src/app/ipd/actions.ts'), 'utf8');
    expect(ipdActions).toContain('SELECT COUNT(*) AS count FROM hospital_beds');
    expect(ipdActions).toContain("SET status = 'OCCUPIED'");
    expect(ipdActions).toContain("SET status = 'CLEANING'");
    expect(ipdActions).not.toContain('if (totalBeds <= 0)');
  });

  it('allows hospitals to dynamically create wards and beds without a fixed bed cap', async () => {
    const {
      createHospitalWard,
      createHospitalBed,
      getHospitalWards,
      getHospitalBeds,
    } = await import('@/lib/ipd/bed-management');

    const uniqueWardName = `Test Dynamic Ward ${Date.now()}`;
    const created = createHospitalWard({
      name: uniqueWardName,
      floor: 'Floor 1',
      type: 'GENERAL',
      initialBedsCount: 2,
      bedPrefix: 'DYN-',
      dailyRate: 1500,
    });

    try {
      expect(created.ward.name).toBe(uniqueWardName);
      expect(created.bedsCreated).toBe(2);

      const extraBed = createHospitalBed({
        wardId: created.ward.id,
        bedNumber: 'DYN-03',
        dailyRate: 1800,
        hasOxygen: true,
        hasMonitor: true,
      });
      expect(extraBed.bedNumber).toBe('DYN-03');

      expect(() =>
        createHospitalBed({
          wardId: created.ward.id,
          bedNumber: 'DYN-03',
        })
      ).toThrow(/already exists/);

      const ward = getHospitalWards().find((w) => w.id === created.ward.id);
      const beds = getHospitalBeds(created.ward.id);
      expect(ward?.totalBeds).toBe(3);
      expect(beds).toHaveLength(3);
    } finally {
      sqlite.prepare('DELETE FROM hospital_beds WHERE ward_id = ?').run(created.ward.id);
      sqlite.prepare('DELETE FROM hospital_wards WHERE id = ?').run(created.ward.id);
    }
  });
});
