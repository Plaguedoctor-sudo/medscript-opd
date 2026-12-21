import { useMemo } from "react";
import { Medication } from "@/types";
import { checkDrugInteractions, DrugInteraction } from "@/lib/drug-interactions";
import { checkDrugAllergies, AllergyConflict } from "@/lib/allergy-checker";

export interface UseDrugSafetyOptions {
  medications: Medication[];
  patientAllergies?: string | null;
}

export function useDrugSafety({ medications, patientAllergies }: UseDrugSafetyOptions) {
  const detectedInteractions = useMemo<DrugInteraction[]>(() => {
    return checkDrugInteractions(medications);
  }, [medications]);

  const detectedAllergyConflicts = useMemo<AllergyConflict[]>(() => {
    if (!patientAllergies) return [];
    return checkDrugAllergies(patientAllergies, medications);
  }, [patientAllergies, medications]);

  const hasSafetyIssues = detectedInteractions.length > 0 || detectedAllergyConflicts.length > 0;

  return {
    detectedInteractions,
    detectedAllergyConflicts,
    hasSafetyIssues,
  };
}
