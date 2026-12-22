'use client';

import React, { useState } from 'react';
import {
  HospitalMaterialRequisition,
  RequisitionMaterialItem,
  RequisitionPriority,
  RequisitionDepartment,
  RequisitionRecipientType,
  RequisitionItemCategory,
  RequisitionStatus,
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
import { Plus, Trash2, Sparkles, Download, AlertTriangle, Building2, CheckCircle2, PackagePlus, ListPlus, ShieldCheck }  from 'lucide-react';
import {
  createMaterialRequisition,
  updateMaterialRequisition,
  getLowStockInventoryForRequisition,
} from '@/app/actions/requisition-actions';
import { HOSPITAL_REQUISITION_TEMPLATES } from '@/lib/requisition-templates';
import { DRUG_LIBRARY } from '@/lib/drug-library';

interface MaterialRequisitionModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingRequisition?: HospitalMaterialRequisition | null;
  onSuccess: (newRequisitionId?: number) => void;
}

export function MaterialRequisitionModal({
  isOpen,
  onClose,
  editingRequisition,
  onSuccess,
}: MaterialRequisitionModalProps) {
  const isEditing = Boolean(editingRequisition);

  const [title, setTitle] = useState('');
  const [recipientType, setRecipientType] = useState<RequisitionRecipientType>('PHARMACY_AGENCY');
  const [recipientName, setRecipientName] = useState('');
  const [recipientContact, setRecipientContact] = useState('');
  const [recipientAddress, setRecipientAddress] = useState('');
  const [category, setCategory] = useState<'ALL' | 'DRUGS' | 'IV_FLUIDS' | 'SURGICAL_MATERIALS' | 'MIXED'>('MIXED');
  const [priority, setPriority] = useState<RequisitionPriority>('ROUTINE');
  const [department, setDepartment] = useState<RequisitionDepartment>('CENTRAL_PHARMACY');
  const [requiredByDate, setRequiredByDate] = useState('');
  const [notesAndTerms, setNotesAndTerms] = useState(
    '1. Minimum 18 months remaining shelf-life required on all batches.\n2. Cold-chain thermolabile injectables must be delivered with calibrated ice-packs.\n3. Include Manufacturer Certificate of Analysis (CoA) with delivery invoice.\n4. Delivery bay: Central Medical Stores / CSSD.'
  );

  // Items in the requisition
  const [items, setItems] = useState<RequisitionMaterialItem[]>([]);

  // New item inline form
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState<RequisitionItemCategory>('DRUG');
  const [newItemBrand, setNewItemBrand] = useState('');
  const [newItemPack, setNewItemPack] = useState('');
  const [newItemQty, setNewItemQty] = useState<number>(50);
  const [newItemUnit, setNewItemUnit] = useState('Strips');
  const [newItemUnitPrice, setNewItemUnitPrice] = useState<number>(0);
  const [newItemUrgency, setNewItemUrgency] = useState('');

  const [isLoadingLowStock, setIsLoadingLowStock] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync state when editingRequisition changes or modal opens
  const syncKey = `${isOpen}:${editingRequisition?.id ?? 'new'}`;
  const [prevSyncKey, setPrevSyncKey] = useState<string | null>(null);
  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    if (editingRequisition) {
      setTitle(editingRequisition.title);
      setRecipientType(editingRequisition.recipientType);
      setRecipientName(editingRequisition.recipientName);
      setRecipientContact(editingRequisition.recipientContact || '');
      setRecipientAddress(editingRequisition.recipientAddress || '');
      setCategory(editingRequisition.category);
      setPriority(editingRequisition.priority);
      setDepartment(editingRequisition.department);
      setRequiredByDate(editingRequisition.requiredByDate || '');
      setNotesAndTerms(editingRequisition.notesAndTerms || '');

      let rawItems: RequisitionMaterialItem[] = editingRequisition.items || [];
      if (!rawItems.length) {
        try {
          rawItems = JSON.parse(editingRequisition.itemsJson || '[]');
        } catch {
          rawItems = [];
        }
      }
      setItems(rawItems);
    } else {
      // Defaults for new requisition
      setTitle('Monthly Bulk Drugs, IV Fluids & Surgical Requirements');
      setRecipientType('PHARMACY_AGENCY');
      setRecipientName('');
      setRecipientContact('');
      setRecipientAddress('');
      setCategory('MIXED');
      setPriority('ROUTINE');
      setDepartment('CENTRAL_PHARMACY');

      const defDate = new Date();
      defDate.setDate(defDate.getDate() + 5);
      const year = defDate.getFullYear();
      const month = String(defDate.getMonth() + 1).padStart(2, '0');
      const day = String(defDate.getDate()).padStart(2, '0');
      setRequiredByDate(`${year}-${month}-${day}`);

      setNotesAndTerms(
        '1. Minimum 18 months remaining shelf-life required on all batches.\n2. Cold-chain thermolabile injectables must be delivered with calibrated ice-packs.\n3. Include Manufacturer Certificate of Analysis (CoA) with delivery invoice.\n4. Delivery bay: Central Medical Stores / CSSD.'
      );
      setItems([]);
    }
  }

  // Adjust unit default based on category selection in inline form
  const handleCategoryChange = (cat: RequisitionItemCategory) => {
    setNewItemCategory(cat);
    if (cat === 'IV_FLUID') {
      setNewItemUnit('Bottles');
      setNewItemPack('500ml FFS Bottle');
    } else if (cat === 'SURGICAL_MATERIAL') {
      setNewItemUnit('Pcs');
      setNewItemPack('Box of 50 Pcs');
    } else {
      setNewItemUnit('Strips');
      setNewItemPack('10x10 Tablets');
    }
  };

  // Add Item to list
  const handleAddItem = (e?: React.SyntheticEvent) => {
    if (e) e.preventDefault();
    if (!newItemName.trim()) return;

    const totalEst = Number(newItemQty) * (Number(newItemUnitPrice) || 0);

    const newItem: RequisitionMaterialItem = {
      id: `item-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: newItemName.trim(),
      category: newItemCategory,
      preferredBrand: newItemBrand.trim() || undefined,
      packSpecification: newItemPack.trim() || undefined,
      quantityRequired: Math.max(1, Number(newItemQty) || 1),
      unit: newItemUnit.trim() || 'Units',
      estimatedUnitPrice: Number(newItemUnitPrice) || 0,
      totalEstimatedPrice: Math.round(totalEst * 100) / 100,
      urgencyReason: newItemUrgency.trim() || undefined,
    };

    setItems((prev) => [...prev, newItem]);

    // Reset inline inputs
    setNewItemName('');
    setNewItemBrand('');
    setNewItemQty(50);
    setNewItemUnitPrice(0);
    setNewItemUrgency('');
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  // Load a Pre-configured Template
  const handleLoadTemplate = (templateId: string) => {
    const tmpl = HOSPITAL_REQUISITION_TEMPLATES.find((t) => t.id === templateId);
    if (!tmpl) return;

    setTitle(tmpl.title);
    setRecipientType(tmpl.recipientType);
    setRecipientName(tmpl.suggestedRecipient);
    setRecipientContact(tmpl.suggestedContact);
    setCategory(tmpl.category);
    setPriority(tmpl.priority);
    setDepartment(tmpl.department);
    setNotesAndTerms(tmpl.defaultNotes);

    // Deep copy items with fresh ids
    const clonedItems = tmpl.items.map((it) => ({
      ...it,
      id: `item-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    }));
    setItems(clonedItems);
  };

  // Auto-Scan Low Stock Items
  const handleAutoLoadLowStock = async () => {
    setIsLoadingLowStock(true);
    setError(null);
    try {
      const lowStockItems = await getLowStockInventoryForRequisition();
      if (lowStockItems.length === 0) {
        alert('All pharmacy inventory and hospital asset stocks are currently above minimum threshold!');
      } else {
        setItems((prev) => {
          // Avoid duplicates by name
          const existingNames = new Set(prev.map((i) => i.name.toLowerCase()));
          const newUnique = lowStockItems.filter((i) => !existingNames.has(i.name.toLowerCase()));
          return [...prev, ...newUnique];
        });
        setTitle('Low-Stock Emergency Replenishment Indent (Drugs & Consumables)');
        setPriority('URGENT');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to fetch low stock items.');
    } finally {
      setIsLoadingLowStock(false);
    }
  };

  const calculateTotalValuation = () => {
    return items.reduce((sum, it) => {
      const p = Number(it.totalEstimatedPrice) || (Number(it.quantityRequired) * Number(it.estimatedUnitPrice || 0));
      return sum + (Number.isFinite(p) ? p : 0);
    }, 0);
  };

  // Submit form
  const handleSubmit = async (submitStatus: RequisitionStatus) => {
    if (!title.trim()) {
      setError('Requisition title is required.');
      return;
    }
    if (!recipientName.trim()) {
      setError('Target Supplier / Bulk Seller / Agency name is required.');
      return;
    }
    if (items.length === 0) {
      setError('Please add at least one drug, IV fluid, or surgical consumable item to the requisition.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      if (isEditing && editingRequisition) {
        const res = await updateMaterialRequisition(editingRequisition.id, {
          title,
          recipientType,
          recipientName,
          recipientContact,
          recipientAddress,
          category,
          priority,
          department,
          items,
          requiredByDate,
          notesAndTerms,
          status: submitStatus,
        });

        if (res.success) {
          onSuccess(editingRequisition.id);
          onClose();
        } else {
          setError(res.error || 'Failed to update requisition.');
        }
      } else {
        const res = await createMaterialRequisition({
          title,
          recipientType,
          recipientName,
          recipientContact,
          recipientAddress,
          category,
          priority,
          department,
          items,
          requiredByDate,
          notesAndTerms,
          status: submitStatus,
        });

        if (res.success) {
          onSuccess(res.requisitionId);
          onClose();
        } else {
          setError(res.error || 'Failed to create requisition.');
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'An error occurred during submission.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[96vw] sm:max-w-5xl md:max-w-6xl xl:max-w-7xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 md:p-8 space-y-5">
        <DialogHeader className="pb-2 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-100 text-blue-700 rounded-xl shadow-2xs shrink-0">
              <PackagePlus className="w-6 h-6" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-slate-900 tracking-tight">
                {isEditing ? `Edit Requirement Indent (${editingRequisition?.indentNo})` : 'New Official Requirement Indent (Drugs, IV & Surgical)'}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                Official procurement request for Bulk Sellers, Pharmacy Agencies, and Hospital Central Stores with HMAC-SHA256 digital seals.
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

        {/* Quick Action Bar: Load Template & Low Stock Scan */}
        {!isEditing && (
          <div className="p-3.5 bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 border border-blue-200/80 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xs">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span className="font-semibold text-slate-800">Quick Setup Shortcuts:</span>
              <span className="text-slate-500 hidden md:inline">Populate instant items for standard hospital needs</span>
            </div>
            <div className="flex items-center gap-2.5">
              <select
                onChange={(e) => {
                  if (e.target.value) handleLoadTemplate(e.target.value);
                }}
                defaultValue=""
                className="h-9 px-3 rounded-lg border border-indigo-200 bg-white text-xs font-medium text-slate-700 shadow-2xs hover:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
              >
                <option value="" disabled>
                  ⚡ Load Pre-built Hospital Template...
                </option>
                {HOSPITAL_REQUISITION_TEMPLATES.map((tmpl) => (
                  <option key={tmpl.id} value={tmpl.id}>
                    {tmpl.title} ({tmpl.items.length} items)
                  </option>
                ))}
              </select>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAutoLoadLowStock}
                disabled={isLoadingLowStock}
                className="h-9 text-xs border-indigo-200 bg-white hover:bg-indigo-100 text-indigo-900 gap-1.5 font-medium shadow-2xs"
              >
                <Download className="w-4 h-4 text-indigo-600" />
                {isLoadingLowStock ? 'Scanning Stock...' : 'Auto-Load Low Stock Items'}
              </Button>
            </div>
          </div>
        )}

        {/* Form Meta Fields: Spacious 3-Column Responsive Grid */}
        <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-xl space-y-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-slate-500" />
            <span>Indent Details &amp; Recipient Information</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
            {/* Requisition Title */}
            <div className="md:col-span-2 lg:col-span-2">
              <Label className="text-xs font-semibold text-slate-700">Requisition Title / Subject *</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Monthly Bulk IV Fluids & Inpatient Surgical Consumables Requisition"
                className="mt-1 h-9 bg-white text-xs"
              />
            </div>

            {/* Requirement Category */}
            <div>
              <Label className="text-xs font-semibold text-slate-700">Requirement Category</Label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Parameters<typeof setCategory>[0])}
                className="w-full mt-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="MIXED">Mixed (Drugs, IV Fluids & Surgical Materials)</option>
                <option value="DRUGS">Drugs & Oral/Injectable Medicines</option>
                <option value="IV_FLUIDS">Intravenous (IV) Fluids & Infusions</option>
                <option value="SURGICAL_MATERIALS">Surgical Consumables & Instruments</option>
                <option value="ALL">All Hospital Materials</option>
              </select>
            </div>

            {/* Recipient Type */}
            <div>
              <Label className="text-xs font-semibold text-slate-700">Target Recipient Type</Label>
              <select
                value={recipientType}
                onChange={(e) => setRecipientType(e.target.value as RequisitionRecipientType)}
                className="w-full mt-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="PHARMACY_AGENCY">Pharmacy Agency / C&F Wholesaler</option>
                <option value="BULK_SELLER">Bulk Seller / Super Stockist</option>
                <option value="HOSPITAL_SUPPLY">Partner Hospital / Central Medical Store</option>
                <option value="MANUFACTURER">Direct Pharma / Surgical Manufacturer</option>
                <option value="OTHER">Other Institutional Supplier</option>
              </select>
            </div>

            {/* Recipient Name */}
            <div>
              <Label className="text-xs font-semibold text-slate-700">Supplier / Agency Name *</Label>
              <Input
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="e.g. Apex Bulk Pharma & Surgical Agencies"
                className="mt-1 h-9 bg-white text-xs"
              />
            </div>

            {/* Recipient Contact */}
            <div>
              <Label className="text-xs font-semibold text-slate-700">Supplier Contact (Phone / Email)</Label>
              <Input
                value={recipientContact}
                onChange={(e) => setRecipientContact(e.target.value)}
                placeholder="e.g. +91 98220 55441 | sales@agency.com"
                className="mt-1 h-9 bg-white text-xs"
              />
            </div>

            {/* Recipient Address */}
            <div>
              <Label className="text-xs font-semibold text-slate-700">Supplier Address / GSTIN / Drug License</Label>
              <Input
                value={recipientAddress}
                onChange={(e) => setRecipientAddress(e.target.value)}
                placeholder="e.g. Market Yard Complex. GSTIN: 27AABCA1234F1Z8"
                className="mt-1 h-9 bg-white text-xs"
              />
            </div>

            {/* Department */}
            <div>
              <Label className="text-xs font-semibold text-slate-700">Requesting Department</Label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value as RequisitionDepartment)}
                className="w-full mt-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="CENTRAL_PHARMACY">Central Hospital Pharmacy</option>
                <option value="OPERATION_THEATRE">Operation Theatre (OT)</option>
                <option value="ICU_EMERGENCY">ICU & Emergency Resuscitation</option>
                <option value="IPD_WARD">Inpatient (IPD) Ward</option>
                <option value="OPD">Outpatient (OPD) Dispensary</option>
                <option value="GENERAL_STORE">General Hospital Central Store</option>
              </select>
            </div>

            {/* Priority & Required Date in 2-col on lg */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-xs font-semibold text-slate-700">Priority Level</Label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as RequisitionPriority)}
                  className="w-full mt-1 h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  <option value="ROUTINE">Routine</option>
                  <option value="URGENT">Urgent (48h)</option>
                  <option value="CRITICAL_EMERGENCY">Critical (Immediate)</option>
                </select>
              </div>
              <div>
                <Label className="text-xs font-semibold text-slate-700">Required By Date</Label>
                <Input
                  type="date"
                  value={requiredByDate}
                  onChange={(e) => setRequiredByDate(e.target.value)}
                  className="mt-1 h-9 bg-white text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Itemized Requisition List */}
        <div className="space-y-3.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
            <div className="flex items-center gap-2">
              <ListPlus className="w-5 h-5 text-blue-600" />
              <h3 className="font-bold text-sm uppercase tracking-wide text-slate-800">
                Itemized Indent Items ({items.length})
              </h3>
            </div>
            <div className="px-3.5 py-1.5 bg-blue-50 border border-blue-200 rounded-lg text-xs font-bold text-blue-950 font-mono shadow-2xs">
              Estimated Total Valuation: ₹{calculateTotalValuation().toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>

          {/* Existing Items Table */}
          {items.length === 0 ? (
            <div className="p-8 border-2 border-dashed border-slate-200 rounded-xl text-center text-slate-500 text-xs bg-slate-50/50">
              <PackagePlus className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-60" />
              <p className="font-semibold text-slate-700">No items added to this indent yet.</p>
              <p className="text-slate-500 mt-1">Use the quick setup shortcuts above or enter custom drugs, IV fluids, and surgical materials below.</p>
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-x-auto shadow-2xs bg-white">
              <table className="w-full text-left text-xs min-w-[780px]">
                <thead>
                  <tr className="bg-slate-100/80 text-slate-700 font-semibold border-b border-slate-200">
                    <th className="py-2.5 px-3 w-10 text-center">#</th>
                    <th className="py-2.5 px-3 min-w-[220px]">Item Name &amp; Category</th>
                    <th className="py-2.5 px-3 w-36">Preferred Brand</th>
                    <th className="py-2.5 px-3 w-36">Pack Spec</th>
                    <th className="py-2.5 px-3 w-24 text-right">Qty</th>
                    <th className="py-2.5 px-3 w-20 text-center">Unit</th>
                    <th className="py-2.5 px-3 w-24 text-right">Est. Price</th>
                    <th className="py-2.5 px-3 w-28 text-right">Subtotal</th>
                    <th className="py-2.5 px-3 w-12 text-center"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((it, idx) => (
                    <tr key={it.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 text-center text-slate-400 font-mono">{idx + 1}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">{it.name}</div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 border border-blue-100 text-blue-700 font-medium">
                            {it.category.replace('_', ' ')}
                          </span>
                          {it.urgencyReason && (
                            <span className="text-[10px] text-amber-700 italic">
                              • {it.urgencyReason}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{it.preferredBrand || '—'}</td>
                      <td className="py-2.5 px-3 text-slate-500 text-[11px]">{it.packSpecification || '—'}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900 font-mono">{it.quantityRequired}</td>
                      <td className="py-2.5 px-3 text-center text-slate-600 text-[11px]">{it.unit}</td>
                      <td className="py-2.5 px-3 text-right text-slate-600 font-mono">
                        {it.estimatedUnitPrice ? `₹${it.estimatedUnitPrice}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-slate-900 font-mono">
                        {it.totalEstimatedPrice ? `₹${Number(it.totalEstimatedPrice).toLocaleString('en-IN')}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(it.id)}
                          title="Remove item"
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Inline Add Item Form: Spacious Card */}
          <div className="p-4 bg-slate-50/80 border border-slate-200 rounded-xl space-y-3 shadow-2xs">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-blue-600" />
              <span>Add New Material / Drug Item to Indent:</span>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {/* Item Name */}
              <div className="sm:col-span-2">
                <Label className="text-xs font-medium text-slate-700">Item Name &amp; Strength *</Label>
                <Input
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddItem();
                    }
                  }}
                  placeholder="e.g. IV Ringer Lactate 500ml / Inj Ceftriaxone 1g"
                  list="requisition-drugs-list"
                  className="h-9 text-xs mt-1 bg-white"
                />
              </div>

              {/* Item Category */}
              <div>
                <Label className="text-xs font-medium text-slate-700">Category</Label>
                <select
                  value={newItemCategory}
                  onChange={(e) => handleCategoryChange(e.target.value as RequisitionItemCategory)}
                  className="w-full mt-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-400"
                >
                  <option value="DRUG">Drug / Medicine</option>
                  <option value="IV_FLUID">IV Fluid / Infusion</option>
                  <option value="SURGICAL_MATERIAL">Surgical Consumable</option>
                  <option value="OTHER">Other Hospital Asset</option>
                </select>
              </div>

              {/* Preferred Brand */}
              <div>
                <Label className="text-xs font-medium text-slate-700">Preferred Brand / Make</Label>
                <Input
                  value={newItemBrand}
                  onChange={(e) => setNewItemBrand(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddItem();
                    }
                  }}
                  placeholder="e.g. Baxter / BD / Cipla"
                  list="requisition-brands-list"
                  className="h-9 text-xs mt-1 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
              {/* Pack Specification */}
              <div className="col-span-2 sm:col-span-1 lg:col-span-2">
                <Label className="text-xs font-medium text-slate-700">Pack Specification</Label>
                <Input
                  value={newItemPack}
                  onChange={(e) => setNewItemPack(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddItem();
                    }
                  }}
                  placeholder="e.g. Box of 100 / 500ml Bottle"
                  className="h-9 text-xs mt-1 bg-white"
                />
              </div>

              {/* Quantity */}
              <div>
                <Label className="text-xs font-medium text-slate-700">Quantity Required *</Label>
                <Input
                  type="number"
                  min={1}
                  value={newItemQty}
                  onChange={(e) => setNewItemQty(Number(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddItem();
                    }
                  }}
                  className="h-9 text-xs mt-1 font-bold bg-white"
                />
              </div>

              {/* Unit */}
              <div>
                <Label className="text-xs font-medium text-slate-700">Unit</Label>
                <Input
                  value={newItemUnit}
                  onChange={(e) => setNewItemUnit(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddItem();
                    }
                  }}
                  placeholder="e.g. Bottles / Strips / Pcs"
                  className="h-9 text-xs mt-1 bg-white"
                />
              </div>

              {/* Estimated Price */}
              <div>
                <Label className="text-xs font-medium text-slate-700">Est. Price (₹/unit)</Label>
                <Input
                  type="number"
                  step="0.1"
                  min={0}
                  value={newItemUnitPrice}
                  onChange={(e) => setNewItemUnitPrice(Number(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddItem();
                    }
                  }}
                  className="h-9 text-xs mt-1 bg-white"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
              <Input
                value={newItemUrgency}
                onChange={(e) => setNewItemUrgency(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddItem();
                  }
                }}
                placeholder="Clinical reason / Urgency note (optional, e.g. Emergency buffer depleted / High patient load)"
                className="h-9 text-xs flex-1 bg-white"
              />
              <Button
                type="button"
                size="sm"
                onClick={handleAddItem}
                className="h-9 bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 shrink-0 font-semibold px-5 rounded-lg shadow-2xs"
              >
                <Plus className="w-4 h-4" />
                Add Item to Indent
              </Button>
            </div>
          </div>
        </div>

        {/* Notes & Terms */}
        <div className="text-xs space-y-1">
          <Label className="text-xs font-medium">Quality Conditions & Supply Terms</Label>
          <textarea
            rows={3}
            value={notesAndTerms}
            onChange={(e) => setNotesAndTerms(e.target.value)}
            className="w-full p-2.5 rounded-md border border-slate-200 text-xs text-slate-800 font-mono leading-relaxed"
          />
        </div>

        {/* Footer Actions */}
        <DialogFooter className="border-t pt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Deterministic HMAC-SHA256 digital seal will be automatically attached upon saving.</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleSubmit('DRAFT')}
              disabled={isSubmitting}
              className="text-xs font-medium"
            >
              {isSubmitting ? 'Saving...' : 'Save as Draft'}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => handleSubmit('ISSUED')}
              disabled={isSubmitting}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5 font-medium shadow-xs"
            >
              <CheckCircle2 className="w-4 h-4" />
              {isSubmitting ? 'Issuing...' : 'Create & Issue Indent'}
            </Button>
          </div>
        </DialogFooter>

        {/* Formulary Datalists for Indent Autocompletion */}
        <datalist id="requisition-drugs-list">
          {DRUG_LIBRARY.map((d) => (
            <option key={`req-drug-${d.id}`} value={d.name} label={`${d.category} (Generic: ${d.genericName})`} />
          ))}
          {DRUG_LIBRARY.map((d) => (
            <option key={`req-gen-${d.id}`} value={d.genericName} label={`${d.name} (${d.brandNames.join(', ')})`} />
          ))}
        </datalist>
        <datalist id="requisition-brands-list">
          {DRUG_LIBRARY.flatMap((d) =>
            d.brandNames.map((b) => (
              <option key={`req-b-${d.id}-${b}`} value={b} label={`${b}${d.brandManufacturers?.[b] ? ` (${d.brandManufacturers[b]})` : ''} - ${d.name}`} />
            ))
          )}
          {DRUG_LIBRARY.flatMap((d) =>
            (d.genericDrugNames ?? []).map((gSku) => (
              <option key={`req-gsku-${d.id}-${gSku}`} value={gSku} label={`${gSku} - ${d.category}`} />
            ))
          )}
        </datalist>
      </DialogContent>
    </Dialog>
  );
}
