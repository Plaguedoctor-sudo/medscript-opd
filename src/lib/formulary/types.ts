/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Shared Formulary Types, Dosage Prefixes, and Medical Specialty Categories.
 */

export type DrugForm =
  | 'Tablet'
  | 'Capsule'
  | 'Syrup'
  | 'Suspension'
  | 'Injection'
  | 'Ointment'
  | 'Drops'
  | 'Inhaler'
  | 'Respule'
  | 'Spray'
  | 'Sachet'
  | 'Suppository'
  | 'Pessary'
  | 'Vaccine'
  | 'IV Fluid'
  | 'Gel'
  | 'Cream'
  | 'Lotion'
  | 'Medical Consumable'
  | 'Surgical & Device'
  | 'Catheter'
  | 'Tube';

export interface DrugItem {
  id: string;
  name: string;
  genericName: string;
  brandNames: string[];
  category: string;
  form: DrugForm;
  defaultStrength: string;
  defaultDosage: string;
  defaultTiming: string;
  defaultDuration: string;
  defaultInstruction: string;
  /** Generic & branded-generic manufacturers supplying this formulation */
  genericManufacturers?: string[];
  /** Standardized generic-manufactured product / Jan Aushadhi / trade-generic names */
  genericDrugNames?: string[];
  /** Commercial brand -> pharmaceutical manufacturer lookup */
  brandManufacturers?: Record<string, string>;
}

export interface GenericToBrandMatch {
  genericName: string;
  brandNames: string[];
  genericManufacturers: string[];
  genericDrugNames: string[];
  drug: DrugItem;
}

export interface PharmaceuticalManufacturer {
  name: string;
  shortName: string;
  category:
    | 'Generic & Branded-Generic'
    | 'Innovator & Global Pharma'
    | 'Govt / Public Generic'
    | 'Biologicals & Vaccines'
    | 'IV Fluids & Critical Care'
    | 'Surgical & Medical Devices';
  country: string;
  flagshipGenerics: string[];
}

export const DRUG_CATEGORIES = [
  "All",
  "Pain & Fever",
  "Antibiotics",
  "Gastro & Antacids",
  "Cough, Cold & Allergy",
  "Cardio & BP",
  "Diabetes",
  "Endocrinology & Thyroid",
  "Neurology & Psychiatry",
  "Obstetrics & Gynecology",
  "Pediatrics & Neonatology",
  "Pulmonology & Respiratory",
  "Nephrology & Urology",
  "Orthopedics & Rheumatology",
  "Antivirals, Antifungals & TB",
  "Oncology & Hematology",
  "Vitamins & Supplements",
  "Dermatology",
  "Eye & ENT",
  "Vaccines & Biologicals",
  "IV Fluids & Electrolytes",
  "Injectables & Emergency",
  "Critical Care & Anesthesia",
  "Ointments, Gels & Topicals",
  "Surgical Instruments & Sets",
  "Catheters, Tubes & Drainage",
  "Surgical & Medical Consumables",
] as const;

export const MEDICATION_PREFIXES = [
  "Tab.",
  "Cap.",
  "Syr.",
  "Susp.",
  "Inj.",
  "Vacc.",
  "IVF.",
  "Oint.",
  "Cream",
  "Gel",
  "Lotion",
  "Drops",
  "Spray",
  "Inh.",
  "Resp.",
  "Sachet",
  "Supp.",
  "Pess.",
  "Tube",
  "Cath.",
  "Set",
  "Cons.",
  "Surg.",
  "Powder",
] as const;

export const FORM_PREFIX_MAP: Record<DrugForm, string> = {
  Tablet: "Tab.",
  Capsule: "Cap.",
  Syrup: "Syr.",
  Suspension: "Susp.",
  Injection: "Inj.",
  Ointment: "Oint.",
  Drops: "Drops",
  Inhaler: "Inh.",
  Respule: "Resp.",
  Spray: "Spray",
  Sachet: "Sachet",
  Suppository: "Supp.",
  Pessary: "Pess.",
  Vaccine: "Vacc.",
  "IV Fluid": "IVF.",
  Gel: "Gel",
  Cream: "Cream",
  Lotion: "Lotion",
  "Medical Consumable": "Cons.",
  "Surgical & Device": "Surg.",
  Catheter: "Cath.",
  Tube: "Tube",
};
