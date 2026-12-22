/**
 * MedScript OPD - Longitudinal Patient Clinical & Laboratory Trend Analytics Engine
 *
 * Extracts, canonicalizes, and trends:
 * 1. Laboratory Parameters (Hemoglobin Hb, TLC/WBC, Platelets, Creatinine, Urea, Bilirubin, SGOT, SGPT, Blood Sugars, HbA1c, Lipids, TSH, etc.)
 * 2. Physiological Vitals (BP Systolic/Diastolic, Pulse, Weight, BMI, SpO2, Temp, Respiratory Rate, RBS)
 * 3. Clinical Delta Analysis & Out-of-Range Anomaly Warnings (e.g., acute Hb drop, AKI creatinine rise, severe thrombocytopenia)
 */

import { LabReport, LabResultParameter, Prescription, LabResultFlag } from '@/types';
import { formatDate } from '@/lib/utils';

export interface ParameterDataPoint {
  date: string;
  rawDate: Date;
  timestamp: number;
  value: number;
  displayValue: string;
  unit: string;
  referenceRange: string;
  flag: LabResultFlag;
  sourceType: 'LAB_REPORT' | 'PRESCRIPTION_VITAL' | 'IPD_ROUND';
  sourceId: number;
  testName?: string;
  reportNo?: string;
  doctorOrTech?: string;
  notes?: string;
}

export interface CanonicalParameter {
  key: string;
  displayName: string;
  category: 'Hematology' | 'Renal / Biochemistry' | 'Hepatic / LFT' | 'Metabolic / Diabetes' | 'Lipid Profile' | 'Electrolytes' | 'Thyroid & Hormones' | 'Vitals' | 'Other Investigations';
  standardUnit: string;
  defaultRefRange: string;
  refMin: number | null;
  refMax: number | null;
  color: string;
  points: ParameterDataPoint[];
  latestPoint?: ParameterDataPoint;
  previousPoint?: ParameterDataPoint;
  delta?: {
    absolute: number;
    percent: number;
    direction: 'RISING' | 'FALLING' | 'STABLE';
  };
  stats: {
    min: number;
    max: number;
    avg: number;
    count: number;
  };
  clinicalAlert?: string;
}

export interface ClinicalAnomalyAlert {
  parameterKey: string;
  parameterName: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  title: string;
  message: string;
  timestamp: number;
  date: string;
  currentValue: string;
  previousValue?: string;
}

/**
 * Standard Parameter Definitions with Canonical Names, Aliases, Categories, and Default Reference Ranges
 */
interface ParamDefinition {
  key: string;
  displayName: string;
  category: CanonicalParameter['category'];
  standardUnit: string;
  defaultRefRange: string;
  refMin: number | null;
  refMax: number | null;
  color: string;
  aliases: string[];
}

const PARAM_DEFINITIONS: ParamDefinition[] = [
  // --- Hematology ---
  {
    key: 'hb',
    displayName: 'Hemoglobin (Hb)',
    category: 'Hematology',
    standardUnit: 'g/dL',
    defaultRefRange: '13.0 - 17.0',
    refMin: 13.0,
    refMax: 17.0,
    color: '#e11d48', // Rose / Red
    aliases: ['hemoglobin', 'hb', 'haemoglobin', 'hgb', 'hemoglobin (hb)', 'hb (hemoglobin)'],
  },
  {
    key: 'wbc',
    displayName: 'Total Leukocyte Count (TLC / WBC)',
    category: 'Hematology',
    standardUnit: '/cumm',
    defaultRefRange: '4,000 - 11,000',
    refMin: 4000,
    refMax: 11000,
    color: '#9333ea', // Purple
    aliases: ['total leukocyte count', 'total leucocyte count', 'tlc', 'wbc', 'total wbc', 'leukocyte count', 'tlc / wbc'],
  },
  {
    key: 'platelets',
    displayName: 'Platelet Count',
    category: 'Hematology',
    standardUnit: 'lakhs/cumm',
    defaultRefRange: '1.5 - 4.5',
    refMin: 1.5,
    refMax: 4.5,
    color: '#d97706', // Amber
    aliases: ['platelet count', 'platelets', 'plt', 'platelet'],
  },
  {
    key: 'rbc',
    displayName: 'RBC Count',
    category: 'Hematology',
    standardUnit: 'mil/cumm',
    defaultRefRange: '4.5 - 5.5',
    refMin: 4.5,
    refMax: 5.5,
    color: '#be123c',
    aliases: ['rbc count', 'rbc', 'red blood cells'],
  },
  {
    key: 'pcv',
    displayName: 'PCV / Hematocrit',
    category: 'Hematology',
    standardUnit: '%',
    defaultRefRange: '40 - 50',
    refMin: 40,
    refMax: 50,
    color: '#c026d3',
    aliases: ['pcv', 'hematocrit', 'packed cell volume', 'pcv / packed cell volume', 'hct'],
  },
  {
    key: 'mcv',
    displayName: 'MCV',
    category: 'Hematology',
    standardUnit: 'fL',
    defaultRefRange: '80 - 100',
    refMin: 80,
    refMax: 100,
    color: '#7c3aed',
    aliases: ['mcv', 'mean corpuscular volume'],
  },
  {
    key: 'esr',
    displayName: 'ESR (Erythrocyte Sedimentation Rate)',
    category: 'Hematology',
    standardUnit: 'mm/1st hr',
    defaultRefRange: '0 - 15',
    refMin: 0,
    refMax: 15,
    color: '#b45309',
    aliases: ['esr', 'erythrocyte sedimentation rate', 'erythrocyte sedimentation rate (esr)'],
  },

  // --- Renal / Kidney ---
  {
    key: 'creatinine',
    displayName: 'Serum Creatinine',
    category: 'Renal / Biochemistry',
    standardUnit: 'mg/dL',
    defaultRefRange: '0.6 - 1.2',
    refMin: 0.6,
    refMax: 1.2,
    color: '#2563eb', // Blue
    aliases: ['serum creatinine', 'creatinine', 's. creatinine', 's creatinine', 'creat'],
  },
  {
    key: 'urea',
    displayName: 'Blood Urea',
    category: 'Renal / Biochemistry',
    standardUnit: 'mg/dL',
    defaultRefRange: '15 - 40',
    refMin: 15,
    refMax: 40,
    color: '#0284c7', // Sky
    aliases: ['blood urea', 'urea', 's. urea', 'serum urea'],
  },
  {
    key: 'bun',
    displayName: 'Blood Urea Nitrogen (BUN)',
    category: 'Renal / Biochemistry',
    standardUnit: 'mg/dL',
    defaultRefRange: '7 - 20',
    refMin: 7,
    refMax: 20,
    color: '#0369a1',
    aliases: ['bun', 'blood urea nitrogen', 'blood urea nitrogen (bun)'],
  },
  {
    key: 'uric_acid',
    displayName: 'Serum Uric Acid',
    category: 'Renal / Biochemistry',
    standardUnit: 'mg/dL',
    defaultRefRange: '3.5 - 7.2',
    refMin: 3.5,
    refMax: 7.2,
    color: '#4f46e5',
    aliases: ['serum uric acid', 'uric acid', 's. uric acid'],
  },

  // --- Hepatic / LFT ---
  {
    key: 'bilirubin_total',
    displayName: 'Total Bilirubin',
    category: 'Hepatic / LFT',
    standardUnit: 'mg/dL',
    defaultRefRange: '0.2 - 1.2',
    refMin: 0.2,
    refMax: 1.2,
    color: '#eab308', // Yellow
    aliases: ['bilirubin - total', 'total bilirubin', 's. bilirubin total', 'serum bilirubin', 'bilirubin total'],
  },
  {
    key: 'bilirubin_direct',
    displayName: 'Direct Bilirubin',
    category: 'Hepatic / LFT',
    standardUnit: 'mg/dL',
    defaultRefRange: '0.0 - 0.3',
    refMin: 0.0,
    refMax: 0.3,
    color: '#ca8a04',
    aliases: ['bilirubin - direct', 'direct bilirubin', 'conjugated bilirubin', 'bilirubin - direct (conjugated)'],
  },
  {
    key: 'sgpt',
    displayName: 'SGPT (ALT)',
    category: 'Hepatic / LFT',
    standardUnit: 'U/L',
    defaultRefRange: '7 - 56',
    refMin: 7,
    refMax: 56,
    color: '#16a34a', // Green
    aliases: ['sgpt', 'alt', 'sgpt (alt)', 'alanine aminotransferase', 'alanine transaminase'],
  },
  {
    key: 'sgot',
    displayName: 'SGOT (AST)',
    category: 'Hepatic / LFT',
    standardUnit: 'U/L',
    defaultRefRange: '5 - 40',
    refMin: 5,
    refMax: 40,
    color: '#059669', // Emerald
    aliases: ['sgot', 'ast', 'sgot (ast)', 'aspartate aminotransferase', 'aspartate transaminase'],
  },
  {
    key: 'alp',
    displayName: 'Alkaline Phosphatase (ALP)',
    category: 'Hepatic / LFT',
    standardUnit: 'U/L',
    defaultRefRange: '44 - 147',
    refMin: 44,
    refMax: 147,
    color: '#0d9488',
    aliases: ['alkaline phosphatase', 'alp', 'alkaline phosphatase (alp)'],
  },
  {
    key: 'serum_albumin',
    displayName: 'Serum Albumin',
    category: 'Hepatic / LFT',
    standardUnit: 'g/dL',
    defaultRefRange: '3.5 - 5.0',
    refMin: 3.5,
    refMax: 5.0,
    color: '#0891b2',
    aliases: ['serum albumin', 'albumin'],
  },

  // --- Metabolic / Diabetes ---
  {
    key: 'fbs',
    displayName: 'Fasting Blood Sugar (FBS)',
    category: 'Metabolic / Diabetes',
    standardUnit: 'mg/dL',
    defaultRefRange: '70 - 100',
    refMin: 70,
    refMax: 100,
    color: '#ea580c', // Orange
    aliases: ['fasting blood sugar', 'fbs', 'fasting blood glucose', 'fasting blood sugar (fbs)', 'fasting glucose'],
  },
  {
    key: 'ppbs',
    displayName: 'Post-Prandial Blood Sugar (PPBS)',
    category: 'Metabolic / Diabetes',
    standardUnit: 'mg/dL',
    defaultRefRange: '70 - 140',
    refMin: 70,
    refMax: 140,
    color: '#f97316',
    aliases: ['post-prandial blood sugar', 'ppbs', 'post prandial blood sugar', 'post-prandial blood sugar (ppbs)', 'ppbg'],
  },
  {
    key: 'hba1c',
    displayName: 'HbA1c (Glycated Hemoglobin)',
    category: 'Metabolic / Diabetes',
    standardUnit: '%',
    defaultRefRange: '4.0 - 5.6',
    refMin: 4.0,
    refMax: 5.6,
    color: '#dc2626', // Red
    aliases: ['hba1c', 'glycated hemoglobin', 'hba1c (glycated hemoglobin)', 'a1c', 'glycosylated hemoglobin'],
  },
  {
    key: 'rbs',
    displayName: 'Random Blood Sugar (RBS)',
    category: 'Metabolic / Diabetes',
    standardUnit: 'mg/dL',
    defaultRefRange: '70 - 140',
    refMin: 70,
    refMax: 140,
    color: '#fb923c',
    aliases: ['random blood sugar', 'rbs', 'blood sugar', 'glucose', 'blood glucose', 'rbs (random blood sugar)'],
  },

  // --- Lipid Profile ---
  {
    key: 'cholesterol_total',
    displayName: 'Total Cholesterol',
    category: 'Lipid Profile',
    standardUnit: 'mg/dL',
    defaultRefRange: '125 - 200',
    refMin: 125,
    refMax: 200,
    color: '#475569',
    aliases: ['total cholesterol', 'cholesterol', 'serum cholesterol'],
  },
  {
    key: 'triglycerides',
    displayName: 'Serum Triglycerides',
    category: 'Lipid Profile',
    standardUnit: 'mg/dL',
    defaultRefRange: '50 - 150',
    refMin: 50,
    refMax: 150,
    color: '#64748b',
    aliases: ['triglycerides', 'serum triglycerides', 'tg', 'tgl'],
  },
  {
    key: 'hdl',
    displayName: 'HDL Cholesterol',
    category: 'Lipid Profile',
    standardUnit: 'mg/dL',
    defaultRefRange: '40 - 60',
    refMin: 40,
    refMax: 60,
    color: '#10b981',
    aliases: ['hdl cholesterol', 'hdl', 'hdl cholesterol (good)'],
  },
  {
    key: 'ldl',
    displayName: 'LDL Cholesterol',
    category: 'Lipid Profile',
    standardUnit: 'mg/dL',
    defaultRefRange: '50 - 100',
    refMin: 50,
    refMax: 100,
    color: '#ef4444',
    aliases: ['ldl cholesterol', 'ldl', 'ldl cholesterol (bad)'],
  },

  // --- Electrolytes ---
  {
    key: 'sodium',
    displayName: 'Serum Sodium (Na+)',
    category: 'Electrolytes',
    standardUnit: 'mEq/L',
    defaultRefRange: '135 - 145',
    refMin: 135,
    refMax: 145,
    color: '#3b82f6',
    aliases: ['sodium', 'serum sodium', 'na+', 'sodium (na+)', 'serum sodium (na+)'],
  },
  {
    key: 'potassium',
    displayName: 'Serum Potassium (K+)',
    category: 'Electrolytes',
    standardUnit: 'mEq/L',
    defaultRefRange: '3.5 - 5.1',
    refMin: 3.5,
    refMax: 5.1,
    color: '#6366f1',
    aliases: ['potassium', 'serum potassium', 'k+', 'potassium (k+)', 'serum potassium (k+)'],
  },

  // --- Thyroid & Hormones ---
  {
    key: 'tsh',
    displayName: 'Thyroid Stimulating Hormone (TSH)',
    category: 'Thyroid & Hormones',
    standardUnit: 'uIU/mL',
    defaultRefRange: '0.4 - 4.5',
    refMin: 0.4,
    refMax: 4.5,
    color: '#8b5cf6',
    aliases: ['thyroid stimulating hormone', 'tsh', 'thyroid stimulating hormone (tsh)', 's. tsh'],
  },
  {
    key: 'crp',
    displayName: 'C-Reactive Protein (CRP)',
    category: 'Other Investigations',
    standardUnit: 'mg/L',
    defaultRefRange: '0 - 6.0',
    refMin: 0,
    refMax: 6.0,
    color: '#e11d48',
    aliases: ['crp', 'c-reactive protein', 'c-reactive protein (crp - quantitative)'],
  },
  {
    key: 'ferritin',
    displayName: 'Serum Ferritin',
    category: 'Other Investigations',
    standardUnit: 'ng/mL',
    defaultRefRange: '30 - 400',
    refMin: 30,
    refMax: 400,
    color: '#b91c1c',
    aliases: ['serum ferritin', 'ferritin'],
  },

  // --- Vitals & Hemodynamics ---
  {
    key: 'bp_systolic',
    displayName: 'Systolic Blood Pressure',
    category: 'Vitals',
    standardUnit: 'mmHg',
    defaultRefRange: '90 - 120',
    refMin: 90,
    refMax: 120,
    color: '#2563eb',
    aliases: ['systolic', 'sys', 'bp systolic'],
  },
  {
    key: 'bp_diastolic',
    displayName: 'Diastolic Blood Pressure',
    category: 'Vitals',
    standardUnit: 'mmHg',
    defaultRefRange: '60 - 80',
    refMin: 60,
    refMax: 80,
    color: '#0891b2',
    aliases: ['diastolic', 'dia', 'bp diastolic'],
  },
  {
    key: 'pulse',
    displayName: 'Pulse / Heart Rate',
    category: 'Vitals',
    standardUnit: 'bpm',
    defaultRefRange: '60 - 100',
    refMin: 60,
    refMax: 100,
    color: '#dc2626',
    aliases: ['pulse', 'heart rate', 'pr', 'hr'],
  },
  {
    key: 'weight',
    displayName: 'Body Weight',
    category: 'Vitals',
    standardUnit: 'kg',
    defaultRefRange: '50 - 80',
    refMin: 50,
    refMax: 80,
    color: '#059669',
    aliases: ['weight', 'wt', 'body weight'],
  },
  {
    key: 'bmi',
    displayName: 'Body Mass Index (BMI)',
    category: 'Vitals',
    standardUnit: 'kg/m²',
    defaultRefRange: '18.5 - 24.9',
    refMin: 18.5,
    refMax: 24.9,
    color: '#16a34a',
    aliases: ['bmi', 'body mass index'],
  },
  {
    key: 'spo2',
    displayName: 'Oxygen Saturation (SpO2)',
    category: 'Vitals',
    standardUnit: '%',
    defaultRefRange: '95 - 100',
    refMin: 95,
    refMax: 100,
    color: '#0284c7',
    aliases: ['spo2', 'oxygen saturation', 'o2 sat'],
  },
  {
    key: 'temp',
    displayName: 'Body Temperature',
    category: 'Vitals',
    standardUnit: '°C',
    defaultRefRange: '36.5 - 37.5',
    refMin: 36.5,
    refMax: 37.5,
    color: '#f59e0b',
    aliases: ['temp', 'temperature', 'body temperature'],
  },
  {
    key: 'respiratory_rate',
    displayName: 'Respiratory Rate',
    category: 'Vitals',
    standardUnit: '/min',
    defaultRefRange: '12 - 20',
    refMin: 12,
    refMax: 20,
    color: '#8b5cf6',
    aliases: ['respiratory rate', 'rr', 'respiration'],
  },
];

/**
 * Normalizes parameter string to find known canonical parameter definition
 */
export function findParamDefinition(paramName: string): ParamDefinition | null {
  if (!paramName) return null;
  const clean = paramName.trim().toLowerCase();

  // Explicit check for HbA1c to prevent collision with Hb
  if (clean.includes('hba1c') || clean.includes('a1c') || clean.includes('glycated') || clean.includes('glycosylated')) {
    const hba1cDef = PARAM_DEFINITIONS.find((d) => d.key === 'hba1c');
    if (hba1cDef) return hba1cDef;
  }

  // Phase 1: Exact matches
  for (const def of PARAM_DEFINITIONS) {
    if (def.key === clean || def.displayName.toLowerCase() === clean) return def;
    if (def.aliases.includes(clean)) return def;
  }

  // Phase 2: Prefix / substring matches with longer aliases prioritized
  // Flatten aliases with length sorting
  const aliasList: Array<{ def: ParamDefinition; alias: string }> = [];
  for (const def of PARAM_DEFINITIONS) {
    for (const a of def.aliases) {
      aliasList.push({ def, alias: a });
    }
  }
  aliasList.sort((a, b) => b.alias.length - a.alias.length);

  for (const item of aliasList) {
    if (clean.startsWith(item.alias) || item.alias.startsWith(clean) || clean.includes(item.alias)) {
      return item.def;
    }
  }

  return null;
}

/**
 * Parses numeric value from string (e.g. "12.4 g/dL", "13.2", "11,000", "< 0.04")
 */
export function parseNumericValue(valStr: string | number | null | undefined): number | null {
  if (valStr === null || valStr === undefined) return null;
  if (typeof valStr === 'number') return isNaN(valStr) ? null : valStr;

  const str = String(valStr).trim();
  if (!str) return null;

  // Extract first floating-point or integer number, stripping commas
  const match = str.replace(/,/g, '').match(/[-+]?\d*\.?\d+/);
  if (match) {
    const num = parseFloat(match[0]);
    return isNaN(num) ? null : num;
  }
  return null;
}

/**
 * Parses numeric min and max from reference range string (e.g. "13.0 - 17.0", "< 150", "> 40")
 */
export function parseReferenceRangeBounds(rangeStr: string): { min: number | null; max: number | null } {
  if (!rangeStr) return { min: null, max: null };
  const str = rangeStr.trim();

  // "13.0 - 17.0"
  const dashMatch = str.match(/([\d,.]+)\s*-\s*([\d,.]+)/);
  if (dashMatch) {
    const min = parseFloat(dashMatch[1].replace(/,/g, ''));
    const max = parseFloat(dashMatch[2].replace(/,/g, ''));
    return {
      min: isNaN(min) ? null : min,
      max: isNaN(max) ? null : max,
    };
  }

  // "< 150" or "<= 150"
  const lessMatch = str.match(/<=\s*([\d,.]+)|<\s*([\d,.]+)/);
  if (lessMatch) {
    const max = parseFloat((lessMatch[1] || lessMatch[2]).replace(/,/g, ''));
    return { min: 0, max: isNaN(max) ? null : max };
  }

  // "> 40" or ">= 40"
  const greaterMatch = str.match(/>=\s*([\d,.]+)|>\s*([\d,.]+)/);
  if (greaterMatch) {
    const min = parseFloat((greaterMatch[1] || greaterMatch[2]).replace(/,/g, ''));
    return { min: isNaN(min) ? null : min, max: null };
  }

  return { min: null, max: null };
}

/**
 * Extracts, parses, groups and calculates trends for all parameters across timeline.
 */
export function extractPatientParameterTrends(params: {
  labReports: LabReport[];
  prescriptions: Prescription[];
  patientGender?: string;
}): {
  parameters: CanonicalParameter[];
  categoryMap: Record<string, CanonicalParameter[]>;
  anomalies: ClinicalAnomalyAlert[];
  allDates: string[];
} {
  const { labReports, prescriptions } = params;

  // Map of canonical key -> CanonicalParameter
  const paramMap: Map<string, CanonicalParameter> = new Map();

  // Helper to ensure canonical param exists
  const getOrCreateCanonical = (key: string, name: string, category: CanonicalParameter['category'], unit: string, refRange: string): CanonicalParameter => {
    if (!paramMap.has(key)) {
      const def = findParamDefinition(name) || findParamDefinition(key);
      const bounds = parseReferenceRangeBounds(def?.defaultRefRange || refRange);

      paramMap.set(key, {
        key,
        displayName: def?.displayName || name,
        category: def?.category || category,
        standardUnit: def?.standardUnit || unit || '',
        defaultRefRange: def?.defaultRefRange || refRange || 'Normal',
        refMin: def?.refMin ?? bounds.min,
        refMax: def?.refMax ?? bounds.max,
        color: def?.color || '#0284c7',
        points: [],
        stats: { min: 0, max: 0, avg: 0, count: 0 },
      });
    }
    return paramMap.get(key)!;
  };

  // 1. Process Lab Reports (oldest to newest)
  const sortedReports = [...labReports]
    .filter((r) => r.createdAt || r.reportedAt)
    .sort((a, b) => new Date(a.reportedAt || a.createdAt!).getTime() - new Date(b.reportedAt || b.createdAt!).getTime());

  for (const report of sortedReports) {
    const reportDate = new Date(report.reportedAt || report.createdAt!);
    const dateFormatted = formatDate(reportDate);

    let parsedResults: LabResultParameter[] = [];
    try {
      parsedResults = typeof report.results === 'string' ? JSON.parse(report.results || '[]') : report.results;
    } catch {
      parsedResults = [];
    }

    if (!Array.isArray(parsedResults)) continue;

    for (const res of parsedResults) {
      if (!res.parameter) continue;
      const numericVal = parseNumericValue(res.value);
      if (numericVal === null) continue; // Only trend quantitative/numeric parameters

      const def = findParamDefinition(res.parameter);
      const key = def ? def.key : res.parameter.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const canonical = getOrCreateCanonical(
        key,
        def ? def.displayName : res.parameter,
        def ? def.category : (report.category as Parameters<typeof getOrCreateCanonical>[2]) || 'Other Investigations',
        res.unit || def?.standardUnit || '',
        res.referenceRange || def?.defaultRefRange || ''
      );

      canonical.points.push({
        date: dateFormatted,
        rawDate: reportDate,
        timestamp: reportDate.getTime(),
        value: numericVal,
        displayValue: `${numericVal} ${res.unit || canonical.standardUnit}`.trim(),
        unit: res.unit || canonical.standardUnit,
        referenceRange: res.referenceRange || canonical.defaultRefRange,
        flag: res.flag || 'NORMAL',
        sourceType: 'LAB_REPORT',
        sourceId: report.id,
        testName: report.testName,
        reportNo: report.reportNo,
        doctorOrTech: report.technicianName || report.referredBy || 'Laboratory',
        notes: res.notes || report.interpretation || undefined,
      });
    }
  }

  // 2. Process Prescription Vitals (oldest to newest)
  const sortedPrescriptions = [...prescriptions]
    .filter((p) => p.createdAt)
    .sort((a, b) => new Date(a.createdAt!).getTime() - new Date(b.createdAt!).getTime());

  for (const rx of sortedPrescriptions) {
    const rxDate = new Date(rx.createdAt!);
    const dateFormatted = formatDate(rxDate);

    // Blood Pressure
    if (rx.bp) {
      const match = rx.bp.match(/^(\d{2,3})\s*[\/\-]\s*(\d{2,3})$/);
      if (match) {
        const sys = parseInt(match[1], 10);
        const dia = parseInt(match[2], 10);

        if (!isNaN(sys)) {
          const cSys = getOrCreateCanonical('bp_systolic', 'Systolic Blood Pressure', 'Vitals', 'mmHg', '90 - 120');
          cSys.points.push({
            date: dateFormatted,
            rawDate: rxDate,
            timestamp: rxDate.getTime(),
            value: sys,
            displayValue: `${sys} mmHg`,
            unit: 'mmHg',
            referenceRange: '90 - 120',
            flag: sys > 140 ? 'HIGH' : sys < 90 ? 'LOW' : 'NORMAL',
            sourceType: 'PRESCRIPTION_VITAL',
            sourceId: rx.id,
            doctorOrTech: rx.doctorName || 'Doctor',
            notes: rx.diagnosis || 'OPD Consultation',
          });
        }

        if (!isNaN(dia)) {
          const cDia = getOrCreateCanonical('bp_diastolic', 'Diastolic Blood Pressure', 'Vitals', 'mmHg', '60 - 80');
          cDia.points.push({
            date: dateFormatted,
            rawDate: rxDate,
            timestamp: rxDate.getTime(),
            value: dia,
            displayValue: `${dia} mmHg`,
            unit: 'mmHg',
            referenceRange: '60 - 80',
            flag: dia > 90 ? 'HIGH' : dia < 60 ? 'LOW' : 'NORMAL',
            sourceType: 'PRESCRIPTION_VITAL',
            sourceId: rx.id,
            doctorOrTech: rx.doctorName || 'Doctor',
            notes: rx.diagnosis || 'OPD Consultation',
          });
        }
      }
    }

    // Weight
    const weightNum = parseNumericValue(rx.weight);
    if (weightNum !== null && weightNum > 0) {
      const c = getOrCreateCanonical('weight', 'Body Weight', 'Vitals', 'kg', '50 - 80');
      c.points.push({
        date: dateFormatted,
        rawDate: rxDate,
        timestamp: rxDate.getTime(),
        value: weightNum,
        displayValue: `${weightNum} kg`,
        unit: 'kg',
        referenceRange: '50 - 80',
        flag: 'NORMAL',
        sourceType: 'PRESCRIPTION_VITAL',
        sourceId: rx.id,
        doctorOrTech: rx.doctorName || 'Doctor',
      });
    }

    // Pulse
    const pulseNum = parseNumericValue(rx.pulse);
    if (pulseNum !== null && pulseNum > 0) {
      const c = getOrCreateCanonical('pulse', 'Pulse / Heart Rate', 'Vitals', 'bpm', '60 - 100');
      c.points.push({
        date: dateFormatted,
        rawDate: rxDate,
        timestamp: rxDate.getTime(),
        value: pulseNum,
        displayValue: `${pulseNum} bpm`,
        unit: 'bpm',
        referenceRange: '60 - 100',
        flag: pulseNum > 100 ? 'HIGH' : pulseNum < 60 ? 'LOW' : 'NORMAL',
        sourceType: 'PRESCRIPTION_VITAL',
        sourceId: rx.id,
        doctorOrTech: rx.doctorName || 'Doctor',
      });
    }

    // SpO2
    const spo2Num = parseNumericValue(rx.spo2);
    if (spo2Num !== null && spo2Num > 0) {
      const c = getOrCreateCanonical('spo2', 'Oxygen Saturation (SpO2)', 'Vitals', '%', '95 - 100');
      c.points.push({
        date: dateFormatted,
        rawDate: rxDate,
        timestamp: rxDate.getTime(),
        value: spo2Num,
        displayValue: `${spo2Num}%`,
        unit: '%',
        referenceRange: '95 - 100',
        flag: spo2Num < 95 ? 'LOW' : 'NORMAL',
        sourceType: 'PRESCRIPTION_VITAL',
        sourceId: rx.id,
        doctorOrTech: rx.doctorName || 'Doctor',
      });
    }

    // Temperature (Normalize to °C if > 50)
    const rawTemp = parseNumericValue(rx.temp);
    if (rawTemp !== null && rawTemp > 0) {
      const tempC = rawTemp > 50 ? parseFloat((((rawTemp - 32) * 5) / 9).toFixed(1)) : parseFloat(rawTemp.toFixed(1));
      const c = getOrCreateCanonical('temp', 'Body Temperature', 'Vitals', '°C', '36.5 - 37.5');
      c.points.push({
        date: dateFormatted,
        rawDate: rxDate,
        timestamp: rxDate.getTime(),
        value: tempC,
        displayValue: `${tempC} °C (${rawTemp > 50 ? rawTemp : ((tempC * 9) / 5 + 32).toFixed(1)}°F)`,
        unit: '°C',
        referenceRange: '36.5 - 37.5',
        flag: tempC > 37.5 ? 'HIGH' : tempC < 36.0 ? 'LOW' : 'NORMAL',
        sourceType: 'PRESCRIPTION_VITAL',
        sourceId: rx.id,
        doctorOrTech: rx.doctorName || 'Doctor',
      });
    }

    // Random Blood Sugar from prescription
    const rbsNum = parseNumericValue(rx.rbs);
    if (rbsNum !== null && rbsNum > 0) {
      const c = getOrCreateCanonical('rbs', 'Random Blood Sugar (RBS)', 'Metabolic / Diabetes', 'mg/dL', '70 - 140');
      c.points.push({
        date: dateFormatted,
        rawDate: rxDate,
        timestamp: rxDate.getTime(),
        value: rbsNum,
        displayValue: `${rbsNum} mg/dL`,
        unit: 'mg/dL',
        referenceRange: '70 - 140',
        flag: rbsNum > 140 ? 'HIGH' : rbsNum < 70 ? 'LOW' : 'NORMAL',
        sourceType: 'PRESCRIPTION_VITAL',
        sourceId: rx.id,
        doctorOrTech: rx.doctorName || 'Doctor',
      });
    }
  }

  // 3. Compute Stats, Deltas, and Clinical Anomalies for each parameter
  const anomalies: ClinicalAnomalyAlert[] = [];
  const dateSet = new Set<string>();

  paramMap.forEach((param) => {
    // Sort points chronologically
    param.points.sort((a, b) => a.timestamp - b.timestamp);

    param.points.forEach((p) => dateSet.add(p.date));

    if (param.points.length > 0) {
      const values = param.points.map((p) => p.value);
      const minVal = Math.min(...values);
      const maxVal = Math.max(...values);
      const sum = values.reduce((acc, v) => acc + v, 0);
      const avg = Math.round((sum / values.length) * 10) / 10;

      param.stats = {
        min: minVal,
        max: maxVal,
        avg,
        count: values.length,
      };

      param.latestPoint = param.points[param.points.length - 1];
      if (param.points.length >= 2) {
        param.previousPoint = param.points[param.points.length - 2];
        const absDelta = Math.round((param.latestPoint.value - param.previousPoint.value) * 100) / 100;
        const pctDelta = param.previousPoint.value !== 0
          ? Math.round(((param.latestPoint.value - param.previousPoint.value) / param.previousPoint.value) * 1000) / 10
          : 0;

        param.delta = {
          absolute: absDelta,
          percent: pctDelta,
          direction: absDelta > 0.05 ? 'RISING' : absDelta < -0.05 ? 'FALLING' : 'STABLE',
        };

        // CLINICAL ANOMALY DETECTION ENGINE
        // 1. Acute Hemoglobin Drop
        if (param.key === 'hb' && absDelta <= -2.0) {
          anomalies.push({
            parameterKey: 'hb',
            parameterName: param.displayName,
            severity: 'CRITICAL',
            title: 'Critical Hemoglobin Drop (Acute Blood Loss / Hemolysis)',
            message: `Hemoglobin dropped acutely by ${Math.abs(absDelta)} g/dL (from ${param.previousPoint.value} to ${param.latestPoint.value} g/dL). Promptly evaluate for acute GI bleed, occult hemorrhage, or severe hemolysis.`,
            timestamp: param.latestPoint.timestamp,
            date: param.latestPoint.date,
            currentValue: `${param.latestPoint.value} g/dL`,
            previousValue: `${param.previousPoint.value} g/dL`,
          });
        }

        // 2. Severe Anemia (Hb < 7.0 g/dL)
        if (param.key === 'hb' && param.latestPoint.value < 7.0) {
          anomalies.push({
            parameterKey: 'hb',
            parameterName: param.displayName,
            severity: 'CRITICAL',
            title: 'Severe Symptomatic Anemia Alert (Hb < 7.0 g/dL)',
            message: `Current Hemoglobin is ${param.latestPoint.value} g/dL. Clinical evaluation for red cell transfusion and iron/erythropoietin therapy required.`,
            timestamp: param.latestPoint.timestamp,
            date: param.latestPoint.date,
            currentValue: `${param.latestPoint.value} g/dL`,
          });
        }

        // 3. Acute Kidney Injury (Creatinine Jump)
        if (param.key === 'creatinine') {
          if (absDelta >= 0.3 || (pctDelta >= 50 && absDelta > 0)) {
            anomalies.push({
              parameterKey: 'creatinine',
              parameterName: param.displayName,
              severity: 'CRITICAL',
              title: 'Acute Kidney Injury (AKI) Warning - Rising Creatinine',
              message: `Serum Creatinine rose by +${absDelta} mg/dL (+${pctDelta}%) from ${param.previousPoint.value} to ${param.latestPoint.value} mg/dL. Meets KDIGO criteria for Acute Kidney Injury. Review nephrotoxic drugs, hydration status, and renal ultrasound.`,
              timestamp: param.latestPoint.timestamp,
              date: param.latestPoint.date,
              currentValue: `${param.latestPoint.value} mg/dL`,
              previousValue: `${param.previousPoint.value} mg/dL`,
            });
          }
        }

        // 4. Severe Thrombocytopenia (Platelets < 50,000 / < 0.50 lakh)
        if (param.key === 'platelets' && param.latestPoint.value < 0.5) {
          anomalies.push({
            parameterKey: 'platelets',
            parameterName: param.displayName,
            severity: 'CRITICAL',
            title: 'Critical Thrombocytopenia (High Bleeding Risk)',
            message: `Platelet count is dangerously low at ${param.latestPoint.value} lakhs/cumm (< 50,000/cumm). Monitor for spontaneous mucocutaneous bleeding and dengue hemorrhagic fever.`,
            timestamp: param.latestPoint.timestamp,
            date: param.latestPoint.date,
            currentValue: `${param.latestPoint.value} lakhs/cumm`,
          });
        }

        // 5. Severe Hypertensive Crisis
        if (param.key === 'bp_systolic' && param.latestPoint.value >= 180) {
          anomalies.push({
            parameterKey: 'bp_systolic',
            parameterName: 'Blood Pressure',
            severity: 'CRITICAL',
            title: 'Hypertensive Crisis / Urgency (Systolic BP >= 180 mmHg)',
            message: `Recorded Systolic Blood Pressure is ${param.latestPoint.value} mmHg. Screen for acute end-organ damage (chest pain, headache, papilledema, acute pulmonary edema).`,
            timestamp: param.latestPoint.timestamp,
            date: param.latestPoint.date,
            currentValue: `${param.latestPoint.value} mmHg`,
          });
        }

        // 6. Uncontrolled Hyperglycemia / HbA1c >= 9.0%
        if (param.key === 'hba1c' && param.latestPoint.value >= 9.0) {
          anomalies.push({
            parameterKey: 'hba1c',
            parameterName: param.displayName,
            severity: 'WARNING',
            title: 'Severe Uncontrolled Diabetes (HbA1c >= 9.0%)',
            message: `Current HbA1c is ${param.latestPoint.value}%. Indicates poor glycemic control over the past 3 months. Review antidiabetic regimen or insulin titration.`,
            timestamp: param.latestPoint.timestamp,
            date: param.latestPoint.date,
            currentValue: `${param.latestPoint.value}%`,
          });
        }
      }
    }
  });

  // Filter parameters that have at least 1 data point and sort by priority
  const activeParams = Array.from(paramMap.values())
    .filter((p) => p.points.length > 0)
    .sort((a, b) => {
      // Prioritize common laboratory investigations: Hb, TLC, Platelets, Creatinine, Urea, Sugars, then Vitals
      const priorityOrder = ['hb', 'creatinine', 'wbc', 'platelets', 'fbs', 'ppbs', 'hba1c', 'rbs', 'bp_systolic', 'pulse', 'weight'];
      const indexA = priorityOrder.indexOf(a.key);
      const indexB = priorityOrder.indexOf(b.key);
      if (indexA !== -1 && indexB !== -1) return indexA - indexB;
      if (indexA !== -1) return -1;
      if (indexB !== -1) return 1;
      return a.displayName.localeCompare(b.displayName);
    });

  // Build category map
  const categoryMap: Record<string, CanonicalParameter[]> = {};
  for (const p of activeParams) {
    if (!categoryMap[p.category]) categoryMap[p.category] = [];
    categoryMap[p.category].push(p);
  }

  return {
    parameters: activeParams,
    categoryMap,
    anomalies,
    allDates: Array.from(dateSet),
  };
}
