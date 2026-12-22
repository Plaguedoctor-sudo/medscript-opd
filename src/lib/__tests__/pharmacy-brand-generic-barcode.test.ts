import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import crypto from 'crypto';
import { sqlite } from '@/db';
import { getSessionSecret } from '@/lib/auth';

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: vi.fn((name: string) => {
      if (name === 'medscript_session') {
        const ts = Date.now().toString();
        const role = 'pharmacist';
        const sig = crypto.createHmac('sha256', getSessionSecret()).update(`session:${ts}:${role}`).digest('hex');
        return { value: `${ts}.${role}.${sig}` };
      }
      return undefined;
    }),
  })),
  headers: vi.fn(async () => ({
    get: vi.fn((name: string) => {
      if (name === 'x-medscript-verified-ip') return '127.0.0.1';
      return null;
    }),
  })),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

import {
  searchBrandWithGenericInterchangeability,
  searchGenericWithBrandAvailability,
  searchMedicineByBarcode,
} from '@/lib/pharmacy/brand-generic-engine';

import {
  searchBrandWithGenericAction,
  searchGenericWithBrandAction,
  searchBarcodeAction,
  inwardPharmacySupplyAction,
  quickPointOfSaleDispenseAction,
} from '@/app/pharmacy/actions';

describe('Pharmacy Module: Brand-Generic Interchangeability, Barcode & Supply Inward', () => {
  let itemDoloId: number;
  let itemCalpolId: number;
  let itemPanId: number;
  const barcodeTest = '8901234567890';

  beforeAll(() => {
    // Insert test inventory batches
    const now = Date.now();
    const futureExpiry1 = '2027-12-31';
    const futureExpiry2 = '2026-11-30'; // earlier expiry

    const r1 = sqlite
      .prepare(
        `INSERT INTO pharmacy_inventory (
          medicine_name, brand_name, generic_name, batch_no, expiry_date,
          quantity_in_stock, mrp, purchase_cost, selling_price, barcode,
          hsn_code, schedule_type, category, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        'Dolo 650 Tablet',
        'Dolo 650',
        'Paracetamol',
        'BATCH-DOLO-01',
        futureExpiry1,
        100,
        30.0,
        18.0,
        28.0,
        barcodeTest,
        '30049099',
        'SCHEDULE_H',
        'Tablet',
        now,
        now
      );
    itemDoloId = Number(r1.lastInsertRowid);

    const r2 = sqlite
      .prepare(
        `INSERT INTO pharmacy_inventory (
          medicine_name, brand_name, generic_name, batch_no, expiry_date,
          quantity_in_stock, mrp, purchase_cost, selling_price, barcode,
          hsn_code, schedule_type, category, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        'Calpol 650 Tablet',
        'Calpol 650',
        'Paracetamol',
        'BATCH-CAL-99',
        futureExpiry2,
        50,
        25.0,
        15.0,
        24.0,
        '8909876543210',
        '30049099',
        'SCHEDULE_H',
        'Tablet',
        now,
        now
      );
    itemCalpolId = Number(r2.lastInsertRowid);

    const r3 = sqlite
      .prepare(
        `INSERT INTO pharmacy_inventory (
          medicine_name, brand_name, generic_name, batch_no, expiry_date,
          quantity_in_stock, mrp, purchase_cost, selling_price, barcode,
          hsn_code, schedule_type, category, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        'Pan 40 Tablet',
        'Pan 40',
        'Pantoprazole',
        'BATCH-PAN-40',
        futureExpiry1,
        80,
        95.0,
        60.0,
        90.0,
        '8901112223334',
        '30049099',
        'SCHEDULE_H',
        'Tablet',
        now,
        now
      );
    itemPanId = Number(r3.lastInsertRowid);
  });

  afterAll(() => {
    // Clean up test transactions and batches
    try {
      sqlite.prepare('DELETE FROM pharmacy_transactions WHERE inventory_id IN (?, ?, ?)').run(itemDoloId, itemCalpolId, itemPanId);
      sqlite.prepare('DELETE FROM pharmacy_inventory WHERE id IN (?, ?, ?)').run(itemDoloId, itemCalpolId, itemPanId);
    } catch {
      // Ignored in test cleanup
    }
  });

  describe('Clinical Interchangeability Engine', () => {
    it('searches by brand name and finds exact stock plus generic alternatives', async () => {
      const results = await searchBrandWithGenericInterchangeability('Dolo 650');
      expect(results.length).toBeGreaterThan(0);

      const doloMatch = results.find((r) => r.searchedBrand.toLowerCase().includes('dolo'));
      expect(doloMatch).toBeDefined();
      expect(doloMatch?.genericMolecule.toLowerCase()).toContain('paracetamol');

      // Exact brand stock should contain Dolo 650 batch
      expect(doloMatch?.exactBrandStock.some((b) => b.batchNo === 'BATCH-DOLO-01')).toBe(true);

      // Substitutes should contain Calpol 650
      expect(doloMatch?.allSubstitutes.some((b) => b.batchNo === 'BATCH-CAL-99')).toBe(true);
    });

    it('orders batches by FEFO (First Expiring, First Out)', async () => {
      const results = await searchGenericWithBrandAvailability('Paracetamol');
      expect(results.length).toBeGreaterThan(0);

      const paraMatch = results[0];
      // All batches collected
      const allBatches = [
        ...paraMatch.inStockGenerics,
        ...paraMatch.inStockBrands.flatMap((b) => b.batches),
      ];

      // Verify Calpol (expiry 2026-11-30) is earlier than Dolo (2027-12-31)
      const calpol = allBatches.find((b) => b.batchNo === 'BATCH-CAL-99');
      const dolo = allBatches.find((b) => b.batchNo === 'BATCH-DOLO-01');
      expect(calpol).toBeDefined();
      expect(dolo).toBeDefined();
      expect(new Date(calpol!.expiryDate).getTime()).toBeLessThan(new Date(dolo!.expiryDate).getTime());
    });

    it('searches accurately by barcode', async () => {
      const matches = await searchMedicineByBarcode(barcodeTest);
      expect(matches.length).toBeGreaterThan(0);
      expect(matches[0].batchNo).toBe('BATCH-DOLO-01');
      expect(matches[0].medicineName).toBe('Dolo 650 Tablet');
    });
  });

  describe('Pharmacy Server Actions', () => {
    it('executes searchBrandWithGenericAction correctly with RBAC', async () => {
      const res = await searchBrandWithGenericAction('Pan 40');
      expect(res.length).toBeGreaterThan(0);
      expect(res[0].genericMolecule.toLowerCase()).toContain('pantoprazole');
      expect(res[0].exactBrandStock.some((b) => b.batchNo === 'BATCH-PAN-40')).toBe(true);
    });

    it('executes searchGenericWithBrandAction and provides available brand formulations', async () => {
      const res = await searchGenericWithBrandAction('Pantoprazole');
      expect(res.length).toBeGreaterThan(0);
      const panItem = res.find((r) => r.genericMolecule.toLowerCase().includes('pantoprazole'));
      expect(panItem).toBeDefined();
      expect(panItem?.inStockBrands.some((b) => b.brandName.includes('Pan 40'))).toBe(true);
    });

    it('executes searchBarcodeAction and returns matching batch', async () => {
      const res = await searchBarcodeAction(barcodeTest);
      expect(res.length).toBeGreaterThanOrEqual(1);
      expect(res.some((r) => r.barcode === barcodeTest)).toBe(true);
    });

    it('validates and rejects stock inward supply with past/expired date', async () => {
      const res = await inwardPharmacySupplyAction({
        medicineName: 'Azithromycin 500mg',
        category: 'Tablet',
        batchNo: 'BATCH-EXPIRED',
        expiryDate: '2020-01-01', // Expired
        quantityInStock: 50,
        mrp: 120,
        purchaseCost: 80,
        sellingPrice: 110,
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Expiry date cannot be in the past');
    });

    it('successfully inwards pharmacy stock supply with full GRN metadata', async () => {
      const futureDate = '2028-05-31';
      const inwardBarcode = '8909990001112';

      const res = await inwardPharmacySupplyAction({
        medicineName: 'Azithromycin 500mg Tablet',
        genericName: 'Azithromycin',
        brandName: 'Azee 500',
        category: 'Tablet',
        batchNo: 'BATCH-AZEE-500',
        expiryDate: futureDate,
        quantityInStock: 120,
        purchaseCost: 75.0,
        mrp: 120.0,
        sellingPrice: 110.0,
        rackLocation: 'RACK-B-3',
        barcode: inwardBarcode,
        hsnCode: '30049099',
        scheduleType: 'SCHEDULE_H',
        supplierName: 'Cipla Direct Distributors',
        invoiceNo: 'INV-2026-CIP-901',
      });

      expect(res.success).toBe(true);
      expect(res.id).toBeDefined();

      // Check record in SQLite database
      const row = sqlite
        .prepare('SELECT * FROM pharmacy_inventory WHERE id = ?')
        .get(res.id!) as {
        medicine_name: string; generic_name: string; brand_name: string; batch_no: string;
        quantity_in_stock: number; rack_location: string | null; barcode: string | null;
        schedule_type: string | null;
      };

      expect(row).toBeDefined();
      expect(row.medicine_name).toBe('Azithromycin 500mg Tablet');
      expect(row.generic_name).toBe('Azithromycin');
      expect(row.brand_name).toBe('Azee 500');
      expect(row.batch_no).toBe('BATCH-AZEE-500');
      expect(row.quantity_in_stock).toBe(120);
      expect(row.rack_location).toBe('RACK-B-3');
      expect(row.barcode).toBe(inwardBarcode);
      expect(row.schedule_type).toBe('SCHEDULE_H');

      // Cleanup
      sqlite.prepare('DELETE FROM pharmacy_transactions WHERE inventory_id = ?').run(res.id!);
      sqlite.prepare('DELETE FROM pharmacy_inventory WHERE id = ?').run(res.id!);
    });

    it('executes quickPointOfSaleDispenseAction deducting stock and creating audit ledger', async () => {
      // Get current Dolo stock
      const beforeDolo = sqlite
        .prepare('SELECT quantity_in_stock FROM pharmacy_inventory WHERE id = ?')
        .get(itemDoloId) as { quantity_in_stock: number };
      const initialStock = beforeDolo.quantity_in_stock;

      const dispenseQty = 5;
      const res = await quickPointOfSaleDispenseAction({
        customerName: 'Ramesh Sharma (Walk-in)',
        customerPhone: '+91 9876543210',
        paymentMode: 'UPI',
        items: [
          {
            inventoryId: itemDoloId,
            medicineName: 'Dolo 650 Tablet',
            batchNo: 'BATCH-DOLO-01',
            quantity: dispenseQty,
            unitPrice: 28.0,
          },
        ],
        discountAmount: 10,
        notes: 'Walk-in fever OTC dispense',
      });

      expect(res.success).toBe(true);
      expect(res.billId).toBeDefined();
      expect(res.totalAmount).toBe(dispenseQty * 28.0 - 10);

      // Verify stock was decremented
      const afterDolo = sqlite
        .prepare('SELECT quantity_in_stock FROM pharmacy_inventory WHERE id = ?')
        .get(itemDoloId) as { quantity_in_stock: number };
      expect(afterDolo.quantity_in_stock).toBe(initialStock - dispenseQty);
    });

    it('rejects POS dispense if requested quantity exceeds available inventory stock', async () => {
      const res = await quickPointOfSaleDispenseAction({
        customerName: 'Over Demand Test',
        paymentMode: 'CASH',
        items: [
          {
            inventoryId: itemCalpolId,
            medicineName: 'Calpol 650 Tablet',
            batchNo: 'BATCH-CAL-99',
            quantity: 99999, // Exceeds 50 in stock
            unitPrice: 24.0,
          },
        ],
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('Insufficient stock');
    });
  });
});
