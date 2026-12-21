'use client';

import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Stethoscope } from "lucide-react";
import { Icd10Search } from "@/components/Icd10Search";

interface ClinicalFindingsSectionProps {
  chiefComplaints: string;
  setChiefComplaints: (val: string) => void;
  clinicalHistory: string;
  setClinicalHistory: (val: string) => void;
  diagnosis: string;
  setDiagnosis: (val: string) => void;
}

export function ClinicalFindingsSection({
  chiefComplaints,
  setChiefComplaints,
  clinicalHistory,
  setClinicalHistory,
  diagnosis,
  setDiagnosis,
}: ClinicalFindingsSectionProps) {
  return (
    <Card className="relative z-30 overflow-visible">
      <CardHeader>
        <CardTitle className="text-lg">Clinical Findings &amp; Diagnosis</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 overflow-visible">
        <div className="space-y-2">
          <Label htmlFor="chiefComplaints">Chief Complaints</Label>
          <Input
            id="chiefComplaints"
            name="chiefComplaints"
            placeholder="e.g. Fever, persistent cough x 3 days"
            value={chiefComplaints}
            onChange={(e) => setChiefComplaints(e.target.value)}
            list="complaints-list"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="clinicalHistory">Clinical / Medical History</Label>
          <Input
            id="clinicalHistory"
            name="clinicalHistory"
            placeholder="e.g. Type 2 Diabetes, Hypertension, No known drug allergies"
            value={clinicalHistory}
            onChange={(e) => setClinicalHistory(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="diagnosis" className="flex items-center gap-1.5 font-semibold text-slate-800">
              <Stethoscope className="w-4 h-4 text-blue-600" /> Diagnosis &amp; ICD-10 Search
            </Label>
            <span className="text-[11px] text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full font-medium border border-blue-200">
              ICD-10-CM Standard
            </span>
          </div>
          <Icd10Search
            id="diagnosis"
            name="diagnosis"
            value={diagnosis}
            onChange={setDiagnosis}
            placeholder="Search ICD-10 Diagnosis (e.g. I10, Diabetes, URTI, Fever, Dengue)..."
          />
        </div>
      </CardContent>
    </Card>
  );
}
