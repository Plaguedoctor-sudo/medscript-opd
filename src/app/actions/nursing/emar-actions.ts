'use server';

import { db, sqlite } from "@/db";
import { emarRecords, ipdHandovers, ipdAdmissions } from "@/db/schema";
import { eq, and, gte, lte } from "drizzle-orm";
import { requirePermission, getCurrentUser } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { isControlledSubstance, verifySecondaryStaffPin } from "@/lib/dual-custody";
import { generateEmarDoseSeal } from "@/lib/military-crypto";
import { assertClinicalMutationsAllowed } from "@/lib/lockdown-guard";

/**
 * Records the administration of a medication in the eMAR.
 * Only accessible by nurses.
 */
export async function recordMedicationAdmin(
  recordId: number,
  status: 'GIVEN' | 'WITHHELD' | 'REFUSED',
  nurseName: string,
  notes?: string,
  dualWitness?: {
    witnessPin?: string;
    wastedQuantity?: number;
  }
) {
  await requirePermission('ipd:emar', '/ipd/emar');
  assertClinicalMutationsAllowed();
  const user = await getCurrentUser();

  try {
    const existing = await db.query.emarRecords.findFirst({
      where: eq(emarRecords.id, recordId),
    });

    if (!existing) {
      throw new Error(`eMAR dose record #${recordId} not found`);
    }

    const isControlled = isControlledSubstance(existing.medicationName) || existing.isControlledSubstance;
    let coSignerNurseId: number | null = null;
    let coSignerNurseName: string | null = null;
    const wastedQty = Number(dualWitness?.wastedQuantity) || 0;
    let dualWitnessVerifiedAt: Date | null = null;

    if (isControlled && status === 'GIVEN') {
      if (!dualWitness?.witnessPin?.trim()) {
        throw new Error(
          `Dual-witness verification required: "${existing.medicationName}" is a controlled substance. Secondary co-signer PIN is required.`
        );
      }

      const witnessResult = verifySecondaryStaffPin({
        pin: dualWitness.witnessPin.trim(),
        allowedRoles: ['doctor', 'admin_doctor', 'nurse', 'manager'],
        excludedUserId: user?.id,
      });

      if (!witnessResult.success || !witnessResult.staff) {
        throw new Error(`Dual-witness verification failed: ${witnessResult.error || 'Invalid witness PIN'}`);
      }

      coSignerNurseId = witnessResult.staff.id;
      coSignerNurseName = `${witnessResult.staff.name} (${witnessResult.staff.role})`;
      dualWitnessVerifiedAt = new Date();
    }

    const administeredAt = new Date();

    const seal = generateEmarDoseSeal({
      id: existing.id,
      admissionId: existing.admissionId,
      medicationName: existing.medicationName,
      dosage: existing.dosage,
      status,
      nurseName,
      prescribedBy: existing.prescribedBy,
      scheduledTime: existing.scheduledTime,
      administeredAt,
      coSignerNurseName,
      wastedQuantity: wastedQty,
      wasteWitnessNurseName: coSignerNurseName,
    });

    await db.update(emarRecords)
      .set({
        status,
        administeredAt,
        nurseName,
        notes,
        coSignerNurseId,
        coSignerNurseName,
        wastedQuantity: wastedQty,
        wasteWitnessNurseId: coSignerNurseId,
        wasteWitnessNurseName: coSignerNurseName,
        isControlledSubstance: !!isControlled,
        dualWitnessVerifiedAt,
        digitalSealHash: seal,
      })
      .where(eq(emarRecords.id, recordId));

    await logAuditEvent({
      action: 'IPD_ADMISSION_UPDATED',
      details: `Medication record ${recordId} marked as ${status} by ${nurseName}${coSignerNurseName ? ` (Co-signed by ${coSignerNurseName})` : ''}`,
      status: 'SUCCESS',
    });

    return { success: true };
  } catch (error) {
    console.error("eMAR record update failed:", error);
    throw new Error(error instanceof Error ? error.message : "Failed to update medication record");
  }
}

/**
 * Creates a nursing shift handover report.
 */
export async function submitNursingHandover(
  handoverData: {
    admissionId: number,
    patientId: number,
    handoverType: 'NURSING_SHIFT',
    shift: string,
    outgoingStaffName: string,
    incomingStaffName: string,
    patientCondition: string,
    summaryNotes: string,
    pendingTasks: string,
    specialPrecautions: string,
  }
) {
  await requirePermission('ipd:handovers', '/ipd/handover');

  try {
    const res = await db.insert(ipdHandovers).values({
      ...handoverData,
      handoverDate: new Date(),
      createdAt: new Date(),
    }).returning();

    await logAuditEvent({
      action: 'IPD_ADMISSION_UPDATED',
      details: `Shift handover created for admission ${handoverData.admissionId}`,
      status: 'SUCCESS',
    });

    return { success: true, id: res[0].id };
  } catch (error) {
    console.error("Handover submission failed:", error);
    throw new Error("Failed to submit handover");
  }
}

/**
 * Fetches the eMAR view for a specific ward for the current date.
 */
export async function getWardEMAR(wardName: string) {
  await requirePermission('ipd:emar', '/ipd/emar');

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  // Join eMAR records with admissions to filter by ward
  const records = await db.query.emarRecords.findMany({
    where: (emar, { exists }) =>
      and(
        exists(
          db.select().from(ipdAdmissions)
            .where(and(
              eq(ipdAdmissions.id, emar.admissionId),
              eq(ipdAdmissions.ward, wardName)
            ))
        ),
        gte(emar.scheduledTime, today),
        lte(emar.scheduledTime, tomorrow)
      ),
    with: {
      admission: true,
    },
    orderBy: (emar, { asc }) => [asc(emar.scheduledTime)],
  });

  return records;
}
