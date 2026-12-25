import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { patients } from '@/db/schema';
import { decryptPatientFields } from '@/lib/patient-phi';
import { patientToFhir } from '@/lib/fhir/fhir-converter';
import { fhirOutcome, guardFhirRequest } from '@/lib/fhir/fhir-guard';
import { logAuditEvent } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = await guardFhirRequest(['patient:view'], 'Patient read');
  if (!guard.ok) return guard.response;
  const { role } = guard;
  const { id } = await ctx.params;
  const patientId = Number(id.replace(/^pt-/, ''));
  if (!Number.isSafeInteger(patientId) || patientId <= 0) {
    return fhirOutcome(400, 'invalid', 'Invalid Patient id');
  }
  const row = await db.query.patients.findFirst({ where: eq(patients.id, patientId) });
  if (!row) return fhirOutcome(404, 'not-found', 'Patient not found');
  const resource = patientToFhir(decryptPatientFields(row));

  await logAuditEvent({
    action: 'PATIENT_VIEWED',
    actorRole: role.toUpperCase(),
    details: `FHIR R4 Patient direct read: ${id}`,
    status: 'SUCCESS',
  });
  return Response.json(resource, { headers: { 'Cache-Control': 'no-store', 'X-FHIR-Version': '4.0.1' } });
}
