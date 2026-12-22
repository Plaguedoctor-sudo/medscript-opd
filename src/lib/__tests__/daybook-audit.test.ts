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
  calculateDaybookDigitalSeal,
  verifyDaybookDigitalSeal,
} from '@/lib/daybook-security';
import {
  getDailyOperationsReport,
  recordHospitalExpense,
  deleteHospitalExpense,
  closeAndSealDaybook,
} from '@/app/actions/daybook-actions';
import { HospitalDaybookClosure } from '@/types';

describe('Daily Operations Flow, Gain/Loss & Accounts Audit Daybook', () => {
  const testDate = '2026-10-25';

  beforeAll(() => {
    // Clean up test records
    sqlite.prepare('DELETE FROM hospital_daybook_closures WHERE closure_date IN (?, ?)').run(testDate, '2026-10-13');
    sqlite.prepare('DELETE FROM hospital_cash_expenses WHERE expense_date = ?').run(testDate);
  });

  afterAll(() => {
    sqlite.prepare('DELETE FROM hospital_daybook_closures WHERE closure_date = ?').run(testDate);
    sqlite.prepare('DELETE FROM hospital_cash_expenses WHERE expense_date = ?').run(testDate);
  });

  describe('HMAC-SHA256 Digital Seal Cryptography', () => {
    it('computes deterministic 64-character hex SHA-256 digital seal', () => {
      const seal = calculateDaybookDigitalSeal({
        closureDate: testDate,
        expectedClosingCash: 12500,
        actualCashCounted: 12500,
        cashVariance: 0,
        totalRevenue: 28400,
        totalCogs: 9200,
        netDayGain: 14700,
        auditedByName: 'Dr. Test Administrator',
      });

      expect(typeof seal).toBe('string');
      expect(seal.length).toBe(64);
    });

    it('verifies seal authenticity and detects tampering', () => {
      const closureData: HospitalDaybookClosure = {
        id: 1,
        closureDate: testDate,
        openingCash: 2500,
        cashInflow: 15000,
        upiInflow: 8000,
        cardInflow: 2000,
        totalRevenue: 25000,
        totalCogs: 7000,
        grossTradingGain: 18000,
        expiredLoss: 0,
        damagedLoss: 0,
        totalExpenses: 3000,
        netDayGain: 15000,
        expectedClosingCash: 14500,
        actualCashCounted: 14500,
        cashVariance: 0,
        itemsInwardedCount: 10,
        itemsDispatchedCount: 5,
        itemsConsumedCount: 20,
        itemsWastedCount: 0,
        closureStatus: 'VERIFIED_CLOSED',
        digitalSealHash: '',
        auditedByName: 'Dr. Admin',
        auditedByRole: 'admin_doctor',
      };

      // Compute valid seal
      closureData.digitalSealHash = calculateDaybookDigitalSeal(closureData);

      // Verify authentic
      expect(verifyDaybookDigitalSeal(closureData)).toBe(true);

      // Tamper with actual cash counted
      const tamperedCash = { ...closureData, actualCashCounted: 14000 };
      expect(verifyDaybookDigitalSeal(tamperedCash)).toBe(false);

      // Tamper with net day gain
      const tamperedGain = { ...closureData, netDayGain: 99999 };
      expect(verifyDaybookDigitalSeal(tamperedGain)).toBe(false);

      // Tamper with auditor name
      const tamperedAuditor = { ...closureData, auditedByName: 'Malicious Actor' };
      expect(verifyDaybookDigitalSeal(tamperedAuditor)).toBe(false);
    });
  });

  describe('Hospital Cash & Operating Expenses Vouchers', () => {
    let createdVoucherId: number | null = null;

    it('records valid hospital expense voucher and assigns formatted voucher number', async () => {
      const res = await recordHospitalExpense({
        expenseDate: testDate,
        category: 'VENDOR_PAYMENT',
        description: 'Bio-Medical Waste disposal payment',
        amount: 850,
        paymentMethod: 'Cash',
        paidTo: 'CleanCare Services Ltd',
        approvedBy: 'Hospital Admin',
        receiptRef: 'RCPT-BW-991',
      });

      expect(res.success).toBe(true);
      expect(res.voucherNo).toMatch(/^EXP-20261025-\d{4}$/);

      // Verify row exists in DB
      const row = sqlite
        .prepare('SELECT id, amount, paid_to FROM hospital_cash_expenses WHERE voucher_no = ?')
        .get(res.voucherNo) as { id: number; amount: number; paid_to: string };
      expect(row).toBeDefined();
      expect(row.amount).toBe(850);
      expect(row.paid_to).toBe('CleanCare Services Ltd');
      createdVoucherId = row.id;
    });

    it('rejects recording expense with invalid amount or missing payee', async () => {
      const resZero = await recordHospitalExpense({
        expenseDate: testDate,
        category: 'HOUSEKEEPING',
        description: 'Cleaning liquids',
        amount: 0,
        paymentMethod: 'Cash',
        paidTo: 'Local Vendor',
      });
      expect(resZero.success).toBe(false);
      expect(resZero.error).toContain('Valid expense amount');

      const resNoPayee = await recordHospitalExpense({
        expenseDate: testDate,
        category: 'HOUSEKEEPING',
        description: 'Cleaning liquids',
        amount: 200,
        paymentMethod: 'Cash',
        paidTo: '   ',
      });
      expect(resNoPayee.success).toBe(false);
      expect(resNoPayee.error).toContain('Payee name is required');
    });

    it('deletes expense voucher cleanly', async () => {
      if (createdVoucherId) {
        const delRes = await deleteHospitalExpense(createdVoucherId);
        expect(delRes.success).toBe(true);

        const checkRow = sqlite
          .prepare('SELECT id FROM hospital_cash_expenses WHERE id = ?')
          .get(createdVoucherId);
        expect(checkRow).toBeUndefined();
      }
    });
  });

  describe('Daily Operations Report & Flow Aggregation', () => {
    it('aggregates daily material flow, financial gains/losses, and cash accounts', async () => {
      // Insert a test expense for the test day
      const expRes = await recordHospitalExpense({
        expenseDate: testDate,
        category: 'STAFF_PETTY_CASH',
        description: 'Emergency nursing supplies',
        amount: 350,
        paymentMethod: 'Cash',
        paidTo: 'City Med Store',
      });
      expect(expRes.success).toBe(true);

      const report = await getDailyOperationsReport(testDate);

      expect(report).toBeDefined();
      expect(report.date).toBe(testDate);

      // 1. Flow checks
      expect(typeof report.flow.totalInwardCount).toBe('number');
      expect(typeof report.flow.totalDispatchedCount).toBe('number');
      expect(typeof report.flow.totalConsumedCount).toBe('number');
      expect(typeof report.flow.totalWastedCount).toBe('number');
      expect(Array.isArray(report.flow.inwardItems)).toBe(true);
      expect(Array.isArray(report.flow.dispatchedItems)).toBe(true);
      expect(Array.isArray(report.flow.consumedItems)).toBe(true);
      expect(Array.isArray(report.flow.wastedItems)).toBe(true);

      // 2. Gain / Loss checks
      expect(typeof report.gainLoss.totalRevenue).toBe('number');
      expect(typeof report.gainLoss.totalCogs).toBe('number');
      expect(typeof report.gainLoss.grossTradingGain).toBe('number');
      expect(typeof report.gainLoss.netOperatingGain).toBe('number');
      expect(report.gainLoss.totalOperatingExpenses).toBeGreaterThanOrEqual(350);

      // Gross Gain = Revenue - COGS
      expect(report.gainLoss.grossTradingGain).toBe(
        Math.round((report.gainLoss.totalRevenue - report.gainLoss.totalCogs) * 100) / 100
      );

      // Net Gain = Gross Gain - Expired - Damaged - Operating Expenses
      const expectedNetGain =
        report.gainLoss.grossTradingGain -
        report.gainLoss.expiredLoss -
        report.gainLoss.damagedLoss -
        report.gainLoss.totalOperatingExpenses;
      expect(report.gainLoss.netOperatingGain).toBe(Math.round(expectedNetGain * 100) / 100);

      // 3. Cashbook checks
      expect(typeof report.cashbook.openingCash).toBe('number');
      expect(typeof report.cashbook.cashInflow).toBe('number');
      expect(typeof report.cashbook.cashOutflow).toBe('number');
      expect(typeof report.cashbook.expectedClosingCash).toBe('number');
      expect(report.cashbook.expectedClosingCash).toBe(
        Math.round((report.cashbook.openingCash + report.cashbook.cashInflow - report.cashbook.cashOutflow) * 100) / 100
      );
      expect(Array.isArray(report.cashbook.transactions)).toBe(true);
    });
  });

  describe('Daybook Formal Closure & Digital Seal Audit', () => {
    it('formally closes daybook, calculates cash variance, and generates digital seal', async () => {
      // Get expected cash first
      const reportBefore = await getDailyOperationsReport(testDate);
      const expectedCash = reportBefore.cashbook.expectedClosingCash;
      const physicalCash = expectedCash - 50; // Shortage of 50 for testing variance

      const closeRes = await closeAndSealDaybook({
        date: testDate,
        actualPhysicalCash: physicalCash,
        notes: 'End of shift evening cash verification, minor discrepancy',
      });

      expect(closeRes.success).toBe(true);
      expect(closeRes.closure).toBeDefined();
      expect(closeRes.closure?.closureDate).toBe(testDate);
      expect(closeRes.closure?.expectedClosingCash).toBe(expectedCash);
      expect(closeRes.closure?.actualCashCounted).toBe(physicalCash);
      expect(closeRes.closure?.cashVariance).toBe(-50);
      expect(closeRes.closure?.closureStatus).toBe('VERIFIED_CLOSED');
      expect(closeRes.closure?.digitalSealHash.length).toBe(64);

      // Verify digital seal is authentic
      if (closeRes.closure) {
        expect(verifyDaybookDigitalSeal(closeRes.closure)).toBe(true);
      }

      // Check report now includes verified closure
      const reportAfter = await getDailyOperationsReport(testDate);
      expect(reportAfter.closure).toBeDefined();
      expect(reportAfter.closure?.digitalSealHash).toBe(closeRes.closure?.digitalSealHash);
    });
  });
});
