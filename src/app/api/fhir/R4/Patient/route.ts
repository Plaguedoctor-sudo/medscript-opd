import { NextResponse } from 'next/server';
import { isAuthenticated, getCurrentUserRole, canDo } from '@/lib/auth';
import { db } from '@/db';
import { patients } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { patientToFhir, patientToMinimalFhir, FhirBundle } from '@/lib/fhir/fhir-converter';
import { decryptPatientFields, matchesPatientQuery } from '@/lib/patient-phi';
import { logAuditEvent } from '@/lib/audit';

import { getClientIp, checkFhirQueryRateLimit, recordFhirQueryAttempt } from '@/lib/rate-limiter';

export async function GET(request: Request) {
  const clientIp = await getClientIp();
  const rateLimitStatus = checkFhirQueryRateLimit(clientIp);
  if (!rateLimitStatus.allowed) {
    await logAuditEvent({
      action: 'SECURITY_ALERT_TRIGGERED',
      actorRole: 'ANONYMOUS',
      details: `FHIR query rate limit exceeded from IP ${clientIp}. Potential bulk demographic scraping blocked.`,
      status: 'FAILURE',
      ipAddress: clientIp,
    });
    return NextResponse.json(
      {
        resourceType: 'OperationOutcome',
        issue: [
          {
            severity: 'error',
            code: 'throttled',
            diagnostics: `Rate limit exceeded: Too many queries. Retry in ${rateLimitStatus.retryAfterSeconds} seconds.`,
          },
        ],
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(rateLimitStatus.retryAfterSeconds || 60),
        },
      }
    );
  }
  recordFhirQueryAttempt(clientIp);

  const authed = await isAuthenticated();
  const role = await getCurrentUserRole();

  if (!authed) {
    return NextResponse.json(
      {
        resourceType: 'OperationOutcome',
        issue: [
          {
            severity: 'error',
            code: 'login',
            diagnostics: 'Authentication required to access FHIR R4 Patient resources.',
          },
        ],
      },
      { status: 401 }
    );
  }

  if (!canDo(role, 'patient:view')) {
    await logAuditEvent({
      action: 'PATIENT_VIEWED',
      actorRole: role.toUpperCase(),
      details: 'Unauthorized FHIR Patient resource query blocked (role lacks patient:view)',
      status: 'FAILURE',
    });
    return NextResponse.json(
      {
        resourceType: 'OperationOutcome',
        issue: [
          {
            severity: 'error',
            code: 'forbidden',
            diagnostics: 'Forbidden: Insufficient privileges to query FHIR patient demographics.',
          },
        ],
      },
      { status: 403 }
    );
  }

  const url = new URL(request.url);
  const idParam = url.searchParams.get('_id') || url.searchParams.get('id');
  const identifierParam = url.searchParams.get('identifier');
  const nameParam = url.searchParams.get('name');

  try {
    let rows: typeof patients.$inferSelect[] = [];

    if (idParam) {
      const cleanId = parseInt(idParam.replace(/^pt-/, ''), 10);
      if (!isNaN(cleanId)) {
        rows = await db.select().from(patients).where(eq(patients.id, cleanId)).limit(1);
      }
    } else if (identifierParam) {
      // Minimum necessary: only MRN lookup is permitted on broad searches.
      rows = await db
        .select()
        .from(patients)
        .where(eq(patients.regNo, identifierParam))
        .limit(5);
    } else if (nameParam) {
      const allRows = await db.select().from(patients);
      rows = allRows
        .map((p) => decryptPatientFields(p))
        .filter((p) => matchesPatientQuery({ name: p.name }, nameParam))
        .slice(0, 5);
    } else {
      // Default searches return a minimal bundle, never full demographics.
      rows = await db.select().from(patients).limit(5);
    }

    const includeFullDemographics = Boolean(idParam);
    const fhirPatients = rows.map((raw) => {
      const p = decryptPatientFields(raw);
      return includeFullDemographics ? patientToFhir(p) : patientToMinimalFhir(p);
    });

    await logAuditEvent({
      action: 'PATIENT_VIEWED',
      actorRole: role ? role.toUpperCase() : 'DOCTOR',
      details: `FHIR R4 Patient search executed (${rows.length} resources returned)`,
      status: 'SUCCESS',
    });

    const bundle: FhirBundle = {
      resourceType: 'Bundle',
      id: `bundle-patients-${Date.now()}`,
      meta: {
        lastUpdated: new Date().toISOString(),
      },
      type: 'searchset',
      total: fhirPatients.length,
      entry: fhirPatients.map((p) => ({
        fullUrl: `https://medscript.org/fhir/R4/Patient/${p.id}`,
        resource: p,
      })),
    };

    return NextResponse.json(bundle, {
      status: 200,
      headers: {
        'Content-Type': 'application/fhir+json; charset=utf-8',
        'X-FHIR-Version': '4.0.1',
      },
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Unknown FHIR internal error';
    return NextResponse.json(
      {
        resourceType: 'OperationOutcome',
        issue: [
          {
            severity: 'fatal',
            code: 'exception',
            diagnostics: errorMsg,
          },
        ],
      },
      { status: 500 }
    );
  }
}
