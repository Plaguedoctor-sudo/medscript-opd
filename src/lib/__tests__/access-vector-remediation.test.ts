import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';
import {
  budgetForPath,
  DEVICE_INGEST_ROUTE_BUDGET,
  LAN_SYNC_ROUTE_BUDGET,
  EXPORT_ROUTE_BUDGET,
} from '@/lib/request-budgets';

function src(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
}

describe('Access-vector remediation (M3, M4, M6, M8, L1, H2)', () => {
  it('applies body/rate budgets to ingest and LAN sync routes', () => {
    expect(budgetForPath('/api/lan-mirror/sync')).toEqual(LAN_SYNC_ROUTE_BUDGET);
    expect(budgetForPath('/api/devices/telemetry')).toEqual(DEVICE_INGEST_ROUTE_BUDGET);
    expect(budgetForPath('/api/lan-mirror/heartbeat')).toEqual(DEVICE_INGEST_ROUTE_BUDGET);
    expect(budgetForPath('/api/mesh/delta-sync')).toEqual(DEVICE_INGEST_ROUTE_BUDGET);
    expect(budgetForPath('/api/fhir/R4/Patient')).toEqual(EXPORT_ROUTE_BUDGET);
    expect(budgetForPath('/api/unknown')).toBeNull();

    const proxy = src('src/proxy.ts');
    expect(proxy).toContain('readBoundedBody(request, budget.maxBodyBytes)');
    expect(proxy).toContain('MAX_INSPECTED_BODY_BYTES');
  });

  it('gates full database snapshot export behind mTLS, enabled mirroring and rate limiting', () => {
    const sync = src('src/app/api/lan-mirror/sync/route.ts');
    expect(sync).toContain("config.role === 'STANDALONE'");
    expect(sync).toContain('checkFhirQueryRateLimit');
    expect(sync).toContain('authorizeSync(request, true)');
    expect(sync).toContain("error: 'MTLS_REQUIRED'");
    expect(sync).toContain('auth.useMtls');
    expect(sync).not.toContain("request.headers.get('x-medscript-verified-ip')");
  });

  it('rejects unsalted legacy backup-code hashes', () => {
    const totp = src('src/lib/totp.ts');
    expect(totp).toContain('Fail closed on unsalted legacy SHA-256 hashes');
    expect(totp).not.toContain("createHash('sha256').update(`medscript:backup:");
  });

  it('derives clinical attribution from the authenticated session and validates care-context references', () => {
    const ped = src('src/app/actions/pediatric-actions.ts');
    expect(ped).toContain('const recordedByDoctor = isDoctor(role) ? (currentUser?.name || null) : null;');
    expect(ped).toContain('const administeredBy = currentUser?.name');
    expect(ped).not.toContain('data.administeredBy.trim()');
    const abdm = src('src/app/actions/abdm-actions.ts');
    expect(abdm).toContain("action: 'ABDM_CARE_CONTEXT_LINKED'");
    expect(abdm).toContain('SELECT id FROM prescriptions WHERE id = ? AND patient_id = ?');
    expect(abdm).toContain('SELECT id FROM ipd_admissions WHERE id = ? AND patient_id = ?');
  });

  it('clears prescription drafts on desk lock and fails closed on file-backed production keys', () => {
    for (const file of ['src/components/LockDeskButton.tsx', 'src/components/IdleAutoLock.tsx']) {
      expect(src(file)).toContain('sanitizeClientSession({ clearDrafts: true })');
    }
    expect(src('scripts/boot-security-check.ts')).toContain('MEDSCRIPT_ALLOW_FILE_KMS');
    expect(src('scripts/boot-security-check.ts')).toContain('file-backed software KMS keys are prohibited in production');
  });
});
