import { afterAll, beforeAll, describe, it, expect, vi } from 'vitest';
import { sqlite } from '@/db';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { GET as getDownloadCa } from '@/app/api/ssl/download-ca/route';
import { GET as getDownloadInstaller } from '@/app/api/ssl/download-installer/route';
import { NextRequest } from 'next/server';

// Mock auth module for actions testing
vi.mock('@/lib/auth', () => ({
  requireRole: vi.fn().mockResolvedValue('doctor'),
  requirePermission: vi.fn().mockResolvedValue('doctor'),
  getCurrentUserRole: vi.fn().mockResolvedValue('doctor'),
  isDoctor: vi.fn().mockReturnValue(true),
}));

describe('Clinic SSL Certificate & Browser Trust Engine', () => {
  beforeAll(() => {
    sqlite.prepare("DELETE FROM rate_limits WHERE key LIKE 'apk_ssl-%' OR key = 'apk_127.0.0.1'").run();
  });

  afterAll(() => {
    sqlite.prepare("DELETE FROM rate_limits WHERE key LIKE 'apk_ssl-%' OR key = 'apk_127.0.0.1'").run();
  });
  it('has a valid Root CA certificate and server certificate on disk', () => {
    const certDir = path.join(process.cwd(), 'certificates');
    const caFile = path.join(certDir, 'MedScript-Clinic-Root-CA.crt');
    const serverCert = path.join(certDir, 'localhost.pem');
    const serverKey = path.join(certDir, 'localhost-key.pem');

    expect(fs.existsSync(caFile)).toBe(true);
    expect(fs.existsSync(serverCert)).toBe(true);
    expect(fs.existsSync(serverKey)).toBe(true);

    const caBuf = fs.readFileSync(caFile);
    const caX509 = new crypto.X509Certificate(caBuf);
    expect(caX509.ca).toBe(true);
    expect(caX509.subject).toContain('MedScript Clinic Root CA');

    const serverBuf = fs.readFileSync(serverCert);
    const serverX509 = new crypto.X509Certificate(serverBuf);
    expect(serverX509.subject).toContain('localhost');
    expect(serverX509.subjectAltName).toContain('localhost');
  });

  it('serves the Root CA certificate with proper attachment headers in /api/ssl/download-ca', async () => {
    const res = await getDownloadCa();
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/x-x509-ca-cert');
    expect(res.headers.get('Content-Disposition')).toContain('attachment; filename="MedScript-Clinic-Root-CA.crt"');

    const bodyText = await res.text();
    expect(bodyText).toContain('BEGIN CERTIFICATE');
    expect(bodyText).toContain('END CERTIFICATE');
  });

  it('serves the 1-Click Windows batch installer script in /api/ssl/download-installer', async () => {
    const req = new NextRequest('https://localhost:3000/api/ssl/download-installer', {
      headers: { host: '192.168.1.100:3000' },
    });
    const res = await getDownloadInstaller(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Disposition')).toContain('attachment; filename="install-medscript-ca.bat"');

    const text = await res.text();
    expect(text).toContain('certutil -addstore -f "ROOT"');
    expect(text).toContain('http://192.168.1.100:3000/api/ssl/download-ca');
    expect(text).toContain('Get-FileHash');
    expect(text).not.toContain('ServerCertificateValidationCallback');
  });

  it('neutralizes malicious Host header injection in /api/ssl/download-installer (SEC-01 / CWE-94)', async () => {
    const maliciousHosts = [
      'evil.com&calc.exe',
      'clinic.local; powershell -c calc',
      'host"with\'quotes',
      '127.0.0.1|whoami',
      'evil.com/path',
      'evil.com\\other',
    ];

    for (const badHost of maliciousHosts) {
      const req = new NextRequest('https://localhost:3000/api/ssl/download-installer', {
        headers: { host: badHost },
      });
      const res = await getDownloadInstaller(req);
      const text = await res.text();
      expect(text).not.toContain(badHost);
      expect(text).toContain('http://localhost:3000/api/ssl/download-ca');
    }
  });

  it('returns structured certificate metadata from getSslCertificateInfoAction', async () => {
    const { getSslCertificateInfoAction } = await import('@/app/settings/actions');
    const info = await getSslCertificateInfoAction();

    expect(info.exists).toBe(true);
    expect(info.hasRootCa).toBe(true);
    expect(info.subject).toContain('localhost');
    expect(info.issuer).toContain('MedScript Clinic Root CA');
    expect(info.subjectAltNames.length).toBeGreaterThan(0);
    expect(info.serverFingerprintSha256).toBeTruthy();
    expect(info.caFingerprintSha256).toBeTruthy();
  });
});
