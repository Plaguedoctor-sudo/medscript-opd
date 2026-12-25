import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { prescriptions, patients, clinicSettings } from '@/db/schema';
import { decryptPatientFields } from '@/lib/patient-phi';
import { prescriptionToFhirBundle, type FhirMedicationRequest } from '@/lib/fhir/fhir-converter';
import { fhirOutcome, guardFhirRequest } from '@/lib/fhir/fhir-guard';
import { logAuditEvent } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = await guardFhirRequest(['prescription:view'], 'MedicationRequest read');
  if (!guard.ok) return guard.response;
  const { role } = guard;
  const { id } = await ctx.params;
  const match = id.match(/^medreq-rx-(\d+)-(\d+)$/);
  if (!match) return fhirOutcome(400, 'invalid', 'Invalid MedicationRequest id');
  const prescriptionId = Number(match[1]);

  const rx = await db.query.prescriptions.findFirst({ where: eq(prescriptions.id, prescriptionId) });
  if (!rx) return fhirOutcome(404, 'not-found', 'MedicationRequest not found');
  const patient = await db.query.patients.findFirst({ where: eq(patients.id, rx.patientId) });
  if (!patient) return fhirOutcome(404, 'not-found', 'MedicationRequest not found');
  const settings = await db.query.clinicSettings.findFirst({ where: eq(clinicSettings.id, 1) });

  const bundle = prescriptionToFhirBundle({
    prescription: rx,
    patient: decryptPatientFields(patient),
    doctor: settings ? { name: settings.doctorName, regNumber: settings.regNumber } : null,
  });
  const resource = bundle.entry
    .map((e) => e.resource as FhirMedicationRequest)
    .find((r) => r.resourceType === 'MedicationRequest' && r.id === id);
  if (!resource) return fhirOutcome(404, 'not-found', 'MedicationRequest not found');

  await logAuditEvent({
    action: 'PRESCRIPTION_VIEWED',
    actorRole: role.toUpperCase(),
    details: `FHIR R4 MedicationRequest direct read: ${id}`,
    status: 'SUCCESS',
  });
  return Response.json(resource, { headers: { 'Cache-Control': 'no-store', 'X-FHIR-Version': '4.0.1' } });
}
