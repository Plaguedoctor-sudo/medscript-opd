'use client';

import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, Search, Sparkles, FlaskConical } from "lucide-react";
import { Medication } from "@/types";
import {
  DrugItem,
  searchDrugs,
  FORM_PREFIX_MAP,
  MEDICATION_PREFIXES,
} from "@/lib/drug-library";
import {
  DOSAGE_OPTIONS,
  DURATION_OPTIONS,
  TIMING_OPTIONS,
  COMMON_DOSAGES,
  COMMON_TIMINGS,
  COMMON_DURATIONS,
} from "./constants";

interface MedicationRowItemProps {
  index: number;
  med: Medication;
  medicationsLength: number;
  updateMedicationField: (index: number, field: keyof Medication, value: string) => void;
  removeMedication: (index: number) => void;
  selectDrugForMedication: (index: number, drug: DrugItem, chosenBrandName?: string) => void;
  activeSearchIndex: number | null;
  setActiveSearchIndex: React.Dispatch<React.SetStateAction<number | null>>;
  activeGenericSearchIndex: number | null;
  setActiveGenericSearchIndex: React.Dispatch<React.SetStateAction<number | null>>;
  setLibrarySearchQuery: (query: string) => void;
  setIsLibraryModalOpen: (open: boolean) => void;
  drugNameInputListRef: React.MutableRefObject<(HTMLInputElement | null)[]>;
  pendingFocusIndexRef: React.MutableRefObject<number | null>;
  setMedications: React.Dispatch<React.SetStateAction<Medication[]>>;
}

export function MedicationRowItem({
  index,
  med,
  medicationsLength,
  updateMedicationField,
  removeMedication,
  selectDrugForMedication,
  activeSearchIndex,
  setActiveSearchIndex,
  activeGenericSearchIndex,
  setActiveGenericSearchIndex,
  setLibrarySearchQuery,
  setIsLibraryModalOpen,
  drugNameInputListRef,
  pendingFocusIndexRef,
  setMedications,
}: MedicationRowItemProps) {
  const isKnownDosage = (val: string) => DOSAGE_OPTIONS.some((o) => o.value === val);
  const isKnownDuration = (val: string) => DURATION_OPTIONS.some((o) => o.value === val);
  const isKnownTiming = (val: string) => TIMING_OPTIONS.some((o) => o.value === val);

  const hasCustomDosage = !isKnownDosage(med.dosage);
  const hasCustomTiming = !isKnownTiming(med.timing);
  const hasCustomDuration = !isKnownDuration(med.duration);

  return (
    <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
        {/* Drug Name: Prefix + Brand in bold + Generic below */}
        <div className="md:col-span-4 space-y-1.5 relative">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-bold text-slate-800">Brand Name (in bold) *</Label>
            <button
              type="button"
              onClick={() => {
                setLibrarySearchQuery(med.name || "");
                setIsLibraryModalOpen(true);
              }}
              className="text-[10px] text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-0.5 font-medium cursor-pointer"
            >
              <Search className="w-2.5 h-2.5" /> Library
            </button>
          </div>

          {/* Prefix selector + Brand Name in bold */}
          <div className="flex rounded-md shadow-2xs">
            <select
              value={med.prefix || "Tab."}
              onChange={(e) => updateMedicationField(index, "prefix", e.target.value)}
              className="h-9 px-2 text-xs font-bold bg-slate-100 text-slate-800 border border-r-0 border-slate-300 rounded-l-md focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 shrink-0 cursor-pointer"
              title="Dosage Form Prefix (Tab., Cap., Inj., Syr., etc.)"
            >
              {MEDICATION_PREFIXES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <Input
              ref={(el) => {
                drugNameInputListRef.current[index] = el;
              }}
              value={med.name}
              onChange={(e) => {
                updateMedicationField(index, "name", e.target.value);
                setActiveSearchIndex(index);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  setActiveSearchIndex(null);
                  if (index === medicationsLength - 1) {
                    pendingFocusIndexRef.current = medicationsLength;
                    setMedications((prev) => [
                      ...prev,
                      {
                        prefix: "Tab.",
                        name: "",
                        genericName: "",
                        strength: "",
                        dosage: "1-0-1",
                        timing: "After food",
                        duration: "5 days",
                        instruction: "",
                      },
                    ]);
                  } else {
                    drugNameInputListRef.current[index + 1]?.focus();
                  }
                }
              }}
              onFocus={() => {
                if (med.name.trim().length > 0) {
                  setActiveSearchIndex(index);
                }
              }}
              onBlur={() => {
                setTimeout(() => {
                  setActiveSearchIndex((curr) => (curr === index ? null : curr));
                }, 250);
              }}
              required
              placeholder="Brand, Generic, or Manufacturer (e.g. Dolo 650, Paracetamol, Cipla)"
              list="generic-drugs"
              className="rounded-l-none font-bold text-slate-900 bg-white text-xs h-9 focus:z-10"
            />
          </div>

          {/* Generic Name / Composition input directly below Brand Name */}
          <div className="relative">
            <Input
              value={med.genericName || ""}
              onChange={(e) => {
                updateMedicationField(index, "genericName", e.target.value);
                setActiveGenericSearchIndex(index);
              }}
              onFocus={() => {
                if ((med.genericName || "").trim().length > 0) {
                  setActiveGenericSearchIndex(index);
                }
              }}
              onBlur={() => {
                setTimeout(() => {
                  setActiveGenericSearchIndex((curr) => (curr === index ? null : curr));
                }, 300);
              }}
              placeholder="Generic / Manufacturer / Specialty (e.g. ESCITALOPRAM, THYRONORM, CIPLA)"
              list="generic-molecules-list"
              className="bg-slate-50/80 border-dashed text-[11px] h-7 text-slate-700 font-mono uppercase tracking-wide placeholder:normal-case placeholder:font-sans placeholder:text-slate-400"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  setActiveGenericSearchIndex(null);
                  if (index === medicationsLength - 1) {
                    pendingFocusIndexRef.current = medicationsLength;
                    setMedications((prev) => [
                      ...prev,
                      {
                        prefix: "Tab.",
                        name: "",
                        genericName: "",
                        strength: "",
                        dosage: "1-0-1",
                        timing: "After food",
                        duration: "5 days",
                        instruction: "",
                      },
                    ]);
                  } else {
                    drugNameInputListRef.current[index + 1]?.focus();
                  }
                }
              }}
            />

            {/* Real-time Generic Molecule -> Commercial Brand & Generic Manufacturer Dropdown */}
            {activeGenericSearchIndex === index && (med.genericName || "").trim().length >= 1 && (
              <div className="absolute z-50 left-0 right-0 mt-1 bg-white border border-emerald-300 rounded-lg shadow-2xl overflow-hidden max-h-72 overflow-y-auto">
                <div className="px-2.5 py-1 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between text-[10px] font-semibold text-emerald-950">
                  <span className="flex items-center gap-1">
                    <FlaskConical className="w-3 h-3 text-emerald-600" />
                    Generic Molecule, Brands &amp; Manufacturers
                  </span>
                  <span className="text-emerald-700 font-normal">Click brand or generic to fill</span>
                </div>
                {searchDrugs(med.genericName || "").slice(0, 8).map((drug) => (
                  <div
                    key={drug.id}
                    className="p-2 border-b border-slate-100 last:border-0 hover:bg-emerald-50/40 transition-colors"
                  >
                    <div
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectDrugForMedication(index, drug);
                        setActiveGenericSearchIndex(null);
                      }}
                      className="flex items-center justify-between gap-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-1 py-0.5 rounded border border-emerald-300">
                          {FORM_PREFIX_MAP[drug.form] || "Tab."}
                        </span>
                        <span className="text-xs font-bold text-slate-900 font-mono uppercase">
                          {drug.genericName}
                        </span>
                      </div>
                      <span className="text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-medium">
                        {drug.category}
                      </span>
                    </div>

                    {/* Commercial Brands for this generic */}
                    {drug.brandNames.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span className="text-emerald-900 font-semibold text-[10px]">
                          Brands:
                        </span>
                        {drug.brandNames.map((b) => {
                          const mfr = drug.brandManufacturers?.[b];
                          return (
                            <button
                              key={b}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                selectDrugForMedication(index, drug, b);
                                setActiveGenericSearchIndex(null);
                              }}
                              className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 hover:bg-slate-800 hover:text-white font-bold text-[11px] border border-blue-200 shadow-2xs transition-all cursor-pointer"
                              title={mfr ? `Select ${b} (${mfr}) for ${drug.genericName}` : `Select brand ${b} for ${drug.genericName}`}
                            >
                              ✓ {b}{mfr ? ` · ${mfr}` : ""}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 mt-1">
                        Formulary Name: <span className="font-semibold text-slate-800">{drug.name}</span>
                      </div>
                    )}

                    {/* Generic Manufacturers & Generic Product SKUs */}
                    {(drug.genericDrugNames?.length || drug.genericManufacturers?.length) ? (
                      <div className="mt-1.5 space-y-1">
                        {drug.genericDrugNames && drug.genericDrugNames.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-[10px] font-semibold text-slate-500">Generic Mfg:</span>
                            {drug.genericDrugNames.slice(0, 2).map((genSku) => (
                              <button
                                key={genSku}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  selectDrugForMedication(index, drug, genSku);
                                  setActiveGenericSearchIndex(null);
                                }}
                                className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 hover:bg-emerald-700 hover:text-white text-[10px] font-medium border border-emerald-200 transition-colors cursor-pointer"
                                title={`Prescribe generic manufactured SKU: ${genSku}`}
                              >
                                + {genSku}
                              </button>
                            ))}
                          </div>
                        )}
                        {drug.genericManufacturers && drug.genericManufacturers.length > 0 && (
                          <div className="text-[10px] text-slate-500 truncate">
                            Makers: <span className="font-medium text-slate-700">{drug.genericManufacturers.slice(0, 5).join(", ")}</span>
                          </div>
                        )}
                      </div>
                    ) : null}

                    <div className="flex items-center gap-1.5 text-[10px] text-slate-600 font-medium mt-1">
                      <span>Default: {drug.defaultStrength}</span>
                      <span>•</span>
                      <span>{drug.defaultDosage}</span>
                      <span>•</span>
                      <span>{drug.defaultTiming}</span>
                    </div>
                  </div>
                ))}
                {searchDrugs(med.genericName || "").length === 0 && (
                  <div className="p-3 text-center text-xs text-slate-400">
                    No generic molecule found matching &quot;{med.genericName}&quot;. Custom entry will be saved.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Real-time Drug Library Autocomplete Dropdown */}
          {activeSearchIndex === index && med.name.trim().length >= 1 && (
            <div className="absolute z-40 left-0 right-0 mt-1 bg-white border border-slate-300 rounded-lg shadow-xl overflow-hidden max-h-72 overflow-y-auto">
              <div className="px-2.5 py-1 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[10px] font-semibold text-slate-800">
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-blue-600" />
                  Formulary, Brands &amp; Generic Makers
                </span>
                <span className="text-slate-500 font-normal">Click brand or generic to auto-fill</span>
              </div>
              {searchDrugs(med.name).slice(0, 8).map((drug) => {
                const isGenericMatch = drug.genericName.toLowerCase().includes(med.name.trim().toLowerCase());
                return (
                  <div
                    key={drug.id}
                    className="p-2 border-b border-slate-100 last:border-0 hover:bg-slate-50/80 transition-colors"
                  >
                    <div
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectDrugForMedication(index, drug);
                      }}
                      className="flex items-center justify-between gap-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-1 py-0.5 rounded border border-blue-200">
                          {FORM_PREFIX_MAP[drug.form] || "Tab."}
                        </span>
                        <span className="text-xs font-bold text-slate-900">{drug.name}</span>
                      </div>
                      <span className="text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-medium">
                        {drug.category}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 text-[11px] text-slate-600 mt-0.5">
                      <span className="text-slate-400 font-medium">Generic:</span>
                      <span className="text-emerald-700 font-bold font-mono uppercase">{drug.genericName}</span>
                      {isGenericMatch && (
                        <span className="ml-1 text-[9px] bg-emerald-100 text-emerald-800 px-1 py-0.2 rounded font-semibold">
                          GENERIC MATCH
                        </span>
                      )}
                    </div>

                    {drug.brandNames.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 mt-1 text-[11px]">
                        <span className="text-slate-700 font-semibold text-[10px]">Brands:</span>
                        {drug.brandNames.map((b) => {
                          const mfr = drug.brandManufacturers?.[b];
                          return (
                            <button
                              key={b}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                selectDrugForMedication(index, drug, b);
                              }}
                              className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-slate-800 hover:text-white font-bold text-[10px] border border-blue-200 shadow-2xs transition-colors cursor-pointer"
                              title={mfr ? `Use ${b} (${mfr})` : `Use brand ${b}`}
                            >
                              ✓ {b}{mfr ? ` · ${mfr}` : ""}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {drug.genericDrugNames && drug.genericDrugNames.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 mt-1 text-[10px]">
                        <span className="text-slate-500 font-semibold">Generic Mfg:</span>
                        {drug.genericDrugNames.slice(0, 2).map((genSku) => (
                          <button
                            key={genSku}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              selectDrugForMedication(index, drug, genSku);
                            }}
                            className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 hover:bg-emerald-700 hover:text-white font-medium border border-emerald-200 transition-colors cursor-pointer"
                            title={`Prescribe ${genSku}`}
                          >
                            + {genSku}
                          </button>
                        ))}
                      </div>
                    )}
                    {drug.genericManufacturers && drug.genericManufacturers.length > 0 && (
                      <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                        Makers: {drug.genericManufacturers.slice(0, 5).join(", ")}
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 text-[10px] text-emerald-700 font-medium mt-1">
                      <span>Default: {drug.defaultStrength}</span>
                      <span>•</span>
                      <span>{drug.defaultDosage}</span>
                      <span>•</span>
                      <span>{drug.defaultTiming}</span>
                      <span>•</span>
                      <span>{drug.defaultDuration}</span>
                    </div>
                  </div>
                );
              })}
              {searchDrugs(med.name).length === 0 && (
                <div className="p-3 text-center text-xs text-slate-400">
                  No exact formulary match. Custom entry will be saved.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Strength */}
        <div className="md:col-span-1 space-y-1">
          <Label className="text-xs font-semibold text-slate-700">Strength</Label>
          <Input
            value={med.strength}
            onChange={(e) => updateMedicationField(index, "strength", e.target.value)}
            placeholder="e.g. 650mg"
            className="bg-white text-xs h-9"
          />
        </div>

        {/* Schedule / Dosage Dropdown */}
        <div className="md:col-span-2 space-y-1">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold text-slate-700">Schedule (Dosage)</Label>
            {hasCustomDosage && (
              <span className="text-[10px] text-amber-600 font-medium">Custom</span>
            )}
          </div>
          <select
            value={hasCustomDosage ? "custom" : med.dosage}
            onChange={(e) => {
              if (e.target.value === "custom") {
                updateMedicationField(index, "dosage", "");
              } else {
                updateMedicationField(index, "dosage", e.target.value);
              }
            }}
            className="w-full h-9 px-2 text-xs border border-slate-300 rounded-md bg-white text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {DOSAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
            <option value="custom">✏️ Custom Schedule...</option>
          </select>

          {hasCustomDosage && (
            <Input
              value={med.dosage}
              onChange={(e) => updateMedicationField(index, "dosage", e.target.value)}
              placeholder="e.g. 2 tabs twice daily"
              className="mt-1 text-xs h-8 bg-white border-amber-300 focus:border-blue-500"
              autoFocus
            />
          )}
        </div>

        {/* Timing Dropdown */}
        <div className="md:col-span-2 space-y-1">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold text-slate-700">Timing</Label>
            {hasCustomTiming && (
              <span className="text-[10px] text-amber-600 font-medium">Custom</span>
            )}
          </div>
          <select
            value={hasCustomTiming ? "custom" : med.timing}
            onChange={(e) => {
              if (e.target.value === "custom") {
                updateMedicationField(index, "timing", "");
              } else {
                updateMedicationField(index, "timing", e.target.value);
              }
            }}
            className="w-full h-9 px-2 text-xs border border-slate-300 rounded-md bg-white text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {TIMING_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
            <option value="custom">✏️ Custom Timing...</option>
          </select>

          {hasCustomTiming && (
            <Input
              value={med.timing}
              onChange={(e) => updateMedicationField(index, "timing", e.target.value)}
              placeholder="e.g. 30 mins before food"
              className="mt-1 text-xs h-8 bg-white border-amber-300 focus:border-blue-500"
              autoFocus
            />
          )}
        </div>

        {/* Duration (No. of days) Dropdown */}
        <div className="md:col-span-2 space-y-1">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold text-slate-700">No. of Days</Label>
            {hasCustomDuration && (
              <span className="text-[10px] text-amber-600 font-medium">Custom</span>
            )}
          </div>
          <select
            value={hasCustomDuration ? "custom" : med.duration}
            onChange={(e) => {
              if (e.target.value === "custom") {
                updateMedicationField(index, "duration", "");
              } else {
                updateMedicationField(index, "duration", e.target.value);
              }
            }}
            className="w-full h-9 px-2 text-xs border border-slate-300 rounded-md bg-white text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {DURATION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
            <option value="custom">✏️ Custom Days...</option>
          </select>

          {hasCustomDuration && (
            <Input
              value={med.duration}
              onChange={(e) => updateMedicationField(index, "duration", e.target.value)}
              placeholder="e.g. 4 days / 6 weeks"
              className="mt-1 text-xs h-8 bg-white border-amber-300 focus:border-blue-500"
              autoFocus
            />
          )}
        </div>

        {/* Delete Button */}
        <div className="md:col-span-1 flex items-end justify-center pt-5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => removeMedication(index)}
            disabled={medicationsLength <= 1}
            className="text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
            title="Remove medicine"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Special Instructions */}
      <div>
        <Input
          value={med.instruction || ""}
          onChange={(e) => updateMedicationField(index, "instruction", e.target.value)}
          placeholder="Special instructions (optional: e.g. With warm water, SOS only if fever > 100°F)"
          className="bg-white text-xs h-8 text-slate-700"
        />
      </div>

      {/* Quick 1-Click Shortcut Chips */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs pt-2 border-t border-slate-200">
        <div className="flex items-center gap-1 text-slate-500">
          <span className="font-medium text-[11px]">Schedule:</span>
          {COMMON_DOSAGES.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => updateMedicationField(index, "dosage", d)}
              className={`px-1.5 py-0.5 rounded text-[11px] transition-colors cursor-pointer ${
                med.dosage === d
                  ? "bg-slate-800 text-white font-medium"
                  : "bg-white border text-slate-600 hover:bg-slate-100"
              }`}
            >
              {d}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 text-slate-500">
          <span className="font-medium text-[11px]">Timing:</span>
          {COMMON_TIMINGS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => updateMedicationField(index, "timing", t)}
              className={`px-1.5 py-0.5 rounded text-[11px] transition-colors cursor-pointer ${
                med.timing === t
                  ? "bg-slate-800 text-white font-medium"
                  : "bg-white border text-slate-600 hover:bg-slate-100"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 text-slate-500">
          <span className="font-medium text-[11px]">Days:</span>
          {COMMON_DURATIONS.map((dur) => (
            <button
              key={dur}
              type="button"
              onClick={() => updateMedicationField(index, "duration", dur)}
              className={`px-1.5 py-0.5 rounded text-[11px] transition-colors cursor-pointer ${
                med.duration === dur
                  ? "bg-slate-800 text-white font-medium"
                  : "bg-white border text-slate-600 hover:bg-slate-100"
              }`}
            >
              {dur}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
