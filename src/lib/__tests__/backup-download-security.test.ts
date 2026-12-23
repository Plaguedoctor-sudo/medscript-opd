import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { GET, POST } from '@/app/api/backup/download/route';
import { createSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth';
import { sqlite } from '@/db';

let mockSessionToken: string | null = null;

vi.mock('next/headers', () => ({
  cookies: vi.fn().mockImplementation(async () => ({
    get: vi.fn().mockImplementation((name: string) => {
      if (name === SESSION_COOKIE_NAME && mockSessionToken) {
        return { value: mockSessionToken };
      }
      return undefined;
    }),
  })),
}));

describe('SEC-08: Eliminate Query-String Passphrase Exposure in Database Backup Download Route', () => {
  beforeEach(() => {
    // Clear backup rate limits for local testing
    sqlite.prepare("DELETE FROM rate_limits WHERE key LIKE '%admin%'").run();
    sqlite.prepare("UPDATE clinic_settings SET lockdown_active = 0, deception_mode_active = 0 WHERE id = 1").run();
  });

  afterEach(() => {
    mockSessionToken = null;
    sqlite.prepare("UPDATE clinic_settings SET lockdown_active = 0, deception_mode_active = 0 WHERE id = 1").run();
  });

  it('rejects unauthorized unauthenticated or non-admin requests with 403', async () => {
    mockSessionToken = null;
    const req = new Request('http://localhost:3000/api/backup/download');
    const res = await GET(req);
    expect(res.status).toBe(403);

    // Nurse session token
    mockSessionToken = createSessionToken('nurse', 0, '127.0.0.1');
    const postReq = new Request('http://localhost:3000/api/backup/download', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ encrypted: true }),
    });
    const postRes = await POST(postReq);
    expect(postRes.status).toBe(403);
  });

  it('rejects GET requests carrying custom passphrase in query string (CWE-598)', async () => {
    mockSessionToken = createSessionToken('admin_doctor', 0, '127.0.0.1');
    const req = new Request('http://localhost:3000/api/backup/download?encrypted=true&passphrase=DeprecatedQueryKey123');
    const res = await GET(req);

    expect(res.status).toBe(400);
    const body = await res.text();
    expect(body).toContain('prohibited (CWE-598)');
  });

  it('securely handles custom passphrase via POST body and does not log passphrase in audit log', async () => {
    mockSessionToken = createSessionToken('admin_doctor', 0, '127.0.0.1');
    const secretPassphrase = 'UltraSecurePostVaultPassphrase2026!';

    const req = new Request('http://localhost:3000/api/backup/download', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        encrypted: true,
        passphrase: secretPassphrase,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/octet-stream');
    expect(res.headers.get('X-Encryption-Standard')).toBe('AES-256-GCM-SCRYPT');

    const buffer = await res.arrayBuffer();
    expect(buffer.byteLength).toBeGreaterThan(0);

    // Verify audit logs reflect download with indicator but NEVER leak the cleartext passphrase
    const auditRow = sqlite
      .prepare("SELECT details FROM audit_logs WHERE action = 'BACKUP_SNAPSHOT_DOWNLOADED' ORDER BY id DESC LIMIT 1")
      .get() as { details: string } | undefined;

    expect(auditRow).toBeDefined();
    expect(auditRow?.details).toContain('[custom key provided]');
    expect(auditRow?.details).not.toContain(secretPassphrase);
  });

  it('serves synthetic decoy honeypot archive when authenticated admin requests during lockdown', async () => {
    mockSessionToken = createSessionToken('admin_doctor', 0, '127.0.0.1');
    sqlite.prepare("UPDATE clinic_settings SET lockdown_active = 1 WHERE id = 1").run();

    const req = new Request('http://localhost:3000/api/backup/download', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ encrypted: false }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Security-Sentinel')).toBe('ACTIVE-DECEPTION-ENGAGED');
  });
});
