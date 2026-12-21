import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import crypto from 'crypto';
import { sqlite } from '@/db';
import { getSessionSecret } from '@/lib/auth';
import { getClinicalSealKey } from '@/lib/key-domains';
import { verifyCertificateDigitalSealAction } from '@/app/actions/certificate-actions';

describe('Legal Medical Certificates & Tamper-Evident Digital Seals', () => {
  const TEST_CERT_NO = 'MED-CERT-TEST-999';
  const TEST_DOC_REG = 'MCI-123456';
  const TEST_DIAGNOSIS = 'Acute Viral Upper Respiratory Tract Infection';
  const TEST_TYPE = 'MEDICAL_LEAVE';
  const TEST_ISSUED_AT = Date.now();
  let testPatientId: number;

  beforeEach(() => {
    sqlite.prepare('DELETE FROM medical_certificates WHERE certificate_no = ?').run(TEST_CERT_NO);
    sqlite.prepare("DELETE FROM patients WHERE phone = '9999999999'").run();
    const info = sqlite.prepare(`
      INSERT INTO patients (name, age, gender, phone, created_at)
      VALUES ('Test Cert Patient', 35, 'Male', '9999999999', ?)
    `).run(Date.now());
    testPatientId = Number(info.lastInsertRowid);
  });

  afterEach(() => {
    sqlite.prepare('DELETE FROM medical_certificates WHERE certificate_no = ?').run(TEST_CERT_NO);
    sqlite.prepare("DELETE FROM patients WHERE phone = '9999999999'").run();
  });

  it('generates and validates an authentic HMAC-SHA256 digital seal and rejects session-key forgery', async () => {
    const sealData = `${TEST_CERT_NO}:${testPatientId}:${TEST_TYPE}:${TEST_DOC_REG}:${TEST_DIAGNOSIS}:${TEST_ISSUED_AT}`;
    const digitalSeal = crypto
      .createHmac('sha256', getClinicalSealKey())
      .update(sealData)
      .digest('hex');

    sqlite.prepare(`
      INSERT INTO medical_certificates (
        certificate_no, patient_id, type, doctor_name, doctor_reg_no,
        diagnosis, issued_at, digital_seal_hash
      ) VALUES (?, ?, ?, 'Dr. Test Officer', ?, ?, ?, ?)
    `).run(
      TEST_CERT_NO,
      testPatientId,
      TEST_TYPE,
      TEST_DOC_REG,
      TEST_DIAGNOSIS,
      TEST_ISSUED_AT,
      digitalSeal
    );

    const verification = await verifyCertificateDigitalSealAction(TEST_CERT_NO);
    expect(verification.success).toBe(true);
    expect(verification.isValid).toBe(true);

    // Key-separation check: a seal signed with raw SESSION_SECRET must fail verification
    const forgedWithSessionSecret = crypto
      .createHmac('sha256', getSessionSecret())
      .update(sealData)
      .digest('hex');
    sqlite
      .prepare('UPDATE medical_certificates SET digital_seal_hash = ? WHERE certificate_no = ?')
      .run(forgedWithSessionSecret, TEST_CERT_NO);
    const keyConfusionVerification = await verifyCertificateDigitalSealAction(TEST_CERT_NO);
    expect(keyConfusionVerification.success).toBe(true);
    expect(keyConfusionVerification.isValid).toBe(false);
  });

  it('detects tampering when certificate diagnosis or parameters are modified', async () => {
    const sealData = `${TEST_CERT_NO}:${testPatientId}:${TEST_TYPE}:${TEST_DOC_REG}:${TEST_DIAGNOSIS}:${TEST_ISSUED_AT}`;
    const digitalSeal = crypto
      .createHmac('sha256', getClinicalSealKey())
      .update(sealData)
      .digest('hex');

    // Insert record with altered diagnosis but original seal hash
    sqlite.prepare(`
      INSERT INTO medical_certificates (
        certificate_no, patient_id, type, doctor_name, doctor_reg_no,
        diagnosis, issued_at, digital_seal_hash
      ) VALUES (?, ?, ?, 'Dr. Test Officer', ?, ?, ?, ?)
    `).run(
      TEST_CERT_NO,
      testPatientId,
      TEST_TYPE,
      TEST_DOC_REG,
      'Altered Diagnosis: Chronic Severe Heart Failure', // Tampered!
      TEST_ISSUED_AT,
      digitalSeal
    );

    const verification = await verifyCertificateDigitalSealAction(TEST_CERT_NO);
    expect(verification.success).toBe(true);
    expect(verification.isValid).toBe(false);
  });

  it('fails verification for certificates missing digital seal', async () => {
    sqlite.prepare(`
      INSERT INTO medical_certificates (
        certificate_no, patient_id, type, doctor_name, doctor_reg_no,
        diagnosis, issued_at, digital_seal_hash
      ) VALUES (?, ?, ?, 'Dr. Test Officer', ?, ?, ?, NULL)
    `).run(
      TEST_CERT_NO,
      testPatientId,
      TEST_TYPE,
      TEST_DOC_REG,
      TEST_DIAGNOSIS,
      TEST_ISSUED_AT
    );

    const verification = await verifyCertificateDigitalSealAction(TEST_CERT_NO);
    expect(verification.success).toBe(true);
    expect(verification.isValid).toBe(false);
  });

  it('returns appropriate error when certificate does not exist', async () => {
    const verification = await verifyCertificateDigitalSealAction('NON-EXISTENT-CERT');
    expect(verification.success).toBe(false);
    expect(verification.error).toContain('not found');
  });
});
