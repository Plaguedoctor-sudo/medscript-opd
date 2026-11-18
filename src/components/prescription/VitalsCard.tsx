'use client';

import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Activity, Calculator, Sparkles, RotateCcw } from "lucide-react";
import { VitalsState, BmiResult } from "./constants";

export type { VitalsState, BmiResult };

interface VitalsCardProps {
  vitals: VitalsState;
  setVitals: React.Dispatch<React.SetStateAction<VitalsState>>;
  computedBmi: BmiResult | null;
  onPrefillNormal: () => void;
  onClearVitals: () => void;
  onOpenCalculator: () => void;
}

export function VitalsCard({
  vitals,
  setVitals,
  computedBmi,
  onPrefillNormal,
  onClearVitals,
  onOpenCalculator,
}: VitalsCardProps) {
  return (
    <Card className="border-slate-200">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-rose-50 text-rose-600 rounded-md">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              Vital Signs
              <span className="text-[11px] font-normal text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                Standard Data Prefilled • Editable
              </span>
            </CardTitle>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenCalculator}
            className="text-xs h-8 text-indigo-700 border-indigo-200 bg-indigo-50/50 hover:bg-indigo-100 font-medium"
            title="Open Clinical Calculators (Pediatric Dosing, BMI, Renal Clearance)"
          >
            <Calculator className="w-3.5 h-3.5 mr-1 text-indigo-600" /> Calculators
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onPrefillNormal}
            className="text-xs h-8 text-blue-700 border-blue-200 bg-blue-50/50 hover:bg-blue-100"
            title="Reset all vitals to standard normal clinical adult values"
          >
            <Sparkles className="w-3.5 h-3.5 mr-1 text-blue-600" /> Prefill Standard Normals
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClearVitals}
            className="text-xs h-8 text-slate-500 hover:text-slate-800"
            title="Clear all vital values"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1" /> Clear
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Row 1: Anthropometry & Cardiovascular */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="vital-weight" className="text-xs font-semibold text-slate-700">Weight (kg)</Label>
              <span className="text-[10px] text-slate-400">Optional</span>
            </div>
            <Input
              id="vital-weight"
              name="weight"
              placeholder="e.g. 68"
              value={vitals.weight}
              onChange={(e) => setVitals((v) => ({ ...v, weight: e.target.value }))}
              className="bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="vital-height" className="text-xs font-semibold text-slate-700">Height (cm)</Label>
              <span className="text-[10px] text-slate-400">Optional</span>
            </div>
            <Input
              id="vital-height"
              name="height"
              placeholder="e.g. 170"
              value={vitals.height}
              onChange={(e) => setVitals((v) => ({ ...v, height: e.target.value }))}
              className="bg-white"
            />
          </div>

          <div className="space-y-1.5 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold text-slate-700">BMI (kg/m²)</Label>
              <span className="text-[10px] text-blue-600 font-medium">Auto-Calc</span>
            </div>
            <div className="h-10 px-3 py-2 bg-slate-50 border border-slate-200 rounded-md flex items-center justify-between">
              <span className="font-bold text-sm text-slate-800">
                {computedBmi ? computedBmi.bmi : "—"}
              </span>
              {computedBmi && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${computedBmi.badgeColor}`}>
                  {computedBmi.categoryLabel}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="vital-bp" className="text-xs font-semibold text-slate-700">BP (mmHg)</Label>
              <span className="text-[10px] text-emerald-600 font-medium">Std: 120/80</span>
            </div>
            <Input
              id="vital-bp"
              name="bp"
              placeholder="120/80"
              value={vitals.bp}
              onChange={(e) => setVitals((v) => ({ ...v, bp: e.target.value }))}
              className="bg-white"
            />
            <div className="flex flex-wrap gap-1 pt-0.5">
              {["120/80", "110/70", "130/85", "140/90"].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setVitals((v) => ({ ...v, bp: val }))}
                  className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors ${
                    vitals.bp === val ? "bg-blue-600 text-white border-blue-600 font-medium" : "bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="vital-pulse" className="text-xs font-semibold text-slate-700">Pulse (bpm)</Label>
              <span className="text-[10px] text-emerald-600 font-medium">Std: 72</span>
            </div>
            <Input
              id="vital-pulse"
              name="pulse"
              placeholder="72"
              value={vitals.pulse}
              onChange={(e) => setVitals((v) => ({ ...v, pulse: e.target.value }))}
              className="bg-white"
            />
            <div className="flex flex-wrap gap-1 pt-0.5">
              {["72", "76", "84", "96"].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setVitals((v) => ({ ...v, pulse: val }))}
                  className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors ${
                    vitals.pulse === val ? "bg-blue-600 text-white border-blue-600 font-medium" : "bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Row 2: Metabolic & Respiratory */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 pt-2 border-t border-slate-100">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="vital-temp" className="text-xs font-semibold text-slate-700">Temp (°C)</Label>
              <span className="text-[10px] text-emerald-600 font-medium">Std: 37.0</span>
            </div>
            <Input
              id="vital-temp"
              name="temp"
              placeholder="37.0"
              value={vitals.temp}
              onChange={(e) => setVitals((v) => ({ ...v, temp: e.target.value }))}
              className="bg-white"
            />
            <div className="flex flex-wrap gap-1 pt-0.5">
              {["36.5", "37.0", "37.5", "38.0", "38.5"].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setVitals((v) => ({ ...v, temp: val }))}
                  className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors ${
                    vitals.temp === val ? "bg-blue-600 text-white border-blue-600 font-medium" : "bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {val}°C
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="vital-spo2" className="text-xs font-semibold text-slate-700">SPO2 (%)</Label>
              <span className="text-[10px] text-emerald-600 font-medium">Std: 99</span>
            </div>
            <Input
              id="vital-spo2"
              name="spo2"
              placeholder="99"
              value={vitals.spo2}
              onChange={(e) => setVitals((v) => ({ ...v, spo2: e.target.value }))}
              className="bg-white"
            />
            <div className="flex flex-wrap gap-1 pt-0.5">
              {["99", "98", "97", "95"].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setVitals((v) => ({ ...v, spo2: val }))}
                  className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors ${
                    vitals.spo2 === val ? "bg-blue-600 text-white border-blue-600 font-medium" : "bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {val}%
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="vital-rbs" className="text-xs font-semibold text-slate-700">Blood Sugar / RBS (mg/dL)</Label>
              <span className="text-[10px] text-slate-400">Optional</span>
            </div>
            <Input
              id="vital-rbs"
              name="rbs"
              placeholder="e.g. 110"
              value={vitals.rbs}
              onChange={(e) => setVitals((v) => ({ ...v, rbs: e.target.value }))}
              className="bg-white"
            />
            <div className="flex flex-wrap gap-1 pt-0.5">
              {["100 (FBS)", "140 (PP)", "180", "220"].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setVitals((v) => ({ ...v, rbs: val.split(" ")[0] }))}
                  className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors ${
                    vitals.rbs === val.split(" ")[0] ? "bg-blue-600 text-white border-blue-600 font-medium" : "bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="vital-rr" className="text-xs font-semibold text-slate-700">Resp. Rate (/min)</Label>
              <span className="text-[10px] text-emerald-600 font-medium">Std: 16</span>
            </div>
            <Input
              id="vital-rr"
              name="respiratoryRate"
              placeholder="16"
              value={vitals.respiratoryRate}
              onChange={(e) => setVitals((v) => ({ ...v, respiratoryRate: e.target.value }))}
              className="bg-white"
            />
            <div className="flex flex-wrap gap-1 pt-0.5">
              {["14", "16", "18", "20"].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setVitals((v) => ({ ...v, respiratoryRate: val }))}
                  className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors ${
                    vitals.respiratoryRate === val ? "bg-blue-600 text-white border-blue-600 font-medium" : "bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
