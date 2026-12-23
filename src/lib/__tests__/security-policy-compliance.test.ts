import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import { safeCompare, hashPin, verifyPinHash } from '@/lib/auth';
import {
  checkPinRateLimit,
  recordFailedPinAttempt,
  resetPinRateLimit,
} from '@/lib/rate-limiter';
import { maskAbhaId, maskPhoneNumber, maskPatientName } from '@/lib/phi-sanitizer';
import { sqlite } from '@/db';
import nextConfig from '../../../next.config';

describe('SECURITY.md Policy Compliance & Verification', () => {
  describe('1. Medical Data Privacy & Architecture Principles', () => {
    it('enforces local sovereignty with local SQLite database file', () => {
      const dbPath = process.env.DATABASE_PATH || path.resolve(process.cwd(), 'sqlite.db');
      expect(fs.existsSync(dbPath)).toBe(true);
      expect(path.isAbsolute(dbPath)).toBe(true);
    });

    it('sanitizes and masks patient identifiers to prohibit unmasked PHI leakage', () => {
      const patientName = 'Aarav Patel';
      const phone = '9876543210';
      const abha = '14-2345-6789-0123';

      expect(maskPatientName(patientName)).toBe('A**** P****');
      expect(maskPhoneNumber(phone)).toBe('******3210');
      expect(maskAbhaId(abha)).toBe('14-XXXX-XXXX-0123');
    });
  });

  describe('2. Defense in Depth: Constant-Time PIN Verification (CWE-208)', () => {
    it('evaluates string comparisons in constant-time without length or content leaks', () => {
      const pin = '482910';
      const identical = '482910';
      const differentSameLength = '482911';
      const differentShorter = '4829';
      const differentLonger = '48291099';

      expect(safeCompare(pin, identical)).toBe(true);
      expect(safeCompare(pin, differentSameLength)).toBe(false);
      expect(safeCompare(pin, differentShorter)).toBe(false);
      expect(safeCompare(pin, differentLonger)).toBe(false);
      expect(safeCompare(pin, null as unknown as string)).toBe(false);
      expect(safeCompare(undefined as unknown as string, pin)).toBe(false);
      expect(safeCompare('', '')).toBe(true);
    });

    it('hashes PIN with scrypt and verifies correctly in constant time', () => {
      const pin = '739104';
      const hashed = hashPin(pin);

      expect(hashed).toMatch(/^scrypt:v1:[a-f0-9]{32}:[a-f0-9]{64}$/);
      expect(verifyPinHash(pin, hashed)).toBe(true);
      expect(verifyPinHash('000000', hashed)).toBe(false);
      expect(verifyPinHash('', hashed)).toBe(false);
      expect(verifyPinHash(pin, '')).toBe(false);
      expect(verifyPinHash(pin, 'invalid-hash-structure')).toBe(false);
    });
  });

  describe('3. Defense in Depth: Rate-Limited Consultation Desk Authentication', () => {
    const testIp = '10.254.254.99';

    beforeEach(() => {
      resetPinRateLimit(testIp);
    });

    it('enforces 5 failed attempts -> 5-minute lockout policy', () => {
      // First 4 failed attempts should not lock out
      for (let i = 1; i <= 4; i++) {
        const attempt = recordFailedPinAttempt(testIp);
        expect(attempt.isLocked).toBe(false);
        expect(attempt.remainingAttempts).toBe(5 - i);
      }

      // 5th failed attempt triggers the 5-minute lockout
      const fifthAttempt = recordFailedPinAttempt(testIp);
      expect(fifthAttempt.isLocked).toBe(true);
      expect(fifthAttempt.remainingAttempts).toBe(0);
      expect(fifthAttempt.retryAfterSeconds).toBeGreaterThanOrEqual(290);
      expect(fifthAttempt.retryAfterSeconds).toBeLessThanOrEqual(300);

      // Subsequent checks during lockout must be blocked
      const checkStatus = checkPinRateLimit(testIp);
      expect(checkStatus.allowed).toBe(false);
      expect(checkStatus.remainingAttempts).toBe(0);

      // Successful verification resets rate limit
      resetPinRateLimit(testIp);
      const afterReset = checkPinRateLimit(testIp);
      expect(afterReset.allowed).toBe(true);
      expect(afterReset.remainingAttempts).toBe(5);
    });
  });

  describe('4. Defense in Depth: Strict POSIX File Permissions', () => {
    it('enforces chmod 600 on SQLite database files and chmod 700 on backup directories', () => {
      const dbPath = process.env.DATABASE_PATH || path.resolve(process.cwd(), 'sqlite.db');
      const backupsDir = path.resolve(process.cwd(), 'backups');

      if (process.platform !== 'win32') {
        const dbStat = fs.statSync(dbPath);
        const dbPerm = (dbStat.mode & 0o777).toString(8);
        expect(dbPerm).toBe('600');

        if (fs.existsSync(backupsDir)) {
          const backupStat = fs.statSync(backupsDir);
          const backupPerm = (backupStat.mode & 0o777).toString(8);
          expect(backupPerm).toBe('700');
        }
      } else {
        expect(fs.existsSync(dbPath)).toBe(true);
      }
    });
  });

  describe('5. Defense in Depth: Hardened HTTP Security Headers & Anti-Caching', () => {
    it('exports hardened security headers including X-Frame-Options, nosniff, and CSP', async () => {
      expect(nextConfig.headers).toBeDefined();
      const headersConfig = await nextConfig.headers!();

      // Check root headers
      const rootRule = headersConfig.find((h) => h.source === '/:path*');
      expect(rootRule).toBeDefined();
      const headersMap = new Map(rootRule!.headers.map((h) => [h.key, h.value]));

      expect(headersMap.get('X-Frame-Options')).toBe('DENY');
      expect(headersMap.get('X-Content-Type-Options')).toBe('nosniff');
      expect(headersMap.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
      expect(headersMap.get('Content-Security-Policy')).toBeDefined();

      // Check anti-caching rule for clinical endpoints
      const clinicalRule = headersConfig.find(
        (h) => h.source.includes('prescription') || h.source.includes('patient')
      );
      expect(clinicalRule).toBeDefined();
      const clinicalHeadersMap = new Map(clinicalRule!.headers.map((h) => [h.key, h.value]));
      expect(clinicalHeadersMap.get('Cache-Control')).toContain('no-store');
      expect(clinicalHeadersMap.get('Cache-Control')).toContain('no-cache');
    });
  });

  describe('6. Defense in Depth: Immutable Local Audit Logging', () => {
    it('prevents tampering or deleting audit logs via SQLite triggers', () => {
      const now = Date.now();
      const insertResult = sqlite
        .prepare(
          'INSERT INTO audit_logs (timestamp, action, details, ip_address, status) VALUES (?, ?, ?, ?, ?)'
        )
        .run(now, 'SECURITY_TEST_AUDIT', 'Immutable verification test', '127.0.0.1', 'SUCCESS');

      const logId = insertResult.lastInsertRowid;
      expect(logId).toBeDefined();

      // Attempting to UPDATE an audit log row must fail
      expect(() => {
        sqlite
          .prepare("UPDATE audit_logs SET details = 'Tampered log content' WHERE id = ?")
          .run(logId);
      }).toThrow(/cannot be altered/i);

      // Attempting to DELETE an audit log row must fail
      expect(() => {
        sqlite.prepare('DELETE FROM audit_logs WHERE id = ?').run(logId);
      }).toThrow(/cannot be deleted/i);

      // Verify the record remained intact
      const record = sqlite
        .prepare('SELECT action, details FROM audit_logs WHERE id = ?')
        .get(logId) as { action: string; details: string };
      expect(record.action).toBe('SECURITY_TEST_AUDIT');
      expect(record.details).toBe('Immutable verification test');
    });
  });

  describe('7. Supply Chain Integrity & Software Bill of Materials (SBOM)', () => {
    it('validates CycloneDX v1.6 SBOM (bom.json) compliance', () => {
      const bomPath = path.resolve(process.cwd(), 'bom.json');
      expect(fs.existsSync(bomPath)).toBe(true);

      const bomContent = JSON.parse(fs.readFileSync(bomPath, 'utf8'));
      expect(bomContent.bomFormat).toBe('CycloneDX');
      expect(['1.6', '1.7']).toContain(bomContent.specVersion);
      expect(bomContent.$schema).toMatch(/cyclonedx\.org\/schema\/bom-1\.[67]\.schema\.json/);
      expect(bomContent.metadata).toBeDefined();
      expect(bomContent.components).toBeDefined();
      expect(Array.isArray(bomContent.components)).toBe(true);
      expect(bomContent.components.length).toBeGreaterThan(0);
    });

    it('verifies CI security audit and SBOM generation scripts in package.json', () => {
      const pkgPath = path.resolve(process.cwd(), 'package.json');
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

      expect(pkg.scripts['audit:ci']).toBeDefined();
      expect(pkg.scripts['audit:ci']).toContain('--audit-level=high');
      expect(pkg.scripts['sbom']).toBeDefined();
      expect(pkg.scripts['sbom']).toContain('@cyclonedx/cyclonedx-npm');
      expect(pkg.scripts['postbuild']).toBe('npm run sbom');
    });
  });

  describe('8. Separation of Duties: Staff User Governance (SEC-02 / CWE-269)', () => {
    it('restricts staff user management authority exclusively to admin_doctor', async () => {
      const { createStaffUser, updateStaffUser, toggleStaffUserStatus, deleteStaffUser } = await import('@/app/login/actions');
      const auth = await import('@/lib/auth');

      // Mock authenticated caller role as standard 'doctor'
      const spyAuth = vi.spyOn(auth, 'isAuthenticated').mockResolvedValue(true);
      const spyRole = vi.spyOn(auth, 'getCurrentUserRole').mockResolvedValue('doctor');

      const createRes = await createStaffUser({
        loginId: 'rogue_admin',
        password: 'ValidPassword123!',
        name: 'Rogue Account',
        role: 'admin_doctor',
      });
      expect(createRes.success).toBe(false);
      expect(createRes.error).toContain('Only the Chief Medical Officer (Admin Doctor)');

      const updateRes = await updateStaffUser(1, {
        name: 'Compromised Name',
        role: 'doctor',
      });
      expect(updateRes.success).toBe(false);
      expect(updateRes.error).toContain('Only the Chief Medical Officer (Admin Doctor)');

      const toggleRes = await toggleStaffUserStatus(1, false);
      expect(toggleRes.success).toBe(false);
      expect(toggleRes.error).toContain('Only the Chief Medical Officer (Admin Doctor)');

      const deleteRes = await deleteStaffUser(1);
      expect(deleteRes.success).toBe(false);
      expect(deleteRes.error).toContain('Only the Chief Medical Officer (Admin Doctor)');

      spyRole.mockRestore();
      spyAuth.mockRestore();
    });
  });

  describe('9. Gateway Verified IP Token Hardening (SEC-06 / CWE-290)', () => {
    it('signs and verifies gateway IP signatures correctly', async () => {
      const { signGatewayIp, verifyGatewaySignature } = await import('@/lib/auth');
      const testSecret = 'secret-gateway-token-1234567890abcdef';
      const sig = signGatewayIp('127.0.0.1', testSecret);
      expect(sig).toBeDefined();
      expect(sig.length).toBe(64);

      expect(verifyGatewaySignature('127.0.0.1', sig, testSecret)).toBe(true);
      expect(verifyGatewaySignature('192.168.1.100', sig, testSecret)).toBe(false);
      expect(verifyGatewaySignature('127.0.0.1', 'invalid-sig', testSecret)).toBe(false);
      expect(verifyGatewaySignature('127.0.0.1', null, testSecret)).toBe(false);
      expect(verifyGatewaySignature('127.0.0.1', '', testSecret)).toBe(false);
    });

    it('strips spoofed x-medscript-verified-ip header in Next.js proxy when gateway signature is missing or invalid', async () => {
      const { proxy } = await import('@/proxy');
      const { NextRequest } = await import('next/server');
      const { signGatewayIp } = await import('@/lib/auth');

      process.env.INTERNAL_GATEWAY_SECRET = 'active-production-gateway-secret-32-bytes-long';

      // 1. Inbound request with spoofed header but no signature
      const reqSpoofed = new NextRequest('http://localhost:3000/api/patients', {
        headers: {
          'x-medscript-verified-ip': '127.0.0.1',
        },
      });
      const resSpoofed = await proxy(reqSpoofed);
      // In NextResponse.next({ request: { headers } }), Next.js passes modified headers downstream
      // or strips deleted headers from request header overrides
      expect(resSpoofed.headers.get('x-middleware-request-x-medscript-verified-ip')).toBeNull();

      // 2. Inbound request with valid signature
      const validSig = signGatewayIp('127.0.0.1', process.env.INTERNAL_GATEWAY_SECRET);
      const reqValid = new NextRequest('http://localhost:3000/api/patients', {
        headers: {
          'x-medscript-verified-ip': '127.0.0.1',
          'x-medscript-gateway-sig': validSig,
        },
      });
      const resValid = await proxy(reqValid);
      expect(resValid.status).toBe(200);

      delete process.env.INTERNAL_GATEWAY_SECRET;
    });
  });
});
