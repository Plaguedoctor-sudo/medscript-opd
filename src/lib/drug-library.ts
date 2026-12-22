/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Unauthorized reproduction, reverse engineering, or redistribution is strictly prohibited.
 * See LICENSE at project root for full terms.
 */

export * from './formulary/types';
export * from './formulary/manufacturers';

import { DrugItem } from './formulary/types';
import { enrichDrugItem } from './formulary/manufacturers';
import { SPECIALTY_NEURO_PSYCH_DRUGS } from './formulary/specialty-neuro-psych';
import { SPECIALTY_OBGYN_PEDS_DRUGS } from './formulary/specialty-obgyn-peds';
import { SPECIALTY_CARDIO_ENDO_RENAL_DRUGS } from './formulary/specialty-cardio-endo-renal';
import { SPECIALTY_PULM_ORTHO_RHEUM_DRUGS } from './formulary/specialty-pulm-ortho-rheum';
import { SPECIALTY_ID_DERM_ENT_ONC_ICU_DRUGS } from './formulary/specialty-id-derm-ent-onc-icu';
import { SPECIALTY_DENTAL_EMERGENCY_EXTRA_DRUGS } from './formulary/specialty-dental-emergency-extra';

import { CORE_OPD_DRUGS } from './formulary/core-opd-drugs';
import { CORE_SURGICAL_DEVICES } from './formulary/core-surgical-devices';
import { CORE_EXTENDED_DRUGS } from './formulary/core-extended-drugs';

const CORE_DRUG_LIBRARY: DrugItem[] = [
  ...CORE_OPD_DRUGS,
  ...CORE_SURGICAL_DEVICES,
  ...CORE_EXTENDED_DRUGS,
];

export const DRUG_LIBRARY: DrugItem[] = [
  ...CORE_DRUG_LIBRARY,
  ...SPECIALTY_NEURO_PSYCH_DRUGS,
  ...SPECIALTY_OBGYN_PEDS_DRUGS,
  ...SPECIALTY_CARDIO_ENDO_RENAL_DRUGS,
  ...SPECIALTY_PULM_ORTHO_RHEUM_DRUGS,
  ...SPECIALTY_ID_DERM_ENT_ONC_ICU_DRUGS,
  ...SPECIALTY_DENTAL_EMERGENCY_EXTRA_DRUGS,
].map(enrichDrugItem);

export function searchDrugs(query: string, categoryFilter: string = "All"): DrugItem[] {
  const q = query.trim().toLowerCase();
  const catFilter = categoryFilter.toLowerCase();

  return DRUG_LIBRARY.filter((item) => {
    const matchesCategory =
      categoryFilter === "All" || item.category.toLowerCase() === catFilter;
    if (!matchesCategory) return false;

    if (!q) return true;

    const tokens = q.split(/\s+/).filter(Boolean);
    const nameLower = item.name.toLowerCase();
    const genericLower = item.genericName.toLowerCase();
    const brandLowers = item.brandNames.map((b) => b.toLowerCase());
    const itemCatLower = item.category.toLowerCase();
    const formLower = item.form.toLowerCase();
    const mfrLowers = (item.genericManufacturers ?? []).map((m) => m.toLowerCase());
    const genSkuLowers = (item.genericDrugNames ?? []).map((g) => g.toLowerCase());
    const brandMfrLowers = Object.values(item.brandManufacturers ?? {}).map((m) => m.toLowerCase());

    // Every search token must match across name, generic molecule, brands, manufacturers, generic SKUs, category, or form
    return tokens.every(
      (token) =>
        nameLower.includes(token) ||
        genericLower.includes(token) ||
        brandLowers.some((b) => b.includes(token)) ||
        mfrLowers.some((m) => m.includes(token)) ||
        genSkuLowers.some((g) => g.includes(token)) ||
        brandMfrLowers.some((m) => m.includes(token)) ||
        itemCatLower.includes(token) ||
        formLower.includes(token)
    );
  }).sort((a, b) => {
    if (!q) return 0;

    // 1. Exact match on generic molecule
    const aGenExact = a.genericName.toLowerCase() === q;
    const bGenExact = b.genericName.toLowerCase() === q;
    if (aGenExact && !bGenExact) return -1;
    if (!aGenExact && bGenExact) return 1;

    // 2. Exact match on a commercial brand
    const aBrandExact = a.brandNames.some((br) => br.toLowerCase() === q);
    const bBrandExact = b.brandNames.some((br) => br.toLowerCase() === q);
    if (aBrandExact && !bBrandExact) return -1;
    if (!aBrandExact && bBrandExact) return 1;

    // 3. Prefix match on generic name
    const aGenStarts = a.genericName.toLowerCase().startsWith(q);
    const bGenStarts = b.genericName.toLowerCase().startsWith(q);
    if (aGenStarts && !bGenStarts) return -1;
    if (!aGenStarts && bGenStarts) return 1;

    // 4. Prefix match on commercial brand
    const aBrandStarts = a.brandNames.some((br) => br.toLowerCase().startsWith(q));
    const bBrandStarts = b.brandNames.some((br) => br.toLowerCase().startsWith(q));
    if (aBrandStarts && !bBrandStarts) return -1;
    if (!aBrandStarts && bBrandStarts) return 1;

    // 5. Prefix match on drug name or generic manufactured product name
    const aNameStarts =
      a.name.toLowerCase().startsWith(q) ||
      (a.genericDrugNames ?? []).some((g) => g.toLowerCase().startsWith(q));
    const bNameStarts =
      b.name.toLowerCase().startsWith(q) ||
      (b.genericDrugNames ?? []).some((g) => g.toLowerCase().startsWith(q));
    if (aNameStarts && !bNameStarts) return -1;
    if (!aNameStarts && bNameStarts) return 1;

    return 0;
  });
}

/**
 * Searches drugs specifically by generic molecule or generic-manufacturer keyword and returns
 * the matched generic along with commercial brands, generic manufacturers, and generic drug names.
 */
export function searchBrandsByGeneric(genericQuery: string) {
  const q = genericQuery.trim().toLowerCase();
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);

  return DRUG_LIBRARY.filter((drug) => {
    const gen = drug.genericName.toLowerCase();
    const name = drug.name.toLowerCase();
    const genSkus = (drug.genericDrugNames ?? []).join(' ').toLowerCase();
    const mfrs = (drug.genericManufacturers ?? []).join(' ').toLowerCase();
    return tokens.every(
      (t) => gen.includes(t) || name.includes(t) || genSkus.includes(t) || mfrs.includes(t)
    );
  }).map((drug) => ({
    genericName: drug.genericName,
    brandNames: drug.brandNames,
    genericManufacturers: drug.genericManufacturers ?? [],
    genericDrugNames: drug.genericDrugNames ?? [],
    drug,
  }));
}

/**
 * Searches drugs by pharmaceutical or generic manufacturer name (e.g. "Cipla", "Jan Aushadhi", "Sun Pharma").
 */
export function searchDrugsByManufacturer(manufacturerQuery: string): DrugItem[] {
  const q = manufacturerQuery.trim().toLowerCase();
  if (!q) return [];
  return DRUG_LIBRARY.filter(
    (drug) =>
      (drug.genericManufacturers ?? []).some((m) => m.toLowerCase().includes(q)) ||
      (drug.genericDrugNames ?? []).some((g) => g.toLowerCase().includes(q)) ||
      Object.values(drug.brandManufacturers ?? {}).some((m) => m.toLowerCase().includes(q))
  );
}

/**
 * Builds a fast lookup map from UPPERCASE generic name to list of commercial brands.
 */
export function getGenericToBrandMap(): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const drug of DRUG_LIBRARY) {
    const gen = drug.genericName.trim().toUpperCase();
    if (!map[gen]) {
      map[gen] = [];
    }
    for (const b of drug.brandNames) {
      if (!map[gen].includes(b)) {
        map[gen].push(b);
      }
    }
  }
  return map;
}

/**
 * Builds a lookup map from UPPERCASE generic molecule to generic manufacturers and generic product SKUs.
 */
export function getGenericManufacturerMap(): Record<
  string,
  { manufacturers: string[]; genericDrugNames: string[]; brandManufacturers: Record<string, string> }
> {
  const map: Record<
    string,
    { manufacturers: string[]; genericDrugNames: string[]; brandManufacturers: Record<string, string> }
  > = {};
  for (const drug of DRUG_LIBRARY) {
    const gen = drug.genericName.trim().toUpperCase();
    if (!map[gen]) {
      map[gen] = { manufacturers: [], genericDrugNames: [], brandManufacturers: {} };
    }
    for (const m of drug.genericManufacturers ?? []) {
      if (!map[gen].manufacturers.includes(m)) {
        map[gen].manufacturers.push(m);
      }
    }
    for (const g of drug.genericDrugNames ?? []) {
      if (!map[gen].genericDrugNames.includes(g)) {
        map[gen].genericDrugNames.push(g);
      }
    }
    Object.assign(map[gen].brandManufacturers, drug.brandManufacturers ?? {});
  }
  return map;
}

/**
 * Builds a reverse lookup map from UPPERCASE brand name to generic molecule, manufacturer, and drug item.
 */
export function getBrandToGenericMap(): Record<
  string,
  { genericName: string; manufacturer?: string; drug: DrugItem }
> {
  const map: Record<string, { genericName: string; manufacturer?: string; drug: DrugItem }> = {};
  for (const drug of DRUG_LIBRARY) {
    for (const b of drug.brandNames) {
      map[b.toUpperCase()] = {
        genericName: drug.genericName.toUpperCase(),
        manufacturer: drug.brandManufacturers?.[b],
        drug,
      };
    }
  }
  return map;
}

