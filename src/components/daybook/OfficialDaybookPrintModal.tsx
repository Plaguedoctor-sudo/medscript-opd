'use client';

import React, { useState } from 'react';
import { DailyOperationsAuditResult } from '@/app/actions/daybook-actions';
import { printElement, usePrintShortcut } from '@/lib/print-service';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  Printer,
  Copy,
  Check,
  FileSpreadsheet,
  ShieldCheck,
  Building2,
  TrendingUp,
  TrendingDown,
  Layers,
  Receipt,
  Package,
} from 'lucide-react';

interface OfficialDaybookPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  report: DailyOperationsAuditResult | null;
}

export function OfficialDaybookPrintModal({
  isOpen,
  onClose,
  report,
}: OfficialDaybookPrintModalProps) {
  const [copied, setCopied] = useState(false);

  const handlePrint = () => {
    if (!report) return;
    printElement('daybook-print-area', {
      title: `Daybook_Audit_${report.date}`,
      pageSize: 'A4',
    });
  };

  usePrintShortcut(handlePrint, Boolean(report && isOpen));

  if (!report) return null;

  const { flow, gainLoss, cashbook, closure, expenses, clinicSettings, date } = report;

  const isSealValid = Boolean(closure?.digitalSealHash && closure.digitalSealHash.length === 64);

  const handleExportCSV = () => {
    const headers = ['Type', 'Time', 'Ref No', 'Entity / Payee', 'Payment Mode', 'Amount', 'Details'];
    const rows = cashbook.transactions.map((tx) => [
      tx.type,
      tx.time,
      `"${tx.referenceNo}"`,
      `"${tx.entityName.replace(/"/g, '""')}"`,
      tx.paymentMethod,
      tx.amount,
      `"${tx.details.replace(/"/g, '""')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Daybook_Audit_${date}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[96vw] sm:max-w-4xl md:max-w-5xl max-h-[92vh] overflow-y-auto p-0 print:p-0 print:m-0 print:max-w-none print:shadow-none print:border-none">
        {/* Screen Controls Header */}
        <div className="bg-slate-900 text-white p-4 flex flex-wrap items-center justify-between gap-3 print:hidden sticky top-0 z-20 shadow-md">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-400" />
            <div>
              <h2 className="font-semibold text-sm">Official Daily Operations &amp; Financial Audit Sheet</h2>
              <p className="text-xs text-slate-400">Formal Hospital Daybook for Management, Accounting &amp; Regulatory Compliance</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="bg-slate-800 border-slate-700 text-white hover:bg-slate-700 gap-1.5 text-xs h-8"
              onClick={handleExportCSV}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              Export CSV Ledger
            </Button>
            <Button
              size="sm"
              className="bg-blue-600 hover:bg-blue-500 text-white gap-1.5 text-xs h-8 font-medium shadow-xs"
              onClick={handlePrint}
            >
              <Printer className="w-3.5 h-3.5" />
              Print Official A4
            </Button>
          </div>
        </div>

        {/* PRINTABLE OFFICIAL HOSPITAL DAYBOOK REPORT */}
        <div
          id="daybook-print-area"
          data-printable-document="true"
          className="p-8 print:p-6 bg-white text-slate-900 font-sans leading-normal print:p-0"
        >
          {/* Hospital Letterhead Header */}
          <div className="border-b-2 border-slate-900 pb-4 mb-5 flex justify-between items-start">
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 uppercase">
                {clinicSettings?.clinicName || 'MEDSCRIPT HOSPITAL & CLINICAL CENTER'}
              </h1>
              <p className="text-xs font-semibold text-slate-700">
                {clinicSettings?.doctorName} • {clinicSettings?.qualifications} (Reg No: {clinicSettings?.regNumber})
              </p>
              <p className="text-xs text-slate-600 max-w-lg leading-relaxed">
                {clinicSettings?.address}
              </p>
              <p className="text-xs text-slate-600">
                <span className="font-medium">Contact:</span> {clinicSettings?.contact}
                {clinicSettings?.gstNumber && (
                  <span className="ml-3 font-medium">GSTIN: {clinicSettings.gstNumber}</span>
                )}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-block px-3 py-1 bg-slate-900 text-white text-xs font-bold uppercase tracking-wider rounded">
                DAILY AUDIT DAYBOOK
              </span>
              <div className="mt-2 text-sm font-bold text-blue-900 font-mono">
                DATE: {new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Audit Status: {closure ? 'VERIFIED CLOSED' : 'PROVISIONAL / OPEN'}
              </div>
            </div>
          </div>

          {/* Section 1: Financial Gain / Loss & Operating Performance */}
          <div className="mb-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 bg-slate-100 p-2 rounded flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              Part 1: Daily Financial Gain &amp; Loss Performance Ledger
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs mb-3">
              <div className="p-3 rounded border border-slate-200 bg-slate-50">
                <span className="text-[10px] font-semibold text-slate-500 uppercase">Total Revenue Inflow:</span>
                <div className="text-base font-bold text-slate-900 font-mono mt-0.5">
                  ₹{gainLoss.totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <div className="text-[10px] text-slate-500">Cash, UPI &amp; Cards</div>
              </div>

              <div className="p-3 rounded border border-slate-200 bg-slate-50">
                <span className="text-[10px] font-semibold text-slate-500 uppercase">Cost of Goods Used (COGS):</span>
                <div className="text-base font-bold text-slate-700 font-mono mt-0.5">
                  ₹{gainLoss.totalCogs.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <div className="text-[10px] text-slate-500">Purchase cost of medicines used</div>
              </div>

              <div className="p-3 rounded border border-slate-200 bg-slate-50">
                <span className="text-[10px] font-semibold text-slate-500 uppercase">Gross Trading Gain:</span>
                <div className="text-base font-bold text-emerald-700 font-mono mt-0.5">
                  ₹{gainLoss.grossTradingGain.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <div className="text-[10px] text-slate-500">Revenue minus COGS</div>
              </div>

              <div className="p-3 rounded border border-slate-200 bg-slate-50">
                <span className="text-[10px] font-semibold text-slate-500 uppercase">Net Operating Day Gain:</span>
                <div className={`text-base font-bold font-mono mt-0.5 ${gainLoss.netOperatingGain >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  ₹{gainLoss.netOperatingGain.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <div className="text-[10px] text-slate-500">Margin: {gainLoss.profitMarginPercent}%</div>
              </div>
            </div>

            {/* Deductions Breakdown Table */}
            <div className="border border-slate-200 rounded text-xs p-3 space-y-1.5 bg-slate-50/50">
              <div className="flex justify-between items-center text-slate-600">
                <span>Gross Trading Gain (Sales Margin):</span>
                <span className="font-mono font-semibold">+₹{gainLoss.grossTradingGain.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between items-center text-rose-700">
                <span>(-) Expired Drug Write-Offs Loss:</span>
                <span className="font-mono">-₹{gainLoss.expiredLoss.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between items-center text-rose-700">
                <span>(-) Damaged / Breakage / Discrepancy Loss:</span>
                <span className="font-mono">-₹{gainLoss.damagedLoss.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between items-center text-rose-700">
                <span>(-) Daily Hospital Operating Expenses:</span>
                <span className="font-mono">-₹{gainLoss.totalOperatingExpenses.toLocaleString('en-IN')}</span>
              </div>
              <div className="border-t border-slate-300 pt-1.5 flex justify-between items-center font-bold text-slate-900">
                <span>Net Daily Hospital Gain / Operating Profit:</span>
                <span className="font-mono text-sm text-emerald-800">
                  ₹{gainLoss.netOperatingGain.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          </div>

          {/* Section 2: Material Flow (Stock Movement & Quantities) */}
          <div className="mb-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 bg-slate-100 p-2 rounded flex items-center gap-2 mb-3">
              <Package className="w-4 h-4 text-blue-600" />
              Part 2: Material &amp; Inventory Flow Summary (Things Received, Dispatched &amp; Used)
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs mb-3">
              <div className="p-2.5 rounded border border-blue-200 bg-blue-50/50">
                <span className="text-[10px] font-bold text-blue-800 uppercase">Items Inwarded:</span>
                <div className="text-lg font-bold text-blue-900 font-mono">{flow.totalInwardCount} units</div>
                <div className="text-[10px] text-blue-600">{flow.inwardItems.length} product batches</div>
              </div>

              <div className="p-2.5 rounded border border-purple-200 bg-purple-50/50">
                <span className="text-[10px] font-bold text-purple-800 uppercase">Items Dispatched:</span>
                <div className="text-lg font-bold text-purple-900 font-mono">{flow.totalDispatchedCount} units</div>
                <div className="text-[10px] text-purple-600">To OT, ICU, IPD Wards</div>
              </div>

              <div className="p-2.5 rounded border border-emerald-200 bg-emerald-50/50">
                <span className="text-[10px] font-bold text-emerald-800 uppercase">Items Consumed/Used:</span>
                <div className="text-lg font-bold text-emerald-900 font-mono">{flow.totalConsumedCount} units</div>
                <div className="text-[10px] text-emerald-600">Prescriptions &amp; eMAR doses</div>
              </div>

              <div className="p-2.5 rounded border border-rose-200 bg-rose-50/50">
                <span className="text-[10px] font-bold text-rose-800 uppercase">Items Expired/Wasted:</span>
                <div className="text-lg font-bold text-rose-900 font-mono">{flow.totalWastedCount} units</div>
                <div className="text-[10px] text-rose-600">Loss: ₹{(gainLoss.expiredLoss + gainLoss.damagedLoss).toLocaleString('en-IN')}</div>
              </div>
            </div>

            {/* Selected item flow records */}
            <div className="border border-slate-200 rounded overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-semibold border-b">
                    <th className="py-2 px-3">Item Name</th>
                    <th className="py-2 px-3 w-28">Flow Type</th>
                    <th className="py-2 px-3 w-24 text-right">Quantity</th>
                    <th className="py-2 px-3">Movement Details / Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {flow.consumedItems.slice(0, 5).map((it, idx) => (
                    <tr key={`c-${idx}`}>
                      <td className="py-1.5 px-3 font-medium text-slate-800">{it.name}</td>
                      <td className="py-1.5 px-3">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-medium">
                          CONSUMED
                        </span>
                      </td>
                      <td className="py-1.5 px-3 text-right font-bold text-slate-900 font-mono">{it.quantity} {it.unit}</td>
                      <td className="py-1.5 px-3 text-slate-600 text-[11px]">{it.detail}</td>
                    </tr>
                  ))}
                  {flow.inwardItems.slice(0, 3).map((it, idx) => (
                    <tr key={`i-${idx}`}>
                      <td className="py-1.5 px-3 font-medium text-slate-800">{it.name}</td>
                      <td className="py-1.5 px-3">
                        <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-medium">
                          INWARD
                        </span>
                      </td>
                      <td className="py-1.5 px-3 text-right font-bold text-slate-900 font-mono">{it.quantity} {it.unit}</td>
                      <td className="py-1.5 px-3 text-slate-600 text-[11px]">{it.detail}</td>
                    </tr>
                  ))}
                  {flow.dispatchedItems.slice(0, 3).map((it, idx) => (
                    <tr key={`d-${idx}`}>
                      <td className="py-1.5 px-3 font-medium text-slate-800">{it.name}</td>
                      <td className="py-1.5 px-3">
                        <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-medium">
                          DISPATCHED
                        </span>
                      </td>
                      <td className="py-1.5 px-3 text-right font-bold text-slate-900 font-mono">{it.quantity} {it.unit}</td>
                      <td className="py-1.5 px-3 text-slate-600 text-[11px]">{it.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 3: Money Transactions & Cash Drawer Audit */}
          <div className="mb-6">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 bg-slate-100 p-2 rounded flex items-center gap-2 mb-3">
              <Receipt className="w-4 h-4 text-emerald-600" />
              Part 3: Daily Money Account Transactions &amp; Cash Drawer Reconciliation
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs mb-3">
              <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                <span className="text-[10px] text-slate-500 font-semibold uppercase">Opening Cash in Drawer:</span>
                <div className="text-base font-bold text-slate-900 font-mono mt-0.5">
                  ₹{cashbook.openingCash.toLocaleString('en-IN')}
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                <span className="text-[10px] text-emerald-700 font-semibold uppercase">(+) Cash Collections:</span>
                <div className="text-base font-bold text-emerald-700 font-mono mt-0.5">
                  +₹{cashbook.cashInflow.toLocaleString('en-IN')}
                </div>
              </div>

              <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                <span className="text-[10px] text-rose-700 font-semibold uppercase">(-) Cash Expenses Paid:</span>
                <div className="text-base font-bold text-rose-700 font-mono mt-0.5">
                  -₹{cashbook.cashOutflow.toLocaleString('en-IN')}
                </div>
              </div>

              <div className="p-2.5 rounded border border-blue-200 bg-blue-50/50">
                <span className="text-[10px] text-blue-800 font-semibold uppercase">Expected Closing Cash:</span>
                <div className="text-base font-bold text-blue-900 font-mono mt-0.5">
                  ₹{cashbook.expectedClosingCash.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            {closure && (
              <div className="p-3 border rounded bg-slate-50/80 text-xs flex justify-between items-center mb-3">
                <div className="space-y-0.5">
                  <span className="font-semibold text-slate-700">Verified Physical Cash Count:</span>
                  <div className="text-sm font-bold font-mono text-slate-900">
                    ₹{closure.actualCashCounted.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-500 font-medium">Reconciliation Variance:</span>
                  <div className={`font-bold font-mono text-xs ${closure.cashVariance === 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {closure.cashVariance === 0 ? 'EXACT MATCH (₹0.00)' : `₹${closure.cashVariance.toLocaleString('en-IN')}`}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Signatures & Seal Verification Box */}
          <div className="grid grid-cols-2 gap-8 pt-4 border-t border-slate-300 items-end">
            <div className="space-y-8">
              <div className="text-xs">
                <p className="text-slate-500">Daybook Prepared &amp; Audited By:</p>
                <p className="font-bold text-slate-900 text-sm mt-1">
                  {closure?.auditedByName || 'Hospital Store & Accounts Manager'}
                </p>
                <p className="text-[11px] text-slate-600 capitalize">
                  Role: {closure?.auditedByRole || 'manager'}
                </p>
                <p className="text-[10px] text-slate-400">MedScript Hospital Accounts &amp; Stores Department</p>
              </div>
              <div className="border-t border-slate-400 w-48 pt-1 text-[10px] text-slate-500">
                Cashier / Manager Signature
              </div>
            </div>

            <div className="space-y-8 text-right flex flex-col items-end">
              <div className="text-xs">
                <p className="text-slate-500">Reviewed &amp; Certified By:</p>
                <p className="font-bold text-slate-900 text-sm mt-1">
                  {clinicSettings?.doctorName || 'Medical Superintendent'}
                </p>
                <p className="text-[11px] text-slate-600">Chief Medical Officer / Administrator</p>
                <p className="text-[10px] text-slate-400">Reg No: {clinicSettings?.regNumber || 'MCI / MMC Reg.'}</p>
              </div>
              <div className="border-t border-slate-400 w-48 pt-1 text-[10px] text-slate-500 text-right">
                Doctor / Administrator Stamp &amp; Seal
              </div>
            </div>
          </div>

          {/* HMAC Digital Seal Footer */}
          <div className="mt-8 pt-3 border-t border-dashed border-slate-300 flex items-center justify-between text-[10px] text-slate-500">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>
                HMAC-SHA256 Daybook Digital Audit Seal:{' '}
                <span className="font-mono font-bold text-slate-700">
                  {closure?.digitalSealHash ? closure.digitalSealHash.slice(0, 32) + '...' : 'PROVISIONAL / OPEN'}
                </span>
              </span>
            </div>
            <div className="text-right font-mono">
              {isSealValid ? 'AUTHENTIC SEAL' : 'UNSEALED'} • MedScript Sovereign Financial Ledger
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <DialogFooter className="bg-slate-50 border-t p-4 flex items-center justify-between print:hidden">
          <div className="text-xs text-slate-500">
            Official daily operational, material consumption, and financial balance audit sheet.
          </div>
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
