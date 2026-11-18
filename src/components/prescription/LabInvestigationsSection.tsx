'use client';

import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { FlaskConical, TestTube, X, Check } from "lucide-react";
import { appendLabTests } from "@/lib/lab-library";
import { toast } from "@/components/ui/toast";

const QUICK_DIAGNOSTIC_BUNDLES = [
  { name: "Diabetic Panel", tests: ["Fasting Blood Sugar (FBS)", "Post-Prandial Blood Sugar (PPBS)", "HbA1c (Glycated Hemoglobin)", "Serum Creatinine"], icon: "🧪" },
  { name: "Acute Fever Workup", tests: ["Complete Blood Count (CBC) with Platelets", "Malarial Parasite (Smear / Rapid Card)", "Dengue NS1 Antigen & IgM", "Widal Slide Agglutination Test", "Urine Routine & Microscopy"], icon: "🌡️" },
  { name: "Hypertension Workup", tests: ["Fasting Lipid Profile", "Serum Creatinine", "Serum Electrolytes (Na+, K+, Cl-)", "12-Lead Electrocardiogram (ECG)"], icon: "🩺" },
  { name: "CBC with Platelets", tests: ["Complete Blood Count (CBC) with Platelets"], icon: "🩸" },
  { name: "Lipid Profile (Full)", tests: ["Lipid Profile (Full)"], icon: "🫀" },
  { name: "Thyroid Profile (T3, T4, TSH)", tests: ["Thyroid Profile (T3, T4, TSH)"], icon: "🦋" },
  { name: "Liver Function (LFT)", tests: ["Liver Function Tests (LFT Complete)"], icon: "🔬" },
  { name: "Kidney Function (KFT)", tests: ["Kidney Function Tests (KFT / RFT)"], icon: "🫘" },
  { name: "Urine Routine & Microscopy", tests: ["Urine Routine & Microscopy"], icon: "🧪" },
  { name: "Chest X-Ray (PA View)", tests: ["Chest X-Ray (PA View)"], icon: "🩻" },
];

interface LabInvestigationsSectionProps {
  labTests: string;
  setLabTests: (val: string) => void;
  parsedCurrentTests: string[];
  currentTestsSet: Set<string>;
  handleRemoveLabTest: (testName: string) => void;
  advice: string;
  setAdvice: (val: string) => void;
  initialFollowUpDate?: string | null;
  onOpenLabModal: () => void;
}

export function LabInvestigationsSection({
  labTests,
  setLabTests,
  parsedCurrentTests,
  currentTestsSet,
  handleRemoveLabTest,
  advice,
  setAdvice,
  initialFollowUpDate,
  onOpenLabModal,
}: LabInvestigationsSectionProps) {
  return (
    <Card>
      <CardHeader className="pb-3 border-b border-slate-100 flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-lg flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-blue-600" />
            Investigations &amp; Clinical Follow-up
          </CardTitle>
          <p className="text-xs text-slate-500 mt-0.5">
            Order diagnostic blood tests, imaging panels, dietary advice, and review date.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenLabModal}
          className="gap-1.5 text-xs text-blue-700 bg-blue-50/80 hover:bg-blue-100 border-blue-200 font-medium cursor-pointer"
        >
          <FlaskConical className="w-3.5 h-3.5 text-blue-600" />
          Browse Diagnostic Library
        </Button>
      </CardHeader>

      <CardContent className="pt-4 space-y-5">
        {/* Lab Tests & Diagnostic Ordering Area */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Label htmlFor="labTests" className="text-sm font-semibold text-slate-900">
                Recommended Investigations / Lab Tests
              </Label>
              {parsedCurrentTests.length > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                  {parsedCurrentTests.length} ordered
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {labTests && (
                <button
                  type="button"
                  onClick={() => setLabTests("")}
                  className="text-xs text-rose-600 hover:text-rose-800 underline font-medium cursor-pointer"
                >
                  Clear tests
                </button>
              )}
            </div>
          </div>

          {/* Quick 1-Click Popular Panels & Bundles */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Quick Diagnostic Bundles (1-Click Add):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_DIAGNOSTIC_BUNDLES.map((quick) => {
                const isAllAdded = quick.tests.every((t) => currentTestsSet.has(t.toLowerCase()));
                return (
                  <button
                    key={quick.name}
                    type="button"
                    onClick={() => {
                      if (isAllAdded) {
                        const testsToRemove = new Set(quick.tests.map((t) => t.toLowerCase()));
                        const remaining = parsedCurrentTests.filter((t) => !testsToRemove.has(t.toLowerCase()));
                        setLabTests(remaining.join(", "));
                      } else {
                        const updated = appendLabTests(labTests, quick.tests);
                        setLabTests(updated);
                        toast.show({
                          title: `${quick.name} Added`,
                          description: `Added ${quick.tests.length} tests to prescription.`,
                          type: "success",
                        });
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                      isAllAdded
                        ? "bg-emerald-50 text-emerald-700 border-emerald-300 shadow-2xs font-semibold"
                        : "bg-white text-slate-700 border-slate-200 hover:border-blue-400 hover:bg-blue-50/50"
                    }`}
                  >
                    <span>{quick.icon}</span>
                    <span>{quick.name}</span>
                    {isAllAdded ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <span className="text-slate-400 text-[10px]">+</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Ordered Tests Chips */}
          {parsedCurrentTests.length > 0 && (
            <div className="p-3 bg-blue-50/40 border border-blue-100 rounded-lg space-y-1.5">
              <span className="text-[11px] font-semibold text-blue-900 block">
                Prescribed Investigations ({parsedCurrentTests.length}):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {parsedCurrentTests.map((testName, i) => (
                  <span
                    key={`${testName}-${i}`}
                    className="inline-flex items-center gap-1.5 bg-white border border-blue-200 text-blue-950 px-2.5 py-1 rounded-md text-xs shadow-2xs group"
                  >
                    <TestTube className="w-3 h-3 text-blue-500" />
                    <span className="font-medium">{testName}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveLabTest(testName)}
                      className="text-slate-400 hover:text-rose-600 p-0.5 rounded transition-colors ml-0.5 cursor-pointer"
                      title={`Remove ${testName}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Direct Input / Manual Editor */}
          <div>
            <Input
              id="labTests"
              name="labTests"
              value={labTests}
              onChange={(e) => setLabTests(e.target.value)}
              placeholder="Type or edit comma-separated test names (e.g. Complete Blood Count, Urine Routine, HbA1c)..."
              className="text-sm font-mono text-slate-800"
              list="lab-tests-list"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Tip: Click quick bundles above or browse the diagnostic library to auto-fill; you can also type custom tests directly separated by commas.
            </p>
          </div>
        </div>

        {/* Advice & Follow-up in 2 Columns */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
          <div className="space-y-2">
            <Label htmlFor="advice" className="text-sm font-semibold text-slate-900">
              Dietary Advice / Precautions
            </Label>
            <Input
              id="advice"
              name="advice"
              placeholder="e.g. Low salt diet, plenty of fluids, avoid cold drinks"
              value={advice}
              onChange={(e) => setAdvice(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="followUpDate" className="text-sm font-semibold text-slate-900">
                Follow-up Review Date
              </Label>
              <div className="flex items-center gap-1 text-[11px] text-blue-600 font-medium">
                {[
                  { label: "+3d", days: 3 },
                  { label: "+5d", days: 5 },
                  { label: "+7d", days: 7 },
                  { label: "+15d", days: 15 },
                  { label: "+1mo", days: 30 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      const target = new Date();
                      target.setDate(target.getDate() + preset.days);
                      const yyyy = target.getFullYear();
                      const mm = String(target.getMonth() + 1).padStart(2, "0");
                      const dd = String(target.getDate()).padStart(2, "0");
                      const dateStr = `${yyyy}-${mm}-${dd}`;
                      const input = document.getElementById("followUpDate") as HTMLInputElement;
                      if (input) input.value = dateStr;
                    }}
                    className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-blue-100 hover:text-blue-700 text-slate-600 transition-colors cursor-pointer"
                    title={`Set follow-up in ${preset.days} days`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <Input
              id="followUpDate"
              name="followUpDate"
              type="date"
              defaultValue={initialFollowUpDate || ""}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
