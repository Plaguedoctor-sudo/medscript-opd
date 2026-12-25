import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { sqlite } from '@/db';

type CallerIdentity =
  | 'anonymous'
  | 'receptionist'
  | 'nurse'
  | 'lab_technician'
  | 'pharmacist'
  | 'manager'
  | 'doctor'
  | 'admin_doctor';

const ALL_CALLERS: CallerIdentity[] = [
  'anonymous',
  'receptionist',
  'nurse',
  'lab_technician',
  'pharmacist',
  'manager',
  'doctor',
  'admin_doctor',
];

let storedCookies: Record<string, string> = {};
let mockVerifiedIp = '127.0.0.1';

class RedirectInterrupt extends Error {
  constructor(public target: string) {
    super(`NEXT_REDIRECT:${target}`);
    this.name = 'RedirectInterrupt';
  }
}

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string) => {
    throw new RedirectInterrupt(url);
  }),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn().mockImplementation(async () => ({
    get: vi.fn().mockImplementation((name: string) =>
      storedCookies[name] ? { value: storedCookies[name] } : undefined
    ),
    set: vi.fn().mockImplementation((name: string, value: string) => {
      storedCookies[name] = value;
    }),
    delete: vi.fn().mockImplementation((name: string) => {
      delete storedCookies[name];
    }),
  })),
  headers: vi.fn().mockImplementation(async () => ({
    get: vi.fn().mockImplementation((name: string) => {
      if (name === 'x-medscript-verified-ip') return mockVerifiedIp;
      if (name === 'x-forwarded-proto') return 'https';
      return null;
    }),
  })),
}));

vi.mock('child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('child_process')>();
  return {
    ...actual,
    execFileSync: vi.fn((cmd: string, args?: readonly string[]) => {
      if (cmd === 'sudo' && args?.some((arg) => arg.includes('lock-vault.sh'))) {
        return 'Vault sealed in test mock';
      }
      return actual.execFileSync(cmd, args as string[]);
    }),
  };
});

import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  hashPin,
  type UserRole,
} from '@/lib/auth';
import { deleteDoctorPrivateKey } from '@/lib/doctor-key-store';
import {
  createPrescription,
  updatePrescription,
} from '@/app/prescription/new/actions';
import {
  createIpdAdmission,
  dischargeIpdPatient,
  addIpdRound,
  createClinicalConsentAction,
  addIpdDepositAction,
} from '@/app/ipd/actions';
import {
  createInvoiceAction,
  updateInvoiceStatusAction,
  deleteInvoiceAction,
} from '@/app/billing/actions';
import {
  issueMedicalCertificateAction,
  getCertificateByAnyIdAction,
} from '@/app/actions/certificate-actions';
import {
  saveGrowthRecordAction,
  administerVaccineAction,
} from '@/app/actions/pediatric-actions';
import { deletePatientDocumentAction } from '@/app/actions/document-actions';
import {
  getReportsData,
  createReportWatermark,
} from '@/app/reports/actions';
import { dispatchWhatsAppCloudMessageAction } from '@/app/actions/whatsapp-cloud-actions';
import { createPrescriptionTemplateAction } from '@/app/actions/template-actions';
import {
  liftEmergencyLockdownAction,
  toggleDeceptionModeAction,
  lockLuksVaultAction,
} from '@/app/actions/security-alert-actions';
import {
  updateSecuritySettings,
  setupMfaAction,
} from '@/app/login/actions';
import { updateLabReport, deleteLabReport } from '@/app/labs/actions';
import { inwardPharmacySupplyAction } from '@/app/pharmacy/actions';
import { addOrUpdateHospitalAsset } from '@/app/manager/actions';
import {
  createEcgRecordAction,
  deleteEcgRecordAction,
} from '@/app/diagnostics/actions';

const MATRIX_USERS: Array<{ id: number; loginId: string; name: string; role: UserRole }> = [
  { id: 9801, loginId: 'rbac_receptionist', name: 'RBAC Receptionist', role: 'receptionist' },
  { id: 9802, loginId: 'rbac_nurse', name: 'RBAC Nurse', role: 'nurse' },
  { id: 9803, loginId: 'rbac_lab', name: 'RBAC Lab Tech', role: 'lab_technician' },
  { id: 9804, loginId: 'rbac_pharm', name: 'RBAC Pharmacist', role: 'pharmacist' },
  { id: 9805, loginId: 'rbac_mgr', name: 'RBAC Manager', role: 'manager' },
  { id: 9806, loginId: 'rbac_doc', name: 'RBAC Doctor', role: 'doctor' },
  { id: 9807, loginId: 'rbac_admin', name: 'RBAC Admin', role: 'admin_doctor' },
];

const MASTER_PIN = '2847';

interface ClinicSettingsSnapshot {
  pin_hash: string | null;
  staff_pin_hash: string | null;
  security_enabled: number | null;
  rbac_enabled: number | null;
  mfa_enabled: number | null;
  mfa_secret: string | null;
  mfa_backup_codes: string | null;
  lockdown_active: number | null;
  deception_mode_active: number | null;
  deception_expires_at: number | null;
}

describe('Dynamic Server Action RBAC Matrix (all 8 identities)', () => {
  let settingsSnapshot: ClinicSettingsSnapshot | undefined;
  let patientId = 0;
  let seededPrescriptionId = 0;
  let seededCertNo = '';

  function actAs(identity: CallerIdentity): void {
    storedCookies = {};
    if (identity === 'anonymous') {
      mockVerifiedIp = '192.168.1.77';
      return;
    }
    mockVerifiedIp = '127.0.0.1';
    const user = MATRIX_USERS.find((entry) => entry.role === identity)!;
    storedCookies[SESSION_COOKIE_NAME] = createSessionToken(user.role, user.id, mockVerifiedIp);
  }

  async function expectDenied(fn: () => Promise<unknown>, context: string): Promise<void> {
    let outcome: unknown;
    try {
      outcome = await fn();
    } catch (err) {
      if (err instanceof RedirectInterrupt) {
        expect(err.target, `${context} unexpected redirect`).toMatch(/\/login|unauthorized=/);
        return;
      }
      const message = err instanceof Error ? err.message : String(err);
      expect(
        message,
        `${context} threw unexpected error instead of auth denial`
      ).toMatch(/NEXT_REDIRECT|Unauthorized|Doctor|CMO|required|denied/i);
      return;
    }
    expect(outcome && typeof outcome === 'object', `${context} returned non-object success`).toBe(true);
    const res = outcome as { success?: boolean; error?: string; message?: string };
    expect(res.success, `${context} MUST NOT succeed for unauthorized caller`).toBe(false);
    const detail = `${res.error || ''} ${res.message || ''}`;
    expect(
      detail,
      `${context} denial response lacked authorization message`
    ).toMatch(/NEXT_REDIRECT|Unauthorized|Doctor|CMO|Only|required|denied|allowed/i);
  }

  async function expectAllowed(fn: () => Promise<unknown>, context: string): Promise<unknown> {
    let outcome: unknown;
    try {
      outcome = await fn();
    } catch (err) {
      if (err instanceof RedirectInterrupt) {
        throw new Error(`${context} unexpectedly redirected to ${err.target} for authorized caller`);
      }
      const message = err instanceof Error ? err.message : String(err);
      if (/Unauthorized|access_denied/i.test(message)) {
        throw new Error(`${context} unexpectedly threw auth error: ${message}`);
      }
      return { thrownNonAuthError: message };
    }
    if (outcome && typeof outcome === 'object') {
      const res = outcome as { success?: boolean; error?: string; message?: string };
      if (res.success === false) {
        const detail = `${res.error || ''} ${res.message || ''}`;
        expect(detail, `${context} returned auth rejection to authorized caller`).not.toMatch(
          /NEXT_REDIRECT|Unauthorized|access_denied|Only an attending doctor|Only registered medical|Only attending doctors|Doctor credentials required|Verified Doctor session required/i
        );
      }
    }
    return outcome;
  }

  async function verifyMatrix(
    name: string,
    allowedRoles: CallerIdentity[],
    runForCaller: (caller: CallerIdentity) => Promise<unknown>
  ): Promise<void> {
    for (const caller of ALL_CALLERS) {
      actAs(caller);
      if (allowedRoles.includes(caller)) {
        await expectAllowed(() => runForCaller(caller), `${name} as ${caller}`);
      } else {
        await expectDenied(() => runForCaller(caller), `${name} as ${caller}`);
      }
    }
  }

  beforeAll(() => {
    settingsSnapshot = sqlite
      .prepare(
        `SELECT pin_hash, staff_pin_hash, security_enabled, rbac_enabled,
                mfa_enabled, mfa_secret, mfa_backup_codes,
                lockdown_active, deception_mode_active, deception_expires_at
         FROM clinic_settings WHERE id = 1`
      )
      .get() as ClinicSettingsSnapshot;

    const now = Date.now();
    const passHash = hashPin('MatrixRole@2026!');
    const insertStaff = sqlite.prepare(`
      INSERT OR REPLACE INTO staff_users (
        id, login_id, name, role, reg_number, password_hash, is_active,
        mfa_enabled, mfa_secret, mfa_backup_codes, last_login_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 1, 0, NULL, NULL, ?, ?)
    `);
    for (const user of MATRIX_USERS) {
      insertStaff.run(
        user.id,
        user.loginId,
        user.name,
        user.role,
        user.role === 'doctor' || user.role === 'admin_doctor' ? `MCI-RBAC-${user.id}` : null,
        passHash,
        now,
        now
      );
    }

    const pat = sqlite
      .prepare(
        `INSERT INTO patients (reg_no, name, age, gender, phone, created_at)
         VALUES ('REG-RBAC-9800', 'RBAC Matrix Patient', 34, 'Male', '9000099800', ?)`
      )
      .run(now);
    patientId = Number(pat.lastInsertRowid);

    const rx = sqlite
      .prepare(
        `INSERT INTO prescriptions (patient_id, doctor_id, doctor_name, diagnosis, medications, created_at)
         VALUES (?, 9807, 'RBAC Admin', 'Viral Fever', '[{"name":"Tab. Paracetamol","strength":"500mg","dosage":"1 tab","timing":"SOS","duration":"3 days"}]', ?)`
      )
      .run(patientId, now);
    seededPrescriptionId = Number(rx.lastInsertRowid);

    seededCertNo = `CERT-RBAC-${now}`;
    sqlite
      .prepare(
        `INSERT INTO medical_certificates (certificate_no, patient_id, doctor_id, doctor_name, doctor_reg_no, type, diagnosis, issued_at)
         VALUES (?, ?, 9807, 'RBAC Admin', 'MCI-RBAC-9807', 'FITNESS', 'Fit for duty', ?)`
      )
      .run(seededCertNo, patientId, now);
  });

  beforeEach(() => {
    storedCookies = {};
    mockVerifiedIp = '127.0.0.1';
    sqlite
      .prepare(
        `UPDATE clinic_settings
         SET pin_hash = ?, security_enabled = 1, rbac_enabled = 1,
             mfa_enabled = 0, mfa_secret = NULL, mfa_backup_codes = NULL,
             lockdown_active = 0, deception_mode_active = 0, deception_expires_at = NULL
         WHERE id = 1`
      )
      .run(hashPin(MASTER_PIN));
    sqlite
      .prepare("DELETE FROM rate_limits WHERE key LIKE '127.0.0.1%' OR key LIKE 'mfa-%' OR key IN ('pin:master', 'elevate:admin')")
      .run();
    sqlite.prepare('DELETE FROM mfa_enrollments').run();
  });

  afterAll(() => {
    if (settingsSnapshot) {
      sqlite
        .prepare(
          `UPDATE clinic_settings
           SET pin_hash = ?, staff_pin_hash = ?, security_enabled = ?, rbac_enabled = ?,
               mfa_enabled = ?, mfa_secret = ?, mfa_backup_codes = ?,
               lockdown_active = ?, deception_mode_active = ?, deception_expires_at = ?
           WHERE id = 1`
        )
        .run(
          settingsSnapshot.pin_hash,
          settingsSnapshot.staff_pin_hash,
          settingsSnapshot.security_enabled,
          settingsSnapshot.rbac_enabled,
          settingsSnapshot.mfa_enabled,
          settingsSnapshot.mfa_secret,
          settingsSnapshot.mfa_backup_codes,
          settingsSnapshot.lockdown_active,
          settingsSnapshot.deception_mode_active,
          settingsSnapshot.deception_expires_at
        );
    }

    sqlite.prepare('DELETE FROM clinical_consents WHERE patient_id = ?').run(patientId);
    sqlite.prepare('DELETE FROM ipd_deposits WHERE patient_id = ?').run(patientId);
    sqlite.prepare('DELETE FROM ipd_rounds WHERE admission_id IN (SELECT id FROM ipd_admissions WHERE patient_id = ?)').run(patientId);
    sqlite.prepare('DELETE FROM ipd_discharges WHERE patient_id = ?').run(patientId);
    sqlite.prepare('DELETE FROM ipd_admissions WHERE patient_id = ?').run(patientId);
    sqlite.prepare('DELETE FROM pediatric_growth_records WHERE patient_id = ?').run(patientId);
    sqlite.prepare('DELETE FROM patient_immunizations WHERE patient_id = ?').run(patientId);
    sqlite.prepare('DELETE FROM patient_documents WHERE patient_id = ?').run(patientId);
    sqlite.prepare('DELETE FROM ecg_records WHERE patient_id = ?').run(patientId);
    sqlite.prepare('DELETE FROM invoices WHERE patient_id = ?').run(patientId);
    sqlite.prepare('DELETE FROM lab_reports WHERE patient_id = ?').run(patientId);
    sqlite.prepare('DELETE FROM medical_certificates WHERE patient_id = ?').run(patientId);
    sqlite.prepare('DELETE FROM prescriptions WHERE patient_id = ?').run(patientId);
    sqlite.prepare("DELETE FROM prescription_templates WHERE name LIKE 'RBAC Matrix Template%'").run();
    sqlite.prepare("DELETE FROM pharmacy_transactions WHERE inventory_id IN (SELECT id FROM pharmacy_inventory WHERE medicine_name LIKE 'RBAC Supply%')").run();
    sqlite.prepare("DELETE FROM pharmacy_inventory WHERE medicine_name LIKE 'RBAC Supply%'").run();
    sqlite.prepare("DELETE FROM hospital_assets WHERE name LIKE 'RBAC Asset%'").run();
    const spineEncounters = sqlite.prepare('SELECT id FROM encounters WHERE patient_id = ?').all(patientId) as Array<{ id: number }>;
    for (const enc of spineEncounters) {
      sqlite.prepare('DELETE FROM observations WHERE encounter_id = ?').run(enc.id);
      sqlite.prepare('DELETE FROM encounters WHERE id = ?').run(enc.id);
    }
    sqlite.prepare('DELETE FROM patients WHERE id = ?').run(patientId);
    sqlite.prepare('DELETE FROM doctor_signing_keys WHERE doctor_user_id IN (9806, 9807)').run();
    deleteDoctorPrivateKey(9806);
    deleteDoctorPrivateKey(9807);
    sqlite.prepare('DELETE FROM staff_users WHERE id BETWEEN 9801 AND 9807').run();
    sqlite.prepare('DELETE FROM mfa_enrollments').run();
  });

  it('enforces clinical prescription create & update exclusively to doctors', async () => {
    await verifyMatrix('createPrescription', ['doctor', 'admin_doctor'], async () =>
      createPrescription({
        patientId,
        patientName: 'RBAC Matrix Patient',
        patientAge: 34,
        patientGender: 'Male',
        diagnosis: 'Acute Pharyngitis',
        medications: [
          {
            name: 'Tab. Paracetamol',
            strength: '500mg',
            dosage: '1 tab',
            timing: 'BD',
            duration: '3 days',
          },
        ],
      })
    );

    await verifyMatrix('updatePrescription', ['doctor', 'admin_doctor'], async () =>
      updatePrescription(seededPrescriptionId, {
        patientId,
        patientName: 'RBAC Matrix Patient',
        patientAge: 34,
        patientGender: 'Male',
        diagnosis: 'Updated Diagnosis',
        medications: [
          {
            name: 'Tab. Paracetamol',
            strength: '650mg',
            dosage: '1 tab',
            timing: 'SOS',
            duration: '2 days',
          },
        ],
      })
    );
  });

  it('enforces IPD admission, discharge, rounds, consent, and deposit authority across all 8 roles', async () => {
    const admRes = sqlite
      .prepare(
        `INSERT INTO ipd_admissions (admission_no, patient_id, admission_date, status, ward, bed_no, attending_doctor, created_at)
         VALUES (?, ?, ?, 'ADMITTED', 'Ward-A', 'A-1', 'RBAC Admin', ?)`
      )
      .run(`IPD-RBAC-${Date.now()}`, patientId, Date.now(), Date.now());
    const admissionId = Number(admRes.lastInsertRowid);

    await verifyMatrix('createIpdAdmission', ['doctor', 'admin_doctor'], async (caller) => {
      // Ensure non-admitted check returns validation (not auth denial) for allowed callers
      sqlite.prepare("UPDATE ipd_admissions SET status = 'DISCHARGED' WHERE patient_id = ?").run(patientId);
      const res = await createIpdAdmission({
        patientId,
        ward: 'General',
        bedNo: `B-${caller}`,
        attendingDoctor: 'RBAC Doctor',
      });
      return res;
    });

    await verifyMatrix('dischargeIpdPatient', ['doctor', 'admin_doctor'], async () =>
      dischargeIpdPatient(admissionId, {
        dischargeCondition: 'Stable',
        dischargeSummary: 'RBAC discharge test',
      })
    );

    await verifyMatrix('addIpdRound', ['nurse', 'doctor', 'admin_doctor'], async (caller) =>
      addIpdRound(admissionId, {
        notes: `RBAC round by ${caller}`,
        role: caller === 'nurse' ? 'NURSE' : 'DOCTOR',
      })
    );

    await verifyMatrix('createClinicalConsentAction', ['nurse', 'doctor', 'admin_doctor'], async (caller) =>
      createClinicalConsentAction({
        patientId,
        admissionId,
        consentType: 'GENERAL_ADMISSION',
        title: `RBAC Consent ${caller}`,
        content: 'Informed consent text',
        signedByName: 'Patient Family',
        relationship: 'Self',
      })
    );

    await verifyMatrix('addIpdDepositAction(ADVANCE)', ['receptionist', 'doctor', 'admin_doctor'], async (caller) =>
      addIpdDepositAction({
        admissionId,
        patientId,
        amount: 500,
        paymentMethod: 'Cash',
        type: 'ADVANCE',
        notes: `RBAC deposit by ${caller}`,
      })
    );

    await verifyMatrix('addIpdDepositAction(REFUND)', ['doctor', 'admin_doctor'], async (caller) =>
      addIpdDepositAction({
        admissionId,
        patientId,
        amount: 100,
        paymentMethod: 'Cash',
        type: 'REFUND',
        notes: `RBAC refund by ${caller}`,
      })
    );
  });

  it('enforces billing create, status update, refund, and CMO-only delete across all 8 roles', async () => {
    const invRes = sqlite
      .prepare(
        `INSERT INTO invoices (invoice_no, patient_id, items, subtotal, total_amount, payment_method, payment_status, created_at)
         VALUES (?, ?, '[]', 200, 200, 'Cash', 'PENDING', ?)`
      )
      .run(`INV-RBAC-${Date.now()}`, patientId, Date.now());
    const seededInvoiceId = Number(invRes.lastInsertRowid);

    await verifyMatrix('createInvoiceAction', ['receptionist', 'doctor', 'admin_doctor'], async (caller) =>
      createInvoiceAction({
        patientId,
        items: [{ id: '1', description: `Consult (${caller})`, category: 'Consultation', quantity: 1, unitPrice: 300, total: 300 }],
        paymentMethod: 'Cash',
        paymentStatus: 'PAID',
      })
    );

    await verifyMatrix('updateInvoiceStatusAction(PAID)', ['receptionist', 'doctor', 'admin_doctor'], async () =>
      updateInvoiceStatusAction(seededInvoiceId, 'PAID', 'Cash')
    );

    await verifyMatrix('updateInvoiceStatusAction(REFUNDED)', ['doctor', 'admin_doctor'], async () =>
      updateInvoiceStatusAction(seededInvoiceId, 'REFUNDED', 'Cash')
    );

    await verifyMatrix('deleteInvoiceAction', ['admin_doctor'], async () =>
      deleteInvoiceAction(seededInvoiceId)
    );
  });

  it('enforces certificates, pediatric records, documents, reports, templates, and WhatsApp across all 8 roles', async () => {
    const now = Date.now();
    const imm = sqlite
      .prepare(
        `INSERT INTO patient_immunizations (patient_id, vaccine_name, vaccine_code, dose_number, due_age_months, scheduled_date, status, created_at)
         VALUES (?, 'BCG', 'BCG-0', 1, 0, ?, 'PENDING', ?)`
      )
      .run(patientId, now, now);
    const immunizationId = Number(imm.lastInsertRowid);

    const doc = sqlite
      .prepare(
        `INSERT INTO patient_documents (patient_id, title, document_type, file_name, mime_type, file_data, uploaded_at)
         VALUES (?, 'RBAC Doc', 'OTHER', 'rbac.pdf', 'application/pdf', 'data:application/pdf;base64,AAAA', ?)`
      )
      .run(patientId, Date.now());
    const docId = Number(doc.lastInsertRowid);

    await verifyMatrix('issueMedicalCertificateAction', ['doctor', 'admin_doctor'], async () =>
      issueMedicalCertificateAction({
        patientId,
        type: 'FITNESS',
        diagnosis: 'Medically fit',
      })
    );

    await verifyMatrix(
      'getCertificateByAnyIdAction',
      ['receptionist', 'nurse', 'lab_technician', 'pharmacist', 'doctor', 'admin_doctor'],
      async () => getCertificateByAnyIdAction(seededCertNo)
    );

    await verifyMatrix('saveGrowthRecordAction', ['nurse', 'doctor', 'admin_doctor'], async (caller) =>
      saveGrowthRecordAction({
        patientId,
        gender: 'Male',
        ageMonths: 24,
        weightKg: 12.2,
        heightCm: 86,
        doctorName: `RBAC (${caller})`,
      })
    );

    await verifyMatrix('administerVaccineAction', ['nurse', 'doctor', 'admin_doctor'], async (caller) =>
      administerVaccineAction({
        immunizationId,
        patientId,
        batchNumber: 'BATCH-RBAC',
        administeredBy: `RBAC (${caller})`,
      })
    );

    await verifyMatrix('deletePatientDocumentAction', ['doctor', 'admin_doctor'], async () =>
      deletePatientDocumentAction(docId, patientId)
    );

    await verifyMatrix('getReportsData', ['doctor', 'admin_doctor'], async () =>
      getReportsData({ range: 'month' })
    );

    await verifyMatrix('createReportWatermark', ['doctor', 'admin_doctor'], async (caller) =>
      createReportWatermark(`CASE-${caller}`, caller, '127.0.0.1')
    );

    await verifyMatrix('dispatchWhatsAppCloudMessageAction(custom)', ['doctor', 'admin_doctor'], async () =>
      dispatchWhatsAppCloudMessageAction({
        phone: '9876543210',
        message: 'RBAC clinical follow-up note',
      })
    );

    await verifyMatrix('createPrescriptionTemplateAction', ['doctor', 'admin_doctor'], async (caller) =>
      createPrescriptionTemplateAction({
        name: `RBAC Matrix Template ${caller}`,
        medications: [{ name: 'Tab. Zinc', strength: '20mg', dosage: '1 tab', timing: 'OD', duration: '14 days' }],
      })
    );
  });

  it('enforces specialized lab, pharmacy, manager, diagnostics, and security actions across all 8 roles', async () => {
    const lab = sqlite
      .prepare(
        `INSERT INTO lab_reports (report_no, patient_id, test_name, category, sample_type, results, status, created_at)
         VALUES (?, ?, 'CBC', 'Hematology', 'Blood', '[]', 'PENDING', ?)`
      )
      .run(`LAB-RBAC-${Date.now()}`, patientId, Date.now());
    const labId = Number(lab.lastInsertRowid);

    const ecg = sqlite
      .prepare(
        `INSERT INTO ecg_records (record_no, patient_id, test_date, clinical_indication, heart_rate, rhythm, interpretation, reporting_doctor, digital_seal, status, created_at)
         VALUES (?, ?, ?, 'Routine Check', 74, 'Sinus', 'Normal ECG', 'RBAC Admin', 'seal', 'VERIFIED', ?)`
      )
      .run(`ECG-RBAC-${Date.now()}`, patientId, Date.now(), Date.now());
    const ecgId = Number(ecg.lastInsertRowid);

    await verifyMatrix('updateLabReport', ['lab_technician', 'admin_doctor'], async (caller) =>
      updateLabReport(labId, { interpretation: `Reviewed by ${caller}`, status: 'SAMPLE_COLLECTED' })
    );

    await verifyMatrix('deleteLabReport', ['admin_doctor'], async () =>
      deleteLabReport(labId)
    );

    await verifyMatrix(
      'inwardPharmacySupplyAction',
      ['pharmacist', 'manager', 'doctor', 'admin_doctor'],
      async (caller) =>
        inwardPharmacySupplyAction({
          medicineName: `RBAC Supply ${caller}`,
          category: 'Tablet',
          batchNo: `BATCH-${caller}`,
          expiryDate: '2028-12-31',
          quantityInStock: 10,
          purchaseCost: 5,
          mrp: 10,
          sellingPrice: 9,
          scheduleType: 'OTC',
        })
    );

    await verifyMatrix('addOrUpdateHospitalAsset', ['manager', 'admin_doctor'], async (caller) =>
      addOrUpdateHospitalAsset({
        name: `RBAC Asset ${caller}`,
        category: 'GENERAL_CONSUMABLE',
        quantityInStock: 5,
        unit: 'box',
        minThreshold: 1,
        purchaseCost: 100,
      })
    );

    await verifyMatrix('createEcgRecordAction', ['lab_technician', 'doctor', 'admin_doctor'], async (caller) =>
      createEcgRecordAction({
        patientId,
        clinicalIndication: `Routine ${caller}`,
        heartRate: 72,
        rhythm: 'Normal Sinus Rhythm',
        interpretation: 'No acute ST-T changes',
      })
    );

    await verifyMatrix('deleteEcgRecordAction', ['doctor', 'admin_doctor'], async () =>
      deleteEcgRecordAction(ecgId)
    );

    await verifyMatrix('liftEmergencyLockdownAction', ['doctor', 'admin_doctor'], async () =>
      liftEmergencyLockdownAction(MASTER_PIN)
    );

    await verifyMatrix('toggleDeceptionModeAction', ['doctor', 'admin_doctor'], async () =>
      toggleDeceptionModeAction(false)
    );

    await verifyMatrix('updateSecuritySettings', ['doctor', 'admin_doctor'], async () =>
      updateSecuritySettings(true, MASTER_PIN, MASTER_PIN, 15)
    );

    await verifyMatrix('setupMfaAction', ['doctor', 'admin_doctor'], async () =>
      setupMfaAction()
    );

    await verifyMatrix('lockLuksVaultAction', ['doctor', 'admin_doctor'], async () =>
      lockLuksVaultAction()
    );
  }, 30000);
});
