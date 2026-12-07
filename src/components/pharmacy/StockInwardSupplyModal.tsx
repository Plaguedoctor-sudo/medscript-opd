'use client';

import React, { useState, useTransition, useMemo } from 'react';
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
import {
  PackagePlus,
  ScanLine,
  Barcode,
  Calendar,
  AlertTriangle,
  Sparkles,
  Percent,
  CheckCircle2,
  Store,
  ShieldAlert,
} from 'lucide-react';
import { DRUG_LIBRARY, DRUG_CATEGORIES, DrugItem } from '@/lib/drug-library';
import { inwardPharmacySupplyAction } from '@/app/pharmacy/actions';
import { isControlledSubstance } from '@/lib/controlled-substances';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface StockInwardSupplyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function StockInwardSupplyModal({
  isOpen,
  onClose,
  onSuccess,
}: StockInwardSupplyModalProps) {
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form states
  const [medicineName, setMedicineName] = useState('');
  const [genericName, setGenericName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [category, setCategory] = useState<string>('Tablet');
  const [batchNo, setBatchNo] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [quantity, setQuantity] = useState<number>(100);
  const [minThreshold, setMinThreshold] = useState<number>(20);
  const [purchaseCost, setPurchaseCost] = useState<number>(0);
  const [mrp, setMrp] = useState<number>(0);
  const [sellingPrice, setSellingPrice] = useState<number>(0);
  const [rackLocation, setRackLocation] = useState('Rack A-1');
  const [supplierName, setSupplierName] = useState('Apex Pharma Distributors');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [barcode, setBarcode] = useState('');
  const [scheduleType, setScheduleType] = useState('OTC');
  const [hsnCode, setHsnCode] = useState('3004');
  const [approverPin, setApproverPin] = useState('');

  // Scanner modal state
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // Autocomplete drug matching from formulary
  const [showDrugSuggestions, setShowDrugSuggestions] = useState(false);
  const drugSuggestions = useMemo(() => {
    const q = medicineName.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    return DRUG_LIBRARY.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.genericName.toLowerCase().includes(q) ||
        d.brandNames.some((b) => b.toLowerCase().includes(q)) ||
        (d.genericManufacturers ?? []).some((m) => m.toLowerCase().includes(q)) ||
        (d.genericDrugNames ?? []).some((g) => g.toLowerCase().includes(q))
    ).slice(0, 8);
  }, [medicineName]);

  const handleSelectDrug = (drug: DrugItem) => {
    setMedicineName(drug.name);
    setGenericName(drug.genericName);
    if (drug.brandNames.length > 0) {
      setBrandName(drug.brandNames[0]);
    }
    setCategory(drug.form === 'IV Fluid' ? 'IV Fluid' : drug.form);
    if (drug.name.toLowerCase().includes('cef') || drug.name.toLowerCase().includes('amox')) {
      setScheduleType('Schedule H1');
    }
    setShowDrugSuggestions(false);
  };

  // Profit margin calculation
  const marginPercentage = useMemo(() => {
    if (purchaseCost > 0 && sellingPrice > purchaseCost) {
      return Math.round(((sellingPrice - purchaseCost) / purchaseCost) * 100);
    }
    return 0;
  }, [purchaseCost, sellingPrice]);

  // Expiry check
  const expiryStatus = useMemo(() => {
    if (!expiryDate) return null;
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const ninetyDays = new Date(now.getTime() + 90 * 86400 * 1000).toISOString().split('T')[0];

    if (expiryDate < today) {
      return { type: 'expired', text: 'Medicine is already expired!' };
    }
    if (expiryDate <= ninetyDays) {
      return { type: 'warning', text: 'Near Expiry (within 90 days)' };
    }
    return { type: 'ok', text: 'Valid Expiry Date' };
  }, [expiryDate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!medicineName.trim()) {
      setErrorMsg('Medicine name is required.');
      return;
    }
    if (!batchNo.trim()) {
      setErrorMsg('Batch number is required.');
      return;
    }
    if (!expiryDate) {
      setErrorMsg('Expiry date is required.');
      return;
    }
    if (expiryStatus?.type === 'expired') {
      setErrorMsg('Cannot inward expired stock.');
      return;
    }
    if (quantity <= 0) {
      setErrorMsg('Quantity must be greater than zero.');
      return;
    }

    const isControlled =
      scheduleType === 'Schedule H1' ||
      scheduleType === 'Schedule X' ||
      scheduleType === 'SCHEDULE_H1' ||
      scheduleType === 'SCHEDULE_X' ||
      isControlledSubstance(medicineName);

    if (isControlled && !approverPin.trim()) {
      setErrorMsg('Dual-custody authorization required: Enter Medical Officer or Hospital Manager co-signer PIN.');
      return;
    }

    startTransition(async () => {
      const res = await inwardPharmacySupplyAction({
        medicineName,
        genericName: genericName || medicineName,
        brandName: brandName || undefined,
        category,
        batchNo,
        expiryDate,
        quantityInStock: quantity,
        minThreshold,
        purchaseCost,
        mrp,
        sellingPrice: sellingPrice || mrp,
        rackLocation,
        supplierName,
        barcode: barcode || undefined,
        hsnCode,
        scheduleType,
        invoiceNo,
        dualApproval: approverPin.trim() ? { approverPin: approverPin.trim() } : undefined,
      });

      if (res.success) {
        setSuccessMsg(`Successfully stocked: ${medicineName} (Batch: ${batchNo.toUpperCase()})`);
        setTimeout(() => {
          onSuccess?.();
          onClose();
        }, 1200);
      } else {
        setErrorMsg(res.error || 'Failed to inward stock supply.');
      }
    });
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto p-0 bg-white">
          <DialogHeader className="p-5 bg-emerald-950 text-white border-b border-emerald-900 sticky top-0 z-10">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                Goods Receipt Note (GRN)
              </span>
              <span className="text-xs text-emerald-300">Supply Inward Terminal</span>
            </div>
            <DialogTitle className="text-lg font-bold text-white flex items-center gap-2 mt-1">
              <PackagePlus className="w-5 h-5 text-emerald-400" />
              Stock Supply Inward &amp; Receipt Entry
            </DialogTitle>
            <DialogDescription className="text-xs text-emerald-200/80">
              Record new inventory shipments, register batch numbers, set pricing &amp; assign storage rack locations.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="p-5 space-y-5 text-xs text-slate-700">
            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-lg flex items-center gap-2 text-xs">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg flex items-center gap-2 text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold">{successMsg}</span>
              </div>
            )}

            {/* Invoice & Vendor Section */}
            <div className="bg-slate-50 border rounded-xl p-3.5 space-y-3">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
                <Store className="w-3.5 h-3.5 text-emerald-600" />
                1. Supplier &amp; Invoice Reference
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Supplier / Pharmaceutical Distributor
                  </label>
                  <Input
                    placeholder="e.g. Apex Pharma, Sun Pharma Distributors"
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    className="bg-white text-xs h-8"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Purchase Invoice / DC No.
                  </label>
                  <Input
                    placeholder="e.g. INV-2026-9041"
                    value={invoiceNo}
                    onChange={(e) => setInvoiceNo(e.target.value)}
                    className="bg-white text-xs h-8 font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Medicine Identification & Auto-Fill */}
            <div className="space-y-3">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                2. Drug Identification &amp; Composition
              </div>

              <div className="relative">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Medicine Name / Formulation <span className="text-red-500">*</span>
                </label>
                <Input
                  placeholder="Start typing medicine or brand (e.g. Paracetamol 650mg, Augmentin)..."
                  value={medicineName}
                  onChange={(e) => {
                    setMedicineName(e.target.value);
                    setShowDrugSuggestions(true);
                  }}
                  onFocus={() => setShowDrugSuggestions(true)}
                  className="bg-white text-xs h-9 font-medium"
                />

                {/* Suggestions Dropdown */}
                {showDrugSuggestions && drugSuggestions.length > 0 && (
                  <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                    <div className="p-1.5 bg-slate-50 border-b text-[10px] text-slate-400 font-bold uppercase">
                      Formulary Matches (Click to auto-fill)
                    </div>
                    {drugSuggestions.map((drug) => (
                      <button
                        key={drug.id}
                        type="button"
                        onClick={() => handleSelectDrug(drug)}
                        className="w-full text-left px-3 py-2 text-xs hover:bg-emerald-50 border-b last:border-0 flex items-center justify-between"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">{drug.name}</span>
                          <span className="text-slate-500 text-[11px] ml-2">
                            ({drug.genericName})
                          </span>
                        </div>
                        {drug.brandNames.length > 0 && (
                          <span className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                            Brands: {drug.brandNames.slice(0, 2).join(', ')}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Generic Molecule / Salt
                  </label>
                  <Input
                    placeholder="e.g. Paracetamol"
                    value={genericName}
                    onChange={(e) => setGenericName(e.target.value)}
                    className="bg-white text-xs h-8"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Brand Name (if branded)
                  </label>
                  <Input
                    placeholder="e.g. Dolo 650, Calpol"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    className="bg-white text-xs h-8"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Dosage Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-8 px-2 bg-white border border-slate-300 rounded-md text-xs"
                  >
                    <option value="Tablet">Tablet</option>
                    <option value="Capsule">Capsule</option>
                    <option value="Syrup">Syrup</option>
                    <option value="Injection">Injection</option>
                    <option value="IV Fluid">IV Fluid</option>
                    <option value="Ointment">Ointment / Gel</option>
                    <option value="Drops">Eye/Ear Drops</option>
                    <option value="Inhaler">Inhaler / Respule</option>
                    <option value="Surgical Consumable">Surgical Consumable</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Batch, Expiry & Barcode */}
            <div className="bg-slate-50 border rounded-xl p-3.5 space-y-3">
              <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
                <Barcode className="w-3.5 h-3.5 text-purple-600" />
                3. Batch &amp; Barcode Identification
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Batch Number <span className="text-red-500">*</span>
                  </label>
                  <Input
                    placeholder="e.g. BT-2026-99"
                    value={batchNo}
                    onChange={(e) => setBatchNo(e.target.value.toUpperCase())}
                    className="bg-white text-xs h-8 font-mono font-bold uppercase"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Expiry Date (YYYY-MM-DD) <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="bg-white text-xs h-8 font-mono"
                  />
                  {expiryStatus && (
                    <div
                      className={`text-[10px] font-semibold mt-1 ${
                        expiryStatus.type === 'expired'
                          ? 'text-red-600'
                          : expiryStatus.type === 'warning'
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                      }`}
                    >
                      {expiryStatus.text}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Product Barcode / EAN
                  </label>
                  <div className="flex gap-1.5">
                    <Input
                      placeholder="Scan or type barcode..."
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      className="bg-white text-xs h-8 font-mono"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsScannerOpen(true)}
                      className="h-8 px-2 text-slate-700 bg-white"
                      title="Open Camera Barcode Scanner"
                    >
                      <ScanLine className="w-3.5 h-3.5 text-emerald-600" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Quantities, Costs & Margins */}
            <div className="bg-slate-50 border rounded-xl p-3.5 space-y-3">
              <div className="text-xs font-bold text-slate-800 flex items-center justify-between uppercase tracking-wider">
                <div className="flex items-center gap-1.5">
                  <Percent className="w-3.5 h-3.5 text-amber-600" />
                  4. Stock Quantities &amp; Pricing (₹)
                </div>
                {marginPercentage > 0 && (
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold">
                    Margin: +{marginPercentage}%
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Qty Received <span className="text-red-500">*</span>
                  </label>
                  <Input
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="bg-white text-xs h-8 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Low Stock Alert
                  </label>
                  <Input
                    type="number"
                    min="1"
                    value={minThreshold}
                    onChange={(e) => setMinThreshold(Number(e.target.value))}
                    className="bg-white text-xs h-8"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Purchase Cost (₹)
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    value={purchaseCost}
                    onChange={(e) => setPurchaseCost(Number(e.target.value))}
                    className="bg-white text-xs h-8 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    MRP (₹)
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    value={mrp}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setMrp(val);
                      if (sellingPrice === 0) setSellingPrice(val);
                    }}
                    className="bg-white text-xs h-8 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Selling Price (₹)
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(Number(e.target.value))}
                    className="bg-white text-xs h-8 font-mono font-bold text-emerald-700"
                  />
                </div>
              </div>
            </div>

            {/* Storage Location & Regulatory Classification */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Rack / Shelf Location
                </label>
                <Input
                  placeholder="e.g. Rack A-2, Cold Chain Fridge"
                  value={rackLocation}
                  onChange={(e) => setRackLocation(e.target.value)}
                  className="bg-white text-xs h-8"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Schedule Classification
                </label>
                <select
                  value={scheduleType}
                  onChange={(e) => setScheduleType(e.target.value)}
                  className="w-full h-8 px-2 bg-white border border-slate-300 rounded-md text-xs font-semibold"
                >
                  <option value="OTC">OTC (Over The Counter)</option>
                  <option value="Schedule H">Schedule H (Prescription)</option>
                  <option value="Schedule H1">Schedule H1 (Monitored Antibiotics)</option>
                  <option value="Schedule X">Schedule X (Narcotic/Psychotropic)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  HSN Code (GST)
                </label>
                <Input
                  value={hsnCode}
                  onChange={(e) => setHsnCode(e.target.value)}
                  className="bg-white text-xs h-8 font-mono"
                />
              </div>
            </div>

            {/* Controlled Substance Dual-Custody Anti-Diversion Warning & PIN Input */}
            {(scheduleType === 'Schedule H1' ||
              scheduleType === 'Schedule X' ||
              scheduleType === 'SCHEDULE_H1' ||
              scheduleType === 'SCHEDULE_X' ||
              isControlledSubstance(medicineName)) && (
              <div className="p-3.5 bg-amber-50/90 border border-amber-300 rounded-xl space-y-2.5 shadow-xs">
                <div className="flex items-center gap-2 text-amber-950 font-bold text-xs">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Controlled Substance Inward: Dual-Custody Approval Required</span>
                </div>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  Under statutory anti-diversion protocols, inwarding Schedule H1, Schedule X, or controlled narcotic stocks requires co-authorization and two-person sign-off from an independent Medical Officer or Hospital Manager.
                </p>
                <div>
                  <label className="block text-[11px] font-bold text-amber-950 mb-1">
                    Medical Officer / Manager Co-Signer PIN <span className="text-red-600">*</span>
                  </label>
                  <Input
                    type="password"
                    value={approverPin}
                    onChange={(e) => setApproverPin(e.target.value)}
                    placeholder="Enter authorizing doctor or manager PIN"
                    className="bg-white border-amber-300 text-xs h-9 font-mono tracking-widest max-w-xs"
                    maxLength={16}
                  />
                </div>
              </div>
            )}

            <DialogFooter className="pt-3 border-t flex flex-row items-center justify-between">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs h-9 px-5 gap-1.5"
              >
                <PackagePlus className="w-4 h-4" />
                {isPending ? 'Stocking Supply...' : 'Confirm Stock Inward'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Embedded Barcode Scanner Modal for scanning supply box */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={(scannedCode) => setBarcode(scannedCode)}
        title="Scan Supply Medicine Barcode"
        description="Scan the EAN/UPC barcode on the medicine box or strip."
      />
    </>
  );
}
