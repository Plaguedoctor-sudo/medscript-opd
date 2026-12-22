import { describe, it, expect, vi } from 'vitest';
import crypto from 'crypto';
import { sqlite } from '@/db';
import { getSessionSecret } from '@/lib/auth';

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: vi.fn((name: string) => {
      if (name === 'medscript_session') {
        const ts = Date.now().toString();
        const role = 'admin_doctor';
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
  calculateRequisitionDigitalSeal,
  verifyRequisitionDigitalSeal,
} from '@/lib/requisition-security';
import { createMaterialRequisition, getMaterialRequisitionById, approveAndIssueRequisition, receiveAndInwardRequisitionItems, getLowStockInventoryForRequisition }  from '@/app/actions/requisition-actions';
import { HOSPITAL_REQUISITION_TEMPLATES } from '@/lib/requisition-templates';
import { HospitalMaterialRequisition } from '@/types';

describe('Official Hospital Material Requisition Module', () => {
  describe('Cryptographic HMAC-SHA256 Digital Seal', () => {
    it('computes deterministic 64-character SHA-256 HMAC digital seal', () => {
      const seal = calculateRequisitionDigitalSeal({
        indentNo: 'REQ-2026-9901',
        recipientName: 'Apex Bulk Pharma Agency',
        department: 'CENTRAL_PHARMACY',
        totalEstimatedAmount: 14500,
        itemCount: 5,
        requestedByName: 'Store Manager',
        createdAt: '2026-10-13T10:00:00Z',
      });

      expect(typeof seal).toBe('string');
      expect(seal.length).toBe(64); // SHA-256 hex digest
    });

    it('verifies authentic requisition digital seal in constant time', () => {
      const createdAt = new Date('2026-10-13T12:00:00Z');
      const seal = calculateRequisitionDigitalSeal({
        indentNo: 'REQ-2026-9902',
        recipientName: 'National Med-Surg Wholesale',
        department: 'OPERATION_THEATRE',
        totalEstimatedAmount: 8500,
        itemCount: 3,
        requestedByName: 'Store Manager',
        createdAt,
      });

      const req: HospitalMaterialRequisition = {
        id: 999,
        indentNo: 'REQ-2026-9902',
        title: 'OT Consumables Indent',
        recipientType: 'BULK_SELLER',
        recipientName: 'National Med-Surg Wholesale',
        category: 'SURGICAL_MATERIALS',
        priority: 'ROUTINE',
        department: 'OPERATION_THEATRE',
        itemsJson: JSON.stringify([
          { id: '1', name: 'IV Cannula 20G', category: 'SURGICAL_MATERIAL', quantityRequired: 50, unit: 'Pcs' },
          { id: '2', name: 'Syringes 5ml', category: 'SURGICAL_MATERIAL', quantityRequired: 100, unit: 'Pcs' },
          { id: '3', name: 'Gauze Swabs', category: 'SURGICAL_MATERIAL', quantityRequired: 20, unit: 'Packs' },
        ]),
        totalEstimatedAmount: 8500,
        status: 'ISSUED',
        digitalSealHash: seal,
        requestedByName: 'Store Manager',
        requestedByRole: 'manager',
        createdAt,
      };

      expect(verifyRequisitionDigitalSeal(req)).toBe(true);
    });

    it('detects tampering and rejects tampered requisition data', () => {
      const createdAt = new Date('2026-10-13T12:00:00Z');
      const authenticSeal = calculateRequisitionDigitalSeal({
        indentNo: 'REQ-2026-9903',
        recipientName: 'Apex Bulk Pharma Agency',
        department: 'CENTRAL_PHARMACY',
        totalEstimatedAmount: 5000,
        itemCount: 2,
        requestedByName: 'Store Manager',
        createdAt,
      });

      const tamperedReq: HospitalMaterialRequisition = {
        id: 998,
        indentNo: 'REQ-2026-9903',
        title: 'Tampered Indent',
        recipientType: 'PHARMACY_AGENCY',
        recipientName: 'Apex Bulk Pharma Agency',
        category: 'DRUGS',
        priority: 'ROUTINE',
        department: 'CENTRAL_PHARMACY',
        itemsJson: JSON.stringify([
          { id: '1', name: 'Inj Pantoprazole 40mg', category: 'DRUG', quantityRequired: 50, unit: 'Vials' },
        ]),
        totalEstimatedAmount: 500000, // Altered amount!
        status: 'ISSUED',
        digitalSealHash: authenticSeal,
        requestedByName: 'Store Manager',
        requestedByRole: 'manager',
        createdAt,
      };

      expect(verifyRequisitionDigitalSeal(tamperedReq)).toBe(false);
    });
  });

  describe('Standard Hospital Procurement Templates', () => {
    it('provides comprehensive Bulk IV Fluids template', () => {
      const ivTmpl = HOSPITAL_REQUISITION_TEMPLATES.find((t) => t.id === 'bulk-iv-fluids');
      expect(ivTmpl).toBeDefined();
      expect(ivTmpl?.category).toBe('IV_FLUIDS');
      expect(ivTmpl?.items.length).toBeGreaterThanOrEqual(5);

      const rl = ivTmpl?.items.find((i) => i.name.includes('Ringer Lactate'));
      expect(rl).toBeDefined();
      expect(rl?.category).toBe('IV_FLUID');
      expect(rl?.unit).toBe('Bottles');

      const ns = ivTmpl?.items.find((i) => i.name.includes('Normal Saline'));
      expect(ns).toBeDefined();
      expect(ns?.category).toBe('IV_FLUID');
    });

    it('provides comprehensive OT Surgical Consumables template', () => {
      const surgTmpl = HOSPITAL_REQUISITION_TEMPLATES.find((t) => t.id === 'ot-surgical-materials');
      expect(surgTmpl).toBeDefined();
      expect(surgTmpl?.category).toBe('SURGICAL_MATERIALS');
      expect(surgTmpl?.items.length).toBeGreaterThanOrEqual(8);

      const cannula = surgTmpl?.items.find((i) => i.name.includes('Cannula 20G'));
      expect(cannula).toBeDefined();
      expect(cannula?.category).toBe('SURGICAL_MATERIAL');

      const syringes = surgTmpl?.items.find((i) => i.name.includes('Syringes 5ml'));
      expect(syringes).toBeDefined();
    });

    it('provides Emergency Critical Care Drugs template', () => {
      const critTmpl = HOSPITAL_REQUISITION_TEMPLATES.find((t) => t.id === 'emergency-critical-drugs');
      expect(critTmpl).toBeDefined();
      expect(critTmpl?.priority).toBe('URGENT');
      expect(critTmpl?.items.some((i) => i.name.includes('Ceftriaxone'))).toBe(true);
      expect(critTmpl?.items.some((i) => i.name.includes('Pantoprazole'))).toBe(true);
    });
  });

  describe('Full Requisition Lifecycle & Stock Inwarding', () => {
    it('creates an official material requisition with auto-generated indent number', async () => {
      const res = await createMaterialRequisition({
        title: 'Weekly Bulk IV Fluids Replenishment Indent',
        recipientType: 'PHARMACY_AGENCY',
        recipientName: 'Apex Pharma Distributors Test',
        category: 'IV_FLUIDS',
        priority: 'ROUTINE',
        department: 'CENTRAL_PHARMACY',
        items: [
          {
            id: 'test-iv-1',
            name: 'IV Ringer Lactate 500ml',
            category: 'IV_FLUID',
            quantityRequired: 50,
            unit: 'Bottles',
            estimatedUnitPrice: 32,
            totalEstimatedPrice: 1600,
          },
        ],
        status: 'DRAFT',
      });

      expect(res.success).toBe(true);
      expect(res.requisitionId).toBeDefined();
      expect(res.indentNo).toMatch(/^REQ-\d{4}-\d+$/);

      // Verify row in database
      const row = sqlite
        .prepare('SELECT * FROM hospital_material_requisitions WHERE id = ?')
        .get(res.requisitionId) as { title: string; status: string; digital_seal_hash: string };

      expect(row).toBeDefined();
      expect(row.title).toBe('Weekly Bulk IV Fluids Replenishment Indent');
      expect(row.status).toBe('DRAFT');
      expect(row.digital_seal_hash).toBeDefined();
      expect(row.digital_seal_hash.length).toBe(64);
    });

    it('approves and issues requisition with authorization stamp', async () => {
      const createRes = await createMaterialRequisition({
        title: 'Urgent OT Surgical Disposables Indent',
        recipientType: 'BULK_SELLER',
        recipientName: 'National Surg Test',
        category: 'SURGICAL_MATERIALS',
        priority: 'URGENT',
        department: 'OPERATION_THEATRE',
        items: [
          {
            id: 'test-surg-1',
            name: 'IV Cannula 20G Pink Test',
            category: 'SURGICAL_MATERIAL',
            quantityRequired: 100,
            unit: 'Pcs',
            estimatedUnitPrice: 18,
            totalEstimatedPrice: 1800,
          },
        ],
        status: 'DRAFT',
      });

      expect(createRes.success).toBe(true);
      const reqId = createRes.requisitionId!;

      const issueRes = await approveAndIssueRequisition(reqId, 'ISSUE');
      expect(issueRes.success).toBe(true);

      const row = sqlite
        .prepare('SELECT status, approved_by_name, issued_at FROM hospital_material_requisitions WHERE id = ?')
        .get(reqId) as { status: string; approved_by_name: string | null; issued_at: number };

      expect(row.status).toBe('ISSUED');
      expect(row.approved_by_name).toBeDefined();
      expect(row.issued_at).toBeGreaterThan(0);
    });

    it('receives consignment and auto-inwards stock into pharmacy inventory', async () => {
      const testMedName = `Test Inj Amikacin 500mg - ${Date.now()}`;
      const batchNo = `AMK-${Math.floor(1000 + Math.random() * 9000)}`;

      const createRes = await createMaterialRequisition({
        title: 'Antibiotic Inward Test Indent',
        recipientType: 'PHARMACY_AGENCY',
        recipientName: 'Test Agency Inward',
        category: 'DRUGS',
        priority: 'ROUTINE',
        department: 'CENTRAL_PHARMACY',
        items: [
          {
            id: 'test-med-1',
            name: testMedName,
            category: 'DRUG',
            quantityRequired: 60,
            unit: 'Vials',
            estimatedUnitPrice: 45,
            totalEstimatedPrice: 2700,
          },
        ],
        status: 'ISSUED',
      });

      const reqId = createRes.requisitionId!;

      // Receive delivery
      const receiveRes = await receiveAndInwardRequisitionItems({
        requisitionId: reqId,
        itemsReceived: [
          {
            itemId: 'test-med-1',
            itemName: testMedName,
            category: 'DRUG',
            quantityReceived: 60,
            batchNo,
            expiryDate: '2028-12-31',
            purchaseCost: 45,
            mrp: 65,
            sellingPrice: 60,
            rackLocation: 'Cold Storage Tray B',
          },
        ],
      });

      expect(receiveRes.success).toBe(true);
      expect(receiveRes.inwardCount).toBe(1);

      // Verify that pharmacy_inventory now has this stock
      const inventoryRow = sqlite
        .prepare('SELECT * FROM pharmacy_inventory WHERE medicine_name = ? AND batch_no = ?')
        .get(testMedName, batchNo) as { id: number; quantity_in_stock: number; purchase_cost: number; batch_no: string };

      expect(inventoryRow).toBeDefined();
      expect(inventoryRow.quantity_in_stock).toBe(60);
      expect(inventoryRow.purchase_cost).toBe(45);
      expect(inventoryRow.batch_no).toBe(batchNo);

      // Verify inward transaction recorded in pharmacy_transactions
      const txRow = sqlite
        .prepare("SELECT * FROM pharmacy_transactions WHERE inventory_id = ? AND type = 'INWARD'")
        .get(inventoryRow.id) as { quantity: number };

      expect(txRow).toBeDefined();
      expect(txRow.quantity).toBe(60);

      // Verify requisition status updated to FULFILLED
      const reqRow = sqlite
        .prepare('SELECT status, received_date FROM hospital_material_requisitions WHERE id = ?')
        .get(reqId) as { status: string; received_date: number | string | null };

      expect(reqRow.status).toBe('FULFILLED');
      expect(reqRow.received_date).toBeDefined();
    });

    it('scans low-stock inventory to pre-populate requisitions', async () => {
      const lowStockItems = await getLowStockInventoryForRequisition();
      expect(Array.isArray(lowStockItems)).toBe(true);
      if (lowStockItems.length > 0) {
        const first = lowStockItems[0];
        expect(first.name).toBeDefined();
        expect(first.quantityRequired).toBeGreaterThan(0);
        expect(first.category).toBeDefined();
      }
    });

    it('retrieves requisition by both numeric database ID and string indent number (REQ-*)', async () => {
      const createRes = await createMaterialRequisition({
        title: 'Indent Lookup Test',
        recipientType: 'PHARMACY_AGENCY',
        recipientName: 'Lookup Agency',
        category: 'DRUGS',
        priority: 'ROUTINE',
        department: 'CENTRAL_PHARMACY',
        items: [
          {
            id: 'item-lookup-1',
            name: 'Tab Paracetamol 650mg',
            category: 'DRUG',
            quantityRequired: 500,
            unit: 'Tablets',
            estimatedUnitPrice: 1.5,
            totalEstimatedPrice: 750,
          },
        ],
        status: 'DRAFT',
      });

      expect(createRes.success).toBe(true);
      const reqId = createRes.requisitionId!;
      const indentNo = createRes.indentNo!;

      // Lookup by integer ID
      const resById = await getMaterialRequisitionById(reqId);
      expect(resById.requisition).toBeDefined();
      expect(resById.requisition?.id).toBe(reqId);
      expect(resById.requisition?.indentNo).toBe(indentNo);
      expect(resById.requisition?.items?.length).toBe(1);

      // Lookup by string indent number
      const resByIndentNo = await getMaterialRequisitionById(indentNo);
      expect(resByIndentNo.requisition).toBeDefined();
      expect(resByIndentNo.requisition?.id).toBe(reqId);
      expect(resByIndentNo.requisition?.indentNo).toBe(indentNo);
      expect(resByIndentNo.requisition?.title).toBe('Indent Lookup Test');
    });

    it('verifies dedicated indent print page and route existence', async () => {
      const fs = await import('fs');
      const path = await import('path');

      // Standalone requisition ID route
      const detailPagePath = path.resolve(process.cwd(), 'src/app/requisitions/[id]/page.tsx');
      expect(fs.existsSync(detailPagePath)).toBe(true);

      const detailContent = fs.readFileSync(detailPagePath, 'utf8');
      expect(detailContent).toContain('export default function RequisitionDetailPage');
      expect(detailContent).toContain('requisition-document-view');
      expect(detailContent).toContain('Print Official A4');
      expect(detailContent).toContain('Print Studio');

      // Check next.config.ts rewrites for /indent and /requisition
      const nextConfigPath = path.resolve(process.cwd(), 'next.config.ts');
      const nextConfigContent = fs.readFileSync(nextConfigPath, 'utf8');
      expect(nextConfigContent).toContain('source: "/indent"');
      expect(nextConfigContent).toContain('destination: "/requisitions"');
      expect(nextConfigContent).toContain('source: "/indent/:id*"');
      expect(nextConfigContent).toContain('destination: "/requisitions/:id*"');
    });
  });
});
