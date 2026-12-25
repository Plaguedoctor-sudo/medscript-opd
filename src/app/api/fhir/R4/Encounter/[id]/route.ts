import { NextResponse } from 'next/server';
import { sqlite } from '@/db';
import { isAuthenticated, getCurrentUserRole, canDo } from '@/lib/auth';
import { logAuditEvent } from '@/lib/audit';
import { mapEncounter, type EncounterRow } from '@/lib/clinical/encounter-spine';
import { encounterToFhir } from '@/lib/fhir/fhir-spine';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const role = await getCurrentUserRole();
  if (!(await isAuthenticated()) || !role || !canDo(role, 'patient:view')) {
    return NextResponse.json(
      { resourceType: 'OperationOutcome', issue: [{ severity: 'error', code: 'forbidden', diagnostics: 'Authentication required' }] },
      { status: 401 }
    );
  }
  const { id } = await ctx.params;
  const uuidOrId = /^[0-9]+$/.test(id) ? Number(id) : id;
  const row = (typeof uuidOrId === 'number'
    ? sqlite.prepare('SELECT * FROM encounters WHERE id = ?').get(uuidOrId)
    : sqlite.prepare('SELECT * FROM encounters WHERE uuid = ?').get(id)) as EncounterRow | undefined;
  if (!row) {
    return NextResponse.json(
      { resourceType: 'OperationOutcome', issue: [{ severity: 'error', code: 'not-found', diagnostics: 'Encounter not found' }] },
      { status: 404 }
    );
  }
  await logAuditEvent({ action: 'FHIR_QUERY', actorRole: role,
    details: `FHIR R4 Encounter read: ${id}`, status: 'SUCCESS' });
  return NextResponse.json(encounterToFhir(mapEncounter(row)), { headers: { 'Cache-Control': 'no-store' } });
}
