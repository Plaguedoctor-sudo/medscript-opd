import fs from 'fs';
import path from 'path';
import { describe, it, expect, vi, afterAll } from 'vitest';
import { sqlite } from '@/db';
import { sanitizeAuditDetails } from '@/lib/phi-sanitizer';
import { generateDoctorKeyPair, getOrCreateDoctorSigningKeys } from '@/lib/doctor-pki';

vi.mock('@/lib/doctor-key-store', () => ({
  readDoctorPrivateKey: () => null,
  writeDoctorPrivateKey: vi.fn(),
}));

const testDoctorId = 998991;

afterAll(() => {
  sqlite.prepare('DELETE FROM doctor_signing_keys WHERE doctor_user_id = ?').run(testDoctorId);
});

describe('Security audit remediation (H1, H3, M1, M2, L2, L3)', () => {
  it('redacts PHI from audit details while preserving security telemetry', () => {
    const leaked = 'Statutory Schedule H1 auto-hook triggered: Tramadol 50mg Tablet (Qty: 6) logged in register #181 for patient Rohan Verma with verified HMAC seal';
    const safe = sanitizeAuditDetails(leaked);
    expect(safe).not.toContain('Rohan Verma');
    expect(safe).toContain('Tramadol 50mg Tablet');
    expect(safe).toContain('HMAC seal');

    const more = 'Self check-in generated OPD Token #12 for Anjali Sharma (9876543210, ABHA 14-2345-6789-0123, a@b.org)';
    const masked = sanitizeAuditDetails(more) || '';
    expect(masked).not.toContain('Anjali Sharma');
    expect(masked).not.toContain('9876543210');
    expect(masked).not.toContain('14-2345-6789-0123');
    expect(masked).not.toContain('a@b.org');

    expect(sanitizeAuditDetails('Failed PIN entry attempt. Remaining attempts: 3'))
      .toBe('Failed PIN entry attempt. Remaining attempts: 3');
    expect(sanitizeAuditDetails('FHIR R4 Condition search: patient=12345 returned=2'))
      .toBe('FHIR R4 Condition search: patient=12345 returned=2');
    expect(sanitizeAuditDetails(null)).toBeNull();

    const auditSrc = fs.readFileSync(path.join(process.cwd(), 'src/lib/audit.ts'), 'utf8');
    expect(auditSrc).toContain('sanitizeAuditDetails(details)');
    expect(auditSrc.match(/details: safeDetails/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it('fails closed when a doctor signing key record exists but the private key is unrecoverable (H3)', () => {
    const pair = generateDoctorKeyPair();
    sqlite.prepare(`
      INSERT INTO doctor_signing_keys
        (doctor_user_id, doctor_reg_no, public_key_pem, encrypted_private_key, key_algorithm, fingerprint_sha256, created_at)
      VALUES (?, 'MCI-H3-TEST', ?, '', 'ECDSA-P256', ?, ?)
    `).run(testDoctorId, pair.publicKeyPem, pair.fingerprintSha256, Date.now());
    const before = sqlite.prepare('SELECT public_key_pem, fingerprint_sha256 FROM doctor_signing_keys WHERE doctor_user_id = ?')
      .get(testDoctorId) as { public_key_pem: string; fingerprint_sha256: string };

    expect(() => getOrCreateDoctorSigningKeys(testDoctorId, 'MCI-H3-TEST')).toThrow('DOCTOR_KEY_STORE_MISMATCH');
    const after = sqlite.prepare('SELECT public_key_pem, fingerprint_sha256 FROM doctor_signing_keys WHERE doctor_user_id = ?')
      .get(testDoctorId) as { public_key_pem: string; fingerprint_sha256: string };
    expect(after).toEqual(before);
  });

  it('enforces least privilege on CCTV mutations, security alerts, expense deletion and peer fingerprint', () => {
    const cctv = fs.readFileSync(path.join(process.cwd(), 'src/app/cctv/actions.ts'), 'utf8');
    for (const fn of ['togglePrivacyMask', 'flagCctvIncident', 'acknowledgeCctvIncident', 'sendPtzCommand']) {
      const idx = cctv.indexOf('export async function ' + fn);
      expect(cctv.slice(idx, idx + 900)).toContain("requirePermission('cctv:manage'");
    }
    const alerts = fs.readFileSync(path.join(process.cwd(), 'src/app/actions/security-alert-actions.ts'), 'utf8');
    expect(alerts.slice(alerts.indexOf('getSecurityAlertsAction'), alerts.indexOf('getSecurityAlertsAction') + 260))
      .toContain("requirePermission('security:view'");
    const daybook = fs.readFileSync(path.join(process.cwd(), 'src/app/actions/daybook-actions.ts'), 'utf8');
    expect(daybook.slice(daybook.indexOf('deleteHospitalExpense'), daybook.indexOf('deleteHospitalExpense') + 420))
      .toContain("role !== 'manager'");
    const heartbeat = fs.readFileSync(path.join(process.cwd(), 'src/app/api/lan-mirror/heartbeat/route.ts'), 'utf8');
    expect(heartbeat).toContain("mTlsResult.clientFingerprint || 'unverified'");
  });
});
