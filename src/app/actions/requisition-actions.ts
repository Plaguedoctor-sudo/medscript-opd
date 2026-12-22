'use server';

import { sqlite } from '@/db';
import {
  requirePermission,
  getCurrentUserRole,
  getCurrentUser,
  isDoctor,
  isHospitalManager,
  isPharmacist,
} from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import { revalidatePath } from 'next/cache';
import {
  HospitalMaterialRequisition,
  RequisitionMaterialItem,
  RequisitionStatus,
  RequisitionPriority,
  RequisitionDepartment,
  RequisitionRecipientType,
  RequisitionItemCategory,
} from '@/types';
import { calculateRequisitionDigitalSeal } from '@/lib/requisition-security';

export interface RequisitionDashboardStats {
  totalRequisitions: number;
  pendingApproval: number;
  issuedCount: number;
  fulfilledCount: number;
  totalEstimatedValuation: number;
}

/**
 * Retrieves all hospital material requisitions with optional filters.
 */
export async function getMaterialRequisitions(params?: {
  search?: string;
  status?: string;
  category?: string;
  priority?: string;
  department?: string;
  limit?: number;
}): Promise<{
  requisitions: HospitalMaterialRequisition[];
  stats: RequisitionDashboardStats;
}> {
  await requirePermission('inventory:view', '/requisitions');

  try {
    let sql = 'SELECT * FROM hospital_material_requisitions WHERE 1=1';
    const queryParams: (string | number)[] = [];

    if (params?.search && params.search.trim()) {
      sql += ' AND (indent_no LIKE ? OR title LIKE ? OR recipient_name LIKE ?)';
      const s = `%${params.search.trim()}%`;
      queryParams.push(s, s, s);
    }

    if (params?.status && params.status !== 'ALL') {
      sql += ' AND status = ?';
      queryParams.push(params.status);
    }

    if (params?.category && params.category !== 'ALL') {
      sql += ' AND (category = ? OR category = "ALL" OR category = "MIXED")';
      queryParams.push(params.category);
    }

    if (params?.priority && params.priority !== 'ALL') {
      sql += ' AND priority = ?';
      queryParams.push(params.priority);
    }

    if (params?.department && params.department !== 'ALL') {
      sql += ' AND department = ?';
      queryParams.push(params.department);
    }

    sql += ' ORDER BY created_at DESC';

    const limit = params?.limit || 100;
    sql += ' LIMIT ?';
    queryParams.push(limit);

    const rows = sqlite.prepare(sql).all(...queryParams) as {
      id: number;
      indent_no: string;
      title: string;
      recipient_type: string;
      recipient_name: string;
      recipient_contact?: string | null;
      recipient_address?: string | null;
      category: string;
      priority: string;
      department: string;
      items_json: string;
      total_estimated_amount: number;
      required_by_date?: string | null;
      status: string;
      notes_and_terms?: string | null;
      digital_seal_hash?: string | null;
      requested_by_name: string;
      requested_by_role: string;
      approved_by_name?: string | null;
      approved_at?: number | null;
      issued_at?: number | null;
      received_date?: string | null;
      created_at?: number | null;
      updated_at?: number | null;
    }[];

    const requisitions: HospitalMaterialRequisition[] = rows.map((r) => {
      let items: RequisitionMaterialItem[] = [];
      try {
        items = JSON.parse(r.items_json || '[]');
      } catch {
        items = [];
      }

      return {
        id: r.id,
        indentNo: r.indent_no,
        title: r.title,
        recipientType: r.recipient_type as RequisitionRecipientType,
        recipientName: r.recipient_name,
        recipientContact: r.recipient_contact,
        recipientAddress: r.recipient_address,
        category: r.category as HospitalMaterialRequisition['category'],
        priority: r.priority as RequisitionPriority,
        department: r.department as RequisitionDepartment,
        itemsJson: r.items_json,
        items,
        totalEstimatedAmount: r.total_estimated_amount,
        requiredByDate: r.required_by_date,
        status: r.status as RequisitionStatus,
        notesAndTerms: r.notes_and_terms,
        digitalSealHash: r.digital_seal_hash,
        requestedByName: r.requested_by_name,
        requestedByRole: r.requested_by_role,
        approvedByName: r.approved_by_name,
        approvedAt: r.approved_at ? new Date(r.approved_at) : null,
        issuedAt: r.issued_at ? new Date(r.issued_at) : null,
        receivedDate: r.received_date,
        createdAt: r.created_at ? new Date(r.created_at) : null,
        updatedAt: r.updated_at ? new Date(r.updated_at) : null,
      };
    });

    // Calculate statistics
    const allRows = sqlite.prepare('SELECT status, total_estimated_amount FROM hospital_material_requisitions').all() as {
      status: string;
      total_estimated_amount: number;
    }[];

    let pendingApproval = 0;
    let issuedCount = 0;
    let fulfilledCount = 0;
    let totalEstimatedValuation = 0;

    for (const row of allRows) {
      totalEstimatedValuation += row.total_estimated_amount || 0;
      if (row.status === 'PENDING_APPROVAL' || row.status === 'DRAFT') {
        pendingApproval++;
      } else if (row.status === 'ISSUED' || row.status === 'APPROVED' || row.status === 'SENT_TO_SELLER') {
        issuedCount++;
      } else if (row.status === 'FULFILLED') {
        fulfilledCount++;
      }
    }

    return {
      requisitions,
      stats: {
        totalRequisitions: allRows.length,
        pendingApproval,
        issuedCount,
        fulfilledCount,
        totalEstimatedValuation: Math.round(totalEstimatedValuation * 100) / 100,
      },
    };
  } catch (err) {
    console.error('Failed to get material requisitions:', err);
    return {
      requisitions: [],
      stats: {
        totalRequisitions: 0,
        pendingApproval: 0,
        issuedCount: 0,
        fulfilledCount: 0,
        totalEstimatedValuation: 0,
      },
    };
  }
}

/**
 * Retrieves a single requisition with clinic settings for official letterhead printing.
 * Accepts either the integer ID or the human-readable indent number (e.g. "REQ-2026-1001").
 */
export async function getMaterialRequisitionById(idOrIndentNo: number | string): Promise<{
  requisition: HospitalMaterialRequisition | null;
  clinicSettings: {
    clinicName: string;
    doctorName: string;
    qualifications: string;
    regNumber: string;
    address: string;
    contact: string;
    gstNumber?: string | null;
  } | null;
}> {
  await requirePermission('inventory:view', '/requisitions');

  try {
    const rawVal = typeof idOrIndentNo === 'string' ? idOrIndentNo.trim() : idOrIndentNo;
    const numId = typeof rawVal === 'number' ? rawVal : (!isNaN(Number(rawVal)) && !String(rawVal).includes('-') ? Number(rawVal) : -1);

    const row = sqlite
      .prepare('SELECT * FROM hospital_material_requisitions WHERE id = ? OR indent_no = ? COLLATE NOCASE')
      .get(numId, String(rawVal)) as {
        id: number;
        indent_no: string;
        title: string;
        recipient_type: RequisitionRecipientType;
        recipient_name: string;
        recipient_contact: string | null;
        recipient_address: string | null;
        category: HospitalMaterialRequisition['category'];
        priority: RequisitionPriority;
        department: RequisitionDepartment;
        items_json: string;
        total_estimated_amount: number;
        required_by_date: string | null;
        status: RequisitionStatus;
        notes_and_terms: string | null;
        digital_seal_hash: string | null;
        requested_by_name: string;
        requested_by_role: string;
        approved_by_name: string | null;
        approved_at: number | null;
        issued_at: number | null;
        received_date: string | null;
        created_at: number | null;
        updated_at: number | null;
      } | undefined;

    if (!row) {
      return { requisition: null, clinicSettings: null };
    }

    let items: RequisitionMaterialItem[] = [];
    try {
      items = JSON.parse(row.items_json || '[]');
    } catch {
      items = [];
    }

    const requisition: HospitalMaterialRequisition = {
      id: row.id,
      indentNo: row.indent_no,
      title: row.title,
      recipientType: row.recipient_type,
      recipientName: row.recipient_name,
      recipientContact: row.recipient_contact,
      recipientAddress: row.recipient_address,
      category: row.category,
      priority: row.priority,
      department: row.department,
      itemsJson: row.items_json,
      items,
      totalEstimatedAmount: row.total_estimated_amount,
      requiredByDate: row.required_by_date,
      status: row.status,
      notesAndTerms: row.notes_and_terms,
      digitalSealHash: row.digital_seal_hash,
      requestedByName: row.requested_by_name,
      requestedByRole: row.requested_by_role,
      approvedByName: row.approved_by_name,
      approvedAt: row.approved_at ? new Date(row.approved_at) : null,
      issuedAt: row.issued_at ? new Date(row.issued_at) : null,
      receivedDate: row.received_date,
      createdAt: row.created_at ? new Date(row.created_at) : null,
      updatedAt: row.updated_at ? new Date(row.updated_at) : null,
    };

    const clinic = sqlite
      .prepare('SELECT clinic_name, doctor_name, qualifications, reg_number, address, contact, gst_number FROM clinic_settings WHERE id = 1')
      .get() as {
        clinic_name: string | null;
        doctor_name: string | null;
        qualifications: string | null;
        reg_number: string | null;
        address: string | null;
        contact: string | null;
        gst_number: string | null;
      } | undefined;

    return {
      requisition,
      clinicSettings: clinic
        ? {
            clinicName: clinic.clinic_name || 'MedScript Hospital & Clinical Center',
            doctorName: clinic.doctor_name || 'Medical Director',
            qualifications: clinic.qualifications || 'MBBS, MD',
            regNumber: clinic.reg_number || 'REG-MED-001',
            address: clinic.address || 'Hospital Main Campus',
            contact: clinic.contact || '+91 98220 00000',
            gstNumber: clinic.gst_number || null,
          }
        : null,
    };
  } catch (err) {
    console.error('Failed to get requisition by id:', err);
    return { requisition: null, clinicSettings: null };
  }
}

/**
 * Creates a new Official Material Requirement Indent.
 */
export async function createMaterialRequisition(data: {
  title: string;
  recipientType: RequisitionRecipientType;
  recipientName: string;
  recipientContact?: string;
  recipientAddress?: string;
  category: 'ALL' | 'DRUGS' | 'IV_FLUIDS' | 'SURGICAL_MATERIALS' | 'MIXED';
  priority: RequisitionPriority;
  department: RequisitionDepartment;
  items: RequisitionMaterialItem[];
  requiredByDate?: string;
  notesAndTerms?: string;
  status?: RequisitionStatus;
}): Promise<{ success: boolean; requisitionId?: number; indentNo?: string; error?: string }> {
  await requirePermission('inventory:manage', '/requisitions');
  const role = await getCurrentUserRole();
  const user = await getCurrentUser();

  if (!isHospitalManager(role) && !isDoctor(role) && !isPharmacist(role)) {
    return { success: false, error: 'Unauthorized: Manager, Admin or Pharmacist authorization required.' };
  }

  const cleanTitle = (data.title || '').trim();
  const cleanRecipient = (data.recipientName || '').trim();

  if (!cleanTitle) {
    return { success: false, error: 'Requisition title is required.' };
  }
  if (!cleanRecipient) {
    return { success: false, error: 'Recipient agency, bulk seller, or hospital name is required.' };
  }
  if (!data.items || data.items.length === 0) {
    return { success: false, error: 'At least one drug, IV fluid, or surgical consumable item must be included.' };
  }

  try {
    const now = Date.now();
    const year = new Date().getFullYear();
    const countRow = sqlite
      .prepare('SELECT COUNT(*) as count FROM hospital_material_requisitions')
      .get() as { count: number };
    const indentNo = `REQ-${year}-${String((countRow?.count || 0) + 1001).padStart(4, '0')}`;

    const totalEstimatedAmount = data.items.reduce((sum, item) => {
      const price = Number(item.totalEstimatedPrice) || (Number(item.quantityRequired) * Number(item.estimatedUnitPrice || 0));
      return sum + (Number.isFinite(price) ? price : 0);
    }, 0);

    const initialStatus = data.status || 'DRAFT';
    const isApprovedNow = initialStatus === 'APPROVED' || initialStatus === 'ISSUED';
    const approverName = isApprovedNow ? (user?.name || 'Authorized Medical Officer') : null;

    const sealHash = calculateRequisitionDigitalSeal({
      indentNo,
      recipientName: cleanRecipient,
      department: data.department || 'CENTRAL_PHARMACY',
      totalEstimatedAmount,
      itemCount: data.items.length,
      requestedByName: user?.name || role,
      createdAt: now,
    });

    const res = sqlite
      .prepare(`
        INSERT INTO hospital_material_requisitions (
          indent_no, title, recipient_type, recipient_name, recipient_contact, recipient_address,
          category, priority, department, items_json, total_estimated_amount, required_by_date,
          status, notes_and_terms, digital_seal_hash, requested_by_name, requested_by_role,
          approved_by_name, approved_at, issued_at, received_date, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        indentNo,
        cleanTitle.slice(0, 250),
        data.recipientType || 'PHARMACY_AGENCY',
        cleanRecipient.slice(0, 200),
        data.recipientContact?.trim().slice(0, 150) || null,
        data.recipientAddress?.trim().slice(0, 300) || null,
        data.category || 'ALL',
        data.priority || 'ROUTINE',
        data.department || 'CENTRAL_PHARMACY',
        JSON.stringify(data.items),
        Math.round(totalEstimatedAmount * 100) / 100,
        data.requiredByDate?.trim() || null,
        initialStatus,
        data.notesAndTerms?.trim() || null,
        sealHash,
        user?.name || role,
        role,
        approverName,
        isApprovedNow ? now : null,
        initialStatus === 'ISSUED' ? now : null,
        null,
        now,
        now
      );

    const insertedId = Number(res.lastInsertRowid);

    await logAuditEvent({
      action: 'MATERIAL_REQUISITION_CREATED',
      actorRole: role.toUpperCase(),
      details: `Created requisition ${indentNo} (${cleanTitle}) for ${cleanRecipient}. ${data.items.length} items. Status: ${initialStatus}`,
      status: 'SUCCESS',
    });

    revalidatePath('/requisitions');
    revalidatePath('/manager');
    revalidatePath('/inventory');

    return { success: true, requisitionId: insertedId, indentNo };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('Failed to create material requisition:', err);
    return { success: false, error: msg };
  }
}

/**
 * Updates an existing draft or pending material requisition.
 */
export async function updateMaterialRequisition(
  id: number,
  data: {
    title: string;
    recipientType: RequisitionRecipientType;
    recipientName: string;
    recipientContact?: string;
    recipientAddress?: string;
    category: 'ALL' | 'DRUGS' | 'IV_FLUIDS' | 'SURGICAL_MATERIALS' | 'MIXED';
    priority: RequisitionPriority;
    department: RequisitionDepartment;
    items: RequisitionMaterialItem[];
    requiredByDate?: string;
    notesAndTerms?: string;
    status?: RequisitionStatus;
  }
): Promise<{ success: boolean; error?: string }> {
  await requirePermission('inventory:manage', '/requisitions');
  const role = await getCurrentUserRole();
  if (!isHospitalManager(role) && !isDoctor(role) && !isPharmacist(role)) {
    return { success: false, error: 'Unauthorized: Manager, Doctor or Pharmacist authorization required.' };
  }

  try {
    const existing = sqlite
      .prepare('SELECT * FROM hospital_material_requisitions WHERE id = ?')
      .get(id) as {
        id: number;
        indent_no: string;
        status: RequisitionStatus;
        title: string;
        recipient_type: RequisitionRecipientType;
        recipient_name: string;
        recipient_contact: string | null;
        recipient_address: string | null;
        category: HospitalMaterialRequisition['category'];
        priority: RequisitionPriority;
        department: RequisitionDepartment;
        items_json: string;
        required_by_date: string | null;
        notes_and_terms: string | null;
        requested_by_name: string;
        created_at: number;
      } | undefined;

    if (!existing) {
      return { success: false, error: 'Requisition not found.' };
    }

    if (existing.status !== 'DRAFT' && existing.status !== 'PENDING_APPROVAL') {
      return {
        success: false,
        error: `Requisition in ${existing.status} status cannot be edited. Only DRAFT or PENDING_APPROVAL requisitions can be modified.`,
      };
    }

    const cleanTitle = (data.title || existing.title).trim();
    const cleanRecipient = (data.recipientName || existing.recipient_name).trim();
    const now = Date.now();

    const totalEstimatedAmount = data.items.reduce((sum, item) => {
      const price = Number(item.totalEstimatedPrice) || (Number(item.quantityRequired) * Number(item.estimatedUnitPrice || 0));
      return sum + (Number.isFinite(price) ? price : 0);
    }, 0);

    const sealHash = calculateRequisitionDigitalSeal({
      indentNo: existing.indent_no,
      recipientName: cleanRecipient,
      department: data.department || existing.department,
      totalEstimatedAmount,
      itemCount: data.items.length,
      requestedByName: existing.requested_by_name,
      createdAt: existing.created_at,
    });

    sqlite
      .prepare(`
        UPDATE hospital_material_requisitions SET
          title = ?,
          recipient_type = ?,
          recipient_name = ?,
          recipient_contact = ?,
          recipient_address = ?,
          category = ?,
          priority = ?,
          department = ?,
          items_json = ?,
          total_estimated_amount = ?,
          required_by_date = ?,
          status = COALESCE(?, status),
          notes_and_terms = ?,
          digital_seal_hash = ?,
          updated_at = ?
        WHERE id = ?
      `)
      .run(
        cleanTitle,
        data.recipientType,
        cleanRecipient,
        data.recipientContact?.trim() || null,
        data.recipientAddress?.trim() || null,
        data.category,
        data.priority,
        data.department,
        JSON.stringify(data.items),
        Math.round(totalEstimatedAmount * 100) / 100,
        data.requiredByDate?.trim() || null,
        data.status || null,
        data.notesAndTerms?.trim() || null,
        sealHash,
        now,
        id
      );

    await logAuditEvent({
      action: 'MATERIAL_REQUISITION_UPDATED',
      actorRole: role.toUpperCase(),
      details: `Updated requisition ${existing.indent_no} (${cleanTitle}). Items count: ${data.items.length}`,
      status: 'SUCCESS',
    });

    revalidatePath('/requisitions');
    revalidatePath('/manager');
    revalidatePath('/inventory');

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('Failed to update material requisition:', err);
    return { success: false, error: msg };
  }
}

/**
 * Formally approves and issues the requisition with digital seal stamp.
 */
export async function approveAndIssueRequisition(
  id: number,
  action: 'APPROVE' | 'ISSUE' | 'SEND_TO_SELLER' = 'ISSUE'
): Promise<{ success: boolean; error?: string }> {
  await requirePermission('inventory:manage', '/requisitions');
  const role = await getCurrentUserRole();
  const user = await getCurrentUser();

  if (!isHospitalManager(role) && !isDoctor(role)) {
    return { success: false, error: 'Unauthorized: Hospital Manager or Doctor authorization required to approve/issue requisitions.' };
  }

  try {
    const req = sqlite
      .prepare('SELECT * FROM hospital_material_requisitions WHERE id = ?')
      .get(id) as {
        id: number;
        indent_no: string;
        title: string;
        recipient_name: string;
        items_json: string;
        total_estimated_amount: number;
        approved_by_name: string | null;
        approved_at: number | null;
        issued_at: number | null;
      } | undefined;

    if (!req) {
      return { success: false, error: 'Requisition not found.' };
    }

    const now = Date.now();
    let newStatus: RequisitionStatus = 'ISSUED';
    if (action === 'APPROVE') newStatus = 'APPROVED';
    if (action === 'SEND_TO_SELLER') newStatus = 'SENT_TO_SELLER';

    sqlite
      .prepare(`
        UPDATE hospital_material_requisitions SET
          status = ?,
          approved_by_name = COALESCE(approved_by_name, ?),
          approved_at = COALESCE(approved_at, ?),
          issued_at = COALESCE(issued_at, ?),
          updated_at = ?
        WHERE id = ?
      `)
      .run(
        newStatus,
        user?.name || 'Authorized Medical Officer',
        now,
        newStatus === 'ISSUED' || newStatus === 'SENT_TO_SELLER' ? now : null,
        now,
        id
      );

    await logAuditEvent({
      action: 'MATERIAL_REQUISITION_ISSUED',
      actorRole: role.toUpperCase(),
      details: `Requisition ${req.indent_no} transitioned to ${newStatus} by ${user?.name || role}`,
      status: 'SUCCESS',
    });

    revalidatePath('/requisitions');
    revalidatePath('/manager');
    revalidatePath('/inventory');

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Updates status (e.g. Cancelled, Sent to Seller).
 */
export async function updateRequisitionStatus(
  id: number,
  status: RequisitionStatus
): Promise<{ success: boolean; error?: string }> {
  await requirePermission('inventory:manage', '/requisitions');
  const role = await getCurrentUserRole();
  const user = await getCurrentUser();

  if (!isHospitalManager(role) && !isDoctor(role) && !isPharmacist(role)) {
    return { success: false, error: 'Unauthorized: Manager, Doctor or Pharmacist authorization required.' };
  }

  const ALLOWED_STATUSES: RequisitionStatus[] = [
    'DRAFT',
    'PENDING_APPROVAL',
    'APPROVED',
    'ISSUED',
    'SENT_TO_SELLER',
    'PARTIALLY_RECEIVED',
    'FULFILLED',
    'CANCELLED',
  ];
  if (!ALLOWED_STATUSES.includes(status)) {
    return { success: false, error: 'Invalid requisition status.' };
  }

  try {
    const existing = sqlite
      .prepare('SELECT id, indent_no, status FROM hospital_material_requisitions WHERE id = ?')
      .get(id) as { id: number; indent_no: string; status: string } | undefined;

    if (!existing) {
      return { success: false, error: 'Requisition not found.' };
    }

    if (existing.status === 'FULFILLED' && status !== 'FULFILLED') {
      return {
        success: false,
        error: 'Cannot alter status of a fulfilled requisition where inventory has already been inwarded to stock.',
      };
    }

    const now = Date.now();
    sqlite
      .prepare('UPDATE hospital_material_requisitions SET status = ?, updated_at = ? WHERE id = ?')
      .run(status, now, id);

    await logAuditEvent({
      action: 'MATERIAL_REQUISITION_STATUS_CHANGED',
      actorRole: role.toUpperCase(),
      details: `Requisition #${id} status changed to ${status} by ${user?.name || role}`,
      status: 'SUCCESS',
    });

    revalidatePath('/requisitions');
    revalidatePath('/manager');
    revalidatePath('/inventory');

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Receives consignment delivery from the bulk seller or pharmacy agency and
 * automatically inwards stock directly into pharmacy inventory / transactions.
 */
export async function receiveAndInwardRequisitionItems(data: {
  requisitionId: number;
  deliveryNotes?: string;
  itemsReceived: {
    itemId: string;
    itemName: string;
    category: RequisitionItemCategory;
    quantityReceived: number;
    batchNo: string;
    expiryDate: string;
    purchaseCost?: number;
    mrp?: number;
    sellingPrice?: number;
    rackLocation?: string;
  }[];
}): Promise<{ success: boolean; inwardCount?: number; error?: string }> {
  await requirePermission('inventory:manage', '/requisitions');
  const role = await getCurrentUserRole();
  const user = await getCurrentUser();

  if (!isHospitalManager(role) && !isDoctor(role) && !isPharmacist(role)) {
    return { success: false, error: 'Unauthorized: Staff authorization required to inward inventory.' };
  }

  try {
    const req = sqlite
      .prepare('SELECT * FROM hospital_material_requisitions WHERE id = ?')
      .get(data.requisitionId) as {
        id: number;
        indent_no: string;
        status: RequisitionStatus;
        recipient_name: string;
        items_json: string;
      } | undefined;

    if (!req) {
      return { success: false, error: 'Requisition not found.' };
    }

    if (req.status === 'CANCELLED') {
      return { success: false, error: 'Cannot receive items against a cancelled requisition.' };
    }
    if (req.status === 'DRAFT') {
      return { success: false, error: 'Requisition must be approved or issued before receiving deliveries.' };
    }
    if (req.status === 'FULFILLED') {
      return { success: false, error: 'This requisition has already been completely fulfilled.' };
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const now = Date.now();
    let inwardCount = 0;

    // Execute atomic transaction for inventory mutation & transaction log
    const inwardTx = sqlite.transaction(() => {
      // Process each received item
      for (const item of data.itemsReceived) {
        const qty = Number(item.quantityReceived);
        if (!Number.isFinite(qty) || qty <= 0) continue;

        const cleanBatch = (item.batchNo || `BATCH-${Date.now().toString().slice(-6)}`).trim().toUpperCase();
        const cleanExpiry = (item.expiryDate || '2028-12-31').trim();
        const cleanCost = Math.max(0, Number(item.purchaseCost) || 0);
        const cleanMrp = Math.max(cleanCost, Number(item.mrp) || Math.round(cleanCost * 1.35));
        const cleanSelling = Math.max(0, Number(item.sellingPrice) || cleanMrp);

        // Check if medicine with this name and batch already exists in pharmacy_inventory
        const existingPharmacy = sqlite
          .prepare('SELECT id, quantity_in_stock FROM pharmacy_inventory WHERE medicine_name LIKE ? AND batch_no = ? LIMIT 1')
          .get(item.itemName.trim(), cleanBatch) as { id: number; quantity_in_stock: number } | undefined;

        let inventoryId: number;

        if (existingPharmacy) {
          inventoryId = existingPharmacy.id;
          sqlite
            .prepare('UPDATE pharmacy_inventory SET quantity_in_stock = quantity_in_stock + ?, updated_at = ? WHERE id = ?')
            .run(qty, now, inventoryId);
        } else {
          // Map category to pharmacy format
          let pharmacyCat = 'Tablet';
          if (item.category === 'IV_FLUID') pharmacyCat = 'IV Fluid';
          else if (item.category === 'SURGICAL_MATERIAL') pharmacyCat = 'Surgical Consumable';
          else if (item.itemName.toLowerCase().includes('inj')) pharmacyCat = 'Injection';
          else if (item.itemName.toLowerCase().includes('syr')) pharmacyCat = 'Syrup';
          else if (item.itemName.toLowerCase().includes('cap')) pharmacyCat = 'Capsule';

          const insRes = sqlite
            .prepare(`
              INSERT INTO pharmacy_inventory (
                medicine_name, brand_name, category, batch_no, expiry_date,
                quantity_in_stock, min_threshold, purchase_cost, mrp, selling_price,
                rack_location, supplier_name, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `)
            .run(
              item.itemName.trim(),
              null,
              pharmacyCat,
              cleanBatch,
              cleanExpiry,
              qty,
              20,
              cleanCost,
              cleanMrp,
              cleanSelling,
              item.rackLocation?.trim() || 'Central Receiving Bay',
              req.recipient_name,
              now,
              now
            );
          inventoryId = Number(insRes.lastInsertRowid);
        }

        // Record inward transaction
        sqlite
          .prepare(`
            INSERT INTO pharmacy_transactions (
              inventory_id, type, quantity, remarks, created_at
            ) VALUES (?, 'INWARD', ?, ?, ?)
          `)
          .run(
            inventoryId,
            qty,
            `Inwarded from Requisition #${req.indent_no} (${req.recipient_name}) by ${user?.name || role}`,
            now
          );

        inwardCount++;
      }

      // Update requisition items JSON with received quantities & batch numbers
      let originalItems: RequisitionMaterialItem[] = [];
      try {
        originalItems = JSON.parse(req.items_json || '[]');
      } catch {
        originalItems = [];
      }

      const updatedItems = originalItems.map((orig) => {
        const matched = data.itemsReceived.find((rx) => rx.itemId === orig.id || rx.itemName.toLowerCase() === orig.name.toLowerCase());
        if (matched) {
          const addQty = Number(matched.quantityReceived) || 0;
          return {
            ...orig,
            receivedQuantity: (orig.receivedQuantity || 0) + (addQty > 0 ? addQty : 0),
            batchNoReceived: matched.batchNo,
            expiryDateReceived: matched.expiryDate,
          };
        }
        return orig;
      });

      // Check if fully or partially fulfilled
      const totalRequired = updatedItems.reduce((s, i) => s + (i.quantityRequired || 0), 0);
      const totalReceived = updatedItems.reduce((s, i) => s + (i.receivedQuantity || 0), 0);
      const newStatus: RequisitionStatus = totalReceived >= totalRequired ? 'FULFILLED' : 'PARTIALLY_RECEIVED';

      sqlite
        .prepare(`
          UPDATE hospital_material_requisitions SET
            status = ?,
            received_date = ?,
            items_json = ?,
            updated_at = ?
          WHERE id = ?
        `)
        .run(newStatus, todayStr, JSON.stringify(updatedItems), now, req.id);

      return newStatus;
    });

    const finalStatus = inwardTx();

    await logAuditEvent({
      action: 'MATERIAL_REQUISITION_RECEIVED',
      actorRole: role.toUpperCase(),
      details: `Received delivery for ${req.indent_no} from ${req.recipient_name}. ${inwardCount} items inwarded to stock. New status: ${finalStatus}`,
      status: 'SUCCESS',
    });

    revalidatePath('/requisitions');
    revalidatePath('/manager');
    revalidatePath('/inventory');

    return { success: true, inwardCount };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('Failed to receive requisition delivery:', err);
    return { success: false, error: msg };
  }
}

/**
 * Scans both pharmacy inventory and hospital assets for items at or below minimum threshold.
 * Returns ready-to-use RequisitionMaterialItem list for 1-click requisition generation.
 */
export async function getLowStockInventoryForRequisition(): Promise<RequisitionMaterialItem[]> {
  await requirePermission('inventory:view', '/requisitions');

  try {
    const lowStockPharm = sqlite
      .prepare(`
        SELECT id, medicine_name, category, brand_name, quantity_in_stock, min_threshold, purchase_cost
        FROM pharmacy_inventory
        WHERE quantity_in_stock <= min_threshold
        ORDER BY (min_threshold - quantity_in_stock) DESC
      `)
      .all() as {
        id: number;
        medicine_name: string;
        category: string;
        brand_name?: string | null;
        quantity_in_stock: number;
        min_threshold: number;
        purchase_cost: number;
      }[];

    const lowStockAssets = sqlite
      .prepare(`
        SELECT id, name, category, unit, quantity_in_stock, min_threshold, purchase_cost
        FROM hospital_assets
        WHERE quantity_in_stock <= min_threshold
        ORDER BY (min_threshold - quantity_in_stock) DESC
      `)
      .all() as {
        id: number;
        name: string;
        category: string;
        unit: string;
        quantity_in_stock: number;
        min_threshold: number;
        purchase_cost: number;
      }[];

    const result: RequisitionMaterialItem[] = [];

    // Map pharmacy items (Drugs, IV Fluids, Consumables)
    for (const item of lowStockPharm) {
      let cat: RequisitionItemCategory = 'DRUG';
      let unit = 'Strips / Vials';

      if (item.category === 'IV Fluid') {
        cat = 'IV_FLUID';
        unit = 'Bottles';
      } else if (item.category === 'Surgical Consumable') {
        cat = 'SURGICAL_MATERIAL';
        unit = 'Pcs';
      } else if (item.category === 'Injection') {
        unit = 'Vials / Ampoules';
      }

      const shortfall = Math.max(10, (item.min_threshold * 2) - item.quantity_in_stock);
      const estPrice = item.purchase_cost || 0;

      result.push({
        id: `pharm-${item.id}-${Date.now().toString().slice(-4)}`,
        name: item.medicine_name,
        category: cat,
        preferredBrand: item.brand_name || undefined,
        quantityRequired: shortfall,
        unit,
        currentStock: item.quantity_in_stock,
        estimatedUnitPrice: estPrice,
        totalEstimatedPrice: Math.round(shortfall * estPrice * 100) / 100,
        urgencyReason: `Stock level ${item.quantity_in_stock} <= min threshold ${item.min_threshold}`,
      });
    }

    // Map hospital asset items (Surgical Instruments, Consumables)
    for (const asset of lowStockAssets) {
      const shortfall = Math.max(2, (asset.min_threshold * 2) - asset.quantity_in_stock);
      const estPrice = asset.purchase_cost || 0;

      result.push({
        id: `asset-${asset.id}-${Date.now().toString().slice(-4)}`,
        name: asset.name,
        category: 'SURGICAL_MATERIAL',
        quantityRequired: shortfall,
        unit: asset.unit || 'units',
        currentStock: asset.quantity_in_stock,
        estimatedUnitPrice: estPrice,
        totalEstimatedPrice: Math.round(shortfall * estPrice * 100) / 100,
        urgencyReason: `Threshold alert (${asset.quantity_in_stock}/${asset.min_threshold})`,
      });
    }

    return result;
  } catch (err) {
    console.error('Failed to get low stock items for requisition:', err);
    return [];
  }
}

/**
 * Deletes a draft or cancelled requisition.
 */
export async function deleteMaterialRequisition(id: number): Promise<{ success: boolean; error?: string }> {
  await requirePermission('inventory:manage', '/requisitions');
  const role = await getCurrentUserRole();
  const user = await getCurrentUser();

  if (!isHospitalManager(role) && !isDoctor(role)) {
    return {
      success: false,
      error: 'Unauthorized: Hospital Manager or Chief Medical Officer authorization required to delete requisitions.',
    };
  }

  try {
    const req = sqlite
      .prepare('SELECT id, indent_no, status FROM hospital_material_requisitions WHERE id = ?')
      .get(id) as { id: number; indent_no: string; status: string } | undefined;

    if (!req) {
      return { success: false, error: 'Requisition not found.' };
    }

    if (req.status !== 'DRAFT' && req.status !== 'CANCELLED') {
      return { success: false, error: 'Only DRAFT or CANCELLED requisitions can be deleted.' };
    }

    sqlite.prepare('DELETE FROM hospital_material_requisitions WHERE id = ?').run(id);

    await logAuditEvent({
      action: 'MATERIAL_REQUISITION_DELETED',
      actorRole: role.toUpperCase(),
      details: `Deleted requisition ${req.indent_no} by ${user?.name || role}`,
      status: 'SUCCESS',
    });

    revalidatePath('/requisitions');
    revalidatePath('/manager');
    revalidatePath('/inventory');

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}
