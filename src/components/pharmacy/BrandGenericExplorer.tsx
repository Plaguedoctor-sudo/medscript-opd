'use client';

import React, { useState, useTransition, useEffect } from 'react';
import {
  Search,
  Pill,
  Sparkles,
  ArrowRightLeft,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Layers,
  Percent,
  ScanLine,
  Package,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  searchBrandWithGenericAction,
  searchGenericWithBrandAction,
  searchBarcodeAction,
} from '@/app/pharmacy/actions';
import {
  BrandSearchResult,
  GenericSearchResult,
  InStockBatch,
} from '@/lib/pharmacy/brand-generic-engine';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface BrandGenericExplorerProps {
  onSelectBatchForDispense?: (batch: InStockBatch) => void;
}

export function BrandGenericExplorer({ onSelectBatchForDispense }: BrandGenericExplorerProps) {
  const [searchMode, setSearchMode] = useState<'brand' | 'generic'>('brand');
  const [searchTerm, setSearchTerm] = useState('');
  const [isPending, startTransition] = useTransition();

  const [brandResults, setBrandResults] = useState<BrandSearchResult[]>([]);
  const [genericResults, setGenericResults] = useState<GenericSearchResult[]>([]);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // Quick preset pills for high-demand pharmacy medicines
  const presetBrands = ['Dolo 650', 'Augmentin 625', 'Pan 40', 'Telma-AM', 'Glycomet 500', 'Emeset'];
  const presetGenerics = ['Paracetamol', 'Amoxicillin', 'Pantoprazole', 'Telmisartan', 'Metformin', 'Ondansetron'];

  useEffect(() => {
    const timer = setTimeout(() => {
      const q = searchTerm.trim();
      if (!q) {
        setBrandResults([]);
        setGenericResults([]);
        return;
      }

      startTransition(async () => {
        if (searchMode === 'brand') {
          const res = await searchBrandWithGenericAction(q);
          setBrandResults(res);
        } else {
          const res = await searchGenericWithBrandAction(q);
          setGenericResults(res);
        }
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [searchTerm, searchMode]);

  const handleBarcodeScanned = (scannedCode: string) => {
    setSearchTerm(scannedCode);
    startTransition(async () => {
      const batches = await searchBarcodeAction(scannedCode);
      if (batches.length > 0) {
        const batch = batches[0];
        if (batch.brandName) {
          setSearchMode('brand');
          const res = await searchBrandWithGenericAction(batch.brandName);
          setBrandResults(res);
        } else {
          setSearchMode('generic');
          const res = await searchGenericWithBrandAction(batch.genericName || batch.medicineName);
          setGenericResults(res);
        }
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Search Header Console */}
      <Card className="border-slate-200 shadow-sm overflow-hidden bg-white">
        <div className="p-5 bg-slate-900 text-white border-b border-slate-800">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-slate-200 border border-slate-700">
                  Formulary &amp; Stock Matrix
                </span>
                <span className="text-xs text-slate-400">Clinical Interchangeability Engine</span>
              </div>
              <h2 className="text-xl font-black text-white mt-1 flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-emerald-400" />
                Brand &harr; Generic &amp; Manufacturer Explorer
              </h2>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl">
                Search by Brand, Generic Molecule, or Generic Manufacturer across all clinical specialties to view interchangeable brands, manufacturers, generic SKUs, and live stock batches.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsScannerOpen(true)}
                className="bg-slate-800/80 hover:bg-slate-700 text-white border-slate-700 text-xs gap-1.5 h-9"
              >
                <ScanLine className="w-4 h-4 text-emerald-400" /> Scan Barcode / QR
              </Button>
            </div>
          </div>

          {/* Search Mode Toggle & Input */}
          <div className="mt-5 space-y-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSearchMode('brand');
                  setSearchTerm('');
                }}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  searchMode === 'brand'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                <Pill className="w-3.5 h-3.5" /> Search Brand Name &rarr; See Generic Availability
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchMode('generic');
                  setSearchTerm('');
                }}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  searchMode === 'generic'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'bg-slate-800/80 text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" /> Search Generic Molecule &rarr; See Available Brands
              </button>
            </div>

            <div className="relative">
              <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${isPending ? 'text-indigo-400 animate-pulse' : 'text-slate-400'}`} />
              <Input
                placeholder={
                  searchMode === 'brand'
                    ? 'Type brand name (e.g. Dolo 650, Augmentin, Pan 40, Azithral, Telma)...'
                    : 'Type generic molecule (e.g. Paracetamol, Amoxicillin, Pantoprazole, Metformin)...'
                }
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 h-11 bg-white text-slate-900 placeholder:text-slate-400 text-sm font-medium border-0 shadow-inner"
              />
            </div>

            {/* Presets */}
            <div className="flex items-center gap-2 flex-wrap text-xs pt-1">
              <span className="text-slate-400 text-[11px] font-medium">Quick suggestions:</span>
              {(searchMode === 'brand' ? presetBrands : presetGenerics).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSearchTerm(preset)}
                  className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white text-[11px] transition-colors border border-slate-700/60"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Results Body */}
        <CardContent className="p-5">
          {!searchTerm.trim() ? (
            <div className="text-center py-12 text-slate-400 space-y-2">
              <ArrowRightLeft className="w-10 h-10 mx-auto text-slate-300 opacity-60" />
              <div className="text-sm font-semibold text-slate-600">Start typing above or scan a barcode</div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Real-time cross-referencing against hospital drug inventory batches and comprehensive formulary database.
              </p>
            </div>
          ) : searchMode === 'brand' ? (
            /* BRAND SEARCH RESULTS */
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500 pb-2 border-b">
                <span>Found <strong>{brandResults.length}</strong> brand matching results</span>
                <span className="text-[11px]">FEFO: Batches sorted by earliest expiry</span>
              </div>

              {brandResults.length === 0 && !isPending && (
                <div className="text-center py-10 bg-slate-50 border border-dashed rounded-xl">
                  <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2 opacity-80" />
                  <p className="text-xs font-semibold text-slate-700">No brand matching &quot;{searchTerm}&quot;</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Try searching the generic molecule instead or check spelling.</p>
                </div>
              )}

              {brandResults.map((res, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs hover:border-slate-400 transition-colors space-y-3.5"
                >
                  {/* Brand & Generic Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-black text-slate-900">{res.searchedBrand}</span>
                        <span className="text-[11px] bg-blue-50 text-blue-700 font-semibold px-2 py-0.5 rounded border border-blue-200">
                          Brand{res.brandManufacturer ? ` · ${res.brandManufacturer}` : ''}
                        </span>
                        <span className="text-xs text-slate-500">• {res.category} • {res.dosageForm}</span>
                      </div>
                      <div className="text-xs text-slate-700 mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-slate-400 font-medium">Generic Composition:</span>
                        <strong className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-mono">
                          {res.genericMolecule}
                        </strong>
                      </div>
                      {(res.genericManufacturers?.length || res.genericDrugNames?.length) ? (
                        <div className="text-[11px] text-slate-600 mt-1.5 space-y-0.5">
                          {res.genericManufacturers && res.genericManufacturers.length > 0 && (
                            <div>
                              <span className="text-slate-400 font-medium">Generic Manufacturers: </span>
                              <span className="font-semibold text-slate-800">{res.genericManufacturers.join(', ')}</span>
                            </div>
                          )}
                          {res.genericDrugNames && res.genericDrugNames.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              <span className="text-slate-400 font-medium">Generic SKUs:</span>
                              {res.genericDrugNames.map((sku) => (
                                <span key={sku} className="bg-emerald-50 text-emerald-800 px-1.5 py-0.2 rounded border border-emerald-200 text-[10px] font-medium">
                                  {sku}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="text-right">
                        <div className="text-[11px] text-slate-500">Total Available Stock</div>
                        <div className="text-sm font-bold text-slate-900">
                          {res.totalExactBrandStock + res.totalGenericStock + res.totalAlternativeBrandStock} units
                        </div>
                      </div>
                    </div>
                  </div>

                  {res.costSavingsHint && (
                    <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 text-xs flex items-center gap-2">
                      <Percent className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="font-semibold">{res.costSavingsHint}</span>
                    </div>
                  )}

                  {/* Stock Availability Breakdown: 3 Columns (Exact Brand | Generic Stock | Alternative Brands) */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* Exact Brand Batches */}
                    <div className="bg-slate-50 rounded-lg p-3 border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <Pill className="w-3.5 h-3.5 text-indigo-600" />
                          Exact Brand Stock ({res.totalExactBrandStock})
                        </span>
                      </div>

                      {res.exactBrandStock.length === 0 ? (
                        <p className="text-[11px] text-slate-400 italic">No exact brand batches in stock.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {res.exactBrandStock.map((b) => (
                            <div key={b.id} className="bg-white p-2 rounded border text-[11px] flex items-center justify-between shadow-2xs">
                              <div>
                                <div className="font-bold text-slate-900">Batch: {b.batchNo}</div>
                                <div className="text-slate-500 text-[10px]">Exp: {b.expiryDate} {b.rackLocation ? `• ${b.rackLocation}` : ''}</div>
                                <div className="text-emerald-700 font-bold">₹{b.sellingPrice} <span className="text-[10px] text-slate-400 font-normal">MRP: ₹{b.mrp}</span></div>
                              </div>
                              <div className="text-right">
                                <span className={`inline-block font-mono font-bold px-1.5 py-0.5 rounded text-[10px] ${b.isLowStock ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                                  {b.quantityInStock} in stock
                                </span>
                                {onSelectBatchForDispense && (
                                  <button
                                    type="button"
                                    onClick={() => onSelectBatchForDispense(b)}
                                    className="block mt-1 text-[10px] text-indigo-600 hover:text-indigo-800 font-bold underline"
                                  >
                                    Dispense
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Generic Equivalents */}
                    <div className="bg-emerald-50/50 rounded-lg p-3 border border-emerald-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                          Generic Formulations ({res.totalGenericStock})
                        </span>
                        <span className="text-[10px] bg-emerald-200/80 text-emerald-900 px-1.5 py-0.2 rounded font-bold">Cost-Saver</span>
                      </div>

                      {res.genericEquivalentsStock.length === 0 ? (
                        <p className="text-[11px] text-slate-400 italic">No direct generic batches in stock.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {res.genericEquivalentsStock.map((b) => (
                            <div key={b.id} className="bg-white p-2 rounded border border-emerald-200 text-[11px] flex items-center justify-between shadow-2xs">
                              <div>
                                <div className="font-bold text-emerald-900">{b.medicineName}</div>
                                <div className="text-slate-500 text-[10px]">Batch: {b.batchNo} • Exp: {b.expiryDate}</div>
                                <div className="text-emerald-700 font-bold">₹{b.sellingPrice} <span className="text-[10px] text-slate-400 font-normal">MRP: ₹{b.mrp}</span></div>
                              </div>
                              <div className="text-right">
                                <span className="inline-block font-mono font-bold bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded text-[10px]">
                                  {b.quantityInStock} units
                                </span>
                                {onSelectBatchForDispense && (
                                  <button
                                    type="button"
                                    onClick={() => onSelectBatchForDispense(b)}
                                    className="block mt-1 text-[10px] text-emerald-700 hover:text-emerald-900 font-bold underline"
                                  >
                                    Substitute
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Other Equivalent Brands in Stock */}
                    <div className="bg-slate-50 rounded-lg p-3 border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-blue-600" />
                          Alternative Brands ({res.totalAlternativeBrandStock})
                        </span>
                      </div>

                      {res.alternativeBrandStock.length === 0 ? (
                        <p className="text-[11px] text-slate-400 italic">No alternative brands in stock.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {res.alternativeBrandStock.map((b) => (
                            <div key={b.id} className="bg-white p-2 rounded border text-[11px] flex items-center justify-between shadow-2xs">
                              <div>
                                <div className="font-bold text-blue-900">{b.brandName}</div>
                                <div className="text-slate-500 text-[10px]">Batch: {b.batchNo} • Exp: {b.expiryDate}</div>
                                <div className="text-slate-800 font-bold">₹{b.sellingPrice}</div>
                              </div>
                              <div className="text-right">
                                <span className="inline-block font-mono font-bold bg-blue-100 text-blue-900 px-1.5 py-0.5 rounded text-[10px]">
                                  {b.quantityInStock} units
                                </span>
                                {onSelectBatchForDispense && (
                                  <button
                                    type="button"
                                    onClick={() => onSelectBatchForDispense(b)}
                                    className="block mt-1 text-[10px] text-blue-700 hover:text-blue-900 font-bold underline"
                                  >
                                    Substitute
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* GENERIC SEARCH RESULTS */
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500 pb-2 border-b">
                <span>Found <strong>{genericResults.length}</strong> generic molecule matches</span>
                <span className="text-[11px]">Reveals all in-stock brand names &amp; formulations</span>
              </div>

              {genericResults.length === 0 && !isPending && (
                <div className="text-center py-10 bg-slate-50 border border-dashed rounded-xl">
                  <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2 opacity-80" />
                  <p className="text-xs font-semibold text-slate-700">No generic molecule matching &quot;{searchTerm}&quot;</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Try searching by brand name instead or check spelling.</p>
                </div>
              )}

              {genericResults.map((res, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs hover:border-emerald-300 transition-colors space-y-3.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-black text-emerald-900">{res.genericMolecule}</span>
                        <span className="text-[11px] bg-emerald-50 text-emerald-800 font-bold px-2 py-0.5 rounded border border-emerald-200">
                          Generic Active Ingredient
                        </span>
                        <span className="text-xs text-slate-400">• {res.dosageForm}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
                        <span>Formulary Brands:</span>
                        {res.knownBrands.map((b) => {
                          const mfr = res.brandManufacturers?.[b];
                          return (
                            <span key={b} className="bg-slate-100 text-slate-700 px-1.5 py-0.2 rounded text-[11px] font-medium">
                              {b}{mfr ? ` (${mfr})` : ''}
                            </span>
                          );
                        })}
                      </div>
                      {(res.genericManufacturers?.length || res.genericDrugNames?.length) ? (
                        <div className="text-[11px] text-slate-600 mt-1.5 space-y-0.5">
                          {res.genericManufacturers && res.genericManufacturers.length > 0 && (
                            <div>
                              <span className="text-slate-400 font-medium">Generic Manufacturers: </span>
                              <span className="font-semibold text-slate-800">{res.genericManufacturers.join(', ')}</span>
                            </div>
                          )}
                          {res.genericDrugNames && res.genericDrugNames.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              <span className="text-slate-400 font-medium">Generic Manufactured Names:</span>
                              {res.genericDrugNames.map((sku) => (
                                <span key={sku} className="bg-emerald-50 text-emerald-800 px-1.5 py-0.2 rounded border border-emerald-200 text-[10px] font-medium">
                                  {sku}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : null}
                    </div>

                    <div className="text-right">
                      <div className="text-[11px] text-slate-500">In-Stock Availability</div>
                      <div className="text-sm font-bold text-slate-900">
                        {res.totalStockAvailable} units total
                      </div>
                    </div>
                  </div>

                  {/* Available Brand Names in Stock for this Generic */}
                  <div>
                    <div className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <Pill className="w-3.5 h-3.5 text-indigo-600" />
                      Available Brand Name Formulations in Stock ({res.inStockBrands.length} brands)
                    </div>

                    {res.inStockBrands.length === 0 ? (
                      <div className="p-3 bg-slate-50 border rounded-lg text-xs text-slate-500 italic">
                        No branded versions currently in stock for this generic molecule.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {res.inStockBrands.map((brand) => (
                          <div key={brand.brandName} className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900 text-xs">{brand.brandName}</span>
                              <span className="font-mono text-[10px] font-bold bg-indigo-100 text-indigo-900 px-2 py-0.5 rounded">
                                {brand.totalStock} units
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600">
                              Price: <strong>₹{brand.minSellingPrice}</strong>
                              {brand.minSellingPrice !== brand.maxSellingPrice && ` - ₹${brand.maxSellingPrice}`}
                            </div>

                            <div className="space-y-1 pt-1 border-t border-slate-200">
                              {brand.batches.map((b) => (
                                <div key={b.id} className="text-[10px] flex items-center justify-between text-slate-500">
                                  <span>Batch: <strong className="text-slate-700">{b.batchNo}</strong> (Exp: {b.expiryDate})</span>
                                  {onSelectBatchForDispense && (
                                    <button
                                      type="button"
                                      onClick={() => onSelectBatchForDispense(b)}
                                      className="text-emerald-700 font-bold hover:underline"
                                    >
                                      Select ({b.quantityInStock})
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Unbranded Generic Stock if available */}
                  {res.inStockGenerics.length > 0 && (
                    <div className="pt-2">
                      <div className="text-xs font-bold text-emerald-950 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                        Direct Generic Stock Batches ({res.inStockGenerics.length})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {res.inStockGenerics.map((b) => (
                          <div key={b.id} className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5 text-xs flex items-center justify-between">
                            <div>
                              <div className="font-bold text-emerald-900">{b.medicineName}</div>
                              <div className="text-[10px] text-emerald-700">Batch: {b.batchNo} • Exp: {b.expiryDate}</div>
                              <div className="text-[10px] font-bold text-slate-800">₹{b.sellingPrice} each</div>
                            </div>
                            <div className="text-right">
                              <span className="font-mono font-bold text-emerald-900 text-xs">{b.quantityInStock} units</span>
                              {onSelectBatchForDispense && (
                                <button
                                  type="button"
                                  onClick={() => onSelectBatchForDispense(b)}
                                  className="block text-[10px] text-emerald-800 font-bold hover:underline"
                                >
                                  Select
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={handleBarcodeScanned}
        title="Scan Barcode to Check Generic / Brand Availability"
        description="Scan any medicine box or strip barcode to look up its generic composition and in-stock equivalents."
      />
    </div>
  );
}
