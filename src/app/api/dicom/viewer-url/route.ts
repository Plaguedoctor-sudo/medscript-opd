import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SESSION_COOKIE_NAME, parseSessionToken, getCurrentUserRole, canDo } from '@/lib/auth';
import { getClientIp } from '@/lib/rate-limiter';
import { logAuditEvent } from '@/lib/audit';
import { buildViewerUrl } from '@/lib/dicom/viewer-config';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const session = parseSessionToken(token, await getClientIp());
  const role = await getCurrentUserRole();
  if (!session.valid || !role || (!canDo(role, 'diagnostic:view') && !canDo(role, 'lab:view'))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  const studyUid = new URL(request.url).searchParams.get('studyUid') || '';
  const url = buildViewerUrl(studyUid);
  if (!url) {
    return NextResponse.json(
      { error: 'invalid_study_or_viewer_not_configured' },
      { status: 400 }
    );
  }
  await logAuditEvent({ action: 'FHIR_QUERY', actorRole: role,
    details: `Opened DICOM viewer for study ${studyUid.slice(0, 32)}`, status: 'SUCCESS' });
  return NextResponse.json({ url }, { headers: { 'Cache-Control': 'no-store' } });
}
