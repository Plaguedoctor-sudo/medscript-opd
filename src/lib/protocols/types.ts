/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Evidence-Based Clinical Disease Management Protocol Types & Builders.
 */

import { Medication, PrescriptionTemplate } from '@/types';

export type ProtocolOrigin = 'USA_GUIDELINE' | 'INDIA_COMMON' | 'RARE_DISEASE';

export interface ClinicalDiseaseProtocol {
  code: string;
  name: string;
  origin: ProtocolOrigin;
  category: string;
  icd10: string;
  guidelineRef: string;
  description: string;
  chiefComplaints: string;
  diagnosis: string;
  medications: Medication[];
  advice: string;
  labTests: string;
  redFlagWarning?: string;
}

export interface EnrichedPrescriptionTemplate extends PrescriptionTemplate {
  origin?: ProtocolOrigin;
  icd10?: string;
  guidelineRef?: string;
  redFlagWarning?: string;
  isBuiltIn?: boolean;
  protocolCode?: string;
}

export const PROTOCOL_ORIGIN_LABELS: Record<'ALL' | ProtocolOrigin | 'CUSTOM', string> = {
  ALL: 'All Protocols',
  USA_GUIDELINE: 'USA Guidelines',
  INDIA_COMMON: 'India Common',
  RARE_DISEASE: 'Rare Diseases',
  CUSTOM: 'Saved Custom',
};

export const PROTOCOL_SPECIALTIES = [
  'All',
  'General Medicine',
  'Cardiology',
  'Endocrinology & Diabetes',
  'Pulmonology & Respiratory',
  'Gastroenterology & Hepatology',
  'Infectious & Tropical Medicine',
  'Neurology & Psychiatry',
  'Nephrology & Urology',
  'Orthopedics & Rheumatology',
  'Obstetrics & Gynecology',
  'Pediatrics',
  'Dermatology',
  'Ophthalmology & ENT',
  'Dental & Oral Medicine',
  'Surgery & Wound Care',
  'Hematology & Oncology',
  'Emergency & Toxicology',
  'Rare & Orphan Diseases',
] as const;

export type ProtocolSpecialty = (typeof PROTOCOL_SPECIALTIES)[number];

/**
 * Concise medication builder helper for protocol definitions.
 */
export function rx(
  prefix: string,
  name: string,
  genericName: string,
  strength: string,
  dosage: string,
  timing: string,
  duration: string,
  instruction: string
): Medication {
  return {
    prefix,
    name,
    genericName: genericName.toUpperCase(),
    strength,
    dosage,
    timing,
    duration,
    instruction,
  };
}

/**
 * Compact protocol entry builder expanding into a full ClinicalDiseaseProtocol.
 */
export function proto(
  code: string,
  name: string,
  origin: ProtocolOrigin,
  category: Exclude<ProtocolSpecialty, 'All'>,
  icd10: string,
  guidelineRef: string,
  description: string,
  chiefComplaints: string,
  medications: Medication[],
  advice: string,
  labTests: string,
  redFlagWarning?: string
): ClinicalDiseaseProtocol {
  return {
    code,
    name,
    origin,
    category,
    icd10,
    guidelineRef,
    description,
    chiefComplaints,
    diagnosis: `${name} (${icd10})`,
    medications,
    advice,
    labTests,
    redFlagWarning,
  };
}

/**
 * Converts a structured ClinicalDiseaseProtocol into a PrescriptionTemplate compatible with onApplyTemplate.
 */
export function toPrescriptionTemplate(
  protocol: ClinicalDiseaseProtocol,
  index: number
): EnrichedPrescriptionTemplate {
  return {
    id: -(index + 1),
    name: protocol.name,
    category: protocol.category,
    description: protocol.description,
    chiefComplaints: protocol.chiefComplaints,
    diagnosis: protocol.diagnosis,
    medications: JSON.stringify(protocol.medications),
    advice: protocol.advice,
    labTests: protocol.labTests,
    createdBy: protocol.guidelineRef,
    createdAt: null,
    origin: protocol.origin,
    icd10: protocol.icd10,
    guidelineRef: protocol.guidelineRef,
    redFlagWarning: protocol.redFlagWarning,
    isBuiltIn: true,
    protocolCode: protocol.code,
  };
}
