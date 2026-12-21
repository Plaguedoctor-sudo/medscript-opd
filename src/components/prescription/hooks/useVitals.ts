import { useState, useMemo } from "react";
import { calculateBmi } from "@/lib/vitals-calculator";
import { toast } from "@/components/ui/toast";
import { DEFAULT_STANDARD_VITALS, VitalsState, BmiResult } from "../constants";

export interface UseVitalsOptions {
  initialVitals?: Partial<VitalsState>;
}

export function useVitals(options?: UseVitalsOptions) {
  const [vitals, setVitals] = useState<VitalsState>({
    weight: options?.initialVitals?.weight || "",
    height: options?.initialVitals?.height || "",
    bp: options?.initialVitals?.bp || "",
    pulse: options?.initialVitals?.pulse || "",
    temp: options?.initialVitals?.temp || "",
    spo2: options?.initialVitals?.spo2 || "",
    rbs: options?.initialVitals?.rbs || "",
    respiratoryRate: options?.initialVitals?.respiratoryRate || "",
  });

  const computedBmi = useMemo<BmiResult | null>(() => {
    return calculateBmi(vitals.weight, vitals.height);
  }, [vitals.weight, vitals.height]);

  const prefillNormalVitals = () => {
    setVitals((prev) => ({
      ...prev,
      bp: DEFAULT_STANDARD_VITALS.bp,
      pulse: DEFAULT_STANDARD_VITALS.pulse,
      temp: DEFAULT_STANDARD_VITALS.temp,
      spo2: DEFAULT_STANDARD_VITALS.spo2,
    }));
    toast.show({
      title: "Standard Vitals Prefilled",
      description: "BP 120/80, Pulse 72, Temp 37.0°C, and SpO2 99% have been set. You can edit any value.",
      type: "info",
    });
  };

  const clearVitals = () => {
    setVitals({
      weight: "",
      height: "",
      bp: "",
      pulse: "",
      temp: "",
      spo2: "",
      rbs: "",
      respiratoryRate: "",
    });
  };

  return {
    vitals,
    setVitals,
    computedBmi,
    prefillNormalVitals,
    clearVitals,
  };
}
