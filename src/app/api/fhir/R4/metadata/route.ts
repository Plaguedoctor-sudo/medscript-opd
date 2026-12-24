import { NextResponse } from 'next/server';
import { isAuthenticated, getCurrentUserRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isAuthenticated()) || !(await getCurrentUserRole())) {
    return NextResponse.json(
      { resourceType: 'OperationOutcome', issue: [{ severity: 'error', code: 'forbidden', diagnostics: 'Authentication required' }] },
      { status: 401 }
    );
  }
  return NextResponse.json({
    resourceType: 'CapabilityStatement',
    status: 'active',
    date: '2026-12-24',
    kind: 'instance',
    software: { name: 'MedScript OPD', version: '1.2.0' },
    implementation: { description: 'Offline-first clinic EMR FHIR R4 read API' },
    fhirVersion: '4.0.1',
    format: ['json'],
    rest: [{
      mode: 'server',
      security: { cors: false, service: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/restful-security-service', code: 'OAuth' }] }] },
      resource: [
        { type: 'Patient', interaction: [{ code: 'read' }, { code: 'search-type' }] },
        { type: 'Observation', interaction: [{ code: 'read' }, { code: 'search-type' }] },
        { type: 'MedicationRequest', interaction: [{ code: 'search-type' }] },
        { type: 'Bundle', interaction: [{ code: 'read' }] },
        { type: 'CodeSystem', interaction: [{ code: 'search-type' }] },
      ],
    }],
  });
}
