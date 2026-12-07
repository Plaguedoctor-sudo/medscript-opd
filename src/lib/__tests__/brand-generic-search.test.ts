import { describe, it, expect } from 'vitest';
import {
  DRUG_LIBRARY,
  DRUG_CATEGORIES,
  PHARMACEUTICAL_MANUFACTURERS,
  searchDrugs,
  searchBrandsByGeneric,
  searchDrugsByManufacturer,
  getGenericToBrandMap,
  getGenericManufacturerMap,
  getBrandToGenericMap,
} from '../drug-library';

describe('Comprehensive Drug, IV Fluid, & Surgical Formulary with Bidirectional Search', () => {
  it('contains comprehensive coverage across all medical specialties and unique IDs', () => {
    expect(DRUG_LIBRARY.length).toBeGreaterThanOrEqual(350);
    expect(PHARMACEUTICAL_MANUFACTURERS.length).toBeGreaterThanOrEqual(30);

    // Every single ID must be unique
    const ids = DRUG_LIBRARY.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);

    // Every non-"All" category in DRUG_CATEGORIES should be represented cleanly
    const categoriesInUse = new Set(DRUG_LIBRARY.map((d) => d.category));
    for (const cat of DRUG_CATEGORIES) {
      if (cat === 'All') continue;
      expect(categoriesInUse.has(cat)).toBe(true);
    }

    // Every item must carry generic molecule, brand names, generic manufacturers, and generic SKUs
    for (const item of DRUG_LIBRARY) {
      expect(item.genericName.trim().length).toBeGreaterThan(0);
      expect(item.brandNames.length).toBeGreaterThan(0);
      expect(item.genericManufacturers?.length ?? 0).toBeGreaterThan(0);
      expect(item.genericDrugNames?.length ?? 0).toBeGreaterThan(0);
    }
  });

  describe('Bidirectional Search: Generic Query Surfaces Associated Commercial Brands', () => {
    it('surfaces commercial brand names when querying oral & injectable generic molecules', () => {
      // Query "paracetamol"
      const pcmResults = searchDrugs('paracetamol');
      expect(pcmResults.length).toBeGreaterThan(0);
      const allPcmBrands = pcmResults.flatMap((r) => r.brandNames);
      expect(allPcmBrands).toContain('Dolo 650');
      expect(allPcmBrands).toContain('Calpol 650');

      // Query "ceftriaxone"
      const ceftResults = searchDrugs('ceftriaxone');
      expect(ceftResults.length).toBeGreaterThan(0);
      const ceftBrands = ceftResults.flatMap((r) => r.brandNames);
      expect(ceftBrands).toContain('Monocef 1g');

      // Query "amoxicillin"
      const amoxResults = searchDrugs('amoxicillin');
      expect(amoxResults.length).toBeGreaterThan(0);
      const amoxBrands = amoxResults.flatMap((r) => r.brandNames);
      expect(amoxBrands).toContain('Augmentin 625 Duo');

      // Query "pantoprazole"
      const pantoResults = searchDrugs('pantoprazole');
      expect(pantoResults.length).toBeGreaterThan(0);
      const pantoBrands = pantoResults.flatMap((r) => r.brandNames);
      expect(pantoBrands.some((b) => b.includes('Pan') || b.includes('Pantocid'))).toBe(true);
    });

    it('surfaces commercial brands when querying IV Infusions & Fluids', () => {
      // Query "normal saline" / "sodium chloride"
      const nsResults = searchDrugs('normal saline');
      expect(nsResults.length).toBeGreaterThan(0);
      const nsBrands = nsResults.flatMap((r) => r.brandNames);
      expect(nsBrands.some((b) => b.includes('NS'))).toBe(true);

      // Query "ringer lactate"
      const rlResults = searchDrugs('ringer lactate');
      expect(rlResults.length).toBeGreaterThan(0);
      const rlBrands = rlResults.flatMap((r) => r.brandNames);
      expect(rlBrands.some((b) => b.includes('RL'))).toBe(true);

      // Query "mannitol"
      const manResults = searchDrugs('mannitol');
      expect(manResults.length).toBeGreaterThan(0);
      const manBrands = manResults.flatMap((r) => r.brandNames);
      expect(manBrands.some((b) => b.includes('Manogyl') || b.includes('Mannitol'))).toBe(true);

      // Query "metronidazole"
      const metroResults = searchDrugs('metronidazole');
      expect(metroResults.length).toBeGreaterThan(0);
      const metroBrands = metroResults.flatMap((r) => r.brandNames);
      expect(metroBrands.some((b) => b.includes('Metrogyl'))).toBe(true);
    });

    it('surfaces instruments & brands when querying surgical instruments and blades', () => {
      // Query "scalpel" or "blade"
      const bladeResults = searchDrugs('blade 11');
      expect(bladeResults.length).toBeGreaterThan(0);
      expect(bladeResults[0].brandNames.some((b) => b.includes('Blade #11'))).toBe(true);

      // Query "mayo scissors"
      const scissorResults = searchDrugs('mayo scissors');
      expect(scissorResults.length).toBeGreaterThan(0);
      expect(scissorResults[0].category).toBe('Surgical Instruments & Sets');

      // Query "mosquito"
      const mosquitoResults = searchDrugs('mosquito');
      expect(mosquitoResults.length).toBeGreaterThan(0);
      expect(mosquitoResults[0].genericName).toContain('MOSQUITO');

      // Query "needle holder"
      const needleHolderResults = searchDrugs('needle holder');
      expect(needleHolderResults.length).toBeGreaterThan(0);
      expect(needleHolderResults.some((d) => d.name.includes('Mayo-Hegar'))).toBe(true);

      // Query "retractor"
      const retractorResults = searchDrugs('retractor');
      expect(retractorResults.length).toBeGreaterThan(0);
      expect(retractorResults.some((d) => d.name.includes('Langenbeck') || d.name.includes('Balfour'))).toBe(true);
    });

    it('surfaces sutures and needles when querying suture generic types', () => {
      // Query "vicryl" or "polyglactin"
      const vicrylResults = searchDrugs('polyglactin');
      expect(vicrylResults.length).toBeGreaterThan(0);
      expect(vicrylResults.some((d) => d.brandNames.some((b) => b.includes('Vicryl')))).toBe(true);

      // Query "nylon" or "polyamide"
      const ethilonResults = searchDrugs('polyamide');
      expect(ethilonResults.length).toBeGreaterThan(0);
      expect(ethilonResults.some((d) => d.brandNames.some((b) => b.includes('Ethilon')))).toBe(true);

      // Query "polypropylene" or "prolene"
      const proleneResults = searchDrugs('polypropylene');
      expect(proleneResults.length).toBeGreaterThan(0);
      expect(proleneResults.some((d) => d.brandNames.some((b) => b.includes('Prolene')))).toBe(true);
    });

    it('surfaces catheters and tubes when querying catheter generic descriptions', () => {
      // Query "foley"
      const foleyResults = searchDrugs('foley');
      expect(foleyResults.length).toBeGreaterThan(0);
      const foleyBrands = foleyResults.flatMap((r) => r.brandNames);
      expect(foleyBrands.some((b) => b.includes('Rusch') || b.includes('Romsons'))).toBe(true);

      // Query "endotracheal"
      const ettResults = searchDrugs('endotracheal');
      expect(ettResults.length).toBeGreaterThan(0);
      expect(ettResults.some((d) => d.brandNames.some((b) => b.includes('Portex')))).toBe(true);

      // Query "cannula"
      const cannulaResults = searchDrugs('cannula');
      expect(cannulaResults.length).toBeGreaterThan(0);
      expect(cannulaResults.some((d) => d.brandNames.some((b) => b.includes('Venflon')))).toBe(true);
    });
  });

  describe('Multi-Token Fuzzy Search', () => {
    it('matches when tokens appear in different fields (e.g. form + generic + size)', () => {
      const r1 = searchDrugs('foley 16');
      expect(r1.length).toBeGreaterThan(0);
      expect(r1[0].name.toLowerCase()).toContain('16');

      const r2 = searchDrugs('ns 500');
      expect(r2.length).toBeGreaterThan(0);
      expect(r2.some((d) => d.brandNames.includes('NS 500ml'))).toBe(true);

      const r3 = searchDrugs('vicryl 3-0');
      expect(r3.length).toBeGreaterThan(0);
      expect(r3.some((d) => d.brandNames.some((b) => b.includes('Vicryl 3-0')))).toBe(true);

      const r4 = searchDrugs('blade 11');
      expect(r4.length).toBeGreaterThan(0);
      expect(r4.some((d) => d.brandNames.some((b) => b.includes('Blade #11')))).toBe(true);
    });
  });

  describe('Helper Functions: searchBrandsByGeneric, getGenericToBrandMap, getBrandToGenericMap', () => {
    it('searchBrandsByGeneric returns structured generic-brand pairs', () => {
      const matches = searchBrandsByGeneric('paracetamol');
      expect(matches.length).toBeGreaterThan(0);
      expect(matches[0].genericName).toContain('PARACETAMOL');
      expect(matches[0].brandNames.length).toBeGreaterThan(0);
    });

    it('getGenericToBrandMap provides lookup from uppercase generic to brand list', () => {
      const map = getGenericToBrandMap();
      expect(map['PARACETAMOL']).toBeDefined();
      expect(map['PARACETAMOL']).toContain('Dolo 650');
      expect(map['PARACETAMOL']).toContain('Calpol 650');

      // Check an antibiotic
      const amoxKey = Object.keys(map).find((k) => k.includes('AMOXICILLIN'));
      expect(amoxKey).toBeDefined();
      expect(map[amoxKey!]).toContain('Augmentin 625 Duo');

      // Check an IV fluid
      const nsKey = Object.keys(map).find(
        (k) => k.includes('SODIUM CHLORIDE') && !k.includes('LACTATE')
      );
      expect(nsKey).toBeDefined();
      expect(map[nsKey!].some((b) => b.includes('NS'))).toBe(true);
    });

    it('getBrandToGenericMap provides reverse lookup from brand to generic molecule', () => {
      const reverseMap = getBrandToGenericMap();
      expect(reverseMap['DOLO 650']).toBeDefined();
      expect(reverseMap['DOLO 650'].genericName).toContain('PARACETAMOL');

      expect(reverseMap['AUGMENTIN 625 DUO']).toBeDefined();
      expect(reverseMap['AUGMENTIN 625 DUO'].genericName).toContain('AMOXICILLIN');

      expect(reverseMap['MONOCEF 1G']).toBeDefined();
      expect(reverseMap['MONOCEF 1G'].genericName).toContain('CEFTRIAXONE');
      expect(reverseMap['DOLO 650'].manufacturer).toBe('Micro Labs');
      expect(reverseMap['AUGMENTIN 625 DUO'].manufacturer).toBe('GSK');
    });

    it('surfaces drugs across all medical specialties and generic manufacturers', () => {
      // Psychiatry & Neurology
      const esc = searchDrugs('escitalopram');
      expect(esc.some((d) => d.brandNames.includes('Nexito 10'))).toBe(true);
      expect(searchDrugs('levera').some((d) => d.genericName === 'LEVETIRACETAM')).toBe(true);

      // OB/GYN & Pediatrics
      expect(searchDrugs('duphaston').some((d) => d.genericName === 'DYDROGESTERONE')).toBe(true);
      expect(searchDrugs('pediatrics').length).toBeGreaterThan(5);

      // Endocrinology, Urology, Rheumatology, Oncology, Critical Care & Vaccines
      expect(searchDrugs('thyronorm').some((d) => d.genericName === 'LEVOTHYROXINE SODIUM')).toBe(true);
      expect(searchDrugs('urimax').some((d) => d.genericName.includes('TAMSULOSIN'))).toBe(true);
      expect(searchDrugs('folitrax').some((d) => d.genericName.includes('METHOTREXATE'))).toBe(true);
      expect(searchDrugs('diprivan').some((d) => d.genericName.includes('PROPOFOL'))).toBe(true);
      expect(searchDrugs('rabipur').some((d) => d.category === 'Vaccines & Biologicals')).toBe(true);

      // Generic manufacturers & generic manufactured SKUs
      const ciplaDrugs = searchDrugsByManufacturer('Cipla');
      expect(ciplaDrugs.length).toBeGreaterThan(20);
      const janAushadhiDrugs = searchDrugs('Jan Aushadhi');
      expect(janAushadhiDrugs.length).toBeGreaterThan(50);

      const mfrMap = getGenericManufacturerMap();
      expect(mfrMap['PARACETAMOL']).toBeDefined();
      expect(mfrMap['PARACETAMOL'].manufacturers).toContain('Micro Labs');
      expect(mfrMap['PARACETAMOL'].genericDrugNames.length).toBeGreaterThan(0);
    });
  });
});
