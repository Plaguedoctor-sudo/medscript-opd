'use server';

import { db } from "@/db";
import { invoices, ipdAdmissions, hospitalBeds, prescriptionDispensations, labReports, ipdClinicalServices } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { requirePermission } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { getApprovedFee } from "@/lib/fee-master";
import { sqlite } from "@/db";

/**
 * Aggregates all costs for an IPD admission and generates a consolidated invoice.
 */
export async function generateConsolidatedInvoice(admissionId: number) {
  await requirePermission('billing:manage', '/billing');

  try {
    // 1. Get Admission and Bed details for daily rate
    const admission = await db.query.ipdAdmissions.findFirst({
      where: eq(ipdAdmissions.id, admissionId),
      with: {
        patient: true,
      }
    });

    if (!admission) throw new Error("Admission record not found");

    const bed = await db.query.hospitalBeds.findFirst({
      where: eq(hospitalBeds.currentAdmissionId, admissionId)
    });

    // Calculate stay duration
    const admitDate = new Date(admission.admissionDate);
    const dischargeDate = new Date(); // Assuming current date if not yet discharged
    const diffTime = Math.abs(dischargeDate.getTime() - admitDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const bedDailyRate = bed?.dailyRate || 1000;
    const totalBedCharges = diffDays * bedDailyRate;

    // 2. Aggregate Pharmacy Charges
    const pharmacyItems = await db.select().from(prescriptionDispensations)
      .where(eq(prescriptionDispensations.admissionId, admissionId));

    const pharmacyUnitPrice = getApprovedFee(sqlite, 'PHARMACY_DISPENSATION');
    const pharmacyTotal = pharmacyItems.length * pharmacyUnitPrice;

    // 3. Aggregate Lab Charges
    const labs = await db.select().from(labReports)
      .where(eq(labReports.ipdAdmissionId, admissionId));
    const labUnitPrice = getApprovedFee(sqlite, 'LAB_REPORT');
    const labTotal = labs.length * labUnitPrice;

    // 4. Aggregate Clinical Services (Oxygen, etc.)
    const services = await db.select().from(ipdClinicalServices)
      .where(eq(ipdClinicalServices.admissionId, admissionId));
    const serviceUnitPrice = getApprovedFee(sqlite, 'CLINICAL_SERVICE');
    const servicesTotal = services.length * serviceUnitPrice;

    const subtotal = totalBedCharges + pharmacyTotal + labTotal + servicesTotal;
    const tax = subtotal * 0.05; // 5% GST
    const totalAmount = subtotal + tax;

    // Create the Invoice Item JSON
    const items = [
      { id: 'BED', description: `Bed Charges (${diffDays} days @ ${bedDailyRate})`, quantity: diffDays, unitPrice: bedDailyRate, total: totalBedCharges, category: 'ACCOMMODATION' },
      { id: 'PHARM', description: 'Pharmacy Dispensations', quantity: pharmacyItems.length, unitPrice: pharmacyUnitPrice, total: pharmacyTotal, category: 'PHARMACY' },
      { id: 'LAB', description: 'Laboratory Tests', quantity: labs.length, unitPrice: labUnitPrice, total: labTotal, category: 'DIAGNOSTICS' },
      { id: 'SERV', description: 'Clinical Services', quantity: services.length, unitPrice: serviceUnitPrice, total: servicesTotal, category: 'SERVICES' },
    ];

    const invoiceNo = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const [insertedInvoice] = await db.insert(invoices).values({
      invoiceNo,
      patientId: admission.patientId,
      admissionId: admission.id,
      items: JSON.stringify(items),
      subtotal,
      tax,
      totalAmount,
      paymentMethod: 'Due',
      paymentStatus: 'PENDING',
      createdAt: new Date(),
    }).returning();

    await logAuditEvent({
      action: 'IPD_INVOICE_GENERATED',
      details: `Consolidated invoice ${invoiceNo} generated for admission ${admissionId}`,
      status: 'SUCCESS',
    });

    return { success: true, invoice: insertedInvoice };
  } catch (error) {
    console.error("Billing aggregation failed:", error);
    throw new Error("Failed to generate consolidated invoice");
  }
}

/**
 * Fetches a detailed billing statement for a patient.
 */
export async function getPatientBillingStatement(patientId: number) {
  await requirePermission('billing:view', '/billing');

  const patientInvoices = await db.select().from(invoices)
    .where(eq(invoices.patientId, patientId))
    .orderBy(desc(invoices.createdAt));

  return patientInvoices;
}
