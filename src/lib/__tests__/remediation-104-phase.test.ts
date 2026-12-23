import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import https from 'https';
import Database from 'better-sqlite3';
import { NextRequest } from 'next/server';

let mockCookies: Record<string, string> = {};
let mockHeaders: Record<string, string> = { 'x-medscript-verified-ip': '127.0.0.1' };

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn().mockImplementation(async () => ({
    get: vi.fn().mockImplementation((name: string) =>
      mockCookies[name] ? { value: mockCookies[name] } : undefined
    ),
    set: vi.fn().mockImplementation((name: string, value: string) => {
      mockCookies[name] = value;
    }),
    delete: vi.fn().mockImplementation((name: string) => {
      delete mockCookies[name];
    }),
  })),
  headers: vi.fn().mockImplementation(async () => ({
    get: vi.fn().mockImplementation((name: string) => mockHeaders[name.toLowerCase()] ?? null),
  })),
}));

import { sqlite } from '@/db';
import { proxy } from '@/proxy';
import {
  checkMtlsAuthentication,
  createReplicationPackage,
  applyReplicationSnapshot,
} from '@/lib/lan-mirroring';
import { clinicFetch } from '@/lib/clinic-tls';
import {
  createSessionToken,
  parseSessionToken,
  SESSION_COOKIE_NAME,
  getSessionSecret,
  hashPin,
} from '@/lib/auth';
import {
  logClinicalAuditAction,
  getActiveStaffUsersForLogin,
  loginWithCredentials,
  loginWithPin,
} from '@/app/login/actions';
import { verifyCertificateDigitalSealAction, getAllCertificatesAction } from '@/app/actions/certificate-actions';
import { getPendingPharmacyOrders } from '@/app/pharmacy/actions';
import { selfCheckinAction } from '@/app/checkin/actions';
import { deviceKey, signDevicePayload, verifyDeviceSignature } from '@/lib/device-auth';
import { ingestDeviceTelemetryAction } from '@/app/ipd/device-actions';
import { decryptPhiStrict, encryptPhiV4 } from '@/lib/crypto-storage';
import { updateCctvStorageConfig } from '@/lib/cctv/cctv-storage-engine';
import { registerPatientAction } from '@/app/patients/register/actions';
import { generateBase32Secret, generateTotpCode } from '@/lib/totp';
import { GET as downloadInstallerGet } from '@/app/api/ssl/download-installer/route';
import { GET as downloadCaGet } from '@/app/api/ssl/download-ca/route';

describe('104-Phase Security & Connection Integrity Regression Suite', () => {
  const prevGatewaySecret = process.env.INTERNAL_GATEWAY_SECRET;

  beforeEach(() => {
    mockCookies = {};
    mockHeaders = { 'x-medscript-verified-ip': '127.0.0.1' };
    sqlite.prepare("DELETE FROM rate_limits WHERE key LIKE '127.0.0.1%' OR key LIKE 'user:%' OR key LIKE 'telemetry:%' OR key LIKE 'mfa-%'").run();
  });

  afterEach(() => {
    if (prevGatewaySecret === undefined) delete process.env.INTERNAL_GATEWAY_SECRET;
    else process.env.INTERNAL_GATEWAY_SECRET = prevGatewaySecret;
  });

  it('strips spoofed x-tls-established, x-forwarded-for, and unsigned mTLS headers in proxy', async () => {
    process.env.INTERNAL_GATEWAY_SECRET = 'gateway-secret-0123456789abcdef0123456789abcdef';
    const spoofedReq = new NextRequest('http://localhost:3000/patients', {
      headers: {
        'x-tls-established': 'true',
        'x-forwarded-for': '203.0.113.99',
        'x-medscript-tls-verified': 'true',
        'x-medscript-client-cert-fp': 'deadbeef',
      },
    });
    const res = await proxy(spoofedReq);
    expect(res.headers.get('x-middleware-request-x-tls-established')).toBeNull();
    expect(res.headers.get('x-middleware-request-x-forwarded-for')).toBeNull();
    expect(res.headers.get('x-middleware-request-x-medscript-tls-verified')).toBeNull();
    expect(res.headers.get('x-middleware-request-x-medscript-client-cert-fp')).toBeNull();
  });

  it('rejects raw x-tls-established header bypass in checkMtlsAuthentication and accepts HMAC-signed mTLS', () => {
    process.env.INTERNAL_GATEWAY_SECRET = 'gateway-secret-0123456789abcdef0123456789abcdef';

    const forgedReq = new Request('https://localhost:3000/api/lan-mirror/heartbeat', {
      headers: { 'x-tls-established': 'true' },
    });
    expect(checkMtlsAuthentication(forgedReq, 'cluster-secret-0123456789abcdef').authenticated).toBe(false);

    const ip = '192.168.1.40';
    const fp = 'aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899';
    const sig = crypto
      .createHmac('sha256', process.env.INTERNAL_GATEWAY_SECRET)
      .update(`mtls:${ip}:${fp}`)
      .digest('hex');

    const validMtlsReq = new Request('https://localhost:3000/api/lan-mirror/heartbeat', {
      headers: {
        'x-medscript-tls-verified': 'true',
        'x-medscript-verified-ip': ip,
        'x-medscript-client-cert-fp': fp,
        'x-medscript-tls-sig': sig,
      },
    });
    const result = checkMtlsAuthentication(validMtlsReq, 'cluster-secret-0123456789abcdef');
    expect(result.authenticated).toBe(true);
    expect(result.useMtls).toBe(true);
    expect(result.clientFingerprint).toBe(fp);
  });

  it('strips 4-byte sequence framing in applyReplicationSnapshot and rejects non-SQLite payloads', async () => {
    const secret = 'cluster-secret-0123456789abcdef0123456789abcdef';
    const pkg = await createReplicationPackage(secret);
    const outPath = path.join(process.cwd(), '.staging', `test-live-mirror-${Date.now()}.db`);

    try {
      const res = await applyReplicationSnapshot(pkg.buffer, pkg.signature, secret, '192.168.1.50', outPath);
      expect(res.error).toBeUndefined();
    expect(res.success).toBe(true);
      const checkDb = new Database(outPath, { readonly: true });
      const check = checkDb.pragma('integrity_check') as Array<{ integrity_check: string }>;
      checkDb.close();
      expect(check[0].integrity_check).toBe('ok');

      const bogus = Buffer.from('0001not-a-sqlite-file-at-all');
      const bogusSig = crypto.createHmac('sha256', secret).update(bogus).digest('hex');
      await expect(applyReplicationSnapshot(bogus, bogusSig, secret, '192.168.1.50', outPath)).rejects.toThrow(
        /INVALID_SQLITE_SNAPSHOT/
      );
    } finally {
      if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
    }
  });

  it('verifies clinicFetch connects cleanly to an HTTPS server using the clinic Root CA', async () => {
    const keyPath = path.join(process.cwd(), 'certificates', 'localhost-key.pem');
    const certPath = path.join(process.cwd(), 'certificates', 'localhost.pem');
    if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
      return;
    }
    const server = https.createServer(
      { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) },
      (_req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ONLINE' }));
      }
    );
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    try {
      const addr = server.address() as { port: number };
      const res = await clinicFetch(`https://127.0.0.1:${addr.port}/api/lan-mirror/heartbeat`, {
        timeoutMs: 3000,
      });
      expect(res.ok).toBe(true);
      const json = await res.json<{ status: string }>();
      expect(json.status).toBe('ONLINE');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('rejects 2-part, 3-part, and IP-context 4-part tokens, and fails closed if session row is missing', () => {
    const secret = getSessionSecret();
    const ts = String(Date.now());

    const sig2 = crypto.createHmac('sha256', secret).update(`session:${ts}`).digest('hex');
    expect(parseSessionToken(`${ts}.${sig2}`, '127.0.0.1').valid).toBe(false);

    const sig3 = crypto.createHmac('sha256', secret).update(`session:${ts}:admin_doctor`).digest('hex');
    expect(parseSessionToken(`${ts}.admin_doctor.${sig3}`, '127.0.0.1').valid).toBe(false);

    const unbound4 = createSessionToken('admin_doctor', 10048);
    expect(parseSessionToken(unbound4, '127.0.0.1').valid).toBe(false);

    const bound5 = createSessionToken('admin_doctor', 10048, '127.0.0.1');
    expect(parseSessionToken(bound5, '127.0.0.1').valid).toBe(true);

    const tokenHash = crypto.createHash('sha256').update(bound5).digest('hex');
    sqlite.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    expect(parseSessionToken(bound5, '127.0.0.1').valid).toBe(false);
  });

  it('blocks unauthenticated audit log injection and unauthenticated staff enumeration', async () => {
    const beforeCount = (sqlite.prepare('SELECT COUNT(*) as c FROM audit_logs').get() as { c: number }).c;
    await logClinicalAuditAction('PRESCRIPTION_VIEWED', 'Forged unauthenticated audit');
    const afterCount = (sqlite.prepare('SELECT COUNT(*) as c FROM audit_logs').get() as { c: number }).c;
    expect(afterCount).toBe(beforeCount);

    const staffUnauthed = await getActiveStaffUsersForLogin();
    expect(staffUnauthed).toEqual([]);
  });

  it('enforces per-user MFA on non-doctor staff accounts during credential login', async () => {
    const loginId = `pharm_mfa_${Date.now()}`;
    const secret = generateBase32Secret(20);
    const info = sqlite
      .prepare(`
        INSERT INTO staff_users (login_id, password_hash, name, role, is_active, mfa_enabled, mfa_secret, mfa_backup_codes, password_updated_at, created_at)
        VALUES (?, ?, 'Test Pharmacist', 'pharmacist', 1, 1, ?, '[]', ?, ?)
      `)
      .run(loginId, hashPin('PharmPass@2026'), encryptPhiV4(secret), Date.now() - 1000, Date.now());
    const userId = Number(info.lastInsertRowid);

    try {
      const noMfa = await loginWithCredentials(loginId, 'PharmPass@2026');
      expect(noMfa.success).toBe(false);
      expect(noMfa.requiresMfa).toBe(true);

      const totp = generateTotpCode(secret);
      const withMfa = await loginWithCredentials(loginId, 'PharmPass@2026', '/', totp);
      expect(withMfa.success).toBe(true);
      expect(mockCookies[SESSION_COOKIE_NAME]).toBeDefined();
    } finally {
      sqlite.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
      sqlite.prepare('DELETE FROM staff_users WHERE id = ?').run(userId);
    }
  });

  it('redacts sensitive fields on unsigned certificates for unauthenticated callers', async () => {
    const certNo = `UNSIGNED-CERT-${Date.now()}`;
    const patRes = sqlite
      .prepare("INSERT INTO patients (name, age, gender, phone, created_at) VALUES (?, 30, 'Male', ?, ?)")
      .run(encryptPhiV4('Cert Secret Name'), encryptPhiV4('9811112222'), Date.now());
    const patientId = Number(patRes.lastInsertRowid);

    sqlite
      .prepare(`
        INSERT INTO medical_certificates (certificate_no, patient_id, type, doctor_name, doctor_reg_no, diagnosis, treatment_details, issued_at, digital_seal_hash)
        VALUES (?, ?, 'FITNESS', 'Dr. X', 'MCI-1', 'Sensitive Diagnosis XYZ', 'Sensitive Treatment', ?, NULL)
      `)
      .run(certNo, patientId, Date.now());

    try {
      const res = await verifyCertificateDigitalSealAction(certNo);
      expect(res.error).toBeUndefined();
    expect(res.success).toBe(true);
      expect(res.isValid).toBe(false);
      expect(res.certificate?.diagnosis).toBeUndefined();
      expect(res.certificate?.treatmentDetails).toBeUndefined();
      expect(res.certificate?.patientId).toBe(0);
    } finally {
      sqlite.prepare('DELETE FROM medical_certificates WHERE certificate_no = ?').run(certNo);
      sqlite.prepare('DELETE FROM patients WHERE id = ?').run(patientId);
    }
  });

  it('prevents empty-phone kiosk patientId hijacking', async () => {
    const patRes = sqlite
      .prepare("INSERT INTO patients (name, age, gender, phone, created_at) VALUES (?, 40, 'Female', '', ?)")
      .run(encryptPhiV4('No Phone Patient'), Date.now());
    const patientId = Number(patRes.lastInsertRowid);

    try {
      const res = await selfCheckinAction({
        patientId,
        phone: '9876501234',
      });
      expect(res.success).toBe(false);
      expect(res.error).toContain('Verification failed');
    } finally {
      sqlite.prepare('DELETE FROM patients WHERE id = ?').run(patientId);
    }
  });

  it('resolves per-device DB secret in deviceKey and enforces signed telemetry in ingestDeviceTelemetryAction', async () => {
    const devId = `DEV-TEST-${Date.now()}`;
    const devSecret = 'device-specific-secret-0123456789abcdef';
    sqlite
      .prepare(`
        INSERT INTO medical_devices (device_id, name, device_type, model, status, config, created_at)
        VALUES (?, 'Monitor', 'patient_monitor', 'iMEC', 'ONLINE', ?, ?)
      `)
      .run(devId, JSON.stringify({ deviceSecret: devSecret }), Date.now());

    try {
      expect(deviceKey(devId)).toBe(devSecret);
      const rawBody = JSON.stringify({ deviceId: devId, heartRate: 78, spo2: 98 });
      const sig = signDevicePayload(devId, rawBody, devSecret);
      expect(verifyDeviceSignature(devId, rawBody, sig)).toBe(true);

      await expect(
        ingestDeviceTelemetryAction({
          deviceId: devId,
          deviceSecret: devSecret,
          heartRate: 78,
          spo2: 98,
        })
      ).rejects.toThrow(/signed device identity required/i);

      const ok = await ingestDeviceTelemetryAction({
        deviceId: devId,
        deviceSecret: devSecret,
        deviceSignature: sig,
        signedRawBody: rawBody,
        heartRate: 78,
        spo2: 98,
      });
      expect(ok.news2).toBeDefined();
    } finally {
      sqlite.prepare('DELETE FROM device_telemetry_records WHERE device_id = ?').run(devId);
      sqlite.prepare('DELETE FROM medical_devices WHERE device_id = ?').run(devId);
    }
  });

  it('throws on tampered envelopes in decryptPhiStrict and blocks CCTV path traversal', async () => {
    const enc = encryptPhiV4('Sensitive Value');
    const tampered = `${enc.slice(0, -4)}ffff`;
    expect(() => decryptPhiStrict(tampered)).toThrow('PHI_DECRYPTION_OR_TAMPER_ERROR');

    await expect(updateCctvStorageConfig({ storagePath: '../../etc/evil' })).rejects.toThrow(
      /CCTV_STORAGE_PATH_INVALID/
    );
  });

  it('pins Root CA SHA-256 in Windows SSL installer script and removes ServerCertificateValidationCallback bypass', async () => {
    const caCandidates = [
      path.join(process.cwd(), 'certificates', 'MedScript-Clinic-Root-CA.crt'),
      path.join(process.cwd(), 'public', 'MedScript-Clinic-Root-CA.crt'),
    ];
    if (!caCandidates.some((p) => fs.existsSync(p))) {
      return;
    }
    const res = await downloadInstallerGet(new NextRequest('https://localhost:3000/api/ssl/download-installer'));
    expect(res.status).toBe(200);
    const script = await res.text();
    expect(script).not.toContain('ServerCertificateValidationCallback');
    expect(script).toContain('Get-FileHash -Algorithm SHA256');
  });

  it('encrypts patient name, phone, bloodGroup, and allergies at rest on registration', async () => {
    mockCookies[SESSION_COOKIE_NAME] = createSessionToken('admin_doctor', 10048, '127.0.0.1');
    const res = await registerPatientAction({
      name: 'Encrypted Patient Name',
      age: 34,
      gender: 'Female',
      phone: '9820012345',
      bloodGroup: 'A+',
      allergies: 'Sulfa',
      abhaId: '14-1111-2222-3333',
    });
    expect(res.error).toBeUndefined();
    expect(res.success).toBe(true);
    const pid = res.patient!.id;

    try {
      const row = sqlite
        .prepare('SELECT name, phone, blood_group, allergies, abha_id FROM patients WHERE id = ?')
        .get(pid) as { name: string; phone: string; blood_group: string; allergies: string; abha_id: string };
      expect(row.name.startsWith('enc:v4:')).toBe(true);
      expect(row.phone.startsWith('enc:v4:')).toBe(true);
      expect(row.blood_group.startsWith('enc:v4:')).toBe(true);
      expect(row.allergies.startsWith('enc:v4:')).toBe(true);
      expect(row.abha_id.startsWith('enc:v4:')).toBe(true);
    } finally {
      sqlite.prepare('DELETE FROM patients WHERE id = ?').run(pid);
    }
  });

  it('finds enc:v4 encrypted patients by decrypted name in certificate and pharmacy searches', async () => {
    mockCookies[SESSION_COOKIE_NAME] = createSessionToken('admin_doctor', 10049, '127.0.0.1');
    const uniqueName = `EncryptedSearch_${Date.now()}`;
    const reg = await registerPatientAction({
      name: uniqueName,
      age: 41,
      gender: 'Male',
      phone: '9811122233',
      bloodGroup: 'O+',
      allergies: 'None',
      abhaId: null,
    });
    expect(reg.success).toBe(true);
    const pid = reg.patient!.id;

    const certRes = sqlite
      .prepare(
        `INSERT INTO medical_certificates (certificate_no, patient_id, doctor_name, type, diagnosis, issued_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(`CERT-${Date.now()}`, pid, 'Dr. Search Test', 'FITNESS', 'Fit for Duty', Date.now());
    const rxRes = sqlite
      .prepare(
        `INSERT INTO prescriptions (patient_id, diagnosis, medications, created_at)
         VALUES (?, ?, ?, ?)`
      )
      .run(
        pid,
        encryptPhiV4('Acute Pharyngitis'),
        encryptPhiV4(JSON.stringify([{ name: 'Paracetamol', strength: '500mg', dosage: '1-0-1', duration: '3d', timing: 'After food', instruction: 'PRN' }])),
        Date.now()
      );

    try {
      const certSearch = await getAllCertificatesAction(uniqueName.toLowerCase());
      expect(certSearch.certificates.some((c) => c.patientId === pid && c.patientName === uniqueName)).toBe(true);

      const pharmSearch = await getPendingPharmacyOrders({ search: uniqueName });
      expect(pharmSearch.prescriptions.some((p) => p.patientId === pid && p.patientName === uniqueName)).toBe(true);
    } finally {
      sqlite.prepare('DELETE FROM prescriptions WHERE id = ?').run(rxRes.lastInsertRowid);
      sqlite.prepare('DELETE FROM medical_certificates WHERE id = ?').run(certRes.lastInsertRowid);
      sqlite.prepare('DELETE FROM patients WHERE id = ?').run(pid);
    }
  });

  it('binds PIN unlock sessions to explicit staffLoginId and rejects mismatched staff roles', async () => {
    const loginId = `nurse_pin_${Date.now()}`;
    const pinHash = hashPin('5151');
    const prevSettings = sqlite
      .prepare('SELECT pin_hash, staff_pin_hash FROM clinic_settings WHERE id = 1')
      .get() as { pin_hash: string | null; staff_pin_hash: string | null } | undefined;

    const insertedUser = sqlite
      .prepare(
        `INSERT INTO staff_users (login_id, name, role, password_hash, is_active, last_login_at, created_at)
         VALUES (?, ?, 'receptionist', ?, 1, ?, ?)`
      )
      .run(loginId, 'Front Desk Pin User', hashPin('StrongPass!2026'), Date.now(), Date.now());
    const uid = Number(insertedUser.lastInsertRowid);
    // Fresh CI databases may have no clinic_settings row; create one if needed
    // and set a doctor PIN so the staff-binding check is reached.
    const createdSettingsRow = !prevSettings;
    if (createdSettingsRow) {
      sqlite.prepare('INSERT OR IGNORE INTO clinic_settings (id, clinic_name) VALUES (1, ?)').run('Test Clinic');
    }
    sqlite.prepare('UPDATE clinic_settings SET pin_hash = ?, staff_pin_hash = ? WHERE id = 1').run(hashPin('9999'), pinHash);

    try {
      const mismatch = await loginWithPin('5151', '/', undefined, 'nonexistent_staff_id');
      expect(mismatch.success).toBe(false);
      expect(mismatch.error).toContain('inactive or unknown');

      const ok = await loginWithPin('5151', '/', undefined, loginId);
      expect(ok.success).toBe(true);
      const parsed = parseSessionToken(mockCookies[SESSION_COOKIE_NAME], '127.0.0.1');
      expect(parsed.valid).toBe(true);
      expect(parsed.userId).toBe(uid);
      expect(parsed.role).toBe('receptionist');
    } finally {
      sqlite.prepare('DELETE FROM staff_users WHERE id = ?').run(uid);
      if (createdSettingsRow) {
        sqlite.prepare('DELETE FROM clinic_settings WHERE id = 1').run();
      } else {
        sqlite
          .prepare('UPDATE clinic_settings SET pin_hash = ?, staff_pin_hash = ? WHERE id = 1')
          .run(prevSettings?.pin_hash ?? null, prevSettings?.staff_pin_hash ?? null);
      }
    }
  });

  it('exposes the live Clinic Root CA SHA-256 digest at /api/ssl/download-ca?format=info', async () => {
    const caCandidates = [
      path.join(process.cwd(), 'certificates', 'MedScript-Clinic-Root-CA.crt'),
      path.join(process.cwd(), 'public', 'MedScript-Clinic-Root-CA.crt'),
    ];
    const existingCa = caCandidates.find((p) => fs.existsSync(p));
    if (!existingCa) return;

    const expectedSha = crypto.createHash('sha256').update(fs.readFileSync(existingCa)).digest('hex');
    const res = await downloadCaGet(new NextRequest('https://localhost:3000/api/ssl/download-ca?format=info'));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { available: boolean; sha256: string };
    expect(body.available).toBe(true);
    expect(body.sha256).toBe(expectedSha);
  });
});
