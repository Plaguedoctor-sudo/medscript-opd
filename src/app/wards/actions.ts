'use server';

import { db } from '@/db';
import { hospitalBeds, hospitalWards, ipdAdmissions, patients } from '@/db/schema';
import { eq, and, inArray } from 'drizzle-orm';
import { requirePermission } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import { decryptPhi } from '@/lib/crypto-storage';

export interface WardMapData {
  wards: Array<{
    id: number;
    name: string;
    type: string;
    floor: string;
    totalBeds: number;
    occupiedBeds: number;
  }>;
  beds: Array<{
    id: number;
    wardId: number;
    wardName: string;
    bedNumber: string;
    status: string;
    patientName: string | null;
    patientRegNo: string | null;
    currentAdmissionId: number | null;
  }>;
}

export async function getWardMapDataAction(): Promise<WardMapData> {
  await requirePermission('ipd:view');
  const wards = await db.select().from(hospitalWards);
  const beds = await db.select().from(hospitalBeds);
  const admissionIds = beds
    .map((bed) => bed.currentAdmissionId)
    .filter((id): id is number => typeof id === 'number');
  const admissions = admissionIds.length
    ? await db
        .select({
          id: ipdAdmissions.id,
          patientId: ipdAdmissions.patientId,
          patientName: patients.name,
          patientRegNo: patients.regNo,
        })
        .from(ipdAdmissions)
        .innerJoin(patients, eq(ipdAdmissions.patientId, patients.id))
        .where(inArray(ipdAdmissions.id, admissionIds))
    : [];
  const byId = new Map(admissions.map((admission) => [admission.id, admission]));

  return {
    wards: wards.map((ward) => ({
      id: ward.id,
      name: ward.name,
      type: ward.type,
      floor: ward.floor,
      totalBeds: ward.totalBeds,
      occupiedBeds: beds.filter(
        (bed) => bed.wardId === ward.id && bed.status === 'OCCUPIED'
      ).length,
    })),
    beds: beds.map((bed) => {
      const admission = bed.currentAdmissionId ? byId.get(bed.currentAdmissionId) : undefined;
      const rawName = admission?.patientName ?? bed.patientName;
      return {
        id: bed.id,
        wardId: bed.wardId,
        wardName: bed.wardName,
        bedNumber: bed.bedNumber,
        status: bed.status,
        patientName: rawName ? decryptPhi(rawName) : null,
        patientRegNo: admission?.patientRegNo ?? bed.patientRegNo,
        currentAdmissionId: bed.currentAdmissionId,
      };
    }),
  };
}

export async function updateWardBedStatusAction(
  bedId: number,
  status: 'VACANT' | 'OCCUPIED' | 'CLEANING' | 'MAINTENANCE' | 'RESERVED'
): Promise<{ success: boolean; error?: string }> {
  const role = await requirePermission('ipd:admit_discharge');
  await db
    .update(hospitalBeds)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(hospitalBeds.id, bedId)));
  await logAuditEvent({
    action: 'SYSTEM_CONFIG_UPDATED',
    actorRole: role,
    details: `Ward bed ${bedId} status set to ${status}.`,
    status: 'SUCCESS',
  });
  return { success: true };
}
