'use client';

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pill, Search, X, Plus } from "lucide-react";
import {
  DRUG_CATEGORIES,
  DrugItem,
  searchDrugs,
  FORM_PREFIX_MAP,
} from "@/lib/drug-library";

interface DrugFormularyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddDrug: (drug: DrugItem, chosenBrandName?: string) => void;
  initialQuery?: string;
}

export function DrugFormularyModal({
  isOpen,
  onClose,
  onAddDrug,
  initialQuery = "",
}: DrugFormularyModalProps) {
  const [librarySearchQuery, setLibrarySearchQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [prevOpenKey, setPrevOpenKey] = useState(`${isOpen}:${initialQuery}`);

  // Reset the search query when the modal opens with a new initial query.
  const openKey = `${isOpen}:${initialQuery}`;
  if (openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    if (isOpen) setLibrarySearchQuery(initialQuery);
  }

  if (!isOpen) return null;

  const results = searchDrugs(librarySearchQuery, selectedCategory);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-800 border border-slate-700 text-white flex items-center justify-center shadow-xs">
              <Pill className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Clinical Drug Library, Brands &amp; Generic Manufacturers</h3>
              <p className="text-xs text-slate-300">
                Search across all medical specialties by brand name, generic molecule, generic manufacturer (Cipla, Sun Pharma, Jan Aushadhi), or form.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="text-slate-300 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Search Input & Category Pills */}
        <div className="p-4 border-b border-slate-200 bg-white space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={librarySearchQuery}
              onChange={(e) => setLibrarySearchQuery(e.target.value)}
              placeholder="Search drug, brand, generic molecule, manufacturer, or specialty (e.g. Dolo, Escitalopram, Cipla, Thyronorm, Urimax, Jan Aushadhi)..."
              className="pl-9 h-10 text-sm bg-slate-50 focus:bg-white"
              autoFocus
            />
            {librarySearchQuery && (
              <button
                type="button"
                onClick={() => setLibrarySearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                Clear
              </button>
            )}
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
            {DRUG_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-full whitespace-nowrap transition-colors font-medium cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Drug Cards Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50/50 space-y-3">
          {results.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <Pill className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="font-semibold text-sm">No drugs found matching &ldquo;{librarySearchQuery}&rdquo;</p>
              <p className="text-xs mt-1">Try another search term or browse different specialties above.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {results.map((drug) => (
                <div
                  key={drug.id}
                  className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs hover:border-slate-400 transition-all flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">{drug.name}</h4>
                        <p className="text-xs text-slate-600 font-mono uppercase">{drug.genericName}</p>
                      </div>
                      <span className="text-[10px] bg-slate-100 text-slate-700 font-semibold px-2 py-0.5 rounded border border-slate-200 shrink-0">
                        {drug.category}
                      </span>
                    </div>

                    {drug.brandNames.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 text-[11px]">
                        <span className="font-medium text-slate-500">Brands:</span>
                        {drug.brandNames.map((b) => {
                          const mfr = drug.brandManufacturers?.[b];
                          return (
                            <button
                              key={b}
                              type="button"
                              onClick={() => {
                                onAddDrug(drug, b);
                                onClose();
                              }}
                              className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 hover:bg-slate-800 hover:text-white font-bold text-[10px] border border-blue-200 transition-colors cursor-pointer"
                              title={mfr ? `Add as ${b} (${mfr})` : `Add as ${b}`}
                            >
                              + {b}{mfr ? ` · ${mfr}` : ""}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {drug.genericDrugNames && drug.genericDrugNames.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 text-[10px]">
                        <span className="font-medium text-slate-500">Generic Mfg:</span>
                        {drug.genericDrugNames.slice(0, 2).map((genSku) => (
                          <button
                            key={genSku}
                            type="button"
                            onClick={() => {
                              onAddDrug(drug, genSku);
                              onClose();
                            }}
                            className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 hover:bg-emerald-700 hover:text-white font-semibold border border-emerald-200 transition-colors cursor-pointer"
                            title={`Add generic formulation: ${genSku}`}
                          >
                            + {genSku}
                          </button>
                        ))}
                      </div>
                    )}

                    {drug.genericManufacturers && drug.genericManufacturers.length > 0 && (
                      <p className="text-[10px] text-slate-500">
                        <span className="font-semibold text-slate-600">Manufacturers:</span>{" "}
                        {drug.genericManufacturers.join(", ")}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-1 text-[11px] pt-1">
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200 font-medium">
                        Strength: {drug.defaultStrength}
                      </span>
                      <span className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded border border-emerald-200 font-medium">
                        Schedule: {drug.defaultDosage}
                      </span>
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                        {drug.defaultTiming}
                      </span>
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                        {drug.defaultDuration}
                      </span>
                    </div>

                    {drug.defaultInstruction && (
                      <p className="text-[11px] text-slate-500 italic mt-1 line-clamp-2">
                        &ldquo;{drug.defaultInstruction}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] text-slate-700 font-semibold bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      {FORM_PREFIX_MAP[drug.form] || "Tab."} {drug.form}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        onAddDrug(drug);
                        onClose();
                      }}
                      className="h-7 text-xs bg-slate-900 hover:bg-slate-800 text-white gap-1 shadow-2xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add to Rx
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3 border-t border-slate-200 bg-white flex items-center justify-between text-xs text-slate-500">
          <span>{results.length} formulary drugs found</span>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
