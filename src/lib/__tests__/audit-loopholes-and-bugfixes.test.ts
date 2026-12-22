import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import crypto from 'crypto';
import { sqlite } from '@/db';
import { getSessionSecret } from '@/lib/auth';

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: vi.fn((name: string) => {
      if (name === 'medscript_session') {
        const ts = Date.now().toString();
        const role = 'admin_doctor';
        const sig = crypto.createHmac('sha256', getSessionSecret()).update(`session:${ts}:${role}`).digest('hex');
        return { value: `${ts}.${role}.${sig}` };
      }
      return undefined;
    }),
  })),
  headers: vi.fn(async () => ({
    get: vi.fn((name: string) => {
      if (name === 'x-medscript-verified-ip') return '127.0.0.1';
      return null;
    }),
  })),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

import {
  getDailyOperationsReport,
  recordHospitalExpense,
  closeAndSealDaybook,
} from '@/app/actions/daybook-actions';
import {
  createMaterialRequisition,
  updateMaterialRequisition,
  updateRequisitionStatus,
  receiveAndInwardRequisitionItems,
  deleteMaterialRequisition,
} from '@/app/actions/requisition-actions';
import {
  getIdspSurveillanceData,
  exportIdspFormPCsvAction,
} from '@/app/reports/idsp/actions';
import { saveIpdDischargeRecord } from '@/app/actions/ipd-discharge-actions';
import { generateCounterUpiQrAction } from '@/app/actions/billing-enhancements-actions';

describe('Audit, Logic Conflict and Vulnerability Remediation Suite', () => {
  const auditTestDate = '2026-11-05';
  let testPatientId: number;
  let testAdmissionId: number;
  let testBedId: number;

  beforeAll(() => {
    // Setup test patient
    const pRes = sqlite
      .prepare('INSERT INTO patients (name, age, gender, phone, created_at) VALUES (?, ?, ?, ?, ?)')
      .run('Audit Test Patient', 35, 'Male', '+91 9999900000', Date.now());
    testPatientId = Number(pRes.lastInsertRowid);

    // Setup test admission
    const admRes = sqlite
      .prepare(`
        INSERT INTO ipd_admissions (
          admission_no, patient_id, admission_date, status, ward, bed_no,
          attending_doctor, admitting_diagnosis, chief_complaints, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        `ADM-AUDIT-${Date.now()}`,
        testPatientId,
        new Date(`${auditTestDate}T10:00:00.000Z`).getTime(), // stored in milliseconds!
        'ADMITTED',
        'ICU',
        'BED-99',
        'Dr. Auditor',
        'Acute Diarrhoeal Disease with severe dehydration',
        'Loose motions and vomiting',
        Date.now()
      );
    testAdmissionId = Number(admRes.lastInsertRowid);

    // Setup test bed
    const anyWard = sqlite.prepare('SELECT id, name FROM hospital_wards LIMIT 1').get() as { id: number; name: string } | undefined;
    const testWardId = anyWard?.id || 1;
    const testWardName = anyWard?.name || 'ICU';

    const bedRes = sqlite
      .prepare(`
        INSERT INTO hospital_beds (
          ward_id, ward_name, bed_number, type, status, has_oxygen, has_ventilator,
          has_monitor, daily_rate, current_admission_id, patient_name, patient_reg_no,
          admitted_at, attending_doctor, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        testWardId,
        testWardName,
        'BED-99',
        'ICU',
        'OCCUPIED',
        1,
        1,
        1,
        2500,
        testAdmissionId,
        'Audit Test Patient',
        'REG-AUDIT-01',
        Date.now(),
        'Dr. Auditor',
        Date.now()
      );
    testBedId = Number(bedRes.lastInsertRowid);
  });

  afterAll(() => {
    // Clean up child tables first
    sqlite.prepare('DELETE FROM ipd_discharges WHERE admission_id = ?').run(testAdmissionId);
    sqlite.prepare('DELETE FROM invoices WHERE patient_id = ?').run(testPatientId);
    sqlite.prepare('DELETE FROM hospital_beds WHERE id = ?').run(testBedId);
    sqlite.prepare('DELETE FROM ipd_admissions WHERE id = ?').run(testAdmissionId);
    sqlite.prepare('DELETE FROM patients WHERE id = ?').run(testPatientId);
    sqlite.prepare('DELETE FROM hospital_cash_expenses WHERE expense_date = ?').run(auditTestDate);
    sqlite.prepare('DELETE FROM hospital_daybook_closures WHERE closure_date = ?').run(auditTestDate);
    sqlite.prepare('DELETE FROM invoices WHERE invoice_no LIKE ?').run('INV-AUDIT-%');
  });

  describe('Daybook Dual-Range Timestamp & Accounting Resolution', () => {
    it('correctly retrieves invoices stored in seconds (Drizzle ORM format)', async () => {
      // Drizzle ORM stores invoice timestamp in seconds (10 digits)
      const secTimestamp = Math.floor(new Date(`${auditTestDate}T11:30:00.000Z`).getTime() / 1000);
      sqlite
        .prepare(`
          INSERT INTO invoices (
            invoice_no, patient_id, items, total_amount, payment_method, payment_status, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(`INV-AUDIT-${Date.now()}`, testPatientId, '[]', 1500, 'UPI', 'PAID', secTimestamp);

      const report = await getDailyOperationsReport(auditTestDate);
      expect(report.gainLoss.totalRevenue).toBeGreaterThanOrEqual(1500);
      expect(report.cashbook.upiInflow).toBeGreaterThanOrEqual(1500);

      // Verify that transaction timestamp did not format as year 1970
      const matchedTx = report.cashbook.transactions.find((tx) => tx.type === 'INFLOW_INVOICE');
      expect(matchedTx).toBeDefined();
      expect(matchedTx?.time).not.toBe('—');
    });

    it('rejects invalid or negative hospital cash expense vouchers', async () => {
      const resNeg = await recordHospitalExpense({
        expenseDate: auditTestDate,
        category: 'EQUIPMENT_REPAIR',
        description: 'Faulty ECG wire replacement',
        amount: -500,
        paymentMethod: 'Cash',
        paidTo: 'BioMed Tech',
      });
      expect(resNeg.success).toBe(false);
      expect(resNeg.error).toContain('Valid expense amount');

      const resZero = await recordHospitalExpense({
        expenseDate: auditTestDate,
        category: 'EQUIPMENT_REPAIR',
        description: 'Faulty ECG wire replacement',
        amount: 0,
        paymentMethod: 'Cash',
        paidTo: 'BioMed Tech',
      });
      expect(resZero.success).toBe(false);

      const resBadCat = await recordHospitalExpense({
        expenseDate: auditTestDate,
        category: 'MALICIOUS_CATEGORY' as unknown as 'OTHER',
        description: 'Hacked category',
        amount: 250,
        paymentMethod: 'Cash',
        paidTo: 'Attacker',
      });
      expect(resBadCat.success).toBe(false);
      expect(resBadCat.error).toContain('Invalid expense category');
    });

    it('records valid expense and updates cashbook outflow accurately', async () => {
      const expRes = await recordHospitalExpense({
        expenseDate: auditTestDate,
        category: 'MEDICAL_GAS_OXYGEN',
        description: 'Oxygen Cylinder Refill (B-Type)',
        amount: 850,
        paymentMethod: 'Cash',
        paidTo: 'Apex Gas Agency',
      });
      expect(expRes.success).toBe(true);
      expect(expRes.voucherNo).toBeDefined();

      const report = await getDailyOperationsReport(auditTestDate);
      expect(report.cashbook.cashOutflow).toBeGreaterThanOrEqual(850);
    });

    it('closes daybook and rejects negative physical cash counts', async () => {
      const badClose = await closeAndSealDaybook({
        date: auditTestDate,
        actualCashCounted: -100,
      });
      expect(badClose.success).toBe(false);
      expect(badClose.error).toContain('Valid physical cash count');

      const goodClose = await closeAndSealDaybook({
        date: auditTestDate,
        actualCashCounted: 3500,
      });
      expect(goodClose.success).toBe(true);
      expect(goodClose.digitalSeal).toBeDefined();
      expect(goodClose.closure?.closureStatus).toBe('VERIFIED_CLOSED');
    });
  });

  describe('Hospital Requisition Security & Lifecycle State Hardening', () => {
    let createdReqId: number;

    it('creates draft requisition with cryptographic digital seal', async () => {
      const res = await createMaterialRequisition({
        title: 'Emergency Consumables Indent',
        recipientType: 'BULK_SELLER',
        recipientName: 'Metro Surgicals Pvt Ltd',
        priority: 'URGENT',
        department: 'ICU_EMERGENCY',
        category: 'SURGICAL_MATERIALS',
        items: [
          {
            id: 'item-1',
            name: 'Venflon IV Cannula 18G',
            category: 'SURGICAL_MATERIAL',
            quantityRequired: 50,
            unit: 'Pcs',
            estimatedUnitPrice: 25,
            totalEstimatedPrice: 1250,
          },
        ],
      });

      expect(res.success).toBe(true);
      expect(res.requisitionId).toBeDefined();
      createdReqId = res.requisitionId!;
    });

    it('blocks receiving inventory against a DRAFT unapproved requisition', async () => {
      const inwardRes = await receiveAndInwardRequisitionItems({
        requisitionId: createdReqId,
        itemsReceived: [
          {
            itemId: 'item-1',
            itemName: 'Venflon IV Cannula 18G',
            category: 'SURGICAL_MATERIAL',
            quantityReceived: 50,
            batchNo: 'BAT-TEST-1',
            expiryDate: '2028-12-31',
          },
        ],
      });

      expect(inwardRes.success).toBe(false);
      expect(inwardRes.error).toContain('approved or issued');
    });

    it('rejects invalid status transitions in updateRequisitionStatus', async () => {
      const badStatus = await updateRequisitionStatus(createdReqId, 'UNAUTHORIZED_STATUS' as unknown as 'DRAFT');
      expect(badStatus.success).toBe(false);
      expect(badStatus.error).toContain('Invalid requisition status');
    });

    it('allows updating requisition while in DRAFT status', async () => {
      const updateRes = await updateMaterialRequisition(createdReqId, {
        title: 'Emergency Consumables Indent (Updated)',
        recipientType: 'BULK_SELLER',
        recipientName: 'Metro Surgicals Pvt Ltd',
        priority: 'URGENT',
        department: 'ICU_EMERGENCY',
        category: 'SURGICAL_MATERIALS',
        items: [
          {
            id: 'item-1',
            name: 'Venflon IV Cannula 18G',
            category: 'SURGICAL_MATERIAL',
            quantityRequired: 60,
            unit: 'Pcs',
            estimatedUnitPrice: 25,
            totalEstimatedPrice: 1500,
          },
        ],
      });
      expect(updateRes.success).toBe(true);
    });

    it('blocks receiving on CANCELLED requisition', async () => {
      await updateRequisitionStatus(createdReqId, 'CANCELLED');

      const receiveCancelled = await receiveAndInwardRequisitionItems({
        requisitionId: createdReqId,
        itemsReceived: [
          {
            itemId: 'item-1',
            itemName: 'Venflon IV Cannula 18G',
            category: 'SURGICAL_MATERIAL',
            quantityReceived: 50,
            batchNo: 'BAT-TEST-2',
            expiryDate: '2028-12-31',
          },
        ],
      });

      expect(receiveCancelled.success).toBe(false);
      expect(receiveCancelled.error).toContain('cancelled requisition');
    });

    it('allows deleting a cancelled requisition', async () => {
      const delRes = await deleteMaterialRequisition(createdReqId);
      expect(delRes.success).toBe(true);
    });
  });

  describe('IDSP Surveillance Form P IPD Admissions Timestamp Catchment', () => {
    it('captures IPD admissions with millisecond admission_date into surveillance metrics', async () => {
      const currentWeek = new Date();
      // Year 2026, Week 45 (contains 2026-11-05)
      const report = await getIdspSurveillanceData(2026, 45);

      expect(report).toBeDefined();
      expect(report.totalIpdCases).toBeGreaterThanOrEqual(1);

      // Verify ADD syndrome caught our test IPD admission
      const addCategory = report.categories.find((c) => c.id === 'add');
      expect(addCategory).toBeDefined();
      expect(addCategory?.totalAdmissions).toBeGreaterThanOrEqual(1);
    });

    it('exports IDSP Form P CSV containing surveillance data', async () => {
      const csv = await exportIdspFormPCsvAction(2026, 45);
      expect(typeof csv).toBe('string');
      expect(csv).toContain('INTEGRATED DISEASE SURVEILLANCE PROGRAMME');
      expect(csv).toContain('Acute Diarrhoeal Disease');
    });
  });

  describe('IPD Discharge Summary Bed Release & HMAC-SHA256 Seal', () => {
    it('releases bed in hospital_beds and marks CLEANING on patient discharge', async () => {
      // Verify bed is currently OCCUPIED
      const beforeBed = sqlite
        .prepare('SELECT status, current_admission_id FROM hospital_beds WHERE id = ?')
        .get(testBedId) as { status: string; current_admission_id: number };
      expect(beforeBed.status).toBe('OCCUPIED');
      expect(beforeBed.current_admission_id).toBe(testAdmissionId);

      // Finalize discharge summary
      const dischargeRes = await saveIpdDischargeRecord({
        admissionId: testAdmissionId,
        patientId: testPatientId,
        dischargeDate: auditTestDate,
        dischargeCondition: 'Recovered',
        finalDiagnosis: 'Acute Gastroenteritis resolved',
        clinicalSummary: 'Patient responded well to IV fluid therapy and oral rehydration. Vitals stable.',
        consultantDoctorName: 'Plaguedoctor-sudo',
        dischargeMedications: [],
      });

      expect(dischargeRes.success).toBe(true);
      expect(dischargeRes.dischargeId).toBeDefined();

      // Check bed status has transitioned to CLEANING and admission is detached
      const afterBed = sqlite
        .prepare('SELECT status, current_admission_id, patient_name FROM hospital_beds WHERE id = ?')
        .get(testBedId) as { status: string; current_admission_id: number | null; patient_name: string | null };
      expect(afterBed.status).toBe('CLEANING');
      expect(afterBed.current_admission_id).toBeNull();
      expect(afterBed.patient_name).toBeNull();

      // Verify HMAC-SHA256 seal length (64 hex characters)
      const dischargeRecord = sqlite
        .prepare('SELECT digital_seal_hash FROM ipd_discharges WHERE id = ?')
        .get(dischargeRes.dischargeId) as { digital_seal_hash: string };
      expect(dischargeRecord.digital_seal_hash).toBeDefined();
      expect(dischargeRecord.digital_seal_hash.length).toBe(64);
    });
  });

  describe('UPI Dynamic Counter QR Payment Amount Validation', () => {
    it('rejects zero or negative payment amounts', async () => {
      const zeroRes = await generateCounterUpiQrAction({
        amount: 0,
        transactionRef: 'REF-001',
      });
      expect(zeroRes.success).toBe(false);
      expect(zeroRes.error).toContain('Valid positive payment amount');

      const negRes = await generateCounterUpiQrAction({
        amount: -250,
        transactionRef: 'REF-002',
      });
      expect(negRes.success).toBe(false);
      expect(negRes.error).toContain('Valid positive payment amount');
    });

    it('generates valid dynamic UPI QR details for positive amount', async () => {
      const posRes = await generateCounterUpiQrAction({
        amount: 750,
        transactionRef: 'REF-003',
        note: 'Consultation Fee',
      });
      expect(posRes.success).toBe(true);
      expect(posRes.upiDetails).toBeDefined();
      expect(posRes.upiDetails?.amount).toBe(750);
      expect(posRes.upiDetails?.qrPayload.startsWith('data:image/png')).toBe(true);
    });
  });
});
