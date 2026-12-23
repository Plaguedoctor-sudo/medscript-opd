'use server';

import { sqlite } from '@/db';
import { requirePermission, getCurrentUserRole, getCurrentUser, isPharmacist, isDoctor } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import { revalidatePath } from 'next/cache';
import { Medication, DispensedItem, PrescriptionDispensation } from '@/types';
import { recordScheduleH1Dispensation }  from '@/lib/pharmacy/schedule-h1';
import { isControlledSubstance, verifySecondaryStaffPin } from '@/lib/dual-custody';
import { decryptPhi } from '@/lib/crypto-storage';

export interface PendingPrescriptionItem {
  id: number;
  prescriptionId: number;
  patientId: number;
  patientName: string;
  patientAge: number;
  patientGender: string;
  patientPhone?: string | null;
  patientAllergies?: string | null;
  doctorName?: string | null;
  diagnosis?: string | null;
  medications: Medication[];
  createdAt: string;
  dispensationStatus: 'PENDING' | 'DISPENSED' | 'PARTIALLY_DISPENSED';
  dispensedAt?: string | null;
  dispensedBy?: string | null;
}

export interface PendingIpdRoundItem {
  roundId: number;
  admissionId: number;
  patientId: number;
  patientName: string;
  bedName: string;
  doctorOrStaff: string;
  treatmentOrders: string;
  roundDate: string;
  dispensationStatus: 'PENDING' | 'DISPENSED';
}

/**
 * Retrieves pending outpatient prescriptions and inpatient round medication orders
 * for pharmacy review and dispensing.
 */
export async function getPendingPharmacyOrders(params?: {
  search?: string;
  status?: 'all' | 'pending' | 'dispensed';
}): Promise<{
  prescriptions: PendingPrescriptionItem[];
  ipdRounds: PendingIpdRoundItem[];
  stats: {
    totalPending: number;
    dispensedToday: number;
    totalPrescriptions: number;
  };
}> {
  await requirePermission('prescription:view', '/pharmacy');

  try {
    let sql = `
      SELECT 
        p.id as prescription_id,
        p.patient_id,
        p.doctor_name,
        p.diagnosis,
        p.medications,
        p.created_at,
        pt.name as patient_name,
        pt.age as patient_age,
        pt.gender as patient_gender,
        pt.phone as patient_phone,
        pt.allergies as patient_allergies,
        d.id as dispensation_id,
        d.status as disp_status,
        d.dispensed_by,
        d.dispensed_at
      FROM prescriptions p
      JOIN patients pt ON p.patient_id = pt.id
      LEFT JOIN prescription_dispensations d ON p.id = d.prescription_id
      WHERE 1=1
    `;
    const queryParams: (string | number)[] = [];

    if (params?.status === 'pending') {
      sql += ' AND d.id IS NULL';
    } else if (params?.status === 'dispensed') {
      sql += ' AND d.id IS NOT NULL';
    }

    const rowLimit = params?.search && params.search.trim() ? 300 : 100;
    sql += ' ORDER BY p.created_at DESC LIMIT ?';
    queryParams.push(rowLimit);

    const rxRows = sqlite.prepare(sql).all(...queryParams) as {
      prescription_id: number;
      patient_id: number;
      doctor_name?: string | null;
      diagnosis?: string | null;
      medications: string;
      created_at: number;
      patient_name: string;
      patient_age: number;
      patient_gender: string;
      patient_phone?: string | null;
      patient_allergies?: string | null;
      dispensation_id?: number | null;
      disp_status?: string | null;
      dispensed_by?: string | null;
      dispensed_at?: number | null;
    }[];

    const decodedPrescriptions: PendingPrescriptionItem[] = rxRows.map((r) => {
      const rawMeds = r.medications ? decryptPhi(r.medications) : '[]';
      let parsedMeds: Medication[] = [];
      try {
        parsedMeds = JSON.parse(rawMeds || '[]');
      } catch {
        parsedMeds = [];
      }

      return {
        id: r.prescription_id,
        prescriptionId: r.prescription_id,
        patientId: r.patient_id,
        patientName: decryptPhi(r.patient_name),
        patientAge: r.patient_age,
        patientGender: r.patient_gender,
        patientPhone: r.patient_phone ? decryptPhi(r.patient_phone) : null,
        patientAllergies: r.patient_allergies ? decryptPhi(r.patient_allergies) : null,
        doctorName: r.doctor_name,
        diagnosis: r.diagnosis ? decryptPhi(r.diagnosis) : null,
        medications: parsedMeds,
        createdAt: new Date(r.created_at).toISOString(),
        dispensationStatus: r.dispensation_id ? ((r.disp_status as 'DISPENSED' | 'PARTIALLY_DISPENSED') || 'DISPENSED') : 'PENDING',
        dispensedAt: r.dispensed_at ? new Date(r.dispensed_at).toISOString() : null,
        dispensedBy: r.dispensed_by,
      };
    });

    const cleanSearch = params?.search?.trim().toLowerCase();
    const cleanDigits = cleanSearch?.replace(/\s+/g, '');
    const numericSearch = params?.search ? parseInt(params.search.trim(), 10) : NaN;
    const prescriptions = cleanSearch
      ? decodedPrescriptions.filter((p) =>
          p.patientName.toLowerCase().includes(cleanSearch) ||
          (p.patientPhone || '').toLowerCase().includes(cleanSearch) ||
          (cleanDigits ? (p.patientPhone || '').replace(/\s+/g, '').includes(cleanDigits) : false) ||
          (!Number.isNaN(numericSearch) && p.prescriptionId === numericSearch)
        ).slice(0, 100)
      : decodedPrescriptions;

    // Also fetch active IPD admitted patients with doctor round orders
    const roundRows = sqlite
      .prepare(`
        SELECT 
          r.id as round_id,
          r.admission_id,
          r.round_date,
          r.doctor_or_staff,
          r.treatment_orders,
          adm.patient_id,
          adm.bed_no as assigned_bed,
          pt.name as patient_name
        FROM ipd_rounds r
        JOIN ipd_admissions adm ON r.admission_id = adm.id
        JOIN patients pt ON adm.patient_id = pt.id
        WHERE adm.status = 'ADMITTED'
          AND r.treatment_orders IS NOT NULL 
          AND length(trim(r.treatment_orders)) > 0
        ORDER BY r.round_date DESC LIMIT 50
      `)
      .all() as {
        round_id: number;
        admission_id: number;
        round_date: number;
        doctor_or_staff: string;
        treatment_orders: string;
        patient_id: number;
        assigned_bed?: string | null;
        patient_name: string;
      }[];

    const ipdRounds: PendingIpdRoundItem[] = roundRows.map((r) => ({
      roundId: r.round_id,
      admissionId: r.admission_id,
      patientId: r.patient_id,
      patientName: decryptPhi(r.patient_name),
      bedName: r.assigned_bed || 'General Bed',
      doctorOrStaff: r.doctor_or_staff,
      treatmentOrders: decryptPhi(r.treatment_orders),
      roundDate: new Date(r.round_date).toISOString(),
      dispensationStatus: 'PENDING',
    }));

    // Calculate quick stats
    const todayMidnight = new Date();
    todayMidnight.setHours(0, 0, 0, 0);

    const dispensedTodayCount = sqlite
      .prepare('SELECT COUNT(*) as count FROM prescription_dispensations WHERE dispensed_at >= ?')
      .get(todayMidnight.getTime()) as { count: number } | undefined;

    const pendingCount = prescriptions.filter((p) => p.dispensationStatus === 'PENDING').length;

    return {
      prescriptions,
      ipdRounds,
      stats: {
        totalPending: pendingCount,
        dispensedToday: dispensedTodayCount?.count || 0,
        totalPrescriptions: prescriptions.length,
      },
    };
  } catch (err) {
    console.error('Failed to get pending pharmacy orders:', err);
    return {
      prescriptions: [],
      ipdRounds: [],
      stats: { totalPending: 0, dispensedToday: 0, totalPrescriptions: 0 },
    };
  }
}

/**
 * Dispenses and dispatches prescribed drugs.
 * Updates pharmacy inventory quantities, logs transactions, and records the dispensation audit slip.
 */
export async function dispensePrescriptionMedications(data: {
  prescriptionId?: number;
  admissionId?: number;
  patientId: number;
  dispensationType: 'OPD_PRESCRIPTION' | 'IPD_ROUND_MEDICATION';
  items: DispensedItem[];
  remarks?: string;
}): Promise<{ success: boolean; dispensationId?: number; error?: string }> {
  await requirePermission('pharmacy:dispense', '/pharmacy');
  const role = await getCurrentUserRole();
  const user = await getCurrentUser();

  if (!isPharmacist(role) && !isDoctor(role)) {
    return { success: false, error: 'Unauthorized: Only an authorized Pharmacist or Doctor can dispense medications.' };
  }

  if (!data.items || data.items.length === 0) {
    return { success: false, error: 'At least one medication item must be selected for dispensing.' };
  }

  try {
    const now = Date.now();
    const pharmacistName = user?.name || (role === 'pharmacist' ? 'Hospital Pharmacist' : 'Chief Medical Officer');

    // 1. Record the prescription dispensation record
    const insertDisp = sqlite.prepare(`
      INSERT INTO prescription_dispensations (
        prescription_id, admission_id, patient_id, dispensation_type,
        dispensed_by, dispensed_by_user_id, items_json, status, remarks,
        dispensed_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'DISPENSED', ?, ?, ?)
    `);

    const result = insertDisp.run(
      data.prescriptionId || null,
      data.admissionId || null,
      data.patientId,
      data.dispensationType,
      pharmacistName,
      user?.id || null,
      JSON.stringify(data.items),
      data.remarks?.trim() || null,
      now,
      now
    );

    const dispensationId = Number(result.lastInsertRowid);

    // 1b. Retrieve patient demographics & prescribing doctor for statutory Schedule H1 ledger
    const ptRow = sqlite
      .prepare('SELECT name, phone FROM patients WHERE id = ?')
      .get(data.patientId) as { name: string; phone?: string | null } | undefined;

    const patientName = ptRow?.name || `Patient #${data.patientId}`;
    let patientContact = 'N/A';
    if (ptRow?.phone) {
      try {
        patientContact = decryptPhi(ptRow.phone) || ptRow.phone;
      } catch {
        patientContact = ptRow.phone;
      }
    }
    const patientAddress: string | null = null;

    let doctorName = 'Attending Physician';
    let doctorRegNo = 'REG-VERIFIED';

    if (data.prescriptionId) {
      const rxRow = sqlite
        .prepare('SELECT doctor_name FROM prescriptions WHERE id = ?')
        .get(data.prescriptionId) as { doctor_name?: string | null } | undefined;
      if (rxRow?.doctor_name) {
        doctorName = rxRow.doctor_name;
      }
    }
    const clinicRow = sqlite
      .prepare('SELECT reg_number, doctor_name FROM clinic_settings WHERE id = 1')
      .get() as { reg_number?: string | null; doctor_name?: string | null } | undefined;
    if (clinicRow?.reg_number) {
      doctorRegNo = clinicRow.reg_number;
    }
    if (doctorName === 'Attending Physician' && clinicRow?.doctor_name) {
      doctorName = clinicRow.doctor_name;
    }

    // 2. Adjust pharmacy inventory for matching stock if available & auto-hook Schedule H1 statutory register
    for (const item of data.items) {
      if (item.quantityDispensed > 0) {
        // Try to find matching stock in pharmacy inventory by name or batch
        let matchedStock: { id: number; batch_no?: string; expiry_date?: string; quantity_in_stock: number } | undefined;

        if (item.batchNo && item.batchNo.trim()) {
          matchedStock = sqlite
            .prepare('SELECT id, batch_no, expiry_date, quantity_in_stock FROM pharmacy_inventory WHERE batch_no = ? LIMIT 1')
            .get(item.batchNo.trim()) as { id: number; batch_no?: string; expiry_date?: string; quantity_in_stock: number } | undefined;
        }

        if (!matchedStock) {
          matchedStock = sqlite
            .prepare('SELECT id, batch_no, expiry_date, quantity_in_stock FROM pharmacy_inventory WHERE medicine_name LIKE ? ORDER BY expiry_date ASC LIMIT 1')
            .get(`%${item.medicationName.trim()}%`) as { id: number; batch_no?: string; expiry_date?: string; quantity_in_stock: number } | undefined;
        }

        if (matchedStock) {
          const qtyToDeduct = Math.min(matchedStock.quantity_in_stock, item.quantityDispensed);
          const newStock = Math.max(0, matchedStock.quantity_in_stock - qtyToDeduct);

          sqlite
            .prepare('UPDATE pharmacy_inventory SET quantity_in_stock = ?, updated_at = ? WHERE id = ?')
            .run(newStock, now, matchedStock.id);

          sqlite
            .prepare(`
              INSERT INTO pharmacy_transactions (
                inventory_id, type, quantity, patient_id, prescription_id, remarks, created_at
              ) VALUES (?, 'DISPENSED', ?, ?, ?, ?, ?)
            `)
            .run(
              matchedStock.id,
              qtyToDeduct,
              data.patientId,
              data.prescriptionId || null,
              `Dispensed by Pharmacist ${pharmacistName} (Dispensation #${dispensationId})`,
              now
            );
        }

        // Automated Schedule H1 / Narcotic Statutory Register Hook:
        // When any Schedule H1 or controlled narcotic drug is dispensed, automatically write into statutory register
        if (isControlledSubstance(item.medicationName)) {
          const h1Batch = item.batchNo?.trim() || matchedStock?.batch_no || 'BATCH-DIRECT';
          const h1Expiry = matchedStock?.expiry_date || 'N/A';
          const h1Qty = item.quantityDispensed > 0 ? item.quantityDispensed : 1;

          const h1RecordId = recordScheduleH1Dispensation({
            dispenseDate: new Date(now),
            patientId: data.patientId,
            patientName,
            patientContact,
            patientAddress: patientAddress || undefined,
            prescribingDoctorName: doctorName,
            prescribingDoctorRegNo: doctorRegNo,
            drugName: item.medicationName.trim(),
            batchNumber: h1Batch,
            expiryDate: h1Expiry,
            quantityDispensed: h1Qty,
            unit: 'TABLETS/UNITS',
            dispensedByPharmacist: pharmacistName,
            prescriptionRef: data.prescriptionId
              ? `RX-${data.prescriptionId}`
              : data.admissionId
              ? `IPD-${data.admissionId}`
              : undefined,
          });

          await logAuditEvent({
            action: 'SETTINGS_SAVED',
            actorRole: role.toUpperCase(),
            details: `Statutory Schedule H1 auto-hook triggered: ${item.medicationName} (Qty: ${h1Qty}) logged in register #${h1RecordId} for patient ${patientName} with verified HMAC seal`,
            status: 'SUCCESS',
          });
        }
      }
    }

    // 3. Log audit event
    await logAuditEvent({
      action: 'MEDICATION_DISPENSED_PHARMACY',
      actorRole: role.toUpperCase(),
      details: `Prescription #${data.prescriptionId || 'IPD'} dispensed by ${pharmacistName} (${data.items.length} drugs dispatched)`,
      status: 'SUCCESS',
    });

    revalidatePath('/pharmacy');
    if (data.prescriptionId) {
      revalidatePath(`/prescription/${data.prescriptionId}`);
    }
    revalidatePath('/inventory');

    return { success: true, dispensationId };
  } catch (err: unknown) {
    console.error('Failed to dispense medications:', err);
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Gets historical drug dispensations.
 */
export async function getDispensationHistory(limit = 50): Promise<PrescriptionDispensation[]> {
  await requirePermission('prescription:view', '/pharmacy');

  try {
    const rows = sqlite
      .prepare(`
        SELECT * FROM prescription_dispensations
        ORDER BY dispensed_at DESC
        LIMIT ?
      `)
      .all(limit) as {
        id: number;
        prescription_id?: number | null;
        admission_id?: number | null;
        patient_id?: number | null;
        dispensation_type: 'OPD_PRESCRIPTION' | 'IPD_ROUND_MEDICATION';
        dispensed_by: string;
        dispensed_by_user_id?: number | null;
        items_json: string;
        status: 'DISPENSED' | 'PARTIALLY_DISPENSED' | 'READY_FOR_PICKUP';
        remarks?: string | null;
        dispensed_at: number;
        created_at?: number | null;
      }[];

    return rows.map((r) => ({
      id: r.id,
      prescriptionId: r.prescription_id,
      admissionId: r.admission_id,
      patientId: r.patient_id,
      dispensationType: r.dispensation_type,
      dispensedBy: r.dispensed_by,
      dispensedByUserId: r.dispensed_by_user_id,
      items: JSON.parse(r.items_json || '[]'),
      status: r.status,
      remarks: r.remarks,
      dispensedAt: new Date(r.dispensed_at),
      createdAt: r.created_at ? new Date(r.created_at) : null,
    }));
  } catch (err) {
    console.error('Failed to get dispensation history:', err);
    return [];
  }
}

import {
  searchBrandWithGenericInterchangeability,
  searchGenericWithBrandAvailability,
  searchMedicineByBarcode,
  BrandSearchResult,
  GenericSearchResult,
  InStockBatch,
} from '@/lib/pharmacy/brand-generic-engine';

export async function searchBrandWithGenericAction(query: string): Promise<BrandSearchResult[]> {
  await requirePermission('prescription:view', '/pharmacy');
  return searchBrandWithGenericInterchangeability(query);
}

export async function searchGenericWithBrandAction(query: string): Promise<GenericSearchResult[]> {
  await requirePermission('prescription:view', '/pharmacy');
  return searchGenericWithBrandAvailability(query);
}

export async function searchBarcodeAction(barcode: string): Promise<InStockBatch[]> {
  await requirePermission('prescription:view', '/pharmacy');
  return searchMedicineByBarcode(barcode);
}

export async function inwardPharmacySupplyAction(data: {
  medicineName: string;
  genericName?: string;
  brandName?: string;
  category: string;
  batchNo: string;
  expiryDate: string;
  quantityInStock: number;
  minThreshold?: number;
  purchaseCost: number;
  mrp: number;
  sellingPrice: number;
  rackLocation?: string;
  supplierName?: string;
  barcode?: string;
  hsnCode?: string;
  scheduleType?: string;
  invoiceNo?: string;
  dualApproval?: {
    approverPin: string;
  };
}): Promise<{ success: boolean; id?: number; error?: string }> {
  await requirePermission('inventory:manage', '/pharmacy');
  const role = await getCurrentUserRole();
  const user = await getCurrentUser();

  const cleanMedName = (data.medicineName || '').trim();
  const cleanBatchNo = (data.batchNo || '').trim().toUpperCase();
  const cleanExpiry = (data.expiryDate || '').trim();

  if (!cleanMedName) {
    return { success: false, error: 'Medicine name is required.' };
  }
  if (!cleanBatchNo) {
    return { success: false, error: 'Batch number is required.' };
  }
  if (!cleanExpiry) {
    return { success: false, error: 'Expiry date is required.' };
  }

  const todayStr = new Date().toISOString().split('T')[0];
  if (cleanExpiry < todayStr) {
    return { success: false, error: 'Expiry date cannot be in the past (expired stock cannot be inwarded).' };
  }

  const cleanQuantity = Number(data.quantityInStock) || 0;
  if (cleanQuantity <= 0) {
    return { success: false, error: 'Received quantity must be greater than zero.' };
  }

  // Dual-Custody Anti-Diversion Check:
  // Controlled substances (Schedule H1, Schedule X, NDPS) require dual-custody approval
  // with an independent Medical Officer or Hospital Manager co-signature PIN.
  const isControlled =
    isControlledSubstance(cleanMedName) ||
    data.scheduleType === 'SCHEDULE_H1' ||
    data.scheduleType === 'SCHEDULE_X' ||
    data.scheduleType === 'Schedule H1' ||
    data.scheduleType === 'Schedule X';

  let dualApprovedBy: string | null = null;
  let dualApprovedAt: number | null = null;
  let approvalStatus = 'APPROVED';

  if (isControlled) {
    if (!data.dualApproval?.approverPin?.trim()) {
      return {
        success: false,
        error: `Dual-custody authorization required: Inwarding controlled substance / Schedule H1 batch "${cleanMedName}" requires co-authorization PIN from an independent Medical Officer or Hospital Manager.`,
      };
    }

    const approvalResult = verifySecondaryStaffPin({
      pin: data.dualApproval.approverPin.trim(),
      allowedRoles: ['doctor', 'admin_doctor', 'manager'],
      excludedUserId: user?.id,
    });

    if (!approvalResult.success || !approvalResult.staff) {
      return {
        success: false,
        error: `Dual-custody approval failed for controlled substance batch: ${approvalResult.error || 'Invalid Medical Officer or Manager PIN.'}`,
      };
    }

    dualApprovedBy = `${approvalResult.staff.name} (${approvalResult.staff.role})`;
    dualApprovedAt = Date.now();
    approvalStatus = 'APPROVED';
  }

  try {
    const now = Date.now();
    const res = sqlite
      .prepare(`
        INSERT INTO pharmacy_inventory (
          medicine_name, generic_name, brand_name, category, batch_no, expiry_date,
          quantity_in_stock, min_threshold, purchase_cost, mrp, selling_price,
          rack_location, supplier_name, barcode, hsn_code, schedule_type,
          dual_approved_by, dual_approved_at, approval_status,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        cleanMedName,
        data.genericName?.trim() || cleanMedName,
        data.brandName?.trim() || null,
        data.category || 'Tablet',
        cleanBatchNo,
        cleanExpiry,
        cleanQuantity,
        data.minThreshold || 20,
        Number(data.purchaseCost) || 0,
        Number(data.mrp) || 0,
        Number(data.sellingPrice) || Number(data.mrp) || 0,
        data.rackLocation?.trim() || null,
        data.supplierName?.trim() || null,
        data.barcode?.trim() || null,
        data.hsnCode?.trim() || '3004',
        data.scheduleType || (isControlled ? 'Schedule H1' : 'OTC'),
        dualApprovedBy,
        dualApprovedAt,
        approvalStatus,
        now,
        now
      );

    const insertedId = Number(res.lastInsertRowid);

    // Record stock inward transaction with dual approval metadata
    sqlite
      .prepare(`
        INSERT INTO pharmacy_transactions (
          inventory_id, type, quantity, remarks, created_at
        ) VALUES (?, 'INWARD', ?, ?, ?)
      `)
      .run(
        insertedId,
        cleanQuantity,
        `Stock inward: Inv #${data.invoiceNo || 'DIRECT'} from ${data.supplierName || 'Vendor'} by ${user?.name || role}${dualApprovedBy ? ` [Dual-Approved by ${dualApprovedBy}]` : ''}`,
        now
      );

    await logAuditEvent({
      action: isControlled ? 'PHARMACY_STOCK_INWARD' : 'PHARMACY_STOCK_INWARD',
      actorRole: role.toUpperCase(),
      details: `Stocked supply: ${cleanMedName} (${data.category}) - Batch: ${cleanBatchNo}, Qty: ${cleanQuantity}, Exp: ${cleanExpiry}, Rack: ${data.rackLocation || 'N/A'}${dualApprovedBy ? ` (Dual-Approved by ${dualApprovedBy})` : ''}`,
      status: 'SUCCESS',
    });

    revalidatePath('/pharmacy');
    revalidatePath('/inventory');
    return { success: true, id: insertedId };
  } catch (err) {
    console.error('Failed to inward pharmacy supply:', err);
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function quickPointOfSaleDispenseAction(data: {
  customerName?: string;
  customerPhone?: string;
  items: {
    inventoryId: number;
    medicineName: string;
    brandName?: string;
    batchNo: string;
    quantity: number;
    unitPrice: number;
  }[];
  paymentMode: 'CASH' | 'UPI' | 'CARD' | 'DUE';
  discountAmount?: number;
  notes?: string;
}): Promise<{ success: boolean; billId?: number; totalAmount?: number; error?: string }> {
  await requirePermission('pharmacy:dispense', '/pharmacy');
  const role = await getCurrentUserRole();
  const user = await getCurrentUser();

  if (!data.items || data.items.length === 0) {
    return { success: false, error: 'At least one medicine item is required.' };
  }

  // Statutory Schedule H1 / Controlled Substance restriction on OTC POS
  const hasControlled = data.items.some((i) => isControlledSubstance(i.medicineName));
  if (hasControlled) {
    if (!data.customerName?.trim() || !data.customerPhone?.trim()) {
      return {
        success: false,
        error: 'Statutory Restriction: Controlled substance / Schedule H1 medications cannot be dispensed OTC without customer name and valid contact number for the statutory narcotics register.',
      };
    }
  }

  try {
    const now = Date.now();
    let totalGross = 0;

    for (const item of data.items) {
      if (item.quantity <= 0) continue;
      const inv = sqlite
        .prepare('SELECT quantity_in_stock, medicine_name FROM pharmacy_inventory WHERE id = ?')
        .get(item.inventoryId) as { quantity_in_stock: number; medicine_name: string } | undefined;

      if (!inv || inv.quantity_in_stock < item.quantity) {
        return {
          success: false,
          error: `Insufficient stock for ${item.medicineName}. Requested: ${item.quantity}, Available: ${inv?.quantity_in_stock || 0}`,
        };
      }
      totalGross += item.quantity * item.unitPrice;
    }

    const discount = Number(data.discountAmount) || 0;
    const netAmount = Math.max(0, totalGross - discount);

    // Deduct stock and record transactions
    for (const item of data.items) {
      if (item.quantity <= 0) continue;
      sqlite
        .prepare('UPDATE pharmacy_inventory SET quantity_in_stock = quantity_in_stock - ?, updated_at = ? WHERE id = ?')
        .run(item.quantity, now, item.inventoryId);

      sqlite
        .prepare(`
          INSERT INTO pharmacy_transactions (
            inventory_id, type, quantity, remarks, created_at
          ) VALUES (?, 'DISPENSED', ?, ?, ?)
        `)
        .run(
          item.inventoryId,
          item.quantity,
          `POS OTC Sale to ${data.customerName || 'Walk-in'} (Mode: ${data.paymentMode})`,
          now
        );

      // Automated statutory register recording if Schedule H1
      if (isControlledSubstance(item.medicineName)) {
        const inv = sqlite
          .prepare('SELECT expiry_date FROM pharmacy_inventory WHERE id = ?')
          .get(item.inventoryId) as { expiry_date?: string } | undefined;

        const clinicRow = sqlite
          .prepare('SELECT reg_number, doctor_name FROM clinic_settings WHERE id = 1')
          .get() as { reg_number?: string | null; doctor_name?: string | null } | undefined;

        recordScheduleH1Dispensation({
          dispenseDate: new Date(now),
          patientName: data.customerName!.trim(),
          patientContact: data.customerPhone!.trim(),
          patientAddress: 'Direct Walk-in / POS',
          prescribingDoctorName: clinicRow?.doctor_name || 'Consulting Physician',
          prescribingDoctorRegNo: clinicRow?.reg_number || 'REG-VERIFIED',
          drugName: item.medicineName.trim(),
          batchNumber: item.batchNo.trim() || 'POS-BATCH',
          expiryDate: inv?.expiry_date || 'N/A',
          quantityDispensed: item.quantity,
          unit: 'TABLETS/UNITS',
          dispensedByPharmacist: user?.name || (role === 'pharmacist' ? 'Hospital Pharmacist' : 'Chief Medical Officer'),
          prescriptionRef: `POS-${now}`,
        });
      }
    }

    // Save dispensation record
    const dispItems: DispensedItem[] = data.items.map((i) => ({
      medicationName: i.medicineName,
      batchNo: i.batchNo,
      quantityDispensed: i.quantity,
      instructions: `Price: ₹${i.unitPrice} each`,
    }));

    const dispRes = sqlite
      .prepare(`
        INSERT INTO prescription_dispensations (
          dispensation_type, dispensed_by, dispensed_by_user_id,
          items_json, status, remarks, dispensed_at, created_at
        ) VALUES ('OPD_PRESCRIPTION', ?, ?, ?, 'DISPENSED', ?, ?, ?)
      `)
      .run(
        user?.name || role,
        user?.id || null,
        JSON.stringify(dispItems),
        `POS Sale: Total ₹${netAmount.toFixed(2)} (${data.paymentMode}) to ${data.customerName || 'Walk-in'} ${data.notes ? `• ${data.notes}` : ''}`,
        now,
        now
      );

    await logAuditEvent({
      action: 'PHARMACY_POS_DISPENSE',
      actorRole: role.toUpperCase(),
      details: `POS Sale #${dispRes.lastInsertRowid}: ${data.items.length} items, Total: ₹${netAmount.toFixed(2)}, Customer: ${data.customerName || 'Walk-in'}`,
      status: 'SUCCESS',
    });

    revalidatePath('/pharmacy');
    revalidatePath('/inventory');
    return { success: true, billId: Number(dispRes.lastInsertRowid), totalAmount: netAmount };
  } catch (err) {
    console.error('POS dispense failed:', err);
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}
