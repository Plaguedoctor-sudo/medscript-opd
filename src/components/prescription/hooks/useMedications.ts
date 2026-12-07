import { useState, useRef } from "react";
import { Medication } from "@/types";
import { DrugItem, FORM_PREFIX_MAP } from "@/lib/drug-library";
import { toast } from "@/components/ui/toast";

export interface UseMedicationsOptions {
  initialMedications?: Medication[] | string | null;
}

const DEFAULT_MEDICATION: Medication = {
  prefix: "Tab.",
  name: "",
  genericName: "",
  strength: "",
  dosage: "1-0-1",
  timing: "After food",
  duration: "5 days",
  instruction: "",
};

export function useMedications(options?: UseMedicationsOptions) {
  const [medications, setMedications] = useState<Medication[]>(() => {
    if (options?.initialMedications) {
      if (Array.isArray(options.initialMedications)) {
        return options.initialMedications.length > 0 ? options.initialMedications : [DEFAULT_MEDICATION];
      }
      try {
        const parsed = JSON.parse(options.initialMedications);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        // ignore
      }
    }
    return [DEFAULT_MEDICATION];
  });

  const drugNameInputListRef = useRef<(HTMLInputElement | null)[]>([]);
  const pendingFocusIndexRef = useRef<number | null>(null);

  const [activeSearchIndex, setActiveSearchIndex] = useState<number | null>(null);
  const [activeGenericSearchIndex, setActiveGenericSearchIndex] = useState<number | null>(null);
  const [isLibraryModalOpen, setIsLibraryModalOpen] = useState(false);
  const [librarySearchQuery, setLibrarySearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const addMedication = () => {
    pendingFocusIndexRef.current = medications.length;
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
  };

  const removeMedication = (index: number) => {
    setMedications((prev) => prev.filter((_, i) => i !== index));
  };

  const updateMedicationField = (index: number, field: keyof Medication, value: string) => {
    setMedications((prev) => {
      const next = [...prev];
      const finalVal = field === "genericName" ? value.toUpperCase() : value;
      next[index] = { ...next[index], [field]: finalVal };
      return next;
    });
  };

  const selectDrugForMedication = (index: number, drug: DrugItem, chosenBrandName?: string) => {
    const prefix = FORM_PREFIX_MAP[drug.form] || "Tab.";
    const brandName = chosenBrandName || (drug.brandNames.length > 0 ? drug.brandNames[0] : drug.name);
    setMedications((prev) => {
      const next = [...prev];
      next[index] = {
        ...next[index],
        prefix,
        name: brandName,
        genericName: (drug.genericName || drug.name).toUpperCase(),
        strength: drug.defaultStrength,
        dosage: drug.defaultDosage,
        timing: drug.defaultTiming,
        duration: drug.defaultDuration,
        instruction: drug.defaultInstruction,
      };
      return next;
    });
    setActiveSearchIndex(null);
    toast.show({
      title: "Drug Auto-Filled",
      description: `${prefix} ${brandName} (${drug.genericName.toUpperCase()}) added with schedule ${drug.defaultDosage}.`,
      type: "success",
    });
  };

  const addDrugFromLibrary = (drug: DrugItem, chosenBrandName?: string) => {
    const prefix = FORM_PREFIX_MAP[drug.form] || "Tab.";
    const brandName = chosenBrandName || (drug.brandNames.length > 0 ? drug.brandNames[0] : drug.name);
    const newEntry: Medication = {
      prefix,
      name: brandName,
      genericName: (drug.genericName || drug.name).toUpperCase(),
      strength: drug.defaultStrength,
      dosage: drug.defaultDosage,
      timing: drug.defaultTiming,
      duration: drug.defaultDuration,
      instruction: drug.defaultInstruction,
    };

    setMedications((prev) => {
      const last = prev[prev.length - 1];
      if (prev.length === 1 && (!last || !last.name.trim())) {
        return [newEntry];
      }
      return [...prev, newEntry];
    });

    toast.show({
      title: "Added to Prescription",
      description: `${prefix} ${brandName} (${drug.genericName.toUpperCase()}) added with schedule ${drug.defaultDosage}.`,
      type: "success",
    });
  };

  return {
    medications,
    setMedications,
    drugNameInputListRef,
    pendingFocusIndexRef,
    activeSearchIndex,
    setActiveSearchIndex,
    activeGenericSearchIndex,
    setActiveGenericSearchIndex,
    isLibraryModalOpen,
    setIsLibraryModalOpen,
    librarySearchQuery,
    setLibrarySearchQuery,
    selectedCategory,
    setSelectedCategory,
    addMedication,
    removeMedication,
    updateMedicationField,
    selectDrugForMedication,
    addDrugFromLibrary,
  };
}
