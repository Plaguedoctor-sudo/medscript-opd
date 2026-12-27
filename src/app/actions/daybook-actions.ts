'use server';

import { sqlite } from '@/db';
import {
  requirePermission,
  getCurrentUserRole,
  getCurrentUser,
  isDoctor,
  isHospitalManager,
} from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import { revalidatePath } from 'next/cache';
import {
  DailyFlowSummary,
  DailyGainLossSummary,
  DailyCashbookSummary,
  HospitalCashExpense,
  HospitalDaybookClosure,
  HospitalExpenseCategory,
  MaterialFlowItem,
  MoneyTransactionItem,
} from '@/types';
import { calculateDaybookDigitalSeal } from '@/lib/daybook-security';

export interface DailyOperationsAuditResult {
  date: string;
  flow: DailyFlowSummary;
  gainLoss: DailyGainLossSummary;
  cashbook: DailyCashbookSummary;
  closure: HospitalDaybookClosure | null;
  expenses: HospitalCashExpense[];
  clinicSettings: {
    clinicName: string;
    doctorName: string;
    qualifications: string;
    regNumber: string;
    address: string;
    contact: string;
    gstNumber?: string | null;
  } | null;
}

function getLocalDateString(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Retrieves the comprehensive daily flow of things, gain/loss calculations,
 * and money account transaction audit for a specified calendar date.
 */
export async function getDailyOperationsReport(
  dateStr?: string
): Promise<DailyOperationsAuditResult> {
  await requirePermission('inventory:view', '/daybook');

  const targetDate = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? dateStr
    : getLocalDateString();

  // Day timestamps (both ms epoch and seconds epoch to support both Drizzle and raw SQLite records)
  const startOfDayMs = new Date(`${targetDate}T00:00:00.000`).getTime();
  const endOfDayMs = new Date(`${targetDate}T23:59:59.999`).getTime();
  const startOfDaySec = Math.floor(startOfDayMs / 1000);
  const endOfDaySec = Math.floor(endOfDayMs / 1000);

  try {
    // ----------------------------------------------------
    // 1. MATERIAL / STOCK FLOW (INWARD, DISPATCH, CONSUMED, WASTED)
    // ----------------------------------------------------

    // A. Inward items from pharmacy_transactions
    const inwardRows = sqlite
      .prepare(`
        SELECT pt.quantity, pt.remarks, pt.created_at, pi.medicine_name, pi.category, pi.purchase_cost
        FROM pharmacy_transactions pt
        JOIN pharmacy_inventory pi ON pt.inventory_id = pi.id
        WHERE pt.type = 'INWARD' AND (
          (pt.created_at >= ? AND pt.created_at <= ?) OR
          (pt.created_at >= ? AND pt.created_at <= ?)
        )
        ORDER BY pt.created_at DESC
      `)
      .all(startOfDayMs, endOfDayMs, startOfDaySec, endOfDaySec) as Array<{
        medicine_name: string;
        category: string | null;
        quantity: number;
        remarks: string | null;
        purchase_cost: number | null;
      }>;

    const inwardItems: MaterialFlowItem[] = inwardRows.map((r) => ({
      name: r.medicine_name,
      category: r.category || 'Drug',
      quantity: r.quantity,
      unit: r.category === 'IV Fluid' ? 'Bottles' : r.category === 'Surgical Consumable' ? 'Pcs' : 'Units',
      type: 'INWARD',
      detail: r.remarks || 'Stock received',
      costValuation: Math.round((r.quantity * (r.purchase_cost || 0)) * 100) / 100,
    }));

    // B. Dispatched items from hospital_department_dispatches
    const dispatchRows = sqlite
      .prepare(`
        SELECT asset_name, category, quantity, unit, target_department, recipient_staff, dispatch_no
        FROM hospital_department_dispatches
        WHERE dispatch_date = ?
        ORDER BY created_at DESC
      `)
      .all(targetDate) as Array<{
        asset_name: string;
        category: string;
        quantity: number;
        unit: string;
        target_department: string;
        recipient_staff: string;
        dispatch_no: string;
      }>;

    const dispatchedItems: MaterialFlowItem[] = dispatchRows.map((r) => ({
      name: r.asset_name,
      category: r.category,
      quantity: r.quantity,
      unit: r.unit,
      type: 'DISPATCHED',
      detail: `To ${r.target_department.replace('_', ' ')} (${r.recipient_staff}) - ${r.dispatch_no}`,
    }));

    // C. Consumed / Dispensed items from pharmacy_transactions
    const dispensedRows = sqlite
      .prepare(`
        SELECT pt.quantity, pt.remarks, pt.created_at, pi.medicine_name, pi.category, pi.purchase_cost, pi.selling_price
        FROM pharmacy_transactions pt
        JOIN pharmacy_inventory pi ON pt.inventory_id = pi.id
        WHERE pt.type = 'DISPENSED' AND (
          (pt.created_at >= ? AND pt.created_at <= ?) OR
          (pt.created_at >= ? AND pt.created_at <= ?)
        )
        ORDER BY pt.created_at DESC
      `)
      .all(startOfDayMs, endOfDayMs, startOfDaySec, endOfDaySec) as Array<{
        medicine_name: string;
        category: string | null;
        quantity: number;
        remarks: string | null;
        purchase_cost: number | null;
      }>;

    let totalCogs = 0;
    const consumedItems: MaterialFlowItem[] = dispensedRows.map((r) => {
      const cogs = (r.quantity || 0) * (r.purchase_cost || 0);
      totalCogs += cogs;
      return {
        name: r.medicine_name,
        category: r.category || 'Drug',
        quantity: r.quantity,
        unit: r.category === 'IV Fluid' ? 'Bottles' : r.category === 'Surgical Consumable' ? 'Pcs' : 'Units',
        type: 'CONSUMED',
        detail: r.remarks || 'Dispensed to Patient',
        costValuation: Math.round(cogs * 100) / 100,
      };
    });

    // D. Wasted / Expired / Damaged items from pharmacy_transactions
    const wastedRows = sqlite
      .prepare(`
        SELECT pt.type, pt.quantity, pt.remarks, pi.medicine_name, pi.category, pi.purchase_cost
        FROM pharmacy_transactions pt
        JOIN pharmacy_inventory pi ON pt.inventory_id = pi.id
        WHERE pt.type IN ('EXPIRED', 'ADJUSTMENT') AND (
          (pt.created_at >= ? AND pt.created_at <= ?) OR
          (pt.created_at >= ? AND pt.created_at <= ?)
        )
        ORDER BY pt.created_at DESC
      `)
      .all(startOfDayMs, endOfDayMs, startOfDaySec, endOfDaySec) as Array<{
        type: string;
        medicine_name: string;
        category: string | null;
        quantity: number;
        remarks: string | null;
        purchase_cost: number | null;
      }>;

    let expiredLoss = 0;
    let damagedLoss = 0;

    const wastedItems: MaterialFlowItem[] = wastedRows.map((r) => {
      const lossVal = (r.quantity || 0) * (r.purchase_cost || 0);
      if (r.type === 'EXPIRED') {
        expiredLoss += lossVal;
      } else {
        damagedLoss += lossVal;
      }
      return {
        name: r.medicine_name,
        category: r.category || 'Consumable',
        quantity: r.quantity,
        unit: r.category === 'IV Fluid' ? 'Bottles' : 'Units',
        type: 'WASTED',
        detail: `${r.type}: ${r.remarks || 'Stock write-off'}`,
        costValuation: Math.round(lossVal * 100) / 100,
      };
    });

    const flowSummary: DailyFlowSummary = {
      date: targetDate,
      totalInwardCount: inwardItems.reduce((s, i) => s + i.quantity, 0),
      totalDispatchedCount: dispatchedItems.reduce((s, i) => s + i.quantity, 0),
      totalConsumedCount: consumedItems.reduce((s, i) => s + i.quantity, 0),
      totalWastedCount: wastedItems.reduce((s, i) => s + i.quantity, 0),
      inwardItems,
      dispatchedItems,
      consumedItems,
      wastedItems,
    };

    // ----------------------------------------------------
    // 2. FINANCIAL REVENUE, EXPENSES & GAIN/LOSS ACCOUNTING
    // ----------------------------------------------------

    // A. Revenue Inflows from Invoices
    const invoiceRows = sqlite
      .prepare(`
        SELECT inv.id, inv.invoice_no, inv.total_amount, inv.payment_method, inv.payment_status, inv.created_at, p.name as patient_name
        FROM invoices inv
        LEFT JOIN patients p ON inv.patient_id = p.id
        WHERE inv.payment_status = 'PAID' AND (
          (inv.created_at >= ? AND inv.created_at <= ?) OR
          (inv.created_at >= ? AND inv.created_at <= ?)
        )
        ORDER BY inv.created_at DESC
      `)
      .all(startOfDayMs, endOfDayMs, startOfDaySec, endOfDaySec) as Array<{
        id: number;
        invoice_no: string;
        total_amount: number | null;
        payment_method: string | null;
        created_at: number | null;
        patient_name: string | null;
      }>;

    let invoiceCash = 0;
    let invoiceUpi = 0;
    let invoiceCard = 0;
    let invoiceOther = 0;

    const moneyTransactions: MoneyTransactionItem[] = [];

    for (const inv of invoiceRows) {
      const amt = Number(inv.total_amount) || 0;
      const method = (inv.payment_method || 'Cash').toUpperCase();

      if (method.includes('CASH')) invoiceCash += amt;
      else if (method.includes('UPI')) invoiceUpi += amt;
      else if (method.includes('CARD')) invoiceCard += amt;
      else invoiceOther += amt;

      const rawTs = Number(inv.created_at);
      const invMs = rawTs > 0 && rawTs < 10000000000 ? rawTs * 1000 : rawTs;
      const timeStr = inv.created_at
        ? new Date(invMs).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
        : '—';

      moneyTransactions.push({
        id: `inv-${inv.id}`,
        time: timeStr,
        type: 'INFLOW_INVOICE',
        referenceNo: inv.invoice_no,
        entityName: inv.patient_name || 'Walk-in Patient',
        paymentMethod: (inv.payment_method || 'Cash') as MoneyTransactionItem['paymentMethod'],
        amount: amt,
        details: 'Invoice Payment Received',
      });
    }

    // B. IPD Deposits collected today
    const depositRows = sqlite
      .prepare(`
        SELECT dep.id, dep.receipt_no, dep.amount, dep.payment_method, dep.type, dep.created_at, p.name as patient_name
        FROM ipd_deposits dep
        LEFT JOIN patients p ON dep.patient_id = p.id
        WHERE (
          (dep.created_at >= ? AND dep.created_at <= ?) OR
          (dep.created_at >= ? AND dep.created_at <= ?)
        )
        ORDER BY dep.created_at DESC
      `)
      .all(startOfDayMs, endOfDayMs, startOfDaySec, endOfDaySec) as Array<{
        id: number;
        receipt_no: string;
        amount: number | null;
        payment_method: string | null;
        type: string | null;
        created_at: number | null;
        patient_name: string | null;
      }>;

    let depositCash = 0;
    let depositUpi = 0;
    let depositCard = 0;

    for (const dep of depositRows) {
      const amt = Number(dep.amount) || 0;
      const method = (dep.payment_method || 'Cash').toUpperCase();

      if (method.includes('CASH')) depositCash += amt;
      else if (method.includes('UPI')) depositUpi += amt;
      else if (method.includes('CARD')) depositCard += amt;

      const rawDepTs = Number(dep.created_at);
      const depMs = rawDepTs > 0 && rawDepTs < 10000000000 ? rawDepTs * 1000 : rawDepTs;
      const timeStr = dep.created_at
        ? new Date(depMs).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
        : '—';

      moneyTransactions.push({
        id: `dep-${dep.id}`,
        time: timeStr,
        type: 'INFLOW_DEPOSIT',
        referenceNo: dep.receipt_no,
        entityName: dep.patient_name || 'Admitted Patient',
        paymentMethod: (dep.payment_method || 'Cash') as MoneyTransactionItem['paymentMethod'],
        amount: amt,
        details: `IPD ${dep.type || 'Deposit'} Received`,
      });
    }

    // C. Operating Expenses Paid Out today
    const expenseRows = sqlite
      .prepare(`
        SELECT id, voucher_no, expense_date, category, description, amount, payment_method, paid_to, approved_by, receipt_ref, created_at
        FROM hospital_cash_expenses
        WHERE expense_date = ?
        ORDER BY created_at DESC
      `)
      .all(targetDate) as Array<{
        id: number;
        voucher_no: string;
        expense_date: string;
        category: string;
        description: string;
        amount: number;
        payment_method: string;
        paid_to: string;
        approved_by: string | null;
        receipt_ref: string | null;
        created_at: number | null;
      }>;

    const expensesList: HospitalCashExpense[] = expenseRows.map((r) => ({
      id: r.id,
      voucherNo: r.voucher_no,
      expenseDate: r.expense_date,
      category: r.category as HospitalExpenseCategory,
      description: r.description,
      amount: r.amount,
      paymentMethod: r.payment_method as HospitalCashExpense['paymentMethod'],
      paidTo: r.paid_to,
      approvedBy: r.approved_by || '',
      receiptRef: r.receipt_ref,
      createdAt: r.created_at ? new Date(r.created_at) : null,
    }));

    let expenseCash = 0;
    let expenseDigital = 0;

    for (const exp of expensesList) {
      const amt = Number(exp.amount) || 0;
      if (exp.paymentMethod.toUpperCase().includes('CASH')) {
        expenseCash += amt;
      } else {
        expenseDigital += amt;
      }

      const timeStr = exp.createdAt
        ? exp.createdAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
        : '—';

      moneyTransactions.push({
        id: `exp-${exp.id}`,
        time: timeStr,
        type: 'OUTFLOW_EXPENSE',
        referenceNo: exp.voucherNo,
        entityName: exp.paidTo,
        paymentMethod: exp.paymentMethod,
        amount: amt,
        details: `${exp.category.replace('_', ' ')}: ${exp.description}`,
      });
    }

    // Totals calculations
    const totalCashInflow = invoiceCash + depositCash;
    const totalUpiInflow = invoiceUpi + depositUpi;
    const totalCardInflow = invoiceCard + depositCard;
    const totalRevenue = totalCashInflow + totalUpiInflow + totalCardInflow + invoiceOther;

    const totalOperatingExpenses = expenseCash + expenseDigital;

    // Gross Gain: Trading margin on medicines/services sold
    const grossTradingGain = totalRevenue - totalCogs;

    // Net Operating Gain / Loss for the day:
    // Net Gain = Gross Trading Gain - Expired Losses - Damaged Losses - Operating Expenses
    const netOperatingGain = grossTradingGain - expiredLoss - damagedLoss - totalOperatingExpenses;
    const profitMarginPercent = totalRevenue > 0
      ? Math.round((netOperatingGain / totalRevenue) * 1000) / 10
      : 0;

    const gainLossSummary: DailyGainLossSummary = {
      date: targetDate,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      consultationRevenue: Math.round((invoiceCash + invoiceUpi + invoiceCard + invoiceOther) * 100) / 100,
      pharmacyRevenue: Math.round(totalCogs * 1.35 * 100) / 100,
      ipdRevenue: Math.round((depositCash + depositUpi + depositCard) * 100) / 100,
      totalCogs: Math.round(totalCogs * 100) / 100,
      grossTradingGain: Math.round(grossTradingGain * 100) / 100,
      expiredLoss: Math.round(expiredLoss * 100) / 100,
      damagedLoss: Math.round(damagedLoss * 100) / 100,
      totalOperatingExpenses: Math.round(totalOperatingExpenses * 100) / 100,
      netOperatingGain: Math.round(netOperatingGain * 100) / 100,
      profitMarginPercent,
    };

    // ----------------------------------------------------
    // 3. DAYBOOK CASH DRAWER AUDIT & RECONCILIATION
    // ----------------------------------------------------

    // Check if there was a previous closure or daybook entry for opening cash
    const prevDayClosure = sqlite
      .prepare('SELECT actual_cash_counted, expected_closing_cash FROM hospital_daybook_closures WHERE closure_date < ? ORDER BY closure_date DESC LIMIT 1')
      .get(targetDate) as { actual_cash_counted?: number; expected_closing_cash?: number } | undefined;

    const openingCash = prevDayClosure?.actual_cash_counted ?? prevDayClosure?.expected_closing_cash ?? 2500;

    const totalCashOutflow = expenseCash;
    const expectedClosingCash = openingCash + totalCashInflow - totalCashOutflow;

    // Check if today already has a verified closure
    const closureRow = sqlite
      .prepare('SELECT * FROM hospital_daybook_closures WHERE closure_date = ?')
      .get(targetDate) as {
        id: number;
        closure_date: string;
        opening_cash: number;
        cash_inflow: number;
        upi_inflow: number;
        card_inflow: number;
        total_revenue: number;
        total_cogs: number;
        gross_trading_gain: number;
        expired_loss: number;
        damaged_loss: number;
        total_expenses: number;
        net_day_gain: number;
        expected_closing_cash: number;
        actual_cash_counted: number;
        cash_variance: number;
        items_inwarded_count: number;
        items_dispatched_count: number;
        items_consumed_count: number;
        items_wasted_count: number;
        closure_status: HospitalDaybookClosure['closureStatus'];
        digital_seal_hash: string;
        audited_by_name: string;
        audited_by_role: string;
        notes: string | null;
        closed_at: number | null;
        created_at: number | null;
      } | undefined;

    let closure: HospitalDaybookClosure | null = null;
    if (closureRow) {
      closure = {
        id: closureRow.id,
        closureDate: closureRow.closure_date,
        openingCash: closureRow.opening_cash,
        cashInflow: closureRow.cash_inflow,
        upiInflow: closureRow.upi_inflow,
        cardInflow: closureRow.card_inflow,
        totalRevenue: closureRow.total_revenue,
        totalCogs: closureRow.total_cogs,
        grossTradingGain: closureRow.gross_trading_gain,
        expiredLoss: closureRow.expired_loss,
        damagedLoss: closureRow.damaged_loss,
        totalExpenses: closureRow.total_expenses,
        netDayGain: closureRow.net_day_gain,
        expectedClosingCash: closureRow.expected_closing_cash,
        actualCashCounted: closureRow.actual_cash_counted,
        cashVariance: closureRow.cash_variance,
        itemsInwardedCount: closureRow.items_inwarded_count,
        itemsDispatchedCount: closureRow.items_dispatched_count,
        itemsConsumedCount: closureRow.items_consumed_count,
        itemsWastedCount: closureRow.items_wasted_count,
        closureStatus: closureRow.closure_status,
        digitalSealHash: closureRow.digital_seal_hash,
        auditedByName: closureRow.audited_by_name,
        auditedByRole: closureRow.audited_by_role,
        notes: closureRow.notes,
        closedAt: closureRow.closed_at ? new Date(closureRow.closed_at) : null,
        createdAt: closureRow.created_at ? new Date(closureRow.created_at) : null,
      };
    }

    const cashbookSummary: DailyCashbookSummary = {
      date: targetDate,
      openingCash: closure ? closure.openingCash : openingCash,
      cashInflow: totalCashInflow,
      upiInflow: totalUpiInflow,
      cardInflow: totalCardInflow,
      otherInflow: invoiceOther,
      totalInflow: totalRevenue,
      cashOutflow: totalCashOutflow,
      digitalOutflow: expenseDigital,
      totalOutflow: totalOperatingExpenses,
      expectedClosingCash: closure ? closure.expectedClosingCash : expectedClosingCash,
      actualCashCounted: closure ? closure.actualCashCounted : null,
      cashVariance: closure ? closure.cashVariance : null,
      transactions: moneyTransactions,
    };

    // Clinic settings for official letterhead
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
      date: targetDate,
      flow: flowSummary,
      gainLoss: gainLossSummary,
      cashbook: cashbookSummary,
      closure,
      expenses: expensesList,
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
    console.error('Failed to get daily operations report:', err);
    throw err;
  }
}

/**
 * Records a daily hospital expense / outflow voucher.
 */
export async function recordHospitalExpense(data: {
  expenseDate?: string;
  category: HospitalExpenseCategory;
  description: string;
  amount: number;
  paymentMethod: 'Cash' | 'UPI' | 'Bank Transfer';
  paidTo: string;
  approvedBy?: string;
  receiptRef?: string;
}): Promise<{ success: boolean; voucherNo?: string; error?: string }> {
  const role = await requirePermission('billing:manage', '/daybook');
  const user = await getCurrentUser();

  const cleanDesc = (data.description || '').trim();
  const cleanPaidTo = (data.paidTo || '').trim();
  const amount = Number(data.amount);

  if (!cleanDesc) return { success: false, error: 'Expense description is required.' };
  if (!cleanPaidTo) return { success: false, error: 'Payee name is required.' };
  if (!Number.isFinite(amount) || amount <= 0) return { success: false, error: 'Valid expense amount is required (must be greater than 0).' };

  const ALLOWED_CATEGORIES: HospitalExpenseCategory[] = [
    'VENDOR_PAYMENT',
    'MEDICAL_GAS_OXYGEN',
    'EQUIPMENT_REPAIR',
    'HOUSEKEEPING',
    'STAFF_PETTY_CASH',
    'PATIENT_REFUND',
    'OTHER',
  ];
  if (!ALLOWED_CATEGORIES.includes(data.category)) {
    return { success: false, error: 'Invalid expense category.' };
  }

  const ALLOWED_PAYMENT_METHODS = ['Cash', 'UPI', 'Bank Transfer'] as const;
  const paymentMethod = ALLOWED_PAYMENT_METHODS.includes(data.paymentMethod) ? data.paymentMethod : 'Cash';

  const targetDate = data.expenseDate && /^\d{4}-\d{2}-\d{2}$/.test(data.expenseDate)
    ? data.expenseDate
    : getLocalDateString();

  try {
    const now = Date.now();
    const countRow = sqlite.prepare('SELECT COUNT(*) as count FROM hospital_cash_expenses').get() as { count: number };
    const voucherNo = `EXP-${targetDate.replace(/-/g, '')}-${String((countRow?.count || 0) + 1).padStart(4, '0')}`;

    sqlite
      .prepare(`
        INSERT INTO hospital_cash_expenses (
          voucher_no, expense_date, category, description, amount,
          payment_method, paid_to, approved_by, receipt_ref, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        voucherNo,
        targetDate,
        data.category,
        cleanDesc,
        amount,
        paymentMethod,
        cleanPaidTo,
        data.approvedBy?.trim() || user?.name || role,
        data.receiptRef?.trim() || null,
        now
      );

    await logAuditEvent({
      action: 'HOSPITAL_EXPENSE_RECORDED',
      actorRole: role.toUpperCase(),
      details: `Recorded ${data.category} expense of ₹${amount} (${voucherNo}) paid to ${cleanPaidTo} via ${data.paymentMethod}`,
      status: 'SUCCESS',
    });

    revalidatePath('/daybook');
    revalidatePath('/manager');
    revalidatePath('/billing');

    return { success: true, voucherNo };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('Failed to record hospital expense:', err);
    return { success: false, error: msg };
  }
}

/**
 * Deletes a hospital cash expense voucher.
 */
export async function deleteHospitalExpense(
  id: number
): Promise<{ success: boolean; error?: string }> {
  const role = await requirePermission('billing:manage', '/daybook');
  if (role !== 'admin_doctor' && role !== 'doctor' && role !== 'manager') {
    return { success: false, error: 'Only a doctor or hospital manager may delete expense vouchers.' };
  }
  const user = await getCurrentUser();

  try {
    const exp = sqlite.prepare('SELECT * FROM hospital_cash_expenses WHERE id = ?').get(id) as {
      id: number;
      voucher_no: string;
      amount: number;
    } | undefined;
    if (!exp) return { success: false, error: 'Expense voucher not found.' };

    sqlite.prepare('DELETE FROM hospital_cash_expenses WHERE id = ?').run(id);

    await logAuditEvent({
      action: 'HOSPITAL_EXPENSE_DELETED',
      actorRole: role.toUpperCase(),
      details: `Deleted expense voucher ${exp.voucher_no} (₹${exp.amount}) by ${user?.name || role}`,
      status: 'SUCCESS',
    });

    revalidatePath('/daybook');
    revalidatePath('/manager');
    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
}

/**
 * Formally closes and seals the daily audit Daybook with physical cash count
 * and attaches a deterministic HMAC-SHA256 digital seal.
 */
export async function closeAndSealDaybook(data: {
  date: string;
  openingCash?: number;
  actualCashCounted?: number;
  actualPhysicalCash?: number;
  notes?: string;
}): Promise<{ success: boolean; digitalSeal?: string; closure?: HospitalDaybookClosure; error?: string }> {
  await requirePermission('billing:view', '/daybook');
  const role = await getCurrentUserRole();
  const user = await getCurrentUser();

  if (!isHospitalManager(role) && !isDoctor(role)) {
    return { success: false, error: 'Unauthorized: Hospital Manager or Chief Medical Officer authorization required to close daybook.' };
  }

  const targetDate = data.date;
  if (!targetDate || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    return { success: false, error: 'Valid closure date (YYYY-MM-DD) is required.' };
  }

  try {
    // Generate fresh calculation for the day
    const report = await getDailyOperationsReport(targetDate);
    const expectedCash = report.cashbook.expectedClosingCash;
    const rawActual = data.actualCashCounted ?? data.actualPhysicalCash ?? expectedCash;
    const actualCash = Number(rawActual);
    if (!Number.isFinite(actualCash) || actualCash < 0) {
      return { success: false, error: 'Valid physical cash count (non-negative number) is required.' };
    }
    const cashVariance = Math.round((actualCash - expectedCash) * 100) / 100;
    const now = Date.now();

    const digitalSeal = calculateDaybookDigitalSeal({
      closureDate: targetDate,
      totalRevenue: report.gainLoss.totalRevenue,
      totalCogs: report.gainLoss.totalCogs,
      netDayGain: report.gainLoss.netOperatingGain,
      expectedClosingCash: expectedCash,
      actualCashCounted: actualCash,
      cashVariance,
      auditedByName: user?.name || role,
      closedAt: now,
    });

    // Insert or update closure record
    sqlite
      .prepare(`
        INSERT INTO hospital_daybook_closures (
          closure_date, opening_cash, cash_inflow, upi_inflow, card_inflow,
          total_revenue, total_cogs, gross_trading_gain, expired_loss, damaged_loss,
          total_expenses, net_day_gain, expected_closing_cash, actual_cash_counted,
          cash_variance, items_inwarded_count, items_dispatched_count, items_consumed_count,
          items_wasted_count, closure_status, digital_seal_hash, audited_by_name, audited_by_role,
          notes, closed_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(closure_date) DO UPDATE SET
          opening_cash = excluded.opening_cash,
          cash_inflow = excluded.cash_inflow,
          upi_inflow = excluded.upi_inflow,
          card_inflow = excluded.card_inflow,
          total_revenue = excluded.total_revenue,
          total_cogs = excluded.total_cogs,
          gross_trading_gain = excluded.gross_trading_gain,
          expired_loss = excluded.expired_loss,
          damaged_loss = excluded.damaged_loss,
          total_expenses = excluded.total_expenses,
          net_day_gain = excluded.net_day_gain,
          expected_closing_cash = excluded.expected_closing_cash,
          actual_cash_counted = excluded.actual_cash_counted,
          cash_variance = excluded.cash_variance,
          items_inwarded_count = excluded.items_inwarded_count,
          items_dispatched_count = excluded.items_dispatched_count,
          items_consumed_count = excluded.items_consumed_count,
          items_wasted_count = excluded.items_wasted_count,
          closure_status = excluded.closure_status,
          digital_seal_hash = excluded.digital_seal_hash,
          audited_by_name = excluded.audited_by_name,
          audited_by_role = excluded.audited_by_role,
          notes = excluded.notes,
          closed_at = excluded.closed_at
      `)
      .run(
        targetDate,
        Number(data.openingCash) || report.cashbook.openingCash,
        report.cashbook.cashInflow,
        report.cashbook.upiInflow,
        report.cashbook.cardInflow,
        report.gainLoss.totalRevenue,
        report.gainLoss.totalCogs,
        report.gainLoss.grossTradingGain,
        report.gainLoss.expiredLoss,
        report.gainLoss.damagedLoss,
        report.gainLoss.totalOperatingExpenses,
        report.gainLoss.netOperatingGain,
        expectedCash,
        actualCash,
        cashVariance,
        report.flow.totalInwardCount,
        report.flow.totalDispatchedCount,
        report.flow.totalConsumedCount,
        report.flow.totalWastedCount,
        'VERIFIED_CLOSED',
        digitalSeal,
        user?.name || role,
        role,
        data.notes?.trim() || null,
        now,
        now
      );

    await logAuditEvent({
      action: 'DAYBOOK_AUDIT_CLOSED',
      actorRole: role.toUpperCase(),
      details: `Daybook closed for ${targetDate}. Revenue: ₹${report.gainLoss.totalRevenue}, Net Gain: ₹${report.gainLoss.netOperatingGain}, Cash Variance: ₹${cashVariance}`,
      status: 'SUCCESS',
    });

    revalidatePath('/daybook');
    revalidatePath('/manager');
    revalidatePath('/billing');

    const rowId = sqlite.prepare('SELECT id FROM hospital_daybook_closures WHERE closure_date = ?').get(targetDate) as { id?: number } | undefined;

    const closure: HospitalDaybookClosure = {
      id: rowId?.id || 1,
      closureDate: targetDate,
      openingCash: Number(data.openingCash) || report.cashbook.openingCash,
      cashInflow: report.cashbook.cashInflow,
      upiInflow: report.cashbook.upiInflow,
      cardInflow: report.cashbook.cardInflow,
      totalRevenue: report.gainLoss.totalRevenue,
      totalCogs: report.gainLoss.totalCogs,
      grossTradingGain: report.gainLoss.grossTradingGain,
      expiredLoss: report.gainLoss.expiredLoss,
      damagedLoss: report.gainLoss.damagedLoss,
      totalExpenses: report.gainLoss.totalOperatingExpenses,
      netDayGain: report.gainLoss.netOperatingGain,
      expectedClosingCash: expectedCash,
      actualCashCounted: actualCash,
      cashVariance,
      itemsInwardedCount: report.flow.totalInwardCount,
      itemsDispatchedCount: report.flow.totalDispatchedCount,
      itemsConsumedCount: report.flow.totalConsumedCount,
      itemsWastedCount: report.flow.totalWastedCount,
      closureStatus: 'VERIFIED_CLOSED',
      digitalSealHash: digitalSeal,
      auditedByName: user?.name || role,
      auditedByRole: role,
      notes: data.notes?.trim() || null,
      closedAt: new Date(now),
      createdAt: new Date(now),
    };

    return { success: true, digitalSeal, closure };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('Failed to close daybook:', err);
    return { success: false, error: msg };
  }
}
