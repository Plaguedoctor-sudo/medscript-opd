'use client';

import React, { useState } from 'react';
import {
  HospitalMaterialRequisition,
  RequisitionMaterialItem,
  RequisitionItemCategory,
} from '@/types';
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
import { PackageCheck, CheckCircle2, AlertTriangle }  from 'lucide-react';
import { receiveAndInwardRequisitionItems } from '@/app/actions/requisition-actions';

interface ReceiveItemFormState {
  itemId: string;
  itemName: string;
  category: RequisitionItemCategory;
  requestedQty: number;
  unit: string;
  quantityReceived: number;
  batchNo: string;
  expiryDate: string;
  purchaseCost: number;
  mrp: number;
  sellingPrice: number;
  rackLocation: string;
}

interface ReceiveMaterialModalProps {
  isOpen: boolean;
  onClose: () => void;
  requisition: HospitalMaterialRequisition | null;
  onSuccess: () => void;
}

export function ReceiveMaterialModal({
  isOpen,
  onClose,
  requisition,
  onSuccess,
}: ReceiveMaterialModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize received item list from requisition items
  const [itemsToReceive, setItemsToReceive] = useState<ReceiveItemFormState[]>([]);

  // When modal opens with a requisition, populate items
  const syncKey = `${isOpen}:${requisition?.id ?? 'none'}`;
  const [prevSyncKey, setPrevSyncKey] = useState<string | null>(null);
  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    if (requisition) {
      let rawItems: RequisitionMaterialItem[] = requisition.items || [];
      if (!rawItems.length) {
        try {
          rawItems = JSON.parse(requisition.itemsJson || '[]');
        } catch {
          rawItems = [];
        }
      }

      const defaultExp = new Date();
      defaultExp.setFullYear(defaultExp.getFullYear() + 2);
      const year = defaultExp.getFullYear();
      const month = String(defaultExp.getMonth() + 1).padStart(2, '0');
      const day = String(defaultExp.getDate()).padStart(2, '0');
      const defaultExpStr = `${year}-${month}-${day}`;

      setItemsToReceive(
        rawItems.map((it, idx) => ({
          itemId: it.id || `item-${idx}`,
          itemName: it.name,
          category: it.category,
          requestedQty: it.quantityRequired,
          unit: it.unit,
          quantityReceived: Math.max(0, it.quantityRequired - (it.receivedQuantity || 0)),
          batchNo: it.batchNoReceived || `BT-${new Date().getFullYear().toString().slice(-2)}${1000 + ((requisition.id * 97 + idx * 31) % 9000)}`,
          expiryDate: it.expiryDateReceived || defaultExpStr,
          purchaseCost: it.estimatedUnitPrice || 0,
          mrp: it.estimatedUnitPrice ? Math.round(it.estimatedUnitPrice * 1.35) : 0,
          sellingPrice: it.estimatedUnitPrice ? Math.round(it.estimatedUnitPrice * 1.30) : 0,
          rackLocation: it.category === 'IV_FLUID' ? 'IV Bay - Shelf 1' : it.category === 'SURGICAL_MATERIAL' ? 'Consumables Bin' : 'Rack A-1',
        }))
      );
    }
  }

  if (!requisition) return null;

  const handleUpdateItem = (index: number, field: keyof ReceiveItemFormState, value: ReceiveItemFormState[keyof ReceiveItemFormState]) => {
    setItemsToReceive((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleFillAllRemaining = () => {
    setItemsToReceive((prev) =>
      prev.map((it) => ({
        ...it,
        quantityReceived: it.requestedQty,
      }))
    );
  };

  const handleZeroAll = () => {
    setItemsToReceive((prev) =>
      prev.map((it) => ({
        ...it,
        quantityReceived: 0,
      }))
    );
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setError(null);

    try {
      const validReceived = itemsToReceive
        .filter((it) => it.quantityReceived > 0)
        .map((it) => ({
          itemId: it.itemId,
          itemName: it.itemName,
          category: it.category,
          quantityReceived: Number(it.quantityReceived),
          batchNo: it.batchNo.trim().toUpperCase(),
          expiryDate: it.expiryDate.trim(),
          purchaseCost: Number(it.purchaseCost) || 0,
          mrp: Number(it.mrp) || 0,
          sellingPrice: Number(it.sellingPrice) || 0,
          rackLocation: it.rackLocation.trim(),
        }));

      if (validReceived.length === 0) {
        setError('Please specify received quantities greater than zero.');
        setIsSubmitting(false);
        return;
      }

      const res = await receiveAndInwardRequisitionItems({
        requisitionId: requisition.id,
        itemsReceived: validReceived,
      });

      if (res.success) {
        onSuccess();
        onClose();
      } else {
        setError(res.error || 'Failed to inward stock.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error during inwarding.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[96vw] sm:max-w-4xl md:max-w-5xl max-h-[90vh] overflow-y-auto p-4 sm:p-6 md:p-8">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-100 text-indigo-700 rounded-lg">
              <PackageCheck className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold">
                Receive Consignment & Inward Stock ({requisition.indentNo})
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Verify incoming drugs, IV fluids, and surgical materials from{' '}
                <span className="font-semibold text-slate-700">{requisition.recipientName}</span>.
                Items will be auto-inwarded directly into Pharmacy Inventory.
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

        {/* Consignment Items Table */}
        <div className="space-y-4 my-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700 bg-slate-100/70 p-2.5 rounded-lg border border-slate-200">
            <div>
              <span>Verify Batches, Expiry Dates &amp; Received Quantities</span>
              <span className="text-slate-400 font-normal ml-2">({itemsToReceive.length} items on indent)</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleFillAllRemaining}
                className="h-7 text-[11px] px-2.5 bg-white hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 border-slate-200"
              >
                Fill Full Requested Qty
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleZeroAll}
                className="h-7 text-[11px] px-2 text-slate-500 hover:text-red-600 hover:bg-red-50"
              >
                Clear All
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            {itemsToReceive.map((item, idx) => (
              <div
                key={item.itemId || idx}
                className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-3 hover:border-indigo-300 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 bg-slate-200 text-slate-700 rounded-full flex items-center justify-center text-[10px] font-bold font-mono">
                      {idx + 1}
                    </span>
                    <span className="font-bold text-sm text-slate-900">{item.itemName}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-medium border border-indigo-100">
                      {item.category.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Requested:{' '}
                    <span className="font-bold text-slate-800">
                      {item.requestedQty} {item.unit}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
                  {/* Qty Received */}
                  <div>
                    <Label className="text-[11px] font-medium text-slate-600">Qty Received</Label>
                    <Input
                      type="number"
                      min={0}
                      value={item.quantityReceived}
                      onChange={(e) => handleUpdateItem(idx, 'quantityReceived', Number(e.target.value))}
                      className="h-8 text-xs font-bold text-indigo-900 mt-1"
                    />
                  </div>

                  {/* Batch No */}
                  <div>
                    <Label className="text-[11px] font-medium text-slate-600">Batch No *</Label>
                    <Input
                      value={item.batchNo}
                      onChange={(e) => handleUpdateItem(idx, 'batchNo', e.target.value)}
                      placeholder="e.g. BT-9021"
                      className="h-8 text-xs font-mono uppercase mt-1"
                    />
                  </div>

                  {/* Expiry Date */}
                  <div>
                    <Label className="text-[11px] font-medium text-slate-600">Expiry (YYYY-MM-DD)</Label>
                    <Input
                      type="date"
                      value={item.expiryDate}
                      onChange={(e) => handleUpdateItem(idx, 'expiryDate', e.target.value)}
                      className="h-8 text-xs mt-1"
                    />
                  </div>

                  {/* Purchase Cost */}
                  <div>
                    <Label className="text-[11px] font-medium text-slate-600">Cost (₹/unit)</Label>
                    <Input
                      type="number"
                      step="0.1"
                      min={0}
                      value={item.purchaseCost}
                      onChange={(e) => handleUpdateItem(idx, 'purchaseCost', Number(e.target.value))}
                      className="h-8 text-xs mt-1"
                    />
                  </div>

                  {/* MRP */}
                  <div>
                    <Label className="text-[11px] font-medium text-slate-600">MRP (₹)</Label>
                    <Input
                      type="number"
                      step="0.1"
                      min={0}
                      value={item.mrp}
                      onChange={(e) => handleUpdateItem(idx, 'mrp', Number(e.target.value))}
                      className="h-8 text-xs mt-1"
                    />
                  </div>

                  {/* Rack Location */}
                  <div>
                    <Label className="text-[11px] font-medium text-slate-600">Rack / Bay</Label>
                    <Input
                      value={item.rackLocation}
                      onChange={(e) => handleUpdateItem(idx, 'rackLocation', e.target.value)}
                      placeholder="e.g. Rack A-1"
                      className="h-8 text-xs mt-1"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <DialogFooter className="border-t pt-3 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            Clicking inward will immediately update stock levels and log audit transactions.
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs gap-1.5"
              onClick={handleSubmit}
              disabled={isSubmitting}
            >
              <CheckCircle2 className="w-4 h-4" />
              {isSubmitting ? 'Inwarding to Stock...' : 'Confirm Inward to Inventory'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
