import { describe, expect, it } from 'vitest';
import {
  CLINICAL_DISEASE_PROTOCOLS,
  BUILT_IN_PRESCRIPTION_TEMPLATES,
  USA_GUIDELINE_PROTOCOLS,
  INDIAN_COMMON_PROTOCOLS,
  RARE_DISEASE_PROTOCOLS,
  filterDiseaseProtocols,
} from '../clinical-protocols';
import { PROTOCOL_SPECIALTIES } from '../protocols/types';

describe('Clinical Disease Management Protocols Registry', () => {
  it('contains at least 500 unique disease protocols spanning USA guidelines, Indian common, and rare diseases', () => {
    expect(CLINICAL_DISEASE_PROTOCOLS.length).toBeGreaterThanOrEqual(500);
    expect(BUILT_IN_PRESCRIPTION_TEMPLATES.length).toBe(CLINICAL_DISEASE_PROTOCOLS.length);

    const usaOnly = CLINICAL_DISEASE_PROTOCOLS.filter((p) => p.origin === 'USA_GUIDELINE');
    const indOnly = CLINICAL_DISEASE_PROTOCOLS.filter((p) => p.origin === 'INDIA_COMMON');
    const rareOnly = CLINICAL_DISEASE_PROTOCOLS.filter((p) => p.origin === 'RARE_DISEASE');

    expect(usaOnly.length).toBeGreaterThanOrEqual(80);
    expect(indOnly.length).toBeGreaterThanOrEqual(350);
    expect(rareOnly.length).toBeGreaterThanOrEqual(70);
    expect(usaOnly.length + indOnly.length + rareOnly.length).toBe(CLINICAL_DISEASE_PROTOCOLS.length);

    // Core origin packs remain present in combined registry
    expect(USA_GUIDELINE_PROTOCOLS.length).toBeGreaterThan(20);
    expect(INDIAN_COMMON_PROTOCOLS.length).toBeGreaterThan(15);
    expect(RARE_DISEASE_PROTOCOLS.length).toBeGreaterThan(10);

    // Zero duplicate protocol codes or names
    const codes = CLINICAL_DISEASE_PROTOCOLS.map((p) => p.code);
    expect(new Set(codes).size).toBe(CLINICAL_DISEASE_PROTOCOLS.length);

    const names = CLINICAL_DISEASE_PROTOCOLS.map((p) => p.name.trim().toLowerCase());
    expect(new Set(names).size).toBe(CLINICAL_DISEASE_PROTOCOLS.length);
  });

  it('validates specialty categories, ICD-10 codes, guidelines, medications, advice, and labs on every protocol', () => {
    const validCategories = new Set<string>(PROTOCOL_SPECIALTIES.filter((s) => s !== 'All'));

    for (const protocol of CLINICAL_DISEASE_PROTOCOLS) {
      expect(validCategories.has(protocol.category), `Invalid category "${protocol.category}" on ${protocol.code}`).toBe(true);
      expect(protocol.icd10.trim().length, `Missing ICD-10 on ${protocol.code}`).toBeGreaterThan(0);
      expect(protocol.guidelineRef.trim().length, `Missing guidelineRef on ${protocol.code}`).toBeGreaterThan(0);
      expect(protocol.description.trim().length, `Missing description on ${protocol.code}`).toBeGreaterThan(0);
      expect(protocol.advice.trim().length, `Missing advice on ${protocol.code}`).toBeGreaterThan(0);
      expect(protocol.labTests.trim().length, `Missing labTests on ${protocol.code}`).toBeGreaterThan(0);
      expect(protocol.medications.length, `No medications on ${protocol.code}`).toBeGreaterThan(0);

      for (const med of protocol.medications) {
        expect(med.name.trim().length, `Missing med name in ${protocol.code}`).toBeGreaterThan(0);
        expect(med.dosage.trim().length, `Missing med dosage in ${protocol.code}`).toBeGreaterThan(0);
        expect(med.duration.trim().length, `Missing med duration in ${protocol.code}`).toBeGreaterThan(0);
      }
    }

    // All converted built-in templates parse cleanly
    for (const tmpl of BUILT_IN_PRESCRIPTION_TEMPLATES) {
      expect(tmpl.isBuiltIn).toBe(true);
      const parsed = JSON.parse(tmpl.medications);
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed.length).toBeGreaterThan(0);
    }
  });

  it('includes key India endemic, USA guideline, and Rare/Orphan disease protocols', () => {
    const names = CLINICAL_DISEASE_PROTOCOLS.map((p) => p.name);
    expect(names.some((n) => /Dengue/i.test(n))).toBe(true);
    expect(names.some((n) => /Tuberculosis|Pulmonary TB/i.test(n))).toBe(true);
    expect(names.some((n) => /Kala-Azar|Leishmaniasis/i.test(n))).toBe(true);
    expect(names.some((n) => /Sickle Cell/i.test(n))).toBe(true);
    expect(names.some((n) => /Wilson/i.test(n))).toBe(true);
    expect(names.some((n) => /Gaucher/i.test(n))).toBe(true);
    expect(names.some((n) => /Type 2 Diabetes/i.test(n))).toBe(true);
  });

  it('filters protocols accurately by search query, origin, drug name, ICD-10, and specialty', () => {
    const usaOnly = filterDiseaseProtocols(BUILT_IN_PRESCRIPTION_TEMPLATES, '', 'USA_GUIDELINE', 'All');
    expect(usaOnly.length).toBeGreaterThanOrEqual(80);
    expect(usaOnly.every((t) => t.origin === 'USA_GUIDELINE')).toBe(true);

    const indiaOnly = filterDiseaseProtocols(BUILT_IN_PRESCRIPTION_TEMPLATES, '', 'INDIA_COMMON', 'All');
    expect(indiaOnly.length).toBeGreaterThanOrEqual(350);
    expect(indiaOnly.every((t) => t.origin === 'INDIA_COMMON')).toBe(true);

    const rareOnly = filterDiseaseProtocols(BUILT_IN_PRESCRIPTION_TEMPLATES, '', 'RARE_DISEASE', 'All');
    expect(rareOnly.length).toBeGreaterThanOrEqual(70);
    expect(rareOnly.every((t) => t.origin === 'RARE_DISEASE')).toBe(true);

    // Search by ICD-10 code
    const dengueSearch = filterDiseaseProtocols(BUILT_IN_PRESCRIPTION_TEMPLATES, 'A90', 'ALL', 'All');
    expect(dengueSearch.length).toBeGreaterThan(0);
    expect(dengueSearch.some((t) => /Dengue/i.test(t.name))).toBe(true);

    // Search by molecule / generic drug name
    const metforminSearch = filterDiseaseProtocols(BUILT_IN_PRESCRIPTION_TEMPLATES, 'Metformin', 'ALL', 'All');
    expect(metforminSearch.length).toBeGreaterThan(0);

    // Filter by specialty
    const cardioOnly = filterDiseaseProtocols(BUILT_IN_PRESCRIPTION_TEMPLATES, '', 'ALL', 'Cardiology');
    expect(cardioOnly.length).toBeGreaterThan(10);
    expect(cardioOnly.every((t) => t.category === 'Cardiology')).toBe(true);
  });
});
