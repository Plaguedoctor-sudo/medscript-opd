'use client';

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FlaskConical, Search, X, Check, Plus, TestTube, TestTubes } from "lucide-react";
import {
  LAB_CATEGORIES,
  searchLabLibrary,
  LabPanel,
} from "@/lib/lab-library";

interface DiagnosticLabModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddLabTest: (testName: string) => void;
  onRemoveLabTest: (testName: string) => void;
  onAddLabPanel: (panel: LabPanel) => void;
  currentTestsSet: Set<string>;
  parsedCurrentTests: string[];
  setLabTests: (tests: string) => void;
}

export function DiagnosticLabModal({
  isOpen,
  onClose,
  onAddLabTest,
  onRemoveLabTest,
  onAddLabPanel,
  currentTestsSet,
  parsedCurrentTests,
  setLabTests,
}: DiagnosticLabModalProps) {
  const [labSearchQuery, setLabSearchQuery] = useState("");
  const [selectedLabCategory, setSelectedLabCategory] = useState("All");

  if (!isOpen) return null;

  const results = searchLabLibrary(labSearchQuery, selectedLabCategory);
  const hasPanels = results.panels.length > 0;
  const hasTests = results.tests.length > 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <FlaskConical className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">OPD Diagnostic &amp; Laboratory Library</h3>
              <p className="text-xs text-slate-500">
                Search evidence-based panels, profiles, and individual tests. 1-click &quot;+ Add to Prescription&quot; to include.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Search Input & Category Pills */}
        <div className="p-4 border-b border-slate-200 bg-white space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={labSearchQuery}
              onChange={(e) => setLabSearchQuery(e.target.value)}
              placeholder="Search tests or panels (e.g. CBC, HbA1c, LFT, Creatinine, Dengue, Thyroid, X-Ray, Lipid)..."
              className="pl-9 h-10 text-sm bg-slate-50 focus:bg-white"
              autoFocus
            />
            {labSearchQuery && (
              <button
                type="button"
                onClick={() => setLabSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-medium"
              >
                Clear
              </button>
            )}
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
            {LAB_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedLabCategory(cat)}
                className={`px-3 py-1 rounded-full whitespace-nowrap transition-colors font-medium ${
                  selectedLabCategory === cat
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Results Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50/50 space-y-6">
          {!hasPanels && !hasTests ? (
            <div className="text-center py-12 text-slate-400">
              <FlaskConical className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="font-semibold text-sm">No investigations found matching &ldquo;{labSearchQuery}&rdquo;</p>
              <p className="text-xs mt-1">Try another search term or browse the category filters above.</p>
            </div>
          ) : (
            <>
              {/* Section 1: Pre-configured Diagnostic Panels & Bundles */}
              {hasPanels && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                      <TestTubes className="w-4 h-4 text-blue-600" />
                      Diagnostic Panels &amp; Workup Bundles ({results.panels.length})
                    </h4>
                    <span className="text-[11px] text-slate-400">Includes complete test panel</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {results.panels.map((panel) => {
                      const isAllIn = panel.tests.every((t) => currentTestsSet.has(t.toLowerCase()));
                      const someIn = !isAllIn && panel.tests.some((t) => currentTestsSet.has(t.toLowerCase()));

                      return (
                        <div
                          key={panel.id}
                          className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs hover:border-blue-300 transition-all flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h5 className="font-bold text-slate-900 text-sm">{panel.name}</h5>
                                <p className="text-xs text-slate-500 mt-0.5">{panel.description}</p>
                              </div>
                              {panel.badge && (
                                <span className="text-[10px] bg-blue-50 text-blue-700 font-semibold px-2 py-0.5 rounded border border-blue-200 shrink-0">
                                  {panel.badge}
                                </span>
                              )}
                            </div>

                            {/* List of included tests */}
                            <div className="space-y-1 pt-1 border-t border-slate-100">
                              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                                Included tests ({panel.tests.length}):
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {panel.tests.map((testName) => {
                                  const isSingleAdded = currentTestsSet.has(testName.toLowerCase());
                                  return (
                                    <button
                                      key={testName}
                                      type="button"
                                      onClick={() => {
                                        if (isSingleAdded) {
                                          onRemoveLabTest(testName);
                                        } else {
                                          onAddLabTest(testName);
                                        }
                                      }}
                                      className={`text-[11px] px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                                        isSingleAdded
                                          ? "bg-emerald-50 text-emerald-800 border-emerald-300 font-medium"
                                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-300"
                                      }`}
                                      title={isSingleAdded ? "Click to remove this test" : "Click to add this test individually"}
                                    >
                                      {isSingleAdded && "✓ "}
                                      {testName}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                            <span className="text-[11px] text-slate-500 font-medium">
                              {panel.category}
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant={isAllIn ? "outline" : "default"}
                              onClick={() => {
                                if (isAllIn) {
                                  const toRemove = new Set(panel.tests.map((t) => t.toLowerCase()));
                                  const remaining = parsedCurrentTests.filter((t) => !toRemove.has(t.toLowerCase()));
                                  setLabTests(remaining.join(", "));
                                } else {
                                  onAddLabPanel(panel);
                                }
                              }}
                              className={`h-7 px-3 text-xs gap-1.5 ${
                                isAllIn
                                  ? "text-emerald-700 border-emerald-300 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300"
                                  : "bg-blue-600 hover:bg-blue-700 text-white"
                              }`}
                            >
                              {isAllIn ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600" /> Entire Panel Added
                                </>
                              ) : someIn ? (
                                <>
                                  <Plus className="w-3.5 h-3.5" /> Add Remaining ({panel.tests.filter((t) => !currentTestsSet.has(t.toLowerCase())).length})
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3.5 h-3.5" /> Add Entire Panel
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Section 2: Individual Tests & Diagnostic Investigations */}
              {hasTests && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                      <TestTube className="w-4 h-4 text-emerald-600" />
                      Individual Diagnostic Tests ({results.tests.length})
                    </h4>
                    <span className="text-[11px] text-slate-400">Single parameter tests</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {results.tests.map((test) => {
                      const isAdded = currentTestsSet.has(test.name.toLowerCase());
                      return (
                        <div
                          key={test.id}
                          className={`bg-white border rounded-lg p-3 shadow-2xs transition-all flex flex-col justify-between gap-2.5 ${
                            isAdded ? "border-emerald-300 bg-emerald-50/20" : "border-slate-200 hover:border-blue-300"
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-start justify-between gap-1.5">
                              <h6 className="font-semibold text-slate-900 text-xs leading-snug">{test.name}</h6>
                              <span className="text-[9px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium shrink-0">
                                {test.category}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1 text-[10px] text-slate-500">
                              {test.sampleType && (
                                <span className="bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-medium">
                                  {test.sampleType}
                                </span>
                              )}
                              {test.fastingRequired && (
                                <span className="bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded font-medium">
                                  Fasting Req.
                                </span>
                              )}
                            </div>
                            {test.commonIndications && (
                              <p className="text-[10px] text-slate-400 line-clamp-1 italic">
                                {test.commonIndications}
                              </p>
                            )}
                          </div>

                          <div className="pt-2 border-t border-slate-100 flex items-center justify-end">
                            <Button
                              type="button"
                              size="sm"
                              variant={isAdded ? "outline" : "ghost"}
                              onClick={() => {
                                if (isAdded) {
                                  onRemoveLabTest(test.name);
                                } else {
                                  onAddLabTest(test.name);
                                }
                              }}
                              className={`h-6 px-2.5 text-[11px] gap-1 ${
                                isAdded
                                  ? "text-emerald-700 border-emerald-300 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 font-medium"
                                  : "text-blue-700 hover:bg-blue-50 font-medium"
                              }`}
                            >
                              {isAdded ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" /> Added
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3 h-3" /> Add Test
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3 border-t border-slate-200 bg-white flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>
              Currently prescribed: <strong>{parsedCurrentTests.length} investigations</strong>
            </span>
            {parsedCurrentTests.length > 0 && (
              <button
                type="button"
                onClick={() => setLabTests("")}
                className="text-rose-600 hover:underline font-medium ml-2 cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>
          <Button type="button" size="sm" onClick={onClose}>
            Done / Return to Form
          </Button>
        </div>
      </div>
    </div>
  );
}
