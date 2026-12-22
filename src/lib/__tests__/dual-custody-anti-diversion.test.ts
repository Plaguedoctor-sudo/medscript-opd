import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import type { UserRole } from '@/types';
import { sqlite } from '@/db';
import { createSessionToken, hashPin } from '@/lib/auth';
import { isControlledSubstance, verifySecondaryStaffPin }  from '@/lib/dual-custody';

// Dynamic mock variables to simulate different authenticated users
let currentMockRole: UserRole = 'admin_doctor';
let currentMockUserId = 101;

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: vi.fn((name: string) => {
      if (name === 'medscript_session') {
        const token = createSessionToken(currentMockRole, currentMockUserId, '127.0.0.1');
        return { value: token };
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
  inwardPharmacySupplyAction,
  dispensePrescriptionMedications,
  quickPointOfSaleDispenseAction,
} from '@/app/pharmacy/actions';
import { updateEmarDoseStatusAction } from '@/app/ipd/actions';

describe('Anti-Diversion & Controlled Substance Dual-Custody Verification Engine', () => {
  const staffTestIds = [101, 102, 103, 104, 105, 106];
  const testPatientId = 99991;
  const testPrescriptionId = 88881;
  const testAdmissionId = 77771;
  const testEmarDoseId = 66661;
  const testInventoryIds: number[] = [];

  beforeAll(() => {
    // 1. Insert test staff accounts with hashed PINs
    const now = Date.now();
    const insertStaff = sqlite.prepare(`
      INSERT OR REPLACE INTO staff_users (
        id, login_id, password_hash, name, role, is_active, created_at
      ) VALUES (?, ?, ?, ?, ?, 1, ?)
    `);

    insertStaff.run(101, 'test_pharm_101', hashPin('1111'), 'Pharmacist Primary', 'pharmacist', now);
    insertStaff.run(102, 'test_doc_102', hashPin('2222'), 'Dr. Witness Sharma', 'doctor', now);
    insertStaff.run(103, 'test_nurse_103', hashPin('3333'), 'Nurse Primary Smith', 'nurse', now);
    insertStaff.run(104, 'test_nurse_104', hashPin('4444'), 'Nurse Witness Patel', 'nurse', now);
    insertStaff.run(105, 'test_mgr_105', hashPin('5555'), 'Manager Administrator', 'manager', now);
    insertStaff.run(106, 'test_rec_106', hashPin('6666'), 'Receptionist Clerk', 'receptionist', now);

    // 2. Insert test patient
    sqlite.prepare(`
      INSERT OR REPLACE INTO patients (id, reg_no, name, age, gender, phone, created_at)
      VALUES (?, 'REG-TEST-99', 'Rohan Verma', 35, 'MALE', '9876543210', ?)
    `).run(testPatientId, now);

    // 3. Insert test outpatient prescription
    sqlite.prepare(`
      INSERT OR REPLACE INTO prescriptions (
        id, patient_id, diagnosis, medications, created_at
      ) VALUES (?, ?, ?, ?, ?)
    `).run(
      testPrescriptionId,
      testPatientId,
      'Acute Post-Operative Pain',
      JSON.stringify([
        {
          name: 'Tramadol 50mg Tablet',
          dosage: '50mg',
          frequency: '1-0-1',
          duration: '3 days',
          quantity: 6,
        },
        {
          name: 'Paracetamol 650mg Tablet',
          dosage: '650mg',
          frequency: '1-1-1',
          duration: '5 days',
          quantity: 10,
        },
      ]),
      now
    );

    // 4. Insert test IPD admission & eMAR controlled dose record
    sqlite.prepare(`
      INSERT OR REPLACE INTO hospital_wards (id, name, floor, total_beds)
      VALUES (999, 'Test ICU Ward', '1st Floor', 5)
    `).run();

    sqlite.prepare(`
      INSERT OR REPLACE INTO ipd_admissions (
        id, admission_no, patient_id, admission_date, status, bed_no, ward, created_at
      ) VALUES (?, 'ADM-TEST-771', ?, ?, 'ADMITTED', 'ICU-B1', 'Test ICU Ward', ?)
    `).run(testAdmissionId, testPatientId, now, now);

    sqlite.prepare(`
      INSERT OR REPLACE INTO emar_records (
        id, admission_id, medication_name, dosage, route,
        scheduled_time, status, is_controlled_substance, created_at
      ) VALUES (?, ?, 'Fentanyl Citrate Injection', '50mcg', 'IV', ?, 'PENDING', 1, ?)
    `).run(testEmarDoseId, testAdmissionId, now, now);
  });

  afterAll(() => {
    // Clean up test data
    try {
      const placeholders = staffTestIds.map(() => '?').join(',');
      sqlite.prepare(`DELETE FROM staff_users WHERE id IN (${placeholders})`).run(...staffTestIds);
      sqlite.prepare('DELETE FROM prescriptions WHERE id = ?').run(testPrescriptionId);
      sqlite.prepare('DELETE FROM emar_records WHERE id = ?').run(testEmarDoseId);
      sqlite.prepare('DELETE FROM ipd_admissions WHERE id = ?').run(testAdmissionId);
      sqlite.prepare('DELETE FROM patients WHERE id = ?').run(testPatientId);
      sqlite.prepare('DELETE FROM hospital_wards WHERE id = 999').run();

      for (const id of testInventoryIds) {
        sqlite.prepare('DELETE FROM pharmacy_inventory WHERE id = ?').run(id);
        sqlite.prepare('DELETE FROM pharmacy_transactions WHERE inventory_id = ?').run(id);
      }
      sqlite.prepare("DELETE FROM schedule_h1_register WHERE patient_contact = '9876543210'").run();
    } catch {
      // Ignore cleanup error
    }
  });

  describe('1. Controlled Substance Detection (isControlledSubstance)', () => {
    it('detects Schedule H1 statutory medications correctly', () => {
      expect(isControlledSubstance('Tramadol 50mg Tablet')).toBe(true);
      expect(isControlledSubstance('Alprazolam 0.5mg')).toBe(true);
      expect(isControlledSubstance('Diazepam 10mg IV')).toBe(true);
      expect(isControlledSubstance('Cefixime 200mg Tab')).toBe(true);
      expect(isControlledSubstance('Zolpidem Tartrate 10mg')).toBe(true);
      expect(isControlledSubstance('Midazolam 5mg/ml')).toBe(true);
      expect(isControlledSubstance('Lorazepam 2mg')).toBe(true);
    });

    it('detects Schedule X and NDPS high-potency hospital narcotics', () => {
      expect(isControlledSubstance('Morphine Sulfate Injection 10mg')).toBe(true);
      expect(isControlledSubstance('Fentanyl Citrate 50mcg/ml')).toBe(true);
      expect(isControlledSubstance('Ketamine Hydrochloride 50mg/ml')).toBe(true);
      expect(isControlledSubstance('Pethidine Injection 50mg')).toBe(true);
      expect(isControlledSubstance('Methadone Oral Solution')).toBe(true);
      expect(isControlledSubstance('Hydromorphone 2mg')).toBe(true);
      expect(isControlledSubstance('Buprenorphine Sublingual 0.4mg')).toBe(true);
      expect(isControlledSubstance('Pentazocine Lactate 30mg')).toBe(true);
    });

    it('handles uppercase, lowercase, mixed case and trailing spaces safely', () => {
      expect(isControlledSubstance('  INJ MORPHINE 10MG  ')).toBe(true);
      expect(isControlledSubstance('tramadol cap')).toBe(true);
      expect(isControlledSubstance('fEnTaNyL')).toBe(true);
    });

    it('returns false for standard non-controlled medications', () => {
      expect(isControlledSubstance('Paracetamol 650mg Tablet')).toBe(false);
      expect(isControlledSubstance('Amoxicillin 500mg Capsule')).toBe(false);
      expect(isControlledSubstance('Pantoprazole 40mg')).toBe(false);
      expect(isControlledSubstance('Cetirizine 10mg')).toBe(false);
      expect(isControlledSubstance('Metformin 500mg SR')).toBe(false);
      expect(isControlledSubstance('Normal Saline 0.9% 500ml')).toBe(false);
    });

    it('returns false for empty or falsy inputs', () => {
      expect(isControlledSubstance('')).toBe(false);
      expect(isControlledSubstance(null)).toBe(false);
      expect(isControlledSubstance(undefined)).toBe(false);
    });
  });

  describe('2. Secondary Staff PIN Dual-Custody Verification (verifySecondaryStaffPin)', () => {
    it('rejects empty or whitespace PIN', () => {
      const res1 = verifySecondaryStaffPin({ pin: '' });
      expect(res1.success).toBe(false);
      expect(res1.error).toContain('PIN is required');

      const res2 = verifySecondaryStaffPin({ pin: '   ' });
      expect(res2.success).toBe(false);
      expect(res2.error).toContain('PIN is required');
    });

    it('verifies valid staff PIN and identifies authorized witness', () => {
      const res = verifySecondaryStaffPin({
        pin: '2222', // Dr. Witness Sharma
        allowedRoles: ['doctor', 'admin_doctor', 'manager'],
      });

      expect(res.success).toBe(true);
      expect(res.staff).toBeDefined();
      expect(res.staff?.id).toBe(102);
      expect(res.staff?.name).toBe('Dr. Witness Sharma');
      expect(res.staff?.role).toBe('doctor');
    });

    it('strictly enforces Two-Person Rule: Primary operator cannot act as their own witness', () => {
      // Operator is user 102 (Dr. Witness) attempting to approve their own operation
      const res = verifySecondaryStaffPin({
        pin: '2222',
        allowedRoles: ['doctor', 'admin_doctor', 'nurse', 'manager'],
        excludedUserId: 102,
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Invalid witness PIN or insufficient role authority');
    });

    it('enforces role restrictions: denies unauthorized roles (e.g. receptionist or unauthorized nurse)', () => {
      // User 106 is a receptionist with PIN 6666
      const res1 = verifySecondaryStaffPin({
        pin: '6666',
        allowedRoles: ['doctor', 'admin_doctor', 'manager'],
      });
      expect(res1.success).toBe(false);

      // User 104 is a nurse with PIN 4444, but only doctors and managers are allowed for stock inward
      const res2 = verifySecondaryStaffPin({
        pin: '4444',
        allowedRoles: ['doctor', 'admin_doctor', 'manager'],
      });
      expect(res2.success).toBe(false);
    });

    it('rejects incorrect PINs with security error', () => {
      const res = verifySecondaryStaffPin({
        pin: '999999',
        allowedRoles: ['doctor', 'nurse', 'manager'],
      });
      expect(res.success).toBe(false);
      expect(res.error).toContain('Invalid witness PIN');
    });
  });

  describe('3. Automated Statutory Register Hook upon Dispensing', () => {
    it('automatically logs into schedule_h1_register with HMAC seal when dispensing controlled/H1 drugs', async () => {
      currentMockRole = 'pharmacist';
      currentMockUserId = 101;

      // Seed Tramadol inventory
      const invRes = sqlite.prepare(`
        INSERT INTO pharmacy_inventory (
          medicine_name, brand_name, generic_name, batch_no, expiry_date,
          quantity_in_stock, mrp, purchase_cost, selling_price, schedule_type, category, created_at, updated_at
        ) VALUES (
          'Tramadol 50mg Tablet', 'Tramacip 50', 'Tramadol', 'BATCH-TRA-77', '2028-05-31',
          50, 45.0, 20.0, 40.0, 'SCHEDULE_H1', 'Tablet', ?, ?
        )
      `).run(Date.now(), Date.now());
      const tramadolInvId = Number(invRes.lastInsertRowid);
      testInventoryIds.push(tramadolInvId);

      const dispenseRes = await dispensePrescriptionMedications({
        prescriptionId: testPrescriptionId,
        patientId: testPatientId,
        dispensationType: 'OPD_PRESCRIPTION',
        items: [
          {
            medicationName: 'Tramadol 50mg Tablet',
            dosage: '50mg',
            quantityDispensed: 6,
            batchNo: 'BATCH-TRA-77',
          },
        ],
        remarks: 'Dispensed post-op analgesics with patient counseling',
      });

      expect(dispenseRes.success).toBe(true);

      // Verify entry was automatically written to schedule_h1_register
      const h1Entry = sqlite.prepare(`
        SELECT * FROM schedule_h1_register
        WHERE patient_id = ? AND drug_name = ?
        ORDER BY id DESC LIMIT 1
      `).get(testPatientId, 'Tramadol 50mg Tablet') as {
        drug_name: string; batch_number: string; quantity_dispensed: number;
        patient_name: string; patient_contact: string; verified_seal: string;
      };

      expect(h1Entry).toBeDefined();
      expect(h1Entry.drug_name).toBe('Tramadol 50mg Tablet');
      expect(h1Entry.batch_number).toBe('BATCH-TRA-77');
      expect(h1Entry.quantity_dispensed).toBe(6);
      expect(h1Entry.patient_name).toBe('Rohan Verma');
      expect(h1Entry.patient_contact).toBe('9876543210');
      expect(h1Entry.verified_seal).toBeDefined();
      expect(h1Entry.verified_seal.length).toBe(64); // SHA-256 HMAC digital seal
    });

    it('does NOT create statutory schedule_h1_register records for non-controlled medications', async () => {
      currentMockRole = 'pharmacist';
      currentMockUserId = 101;

      // Seed Paracetamol inventory
      const invRes = sqlite.prepare(`
        INSERT INTO pharmacy_inventory (
          medicine_name, brand_name, generic_name, batch_no, expiry_date,
          quantity_in_stock, mrp, purchase_cost, selling_price, schedule_type, category, created_at, updated_at
        ) VALUES (
          'Paracetamol 650mg Tablet', 'Dolo 650', 'Paracetamol', 'BATCH-PCM-99', '2028-05-31',
          100, 30.0, 15.0, 25.0, 'SCHEDULE_H', 'Tablet', ?, ?
        )
      `).run(Date.now(), Date.now());
      const pcmInvId = Number(invRes.lastInsertRowid);
      testInventoryIds.push(pcmInvId);

      const beforeCount = (sqlite.prepare(`
        SELECT COUNT(*) as c FROM schedule_h1_register WHERE drug_name LIKE '%Paracetamol%'
      `).get() as { c: number }).c;

      const dispenseRes = await dispensePrescriptionMedications({
        prescriptionId: testPrescriptionId,
        patientId: testPatientId,
        dispensationType: 'OPD_PRESCRIPTION',
        items: [
          {
            medicationName: 'Paracetamol 650mg Tablet',
            dosage: '650mg',
            quantityDispensed: 10,
            batchNo: 'BATCH-PCM-99',
          },
        ],
        remarks: 'Routine antipyretic dispensation',
      });

      expect(dispenseRes.success).toBe(true);

      const afterCount = (sqlite.prepare(`
        SELECT COUNT(*) as c FROM schedule_h1_register WHERE drug_name LIKE '%Paracetamol%'
      `).get() as { c: number }).c;

      expect(afterCount).toBe(beforeCount);
    });

    it('rejects POS OTC sale of controlled narcotics if customer details are missing', async () => {
      currentMockRole = 'pharmacist';
      currentMockUserId = 101;

      const res = await quickPointOfSaleDispenseAction({
        customerName: '', // Missing
        customerPhone: '', // Missing
        items: [
          {
            inventoryId: testInventoryIds[0],
            medicineName: 'Tramadol 50mg Tablet',
            batchNo: 'BATCH-TRA-77',
            quantity: 5,
            unitPrice: 40.0,
          },
        ],
        paymentMode: 'CASH',
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Statutory Restriction: Controlled substance / Schedule H1');
    });
  });

  describe('4. Inward Stock Dual-Custody Approval', () => {
    it('strictly rejects inwarding controlled substance batches without dual-custody authorization', async () => {
      currentMockRole = 'pharmacist';
      currentMockUserId = 101;

      const res = await inwardPharmacySupplyAction({
        medicineName: 'Morphine Sulfate 10mg Injection',
        brandName: 'Morphit 10',
        genericName: 'Morphine',
        batchNo: 'BATCH-MRP-001',
        expiryDate: '2028-12-31',
        quantityInStock: 50,
        mrp: 120,
        purchaseCost: 80,
        sellingPrice: 110,
        scheduleType: 'SCHEDULE_X',
        category: 'Injection',
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Dual-custody authorization required');
    });

    it('rejects inwarding if approver PIN is invalid or from unauthorized role', async () => {
      currentMockRole = 'pharmacist';
      currentMockUserId = 101;

      const res = await inwardPharmacySupplyAction({
        medicineName: 'Morphine Sulfate 10mg Injection',
        brandName: 'Morphit 10',
        genericName: 'Morphine',
        batchNo: 'BATCH-MRP-002',
        expiryDate: '2028-12-31',
        quantityInStock: 50,
        mrp: 120,
        purchaseCost: 80,
        sellingPrice: 110,
        scheduleType: 'SCHEDULE_X',
        category: 'Injection',
        dualApproval: {
          approverPin: '999999', // Non-existent PIN
        },
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Dual-custody approval failed');
    });

    it('rejects inwarding if the pharmacist attempts to self-approve with their own PIN', async () => {
      currentMockRole = 'pharmacist';
      currentMockUserId = 101; // Pharmacist Primary (PIN 1111)

      const res = await inwardPharmacySupplyAction({
        medicineName: 'Morphine Sulfate 10mg Injection',
        brandName: 'Morphit 10',
        genericName: 'Morphine',
        batchNo: 'BATCH-MRP-003',
        expiryDate: '2028-12-31',
        quantityInStock: 50,
        mrp: 120,
        purchaseCost: 80,
        sellingPrice: 110,
        scheduleType: 'SCHEDULE_X',
        category: 'Injection',
        dualApproval: {
          approverPin: '1111', // Self PIN
        },
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Dual-custody approval failed');
    });

    it('approves inwarding when independent Medical Officer or Manager PIN is provided', async () => {
      currentMockRole = 'pharmacist';
      currentMockUserId = 101;

      const res = await inwardPharmacySupplyAction({
        medicineName: 'Morphine Sulfate 10mg Injection',
        brandName: 'Morphit 10',
        genericName: 'Morphine',
        batchNo: 'BATCH-MRP-004',
        expiryDate: '2028-12-31',
        quantityInStock: 50,
        mrp: 120,
        purchaseCost: 80,
        sellingPrice: 110,
        scheduleType: 'SCHEDULE_X',
        category: 'Injection',
        dualApproval: {
          approverPin: '2222', // Dr. Witness Sharma PIN
        },
      });

      expect(res.success).toBe(true);
      expect(res.id).toBeDefined();
      if (res.id) testInventoryIds.push(res.id);

      // Verify row persisted dual custody metadata
      const row = sqlite.prepare(`
        SELECT dual_approved_by, dual_approved_at, approval_status
        FROM pharmacy_inventory WHERE id = ?
      `).get(res.id) as {
        approval_status: string; dual_approved_by: string; dual_approved_at: number;
      };

      expect(row).toBeDefined();
      expect(row.approval_status).toBe('APPROVED');
      expect(row.dual_approved_by).toContain('Dr. Witness Sharma');
      expect(row.dual_approved_by).toContain('doctor');
      expect(row.dual_approved_at).toBeGreaterThan(0);
    });

    it('allows non-controlled medicines to be inwarded without requiring dual custody PIN', async () => {
      currentMockRole = 'pharmacist';
      currentMockUserId = 101;

      const res = await inwardPharmacySupplyAction({
        medicineName: 'Azithromycin 500mg Tablet',
        brandName: 'Azee 500',
        genericName: 'Azithromycin',
        batchNo: 'BATCH-AZI-101',
        expiryDate: '2028-12-31',
        quantityInStock: 100,
        mrp: 120,
        purchaseCost: 60,
        sellingPrice: 110,
        scheduleType: 'SCHEDULE_H',
        category: 'Tablet',
      });

      expect(res.success).toBe(true);
      expect(res.id).toBeDefined();
      if (res.id) testInventoryIds.push(res.id);
    });
  });

  describe('5. Inpatient eMAR Bedside Administration Dual-Witness & Waste Protocol', () => {
    it('strictly rejects administering controlled substance without secondary witness PIN', async () => {
      currentMockRole = 'nurse';
      currentMockUserId = 103; // Nurse Primary Smith

      const res = await updateEmarDoseStatusAction(
        testEmarDoseId,
        'GIVEN',
        testAdmissionId,
        'Bedside administration in ICU',
        'Nurse Primary Smith'
      );

      expect(res.success).toBe(false);
      expect(res.error).toContain('Dual-witness verification required');
    });

    it('rejects bedside administration if nurse tries to use their own PIN as witness', async () => {
      currentMockRole = 'nurse';
      currentMockUserId = 103; // Nurse Primary Smith (PIN 3333)

      const res = await updateEmarDoseStatusAction(
        testEmarDoseId,
        'GIVEN',
        testAdmissionId,
        'Bedside administration in ICU',
        'Nurse Primary Smith',
        {
          witnessPin: '3333', // Self PIN
        }
      );

      expect(res.success).toBe(false);
      expect(res.error).toContain('Dual-witness verification failed');
    });

    it('successfully confirms controlled substance administration with secondary witness & wasted vial tracking', async () => {
      currentMockRole = 'nurse';
      currentMockUserId = 103; // Nurse Primary Smith

      const res = await updateEmarDoseStatusAction(
        testEmarDoseId,
        'GIVEN',
        testAdmissionId,
        'Administered 25mcg IV bolus. Discarded remaining 25mcg under dual observation.',
        'Nurse Primary Smith',
        {
          witnessPin: '4444', // Nurse Witness Patel (PIN 4444)
          wastedQuantity: 25,
        }
      );

      expect(res.success).toBe(true);

      // Verify eMAR record updated with witness co-signature and waste record
      const dose = sqlite.prepare(`
        SELECT status, nurse_name, co_signer_nurse_name, wasted_quantity,
               waste_witness_nurse_name, dual_witness_verified_at, digital_seal_hash
        FROM emar_records WHERE id = ?
      `).get(testEmarDoseId) as {
        status: string; nurse_name: string; co_signer_nurse_name: string;
        wasted_quantity: number; waste_witness_nurse_name: string;
        dual_witness_verified_at: number; digital_seal_hash: string;
      };

      expect(dose).toBeDefined();
      expect(dose.status).toBe('GIVEN');
      expect(dose.nurse_name).toContain('Nurse Primary Smith');
      expect(dose.co_signer_nurse_name).toContain('Nurse Witness Patel');
      expect(dose.co_signer_nurse_name).toContain('nurse');
      expect(dose.wasted_quantity).toBe(25);
      expect(dose.waste_witness_nurse_name).toContain('Nurse Witness Patel');
      expect(dose.dual_witness_verified_at).toBeGreaterThan(0);
      expect(dose.digital_seal_hash).toBeDefined();
      expect(dose.digital_seal_hash.length).toBe(64);
    });
  });
});
