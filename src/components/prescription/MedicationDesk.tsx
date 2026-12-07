'use client';

import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Pill, BookmarkCheck, Sparkles, Plus } from "lucide-react";
import { Medication } from "@/types";
import { DrugItem } from "@/lib/drug-library";
import { MedicationRowItem } from "./MedicationRowItem";

interface MedicationDeskProps {
  medications: Medication[];
  setMedications: React.Dispatch<React.SetStateAction<Medication[]>>;
  addMedication: () => void;
  removeMedication: (index: number) => void;
  updateMedicationField: (index: number, field: keyof Medication, value: string) => void;
  selectDrugForMedication: (index: number, drug: DrugItem, chosenBrandName?: string) => void;
  activeSearchIndex: number | null;
  setActiveSearchIndex: React.Dispatch<React.SetStateAction<number | null>>;
  activeGenericSearchIndex: number | null;
  setActiveGenericSearchIndex: React.Dispatch<React.SetStateAction<number | null>>;
  setLibrarySearchQuery: (query: string) => void;
  setIsLibraryModalOpen: (open: boolean) => void;
  setIsTemplatesModalOpen: (open: boolean) => void;
  drugNameInputListRef: React.MutableRefObject<(HTMLInputElement | null)[]>;
  pendingFocusIndexRef: React.MutableRefObject<number | null>;
}

export function MedicationDesk({
  medications,
  setMedications,
  addMedication,
  removeMedication,
  updateMedicationField,
  selectDrugForMedication,
  activeSearchIndex,
  setActiveSearchIndex,
  activeGenericSearchIndex,
  setActiveGenericSearchIndex,
  setLibrarySearchQuery,
  setIsLibraryModalOpen,
  setIsTemplatesModalOpen,
  drugNameInputListRef,
  pendingFocusIndexRef,
}: MedicationDeskProps) {
  return (
    <Card className="border-slate-300 shadow-sm relative z-10">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between border-b pb-4 gap-3">
        <div>
          <CardTitle className="text-lg flex items-center gap-2">
            <Pill className="w-5 h-5 text-blue-600" /> Medications (Rx)
          </CardTitle>
          <p className="text-xs text-slate-500 mt-0.5">
            Search drug library for 1-click auto-filling of strength, schedule, timing, and clinical instructions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsTemplatesModalOpen(true)}
            className="gap-1.5 text-xs text-purple-700 border-purple-200 hover:bg-purple-50 bg-white shadow-2xs font-medium cursor-pointer"
          >
            <BookmarkCheck className="w-3.5 h-3.5 text-purple-600" /> Templates &amp; Protocols
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsLibraryModalOpen(true)}
            className="gap-1.5 text-xs text-blue-700 border-blue-200 hover:bg-blue-50 bg-white shadow-2xs cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600" /> Browse Drug Library
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addMedication}
            className="gap-1.5 text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Medicine
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-4 space-y-5">
        {medications.map((med, index) => (
          <MedicationRowItem
            key={index}
            index={index}
            med={med}
            medicationsLength={medications.length}
            updateMedicationField={updateMedicationField}
            removeMedication={removeMedication}
            selectDrugForMedication={selectDrugForMedication}
            activeSearchIndex={activeSearchIndex}
            setActiveSearchIndex={setActiveSearchIndex}
            activeGenericSearchIndex={activeGenericSearchIndex}
            setActiveGenericSearchIndex={setActiveGenericSearchIndex}
            setLibrarySearchQuery={setLibrarySearchQuery}
            setIsLibraryModalOpen={setIsLibraryModalOpen}
            drugNameInputListRef={drugNameInputListRef}
            pendingFocusIndexRef={pendingFocusIndexRef}
            setMedications={setMedications}
          />
        ))}
      </CardContent>
    </Card>
  );
}
