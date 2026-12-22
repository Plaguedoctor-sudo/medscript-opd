'use client';

import React, { useState } from 'react';
import { HospitalExpenseCategory } from '@/types';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Receipt, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { recordHospitalExpense } from '@/app/actions/daybook-actions';

interface RecordExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate?: string;
  onSuccess: () => void;
}

export function RecordExpenseModal({
  isOpen,
  onClose,
  selectedDate,
  onSuccess,
}: RecordExpenseModalProps) {
  const [category, setCategory] = useState<HospitalExpenseCategory>('VENDOR_PAYMENT');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'UPI' | 'Bank Transfer'>('Cash');
  const [paidTo, setPaidTo] = useState('');
  const [approvedBy, setApprovedBy] = useState('');
  const [receiptRef, setReceiptRef] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setError('Expense description is required.');
      return;
    }
    if (!paidTo.trim()) {
      setError('Payee name / vendor is required.');
      return;
    }
    if (!amount || amount <= 0) {
      setError('Please enter a valid expense amount greater than 0.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await recordHospitalExpense({
        expenseDate: selectedDate,
        category,
        description,
        amount,
        paymentMethod,
        paidTo,
        approvedBy,
        receiptRef,
      });

      if (res.success) {
        onSuccess();
        onClose();
        // Reset form
        setDescription('');
        setAmount(0);
        setPaidTo('');
        setReceiptRef('');
      } else {
        setError(res.error || 'Failed to record expense.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[95vw] sm:max-w-xl max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-rose-100 text-rose-700 rounded-lg">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900">
                Record Hospital Expense / Outflow Voucher
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Record cash or digital outflows for vendor payments, oxygen, biomedical servicing, and daily clinic supplies.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            {/* Category */}
            <div>
              <Label className="text-xs font-medium">Expense Category *</Label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as HospitalExpenseCategory)}
                className="w-full mt-1 h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-800 font-medium"
              >
                <option value="VENDOR_PAYMENT">Vendor / Bulk Drug Payment</option>
                <option value="MEDICAL_GAS_OXYGEN">Medical Gas & Oxygen Refill</option>
                <option value="EQUIPMENT_REPAIR">Biomedical Repair & Servicing</option>
                <option value="HOUSEKEEPING">Housekeeping, Linen & Cleaning</option>
                <option value="STAFF_PETTY_CASH">Staff Petty Cash / Daily Tea</option>
                <option value="PATIENT_REFUND">Patient Deposit Refund</option>
                <option value="OTHER">Other Hospital Outflow</option>
              </select>
            </div>

            {/* Amount */}
            <div>
              <Label className="text-xs font-medium">Amount (₹) *</Label>
              <Input
                type="number"
                step="0.1"
                min={0}
                required
                value={amount || ''}
                onChange={(e) => setAmount(Number(e.target.value))}
                placeholder="e.g. 1500"
                className="mt-1 h-9 text-xs font-bold text-slate-900"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <Label className="text-xs font-medium">Expense Description *</Label>
            <Input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Oxygen D-type cylinder 3x refills for ICU / Surgical blades bulk pack"
              className="mt-1 h-9 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Paid To */}
            <div>
              <Label className="text-xs font-medium">Paid To (Vendor / Person) *</Label>
              <Input
                required
                value={paidTo}
                onChange={(e) => setPaidTo(e.target.value)}
                placeholder="e.g. Apex Gas Corp / Housekeeping"
                className="mt-1 h-9 text-xs"
              />
            </div>

            {/* Payment Method */}
            <div>
              <Label className="text-xs font-medium">Payment Mode</Label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as Parameters<typeof setPaymentMethod>[0])}
                className="w-full mt-1 h-9 px-2.5 rounded-md border border-slate-200 bg-white text-xs text-slate-800 font-medium"
              >
                <option value="Cash">Cash (from Drawer)</option>
                <option value="UPI">UPI Digital Payment</option>
                <option value="Bank Transfer">Bank Transfer / Cheque</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Approved By */}
            <div>
              <Label className="text-xs font-medium">Authorized / Approved By</Label>
              <Input
                value={approvedBy}
                onChange={(e) => setApprovedBy(e.target.value)}
                placeholder="e.g. Plaguedoctor-sudo / Store Manager"
                className="mt-1 h-9 text-xs"
              />
            </div>

            {/* Receipt Ref */}
            <div>
              <Label className="text-xs font-medium">Bill / Cash Memo Ref #</Label>
              <Input
                value={receiptRef}
                onChange={(e) => setReceiptRef(e.target.value)}
                placeholder="e.g. Bill #8892 / UPI-Ref-991"
                className="mt-1 h-9 text-xs font-mono"
              />
            </div>
          </div>

          <DialogFooter className="pt-2 border-t flex items-center justify-between">
            <span className="text-[11px] text-slate-500">
              Voucher date: {selectedDate || 'Today'}
            </span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="bg-rose-600 hover:bg-rose-700 text-white font-medium text-xs gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isSubmitting ? 'Recording...' : 'Record Voucher'}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
