/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Master Disease Management Protocols Registry (518+ Clinical Protocols)
 * Combines USA Evidence-Based Guidelines, Comprehensive Indian Population Protocols, and Rare Diseases.
 */

export * from './protocols/types';
export { USA_GUIDELINE_PROTOCOLS } from './protocols/usa-guidelines-protocols';
export { INDIAN_COMMON_PROTOCOLS } from './protocols/indian-common-protocols';
export { RARE_DISEASE_PROTOCOLS } from './protocols/rare-diseases-protocols';

import {
  ClinicalDiseaseProtocol,
  EnrichedPrescriptionTemplate,
  ProtocolOrigin,
  toPrescriptionTemplate,
} from './protocols/types';
import { USA_GUIDELINE_PROTOCOLS } from './protocols/usa-guidelines-protocols';
import { INDIAN_COMMON_PROTOCOLS } from './protocols/indian-common-protocols';
import { RARE_DISEASE_PROTOCOLS } from './protocols/rare-diseases-protocols';
import { INDIA_INFECTIOUS_TROPICAL_PROTOCOLS } from './protocols/india-infectious-tropical';
import { INDIA_CARDIO_METABOLIC_RENAL_PROTOCOLS } from './protocols/india-cardio-metabolic-renal';
import { INDIA_RESP_GI_HEPATO_PROTOCOLS } from './protocols/india-resp-gi-hepato';
import { INDIA_NEURO_PSYCH_EYE_PROTOCOLS } from './protocols/india-neuro-psych-eye';
import { INDIA_OBGYN_PEDS_DERM_PROTOCOLS } from './protocols/india-obgyn-peds-derm';
import { INDIA_ORTHO_SURG_DENTAL_EMERG_PROTOCOLS } from './protocols/india-ortho-surg-dental-emerg';
import { INDIA_HEMATOLOGY_ONC_RARE_EXTRA_PROTOCOLS } from './protocols/india-hematology-onc-rare-extra';
import { INDIA_CLINICAL_SPECTRUM_PRIMARY_PROTOCOLS } from './protocols/india-clinical-spectrum-primary';
import { INDIA_CLINICAL_SPECTRUM_INTERNAL_PROTOCOLS } from './protocols/india-clinical-spectrum-internal';
import { INDIA_CLINICAL_SPECTRUM_SPECIALTIES_PROTOCOLS } from './protocols/india-clinical-spectrum-specialties';
import { INDIA_CLINICAL_SPECTRUM_RARE_TROPICAL_PROTOCOLS } from './protocols/india-clinical-spectrum-rare-tropical';
import { INDIA_PRIMARY_OPD_EXPANSION_A } from './protocols/india-primary-opd-expansion-a';
import { INDIA_PRIMARY_OPD_EXPANSION_B } from './protocols/india-primary-opd-expansion-b';

export const CLINICAL_DISEASE_PROTOCOLS: ClinicalDiseaseProtocol[] = [
  ...USA_GUIDELINE_PROTOCOLS,
  ...INDIAN_COMMON_PROTOCOLS,
  ...RARE_DISEASE_PROTOCOLS,
  ...INDIA_INFECTIOUS_TROPICAL_PROTOCOLS,
  ...INDIA_CARDIO_METABOLIC_RENAL_PROTOCOLS,
  ...INDIA_RESP_GI_HEPATO_PROTOCOLS,
  ...INDIA_NEURO_PSYCH_EYE_PROTOCOLS,
  ...INDIA_OBGYN_PEDS_DERM_PROTOCOLS,
  ...INDIA_ORTHO_SURG_DENTAL_EMERG_PROTOCOLS,
  ...INDIA_HEMATOLOGY_ONC_RARE_EXTRA_PROTOCOLS,
  ...INDIA_CLINICAL_SPECTRUM_PRIMARY_PROTOCOLS,
  ...INDIA_CLINICAL_SPECTRUM_INTERNAL_PROTOCOLS,
  ...INDIA_CLINICAL_SPECTRUM_SPECIALTIES_PROTOCOLS,
  ...INDIA_CLINICAL_SPECTRUM_RARE_TROPICAL_PROTOCOLS,
  ...INDIA_PRIMARY_OPD_EXPANSION_A,
  ...INDIA_PRIMARY_OPD_EXPANSION_B,
];

export const BUILT_IN_PRESCRIPTION_TEMPLATES: EnrichedPrescriptionTemplate[] =
  CLINICAL_DISEASE_PROTOCOLS.map((p, idx) => toPrescriptionTemplate(p, idx));

/**
 * Filters built-in or combined clinical disease protocols by text query, origin group, and specialty.
 */
export function filterDiseaseProtocols(
  protocols: EnrichedPrescriptionTemplate[],
  query: string,
  originFilter: 'ALL' | ProtocolOrigin | 'CUSTOM' = 'ALL',
  specialtyFilter: string = 'All'
): EnrichedPrescriptionTemplate[] {
  const q = query.trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  const specLower = specialtyFilter.toLowerCase();

  return protocols.filter((item) => {
    if (originFilter === 'CUSTOM') {
      if (item.isBuiltIn) return false;
    } else if (originFilter !== 'ALL') {
      if (item.origin !== originFilter) return false;
    }

    if (specialtyFilter !== 'All') {
      const cat = (item.category || '').toLowerCase();
      if (cat !== specLower && !cat.includes(specLower) && !specLower.includes(cat)) {
        return false;
      }
    }

    if (tokens.length === 0) return true;

    const haystack = [
      item.name,
      item.category,
      item.description || '',
      item.diagnosis || '',
      item.chiefComplaints || '',
      item.guidelineRef || '',
      item.icd10 || '',
      item.medications || '',
      item.advice || '',
      item.labTests || '',
      item.redFlagWarning || '',
    ]
      .join(' ')
      .toLowerCase();

    return tokens.every((t) => haystack.includes(t));
  });
}
