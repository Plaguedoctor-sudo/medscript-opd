import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

let storedCookies: Record<string, string> = {};
let mockVerifiedIp = '127.0.0.1';

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn().mockImplementation(async () => ({
    get: vi.fn().mockImplementation((name: string) =>
      storedCookies[name] ? { value: storedCookies[name] } : undefined
    ),
    set: vi.fn().mockImplementation((name: string, value: string) => {
      storedCookies[name] = value;
    }),
    delete: vi.fn().mockImplementation((name: string) => {
      delete storedCookies[name];
    }),
  })),
  headers: vi.fn().mockImplementation(async () => ({
    get: vi.fn().mockImplementation((name: string) => {
      if (name === 'x-medscript-verified-ip') return mockVerifiedIp;
      if (name === 'x-forwarded-proto') return 'https';
      return null;
    }),
  })),
}));

import { sqlite } from '@/db';
import { proxy } from '@/proxy';
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  getSecurityConfig,
  getSessionSecret,
  hashPin,
  isAuthenticated,
  parseSessionToken,
} from '@/lib/auth';
import {
  confirmAndEnableMfaAction,
  disableMfaAction,
  elevateToAdminDoctorAction,
  loginWithCredentials,
  loginWithPin,
  setupMfaAction,
  updateSecuritySettings,
} from '@/app/login/actions';
import {
  generateBase32Secret,
  generateTotpCode,
} from '@/lib/totp';
import {
  buildMerkleTree,
  merkleInclusionProof,
  verifyMerkleInclusion,
} from '@/lib/merkle-audit';
import {
  generateAuthoritativeClinicalSeal,
  generateDoctorKeyPair,
  verifyAuthoritativeClinicalSeal,
} from '@/lib/doctor-pki';
import { verifySecondaryStaffPin } from '@/lib/dual-custody';
import { getCertificateByAnyIdAction } from '@/app/actions/certificate-actions';

interface ClinicSettingsBackup {
  pin_hash: string | null;
  staff_pin_hash: string | null;
  security_enabled: number | null;
  mfa_enabled: number | null;
  mfa_secret: string | null;
  mfa_backup_codes: string | null;
}

describe('Security Logic Flaws & Hardening Regressions', () => {
  let originalSettings: ClinicSettingsBackup | undefined;
  let adminUser: {
    id: number;
    password_hash: string | null;
    last_login_at: number | null;
    mfa_enabled: number | null;
    mfa_secret: string | null;
    mfa_backup_codes: string | null;
  } | undefined;

  beforeAll(() => {
    originalSettings = sqlite
      .prepare(
        'SELECT pin_hash, staff_pin_hash, security_enabled, mfa_enabled, mfa_secret, mfa_backup_codes FROM clinic_settings WHERE id = 1'
      )
      .get() as ClinicSettingsBackup;
    adminUser = sqlite
      .prepare("SELECT id, password_hash, last_login_at, mfa_enabled, mfa_secret, mfa_backup_codes FROM staff_users WHERE role = 'admin_doctor' AND is_active = 1 LIMIT 1")
      .get() as {
        id: number;
        password_hash: string | null;
        last_login_at: number | null;
        mfa_enabled: number | null;
        mfa_secret: string | null;
        mfa_backup_codes: string | null;
      } | undefined;
  });

  afterAll(() => {
    if (originalSettings) {
      sqlite
        .prepare(
          'UPDATE clinic_settings SET pin_hash = ?, staff_pin_hash = ?, security_enabled = ?, mfa_enabled = ?, mfa_secret = ?, mfa_backup_codes = ? WHERE id = 1'
        )
        .run(
          originalSettings.pin_hash,
          originalSettings.staff_pin_hash,
          originalSettings.security_enabled,
          originalSettings.mfa_enabled,
          originalSettings.mfa_secret,
          originalSettings.mfa_backup_codes
        );
    }
    if (adminUser) {
      sqlite
        .prepare('UPDATE staff_users SET password_hash = ?, last_login_at = ?, mfa_enabled = ?, mfa_secret = ?, mfa_backup_codes = ? WHERE id = ?')
        .run(
          adminUser.password_hash,
          adminUser.last_login_at,
          adminUser.mfa_enabled ?? 0,
          adminUser.mfa_secret ?? null,
          adminUser.mfa_backup_codes ?? null,
          adminUser.id
        );
    }
    sqlite.prepare('DELETE FROM mfa_enrollments').run();
    sqlite.prepare("DELETE FROM rate_limits WHERE key LIKE 'mfa-%' OR key IN ('127.0.0.1', 'pin:master', 'elevate:admin')").run();
  });

  beforeEach(() => {
    storedCookies = {};
    mockVerifiedIp = '127.0.0.1';
    if (adminUser) {
      sqlite
        .prepare('UPDATE staff_users SET mfa_enabled = 0, mfa_secret = NULL, mfa_backup_codes = NULL WHERE id = ?')
        .run(adminUser.id);
    }
    sqlite.prepare('DELETE FROM mfa_enrollments').run();
    sqlite
      .prepare("DELETE FROM rate_limits WHERE key LIKE 'mfa-%' OR key IN ('127.0.0.1', 'pin:master', 'elevate:admin')")
      .run();
  });

  describe('Gateway proxy dotfile canary & header spoofing protections', () => {
    it('blocks dotfile canary probes like /.env and /.git/config instead of skipping as static assets', async () => {
      for (const trapPath of ['/.env', '/.git/config', '/.aws/credentials', '/wp-login.php']) {
        const res = await proxy(new NextRequest(`http://localhost:3000${trapPath}`));
        expect(res.status).toBe(403);
      }
    });

    it('does not crash on malformed percent-encoded paths', async () => {
      const res = await proxy(new NextRequest('http://localhost:3000/patients/%ZZ'));
      expect(res.status).toBe(200);
    });
  });

  describe('Auth & Session Fail-Closed Invariants', () => {
    it('never falls back to doctor when a signed token carries an unknown role', () => {
      const secret = getSessionSecret();
      const ts = String(Date.now());
      const fakeRole = 'super_hacker';
      const sig = crypto
        .createHmac('sha256', secret)
        .update(`session:${ts}:${fakeRole}:1`)
        .digest('hex');
      const parsed = parseSessionToken(`${ts}.${fakeRole}.1.${sig}`);
      expect(parsed.valid).toBe(false);
      expect(parsed.role).toBe('receptionist');
    });

    it('keeps securityEnabled active when factory default PIN 1234 is deleted on a password-provisioned clinic', async () => {
      if (!adminUser) return;
      sqlite.prepare('UPDATE staff_users SET password_hash = ?, last_login_at = ? WHERE id = ?').run(
        hashPin('Doctor@2026!'),
        Date.now(),
        adminUser.id
      );
      sqlite
        .prepare('UPDATE clinic_settings SET pin_hash = NULL, security_enabled = 1 WHERE id = 1')
        .run();

      const config = await getSecurityConfig();
      expect(config.securityEnabled).toBe(true);
      expect(await isAuthenticated()).toBe(false);
    });
  });

  describe('Login, MFA & Settings Authorization Hardening', () => {
    it('enforces dual rate limits on PIN-login MFA challenges', async () => {
      if (!adminUser) return;
      const secret = generateBase32Secret(20);
      sqlite.prepare('UPDATE staff_users SET last_login_at = ? WHERE id = ?').run(Date.now(), adminUser.id);
      sqlite
        .prepare("UPDATE clinic_settings SET pin_hash = ?, security_enabled = 1, mfa_enabled = 1, mfa_secret = ?, mfa_backup_codes = '[]' WHERE id = 1")
        .run(hashPin('4829'), secret);

      for (let i = 0; i < 5; i += 1) {
        const res = await loginWithPin('4829', '/', '000000');
        expect(res.success).toBe(false);
        expect(res.requiresMfa).toBe(true);
        expect(res.role).toBe('admin_doctor');
      }

      const locked = await loginWithPin('4829', '/', generateTotpCode(secret));
      expect(locked.success).toBe(false);
      expect(locked.error).toMatch(/Too many incorrect authenticator codes/);
    });

    it('requires MFA when elevating to admin_doctor if 2FA is active', async () => {
      const secret = generateBase32Secret(20);
      sqlite
        .prepare("UPDATE clinic_settings SET pin_hash = ?, security_enabled = 1, mfa_enabled = 1, mfa_secret = ?, mfa_backup_codes = '[]' WHERE id = 1")
        .run(hashPin('4829'), secret);

      const withoutMfa = await elevateToAdminDoctorAction('4829');
      expect(withoutMfa.success).toBe(false);
      expect(withoutMfa.requiresMfa).toBe(true);

      const withMfa = await elevateToAdminDoctorAction('4829', generateTotpCode(secret));
      expect(withMfa.success).toBe(true);
    });

    it('requires doctor re-authentication for MFA activation/deactivation even when clinic desk PIN is null', async () => {
      if (!adminUser) return;
      sqlite
        .prepare('UPDATE staff_users SET password_hash = ?, last_login_at = ? WHERE id = ?')
        .run(hashPin('Doctor@2026!'), Date.now(), adminUser.id);
      sqlite
        .prepare('UPDATE clinic_settings SET pin_hash = NULL, security_enabled = 1, mfa_enabled = 0, mfa_secret = NULL, mfa_backup_codes = NULL WHERE id = 1')
        .run();

      storedCookies[SESSION_COOKIE_NAME] = createSessionToken('admin_doctor', adminUser.id, '127.0.0.1');

      const setup = await setupMfaAction();
      expect(setup.success).toBe(true);
      const code = generateTotpCode(setup.secret!);

      const rejectedBlank = await confirmAndEnableMfaAction(setup.enrollmentToken!, code, '');
      expect(rejectedBlank.success).toBe(false);

      const enabled = await confirmAndEnableMfaAction(setup.enrollmentToken!, code, 'Doctor@2026!');
      expect(enabled.success).toBe(true);

      const disabled = await disableMfaAction('Doctor@2026!');
      expect(disabled.success).toBe(true);
    });

    it('rejects unauthenticated LAN callers from updateSecuritySettings even when security is disabled', async () => {
      mockVerifiedIp = '192.168.1.55';
      sqlite
        .prepare('UPDATE clinic_settings SET pin_hash = NULL, security_enabled = 0 WHERE id = 1')
        .run();

      const res = await updateSecuritySettings(true, '8391', '8391', 15);
      expect(res.success).toBe(false);
      expect(res.message).toContain('Unauthorized');
      expect(storedCookies[SESSION_COOKIE_NAME]).toBeUndefined();
    });

    it('isolates TOTP secrets per user on staff_users so doctors cannot cross-authenticate or overwrite each other', async () => {
      const now = Date.now();
      sqlite.prepare(`
        INSERT OR REPLACE INTO staff_users (id, login_id, name, role, password_hash, is_active, mfa_enabled, mfa_secret, mfa_backup_codes, created_at)
        VALUES
          (9981, 'dr_alpha', 'Dr. Alpha', 'doctor', ?, 1, 0, NULL, NULL, ?),
          (9982, 'dr_beta', 'Dr. Beta', 'doctor', ?, 1, 0, NULL, NULL, ?)
      `).run(hashPin('AlphaPass@2026!'), now, hashPin('BetaPass@2026!'), now);

      sqlite
        .prepare('UPDATE clinic_settings SET mfa_enabled = 0, mfa_secret = NULL, mfa_backup_codes = NULL, security_enabled = 1 WHERE id = 1')
        .run();

      try {
        // Enroll independent MFA for Dr. Alpha
        storedCookies[SESSION_COOKIE_NAME] = createSessionToken('doctor', 9981, '127.0.0.1');
        const setupA = await setupMfaAction();
        expect(setupA.success).toBe(true);
        const confirmA = await confirmAndEnableMfaAction(
          setupA.enrollmentToken!,
          generateTotpCode(setupA.secret!),
          'AlphaPass@2026!'
        );
        expect(confirmA.success).toBe(true);

        // Enroll independent MFA for Dr. Beta without overwriting clinic_settings
        storedCookies[SESSION_COOKIE_NAME] = createSessionToken('doctor', 9982, '127.0.0.1');
        const setupB = await setupMfaAction();
        expect(setupB.success).toBe(true);
        const confirmB = await confirmAndEnableMfaAction(
          setupB.enrollmentToken!,
          generateTotpCode(setupB.secret!),
          'BetaPass@2026!'
        );
        expect(confirmB.success).toBe(true);

        // Verify stored encrypted per-user secrets on staff_users
        const rowA = sqlite.prepare('SELECT mfa_enabled, mfa_secret FROM staff_users WHERE id = 9981').get() as { mfa_enabled: number; mfa_secret: string };
        const rowB = sqlite.prepare('SELECT mfa_enabled, mfa_secret FROM staff_users WHERE id = 9982').get() as { mfa_enabled: number; mfa_secret: string };
        expect(rowA.mfa_enabled).toBe(1);
        expect(rowB.mfa_enabled).toBe(1);
        expect(rowA.mfa_secret.startsWith('enc:v2:') || rowA.mfa_secret.startsWith('enc:v4:')).toBe(true);
        expect(rowA.mfa_secret).not.toBe(rowB.mfa_secret);

        // Dr. Alpha rejects Dr. Beta's code and accepts only Dr. Alpha's code
        storedCookies = {};
        const alphaWrongCode = await loginWithCredentials('dr_alpha', 'AlphaPass@2026!', '/', generateTotpCode(setupB.secret!));
        if (setupA.secret !== setupB.secret && generateTotpCode(setupA.secret!) !== generateTotpCode(setupB.secret!)) {
          expect(alphaWrongCode.success).toBe(false);
          expect(alphaWrongCode.requiresMfa).toBe(true);
        }

        const alphaRightCode = await loginWithCredentials('dr_alpha', 'AlphaPass@2026!', '/', generateTotpCode(setupA.secret!));
        expect(alphaRightCode.success).toBe(true);

        // Disabling Dr. Beta's MFA leaves Dr. Alpha's MFA untouched
        storedCookies[SESSION_COOKIE_NAME] = createSessionToken('doctor', 9982, '127.0.0.1');
        const disableB = await disableMfaAction('BetaPass@2026!');
        expect(disableB.success).toBe(true);
        const rowAAfter = sqlite.prepare('SELECT mfa_enabled FROM staff_users WHERE id = 9981').get() as { mfa_enabled: number };
        const rowBAfter = sqlite.prepare('SELECT mfa_enabled FROM staff_users WHERE id = 9982').get() as { mfa_enabled: number };
        expect(rowAAfter.mfa_enabled).toBe(1);
        expect(rowBAfter.mfa_enabled).toBe(0);
      } finally {
        sqlite.prepare('DELETE FROM staff_users WHERE id IN (9981, 9982)').run();
        sqlite.prepare("DELETE FROM rate_limits WHERE key LIKE 'user:dr_%' OR key LIKE 'mfa-login:user:user:dr_%'").run();
      }
    });
  });

  describe('Cryptography, Merkle Proofs & Dual Custody Integrity', () => {
    it('validates Merkle proof side parity & odd-leaf promotions strictly', () => {
      const records = ['a', 'b', 'c', 'd', 'e'];
      const tree = buildMerkleTree(records);
      const proof = merkleInclusionProof(records, 4);
      expect(verifyMerkleInclusion('e', tree.root, 4, records.length, proof)).toBe(true);

      const badSide = proof.map((step) => ({
        ...step,
        side: step.side === 'left' ? ('right' as const) : ('left' as const),
      }));
      expect(verifyMerkleInclusion('e', tree.root, 4, records.length, badSide)).toBe(false);
    });

    it('rejects ecdsa:v3 verification if supplied public key fingerprint differs from embedded fingerprint', () => {
      const { seal } = generateAuthoritativeClinicalSeal('RX:999||PT:1', 99882, 'MCI-STATE-99882');
      const unrelatedKey = generateDoctorKeyPair();
      const result = verifyAuthoritativeClinicalSeal('RX:999||PT:1', seal, unrelatedKey.publicKeyPem);
      expect(result.valid).toBe(false);
    });

    it('prevents an admin_doctor with id != 1 from self-signing with the clinic master PIN', () => {
      sqlite
        .prepare('UPDATE clinic_settings SET pin_hash = ?, security_enabled = 1 WHERE id = 1')
        .run(hashPin('6543'));
      sqlite.prepare(`
        INSERT OR REPLACE INTO staff_users (id, login_id, name, role, password_hash, is_active, created_at)
        VALUES (9991, 'admin_two', 'Dr. Second Admin', 'admin_doctor', ?, 1, ?)
      `).run(hashPin('SecondAdmin@2026!'), Date.now());

      try {
        const res = verifySecondaryStaffPin({
          pin: '6543',
          allowedRoles: ['doctor', 'admin_doctor'],
          excludedUserId: 9991,
        });
        expect(res.success).toBe(false);
      } finally {
        sqlite.prepare('DELETE FROM staff_users WHERE id = 9991').run();
      }
    });
  });

  describe('Route & Action Permission Hardening', () => {
    it('never exposes authentication or key secrets from certificate settings lookup', async () => {
      if (!adminUser) return;
      storedCookies[SESSION_COOKIE_NAME] = createSessionToken('receptionist', undefined, '127.0.0.1');
      const certs = sqlite.prepare('SELECT id FROM medical_certificates LIMIT 1').get() as { id: number } | undefined;
      if (certs) {
        const res = await getCertificateByAnyIdAction(certs.id);
        expect(res.success).toBe(true);
        expect(res.settings).toBeDefined();
        expect('pin_hash' in (res.settings as Record<string, unknown>)).toBe(false);
        expect('mfa_secret' in (res.settings as Record<string, unknown>)).toBe(false);
        expect('session_secret' in (res.settings as Record<string, unknown>)).toBe(false);
      }
      const certActionSrc = fs.readFileSync(
        path.join(process.cwd(), 'src/app/actions/certificate-actions.ts'),
        'utf8'
      );
      expect(certActionSrc).not.toContain('SELECT * FROM clinic_settings');
    });

    it('enforces write-specific permissions across billing and IPD actions', () => {
      const billingSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/billing/actions.ts'), 'utf8');
      const ipdBillingSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/ipd/billing-actions.ts'), 'utf8');
      const ipdActionsSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/ipd/actions.ts'), 'utf8');

      expect(billingSrc.match(/requirePermission\('billing:manage'/g)?.length).toBeGreaterThanOrEqual(2);
      expect(ipdBillingSrc).toContain("requirePermission('billing:manage'");
      expect(ipdActionsSrc).toContain("requirePermission('ipd:admit_discharge'");
      expect(ipdActionsSrc).toContain("requirePermission('billing:manage', '/ipd')");
    });
  });
});
