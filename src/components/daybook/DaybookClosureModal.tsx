'use client';

import React, { useState } from 'react';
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
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { closeAndSealDaybook } from '@/app/actions/daybook-actions';

interface DaybookClosureModalProps {
  isOpen: boolean;
  onClose: () => void;
  date: string;
  openingCash: number;
  cashInflow: number;
  cashOutflow: number;
  expectedClosingCash: number;
  onSuccess: () => void;
}

export function DaybookClosureModal({
  isOpen,
  onClose,
  date,
  openingCash,
  cashInflow,
  cashOutflow,
  expectedClosingCash,
  onSuccess,
}: DaybookClosureModalProps) {
  const [actualCash, setActualCash] = useState<number>(expectedClosingCash);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const variance = Math.round((Number(actualCash) - expectedClosingCash) * 100) / 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const res = await closeAndSealDaybook({
        date,
        openingCash,
        actualCashCounted: Number(actualCash),
        notes,
      });

      if (res.success) {
        onSuccess();
        onClose();
      } else {
        setError(res.error || 'Failed to close daybook.');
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
            <div className="p-2 bg-emerald-100 text-emerald-700 rounded-lg">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900">
                Close &amp; Digitally Seal Daybook ({date})
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Reconcile physical cash drawer balance against system receipts and attach an immutable HMAC-SHA256 audit seal.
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

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Drawer Reconciliation Breakdown */}
          <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 space-y-2 text-xs">
            <div className="flex justify-between items-center text-slate-600">
              <span>Opening Cash in Drawer:</span>
              <span className="font-mono font-semibold">₹{openingCash.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between items-center text-emerald-700">
              <span>(+) Cash Collected Today (Inflow):</span>
              <span className="font-mono font-bold">+₹{cashInflow.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between items-center text-rose-700">
              <span>(-) Cash Expenses Paid (Outflow):</span>
              <span className="font-mono font-bold">-₹{cashOutflow.toLocaleString('en-IN')}</span>
            </div>
            <div className="border-t border-slate-300 pt-2 flex justify-between items-center font-bold text-slate-900">
              <span>Expected Cash in Drawer:</span>
              <span className="font-mono text-sm text-blue-900">
                ₹{expectedClosingCash.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Physical Cash Input */}
          <div>
            <Label className="text-xs font-semibold text-slate-800">
              Physical Cash Counted in Drawer (₹) *
            </Label>
            <Input
              type="number"
              step="1"
              min={0}
              required
              value={actualCash}
              onChange={(e) => setActualCash(Number(e.target.value))}
              className="mt-1 h-10 text-sm font-bold font-mono text-slate-900"
            />
          </div>

          {/* Real-time Variance Badge */}
          <div className="p-3 rounded-lg border flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600">Cash Variance (Physical vs Expected):</span>
            {variance === 0 ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 font-bold font-mono">
                <CheckCircle2 className="w-3.5 h-3.5" /> ₹0.00 (Balanced Exact)
              </span>
            ) : variance > 0 ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-100 text-amber-800 font-bold font-mono">
                <TrendingUp className="w-3.5 h-3.5" /> +₹{variance.toLocaleString('en-IN')} (Surplus)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-red-100 text-red-800 font-bold font-mono">
                <TrendingDown className="w-3.5 h-3.5" /> -₹{Math.abs(variance).toLocaleString('en-IN')} (Shortage Deficit)
              </span>
            )}
          </div>

          {/* Notes / Handover Remarks */}
          <div>
            <Label className="text-xs font-medium text-slate-700">Audit &amp; Handover Remarks (Optional)</Label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Day-end shift cash verified by store manager and cashier. Shift handover complete."
              className="w-full mt-1 p-2 rounded-md border border-slate-200 text-xs text-slate-800"
            />
          </div>

          <DialogFooter className="pt-2 border-t flex items-center justify-between">
            <span className="text-[10px] text-slate-400">
              HMAC-SHA256 seal will lock this daybook audit
            </span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" />
                {isSubmitting ? 'Sealing...' : 'Sign & Seal Daybook'}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
