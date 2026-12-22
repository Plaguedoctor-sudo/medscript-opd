/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Pharmacy Brand-to-Generic and Generic-to-Brand Interchangeability Engine.
 */

import { sqlite } from '@/db';
import { DRUG_LIBRARY, DrugItem } from '@/lib/drug-library';

export interface InStockBatch {
  id: number;
  medicineName: string;
  brandName: string | null;
  genericName: string | null;
  category: string;
  batchNo: string;
  expiryDate: string;
  quantityInStock: number;
  minThreshold: number;
  purchaseCost: number;
  mrp: number;
  sellingPrice: number;
  rackLocation: string | null;
  barcode: string | null;
  scheduleType: string | null;
  isExpired: boolean;
  isNearExpiry: boolean; // within 90 days
  isLowStock: boolean;
}

export interface BrandSearchResult {
  searchedBrand: string;
  genericMolecule: string;
  category: string;
  dosageForm: string;
  strength: string;
  brandManufacturer?: string;
  genericManufacturers?: string[];
  genericDrugNames?: string[];
  brandManufacturers?: Record<string, string>;
  exactBrandStock: InStockBatch[];
  totalExactBrandStock: number;
  genericEquivalentsStock: InStockBatch[];
  totalGenericStock: number;
  alternativeBrandStock: InStockBatch[];
  totalAlternativeBrandStock: number;
  allSubstitutes: InStockBatch[];
  costSavingsHint?: string;
}

export interface GenericSearchResult {
  genericMolecule: string;
  category: string;
  dosageForm: string;
  strength: string;
  knownBrands: string[];
  genericManufacturers?: string[];
  genericDrugNames?: string[];
  brandManufacturers?: Record<string, string>;
  inStockBrands: {
    brandName: string;
    totalStock: number;
    batches: InStockBatch[];
    minSellingPrice: number;
    maxSellingPrice: number;
  }[];
  inStockGenerics: InStockBatch[];
  totalStockAvailable: number;
}

interface PharmacyInventoryRow {
  id: number;
  medicine_name: string;
  brand_name?: string | null;
  generic_name?: string | null;
  category: string;
  batch_no: string;
  expiry_date?: string | null;
  quantity_in_stock?: number | null;
  min_threshold?: number | null;
  purchase_cost?: number | null;
  mrp?: number | null;
  selling_price?: number | null;
  rack_location?: string | null;
  barcode?: string | null;
  schedule_type?: string | null;
}

function rowToBatch(r: PharmacyInventoryRow): InStockBatch {
  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const ninetyDaysLater = new Date(now.getTime() + 90 * 86400 * 1000).toISOString().split('T')[0];

  const exp = r.expiry_date || '';
  const isExpired = exp < todayStr;
  const isNearExpiry = !isExpired && exp <= ninetyDaysLater;
  const isLowStock = (r.quantity_in_stock || 0) <= (r.min_threshold || 20);

  return {
    id: r.id,
    medicineName: r.medicine_name,
    brandName: r.brand_name || null,
    genericName: r.generic_name || r.medicine_name || null,
    category: r.category || 'Tablet',
    batchNo: r.batch_no,
    expiryDate: exp,
    quantityInStock: r.quantity_in_stock || 0,
    minThreshold: r.min_threshold || 20,
    purchaseCost: r.purchase_cost || 0,
    mrp: r.mrp || 0,
    sellingPrice: r.selling_price || 0,
    rackLocation: r.rack_location || null,
    barcode: r.barcode || null,
    scheduleType: r.schedule_type || 'OTC',
    isExpired,
    isNearExpiry,
    isLowStock,
  };
}

/**
 * Normalizes drug text for fuzzy matching.
 */
function normalizeName(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Given a Brand query (e.g. "Dolo", "Augmentin", "Pan 40"), finds:
 * 1. The generic molecule from knowledge base or inventory.
 * 2. In-stock batches of the exact searched brand.
 * 3. In-stock batches of generic formulations.
 * 4. In-stock alternative brands that share the same generic composition.
 */
export function searchBrandWithGenericInterchangeability(query: string): BrandSearchResult[] {
  const clean = query.trim();
  if (!clean) return [];
  const normQuery = normalizeName(clean);

  // 1. Find matching brands, generic SKUs, or manufacturers in DRUG_LIBRARY
  const matchedDrugs: { drug: DrugItem; matchedBrand: string }[] = [];
  for (const item of DRUG_LIBRARY) {
    const matchedBrand =
      item.brandNames.find(
        (b) => normalizeName(b).includes(normQuery) || normQuery.includes(normalizeName(b))
      ) ||
      (item.genericDrugNames ?? []).find(
        (g) => normalizeName(g).includes(normQuery) || normQuery.includes(normalizeName(g))
      );

    if (matchedBrand) {
      matchedDrugs.push({ drug: item, matchedBrand });
    }
  }

  // Also query pharmacy_inventory for any custom brands not in DRUG_LIBRARY
  const customInventoryBrands = sqlite
    .prepare(`
      SELECT DISTINCT brand_name, medicine_name, generic_name, category
      FROM pharmacy_inventory
      WHERE brand_name IS NOT NULL AND length(brand_name) > 0
        AND (lower(brand_name) LIKE ? OR lower(medicine_name) LIKE ?)
      LIMIT 20
    `)
    .all(`%${clean.toLowerCase()}%`, `%${clean.toLowerCase()}%`) as {
      brand_name: string;
      medicine_name: string;
      generic_name: string | null;
      category: string;
    }[];

  // Map to results
  const results: BrandSearchResult[] = [];
  const seenGenerics = new Set<string>();

  // Process formulary matches
  for (const { drug, matchedBrand } of matchedDrugs) {
    const genericKey = normalizeName(drug.genericName || drug.name);
    if (seenGenerics.has(genericKey)) continue;
    seenGenerics.add(genericKey);

    // Fetch all stock in inventory where medicine_name OR generic_name matches the generic,
    // OR brand_name matches any known brand
    const brandPlaceholders = drug.brandNames.map(() => '?').join(',');
    const genericPattern = `%${drug.genericName.toLowerCase()}%`;
    const namePattern = `%${drug.name.toLowerCase()}%`;

    const inventoryRows = sqlite
      .prepare(`
        SELECT * FROM pharmacy_inventory
        WHERE lower(generic_name) LIKE ?
           OR lower(medicine_name) LIKE ?
           OR lower(brand_name) IN (${brandPlaceholders.length ? brandPlaceholders : "''"})
        ORDER BY expiry_date ASC
      `)
      .all(
        genericPattern,
        namePattern,
        ...drug.brandNames.map((b) => b.toLowerCase())
      ) as PharmacyInventoryRow[];

    const allBatches = inventoryRows.map(rowToBatch);

    const exactBrandStock = allBatches.filter(
      (b) => b.brandName && normalizeName(b.brandName).includes(normQuery)
    );
    const genericEquivalentsStock = allBatches.filter(
      (b) => !b.brandName || normalizeName(b.medicineName).includes(normalizeName(drug.genericName))
    );
    const alternativeBrandStock = allBatches.filter(
      (b) =>
        b.brandName &&
        !normalizeName(b.brandName).includes(normQuery) &&
        (normalizeName(b.genericName || '').includes(normalizeName(drug.genericName)) ||
          normalizeName(b.medicineName).includes(normalizeName(drug.genericName)))
    );

    const totalExact = exactBrandStock.reduce((acc, cur) => acc + cur.quantityInStock, 0);
    const totalGen = genericEquivalentsStock.reduce((acc, cur) => acc + cur.quantityInStock, 0);
    const totalAlt = alternativeBrandStock.reduce((acc, cur) => acc + cur.quantityInStock, 0);

    // Cost difference hint
    let costSavingsHint: string | undefined;
    if (exactBrandStock.length > 0 && (genericEquivalentsStock.length > 0 || alternativeBrandStock.length > 0)) {
      const brandMaxPrice = Math.max(...exactBrandStock.map((b) => b.sellingPrice || b.mrp));
      const genericMinPrice = Math.min(
        ...[...genericEquivalentsStock, ...alternativeBrandStock].map((b) => b.sellingPrice || b.mrp)
      );
      if (brandMaxPrice > genericMinPrice && genericMinPrice > 0) {
        const savingsPercent = Math.round(((brandMaxPrice - genericMinPrice) / brandMaxPrice) * 100);
        if (savingsPercent > 5) {
          costSavingsHint = `Generic/substitute saves up to ${savingsPercent}% (₹${genericMinPrice.toFixed(2)} vs ₹${brandMaxPrice.toFixed(2)})`;
        }
      }
    }

    results.push({
      searchedBrand: matchedBrand,
      genericMolecule: drug.genericName || drug.name,
      category: drug.category,
      dosageForm: drug.form,
      strength: drug.defaultStrength,
      brandManufacturer: drug.brandManufacturers?.[matchedBrand],
      genericManufacturers: drug.genericManufacturers ?? [],
      genericDrugNames: drug.genericDrugNames ?? [],
      brandManufacturers: drug.brandManufacturers ?? {},
      exactBrandStock,
      totalExactBrandStock: totalExact,
      genericEquivalentsStock,
      totalGenericStock: totalGen,
      alternativeBrandStock,
      totalAlternativeBrandStock: totalAlt,
      allSubstitutes: [...genericEquivalentsStock, ...alternativeBrandStock],
      costSavingsHint,
    });
  }

  // Also include inventory custom items not already covered
  for (const custom of customInventoryBrands) {
    const customGeneric = custom.generic_name || custom.medicine_name;
    const genericKey = normalizeName(customGeneric);
    if (seenGenerics.has(genericKey)) continue;
    seenGenerics.add(genericKey);

    const rows = sqlite
      .prepare(`
        SELECT * FROM pharmacy_inventory
        WHERE lower(brand_name) LIKE ? OR lower(generic_name) LIKE ? OR lower(medicine_name) LIKE ?
        ORDER BY expiry_date ASC
      `)
      .all(`%${clean.toLowerCase()}%`, `%${clean.toLowerCase()}%`, `%${clean.toLowerCase()}%`) as PharmacyInventoryRow[];

    const allBatches = rows.map(rowToBatch);
    const exactBrandStock = allBatches.filter(
      (b) => b.brandName && normalizeName(b.brandName).includes(normQuery)
    );
    const alternativeBrandStock = allBatches.filter(
      (b) => b.brandName && !normalizeName(b.brandName).includes(normQuery)
    );
    const genericEquivalentsStock = allBatches.filter((b) => !b.brandName);

    results.push({
      searchedBrand: custom.brand_name,
      genericMolecule: customGeneric,
      category: custom.category,
      dosageForm: custom.category,
      strength: '',
      exactBrandStock,
      totalExactBrandStock: exactBrandStock.reduce((a, b) => a + b.quantityInStock, 0),
      genericEquivalentsStock,
      totalGenericStock: genericEquivalentsStock.reduce((a, b) => a + b.quantityInStock, 0),
      alternativeBrandStock,
      totalAlternativeBrandStock: alternativeBrandStock.reduce((a, b) => a + b.quantityInStock, 0),
      allSubstitutes: [...genericEquivalentsStock, ...alternativeBrandStock],
    });
  }

  return results.slice(0, 15);
}

/**
 * Given a Generic query (e.g. "Paracetamol", "Pantoprazole", "Amoxicillin"), finds:
 * 1. Matching generic molecules from formulary and inventory.
 * 2. All in-stock brand names that provide this generic molecule.
 * 3. All in-stock unbranded/generic batches.
 */
export function searchGenericWithBrandAvailability(query: string): GenericSearchResult[] {
  const clean = query.trim();
  if (!clean) return [];
  const normQuery = normalizeName(clean);

  // Match from DRUG_LIBRARY across generic name, drug name, generic SKUs, and generic manufacturers
  const matchedGenerics: DrugItem[] = DRUG_LIBRARY.filter((d) => {
    const g = normalizeName(d.genericName);
    const n = normalizeName(d.name);
    const skuMatch = (d.genericDrugNames ?? []).some((s) => normalizeName(s).includes(normQuery));
    const mfrMatch = (d.genericManufacturers ?? []).some((m) => normalizeName(m).includes(normQuery));
    return g.includes(normQuery) || n.includes(normQuery) || skuMatch || mfrMatch;
  });

  const results: GenericSearchResult[] = [];
  const seenGenerics = new Set<string>();

  for (const drug of matchedGenerics) {
    const key = normalizeName(drug.genericName || drug.name);
    if (seenGenerics.has(key)) continue;
    seenGenerics.add(key);

    const genericPattern = `%${drug.genericName.toLowerCase()}%`;
    const namePattern = `%${drug.name.toLowerCase()}%`;
    const brandPlaceholders = drug.brandNames.map(() => '?').join(',');

    const inventoryRows = sqlite
      .prepare(`
        SELECT * FROM pharmacy_inventory
        WHERE lower(generic_name) LIKE ?
           OR lower(medicine_name) LIKE ?
           OR lower(brand_name) IN (${brandPlaceholders.length ? brandPlaceholders : "''"})
        ORDER BY brand_name ASC, expiry_date ASC
      `)
      .all(
        genericPattern,
        namePattern,
        ...drug.brandNames.map((b) => b.toLowerCase())
      ) as PharmacyInventoryRow[];

    const allBatches = inventoryRows.map(rowToBatch);

    // Group batches by brandName
    const brandMap = new Map<string, InStockBatch[]>();
    const inStockGenerics: InStockBatch[] = [];

    for (const batch of allBatches) {
      if (batch.brandName && batch.brandName.trim().length > 0) {
        const bName = batch.brandName.trim();
        const existing = brandMap.get(bName) || [];
        existing.push(batch);
        brandMap.set(bName, existing);
      } else {
        inStockGenerics.push(batch);
      }
    }

    const inStockBrands = Array.from(brandMap.entries()).map(([brandName, batches]) => {
      const prices = batches.map((b) => b.sellingPrice || b.mrp);
      return {
        brandName,
        totalStock: batches.reduce((acc, cur) => acc + cur.quantityInStock, 0),
        batches,
        minSellingPrice: Math.min(...prices),
        maxSellingPrice: Math.max(...prices),
      };
    });

    const totalStock = allBatches.reduce((acc, cur) => acc + cur.quantityInStock, 0);

    results.push({
      genericMolecule: drug.genericName || drug.name,
      category: drug.category,
      dosageForm: drug.form,
      strength: drug.defaultStrength,
      knownBrands: drug.brandNames,
      genericManufacturers: drug.genericManufacturers ?? [],
      genericDrugNames: drug.genericDrugNames ?? [],
      brandManufacturers: drug.brandManufacturers ?? {},
      inStockBrands,
      inStockGenerics,
      totalStockAvailable: totalStock,
    });
  }

  // Also query inventory directly for any generic entries
  const directInventoryGenerics = sqlite
    .prepare(`
      SELECT DISTINCT generic_name, medicine_name, category
      FROM pharmacy_inventory
      WHERE (lower(generic_name) LIKE ? OR lower(medicine_name) LIKE ?)
      LIMIT 15
    `)
    .all(`%${clean.toLowerCase()}%`, `%${clean.toLowerCase()}%`) as {
      generic_name: string | null;
      medicine_name: string;
      category: string;
    }[];

  for (const inv of directInventoryGenerics) {
    const genericName = inv.generic_name || inv.medicine_name;
    const key = normalizeName(genericName);
    if (seenGenerics.has(key)) continue;
    seenGenerics.add(key);

    const rows = sqlite
      .prepare(`
        SELECT * FROM pharmacy_inventory
        WHERE lower(generic_name) LIKE ? OR lower(medicine_name) LIKE ?
        ORDER BY brand_name ASC, expiry_date ASC
      `)
      .all(`%${genericName.toLowerCase()}%`, `%${genericName.toLowerCase()}%`) as PharmacyInventoryRow[];

    const allBatches = rows.map(rowToBatch);
    const brandMap = new Map<string, InStockBatch[]>();
    const inStockGenerics: InStockBatch[] = [];

    for (const batch of allBatches) {
      if (batch.brandName && batch.brandName.trim().length > 0) {
        const bName = batch.brandName.trim();
        const existing = brandMap.get(bName) || [];
        existing.push(batch);
        brandMap.set(bName, existing);
      } else {
        inStockGenerics.push(batch);
      }
    }

    const inStockBrands = Array.from(brandMap.entries()).map(([brandName, batches]) => ({
      brandName,
      totalStock: batches.reduce((a, b) => a + b.quantityInStock, 0),
      batches,
      minSellingPrice: Math.min(...batches.map((b) => b.sellingPrice || b.mrp)),
      maxSellingPrice: Math.max(...batches.map((b) => b.sellingPrice || b.mrp)),
    }));

    results.push({
      genericMolecule: genericName,
      category: inv.category,
      dosageForm: inv.category,
      strength: '',
      knownBrands: Array.from(brandMap.keys()),
      inStockBrands,
      inStockGenerics,
      totalStockAvailable: allBatches.reduce((a, b) => a + b.quantityInStock, 0),
    });
  }

  return results.slice(0, 15);
}

/**
 * Searches by Barcode (EAN-13, UPC, Code 128, QR Code) or Batch Number.
 */
export function searchMedicineByBarcode(barcodeOrBatch: string): InStockBatch[] {
  const clean = barcodeOrBatch.trim();
  if (!clean) return [];

  const rows = sqlite
    .prepare(`
      SELECT * FROM pharmacy_inventory
      WHERE barcode = ? OR lower(batch_no) = ? OR lower(medicine_name) = ?
      ORDER BY expiry_date ASC
    `)
    .all(clean, clean.toLowerCase(), clean.toLowerCase()) as PharmacyInventoryRow[];

  return rows.map(rowToBatch);
}
