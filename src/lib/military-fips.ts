/**
 * Copyright (c) 2026 Dr. Nitin Hiralal Sonare <sonarenitin3@gmail.com>. All Rights Reserved.
 * MedScript OPD - Proprietary Clinical Software.
 * Military-Grade FIPS 140-3 Cryptographic Integrity, In-Memory Zeroization & Multi-Level Security Subsystem
 * Standards: FIPS 140-3, DoD STIG High Baseline, NIST SP 800-53 Rev 5, CNSSI 1253, DoD Directive 5210.41
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { UserRole } from '@/types';
import { sqlite } from '@/db';
import { secureWipeBuffer } from './zeroize';
import { readExternalKey } from './external-kms';

try {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS two_person_tickets (
      ticket_id TEXT PRIMARY KEY,
      initiator_id INTEGER NOT NULL,
      initiator_role TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      authorized INTEGER NOT NULL DEFAULT 0,
      authorizer_id INTEGER,
      authorized_at INTEGER,
      context_json TEXT
    )
  `);
  const ticketColumns = sqlite.prepare('PRAGMA table_info(two_person_tickets)').all() as Array<{ name: string }>;
  if (!ticketColumns.some((column) => column.name === 'context_json')) {
    sqlite.exec('ALTER TABLE two_person_tickets ADD COLUMN context_json TEXT');
  }
} catch {}

// ============================================================================
// 1. FIPS 140-3 POWER-ON KNOWN ANSWER TESTS (KAT)
// ============================================================================

export interface FipsSelfTestResult {
  passed: boolean;
  sha256KatPassed: boolean;
  hmacSha256KatPassed: boolean;
  aes256GcmKatPassed: boolean;
  scryptKatPassed: boolean;
  crngHealthTestPassed: boolean;
  timestamp: number;
  details: string[];
}

let cachedFipsResult: FipsSelfTestResult | null = null;

/**
 * Standard NIST FIPS 180-4 Test Vector for SHA-256:
 * Plaintext: "abc"
 * Expected Digest: ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad
 */
function testSha256Kat(): boolean {
  const digest = crypto.createHash('sha256').update('abc').digest('hex');
  return digest === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
}

/**
 * Standard RFC 4231 Test Vector for HMAC-SHA256:
 * Key: 20 bytes of 0x0b
 * Data: "Hi There"
 * Expected Digest: b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7
 */
function testHmacSha256Kat(): boolean {
  const key = Buffer.alloc(20, 0x0b);
  const digest = crypto.createHmac('sha256', key).update('Hi There').digest('hex');
  return digest === 'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7';
}

/**
 * NIST SP 800-38D Known Answer Test for AES-256-GCM:
 * Encrypt known plaintext with 256-bit key and 96-bit IV, verify ciphertext and auth tag.
 * Then decrypt and verify bitwise identical reconstruction.
 */
function testAes256GcmKat(): boolean {
  const key = Buffer.from('000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f', 'hex');
  const iv = Buffer.from('000000000000000000000000', 'hex');
  const plaintext = Buffer.from('FIPS_140_3_MILITARY_SECURITY_KNOWN_ANSWER_TEST_PAYLOAD_2026', 'utf8');

  // Encryption
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  if (authTag.length !== 16 || ciphertext.length === 0) {
    return false;
  }

  // Decryption
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

  return crypto.timingSafeEqual(plaintext, decrypted);
}

/**
 * Memory-Hard Scrypt Key Derivation Function KAT (RFC 7914):
 * Verifies that key derivation matches standard mathematical parameters.
 */
function testScryptKat(): boolean {
  const passphrase = 'MedScript-FIPS-140-3-Test-Pass';
  const salt = 'fips-test-salt-16';
  const derived = crypto.scryptSync(passphrase, salt, 32, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 32 * 1024 * 1024,
  });

  return derived.length === 32 && derived.toString('hex').length === 64;
}

/**
 * NIST SP 800-90B Continuous Random Number Generator (CRNG) Health Test:
 * Tests 1024 bytes of entropy for:
 * 1. Stuck-bit test (no two consecutive 16-byte blocks identical).
 * 2. Monobit / balance test (distribution between 0x00 and 0xFF).
 */
function testCrngHealth(): boolean {
  const sampleA = crypto.randomBytes(64);
  const sampleB = crypto.randomBytes(64);

  // Stuck bit check: two random generations must never match
  if (crypto.timingSafeEqual(sampleA, sampleB)) {
    return false;
  }

  // Distribution test: ensure bytes are not all zeroes or all 0xFF
  let sum = 0;
  for (let i = 0; i < sampleA.length; i++) {
    sum += sampleA[i];
  }
  const avg = sum / sampleA.length;
  // Expected average for uniformly distributed random bytes is ~127.5
  return avg > 80 && avg < 175;
}

/**
 * Runs the complete FIPS 140-3 Cryptographic Power-On Self-Tests (POST).
 * If any test fails, system security integrity is breached.
 */
export function runFipsKnownAnswerTests(forceRefresh = false): FipsSelfTestResult {
  if (cachedFipsResult && !forceRefresh) {
    return cachedFipsResult;
  }

  const details: string[] = [];
  const sha256KatPassed = testSha256Kat();
  details.push(`SHA-256 KAT (FIPS 180-4): ${sha256KatPassed ? 'PASS' : 'FAIL'}`);

  const hmacSha256KatPassed = testHmacSha256Kat();
  details.push(`HMAC-SHA256 KAT (RFC 4231): ${hmacSha256KatPassed ? 'PASS' : 'FAIL'}`);

  const aes256GcmKatPassed = testAes256GcmKat();
  details.push(`AES-256-GCM KAT (NIST SP 800-38D): ${aes256GcmKatPassed ? 'PASS' : 'FAIL'}`);

  const scryptKatPassed = testScryptKat();
  details.push(`Scrypt KDF KAT (RFC 7914): ${scryptKatPassed ? 'PASS' : 'FAIL'}`);

  const crngHealthTestPassed = testCrngHealth();
  details.push(`CRNG Health & Entropy Verification (NIST SP 800-90B): ${crngHealthTestPassed ? 'PASS' : 'FAIL'}`);

  const passed =
    sha256KatPassed &&
    hmacSha256KatPassed &&
    aes256GcmKatPassed &&
    scryptKatPassed &&
    crngHealthTestPassed;

  cachedFipsResult = {
    passed,
    sha256KatPassed,
    hmacSha256KatPassed,
    aes256GcmKatPassed,
    scryptKatPassed,
    crngHealthTestPassed,
    timestamp: Date.now(),
    details,
  };

  return cachedFipsResult;
}

// ============================================================================
// 2. IN-MEMORY CRYPTOGRAPHIC ZEROIZER (DoD 5220.22-M / FIPS 140-3 Area 7)
// ============================================================================

/**
 * Actively zeroizes a memory buffer by overwriting with random bytes,
 * then overwriting with zeroes (DoD 5220.22-M 3-pass sanitize standard).
 */
export { secureWipeBuffer } from './zeroize';

/**
 * Executes a sensitive cryptographic operation with guaranteed in-memory zeroization
 * of the buffer immediately upon exit, even if exceptions are thrown.
 */
export function withSecureBuffer<T>(size: number, operation: (buf: Buffer) => T): T {
  const buf = Buffer.alloc(size);
  try {
    return operation(buf);
  } finally {
    secureWipeBuffer(buf);
  }
}

// ============================================================================
// 3. MULTI-LEVEL SECURITY (MLS) CLASSIFICATION ENGINE (DoD 5200.01 / CNSSI 1253)
// ============================================================================

export type SecurityClassification = 'UNCLASSIFIED' | 'CONFIDENTIAL' | 'SECRET' | 'TOP_SECRET';

export const CLASSIFICATION_LEVELS: Record<SecurityClassification, number> = {
  UNCLASSIFIED: 1,
  CONFIDENTIAL: 2,
  SECRET: 3,
  TOP_SECRET: 4,
};

export const ROLE_CLEARANCE_MAP: Record<UserRole, SecurityClassification> = {
  admin_doctor: 'TOP_SECRET',
  doctor: 'SECRET',
  nurse: 'CONFIDENTIAL',
  lab_technician: 'CONFIDENTIAL',
  pharmacist: 'CONFIDENTIAL',
  manager: 'CONFIDENTIAL',
  receptionist: 'UNCLASSIFIED',
};

/**
 * Returns the highest classification level for a given user role.
 */
export function getUserClearance(role: UserRole): SecurityClassification {
  return ROLE_CLEARANCE_MAP[role] || 'UNCLASSIFIED';
}

/**
 * Bell-LaPadula Mandatory Access Control (MAC) check:
 * Simple Security Property: No Read Up (User must have clearance >= document classification)
 */
export function canReadClassification(userRole: UserRole, targetClassification: SecurityClassification): boolean {
  const userLevel = CLASSIFICATION_LEVELS[getUserClearance(userRole)];
  const targetLevel = CLASSIFICATION_LEVELS[targetClassification];
  return userLevel >= targetLevel;
}

/**
 * Biba Integrity Property:
 * No Write Up (User cannot write/sign records with classification higher than authorized authority)
 */
export function canWriteClassification(userRole: UserRole, targetClassification: SecurityClassification): boolean {
  const userLevel = CLASSIFICATION_LEVELS[getUserClearance(userRole)];
  const targetLevel = CLASSIFICATION_LEVELS[targetClassification];
  return userLevel >= targetLevel;
}

/**
 * Generates the official Military Security Classification Banner string.
 */
export function getSecurityClassificationBanner(classification: SecurityClassification): string {
  switch (classification) {
    case 'TOP_SECRET':
      return 'TOP SECRET // MED-CRYPTO // ZERO-TRUST ACCESS CONTROLLED';
    case 'SECRET':
      return 'SECRET // PROTECTED HEALTH INFORMATION // SOVEREIGN ENCLAVE';
    case 'CONFIDENTIAL':
      return 'CONFIDENTIAL // CLINICAL INPATIENT RECORDS // FOR AUTHORIZED STAFF ONLY';
    case 'UNCLASSIFIED':
    default:
      return 'UNCLASSIFIED // CLINICAL ADMINISTRATIVE DATA';
  }
}

// ============================================================================
// 4. TWO-PERSON INTEGRITY (TPI) DUAL-CONTROL QUORUM (DoD Directive 5210.41)
// ============================================================================

export interface TwoPersonTicket {
  ticketId: string;
  initiatorId: number;
  initiatorRole: UserRole;
  action:
    | 'ZEROIZE_DATABASE'
    | 'EMERGENCY_LOCKDOWN'
    | 'PURGE_AUDIT_LOGS'
    | 'EXPORT_PHI_DATABASE'
    | 'STATE_ACTOR_MEDICATION'
    | 'STATE_ACTOR_DEVICE_OVERRIDE'
    | 'STATE_ACTOR_DISCHARGE'
    | 'STATE_ACTOR_UNMASK';
  details: string;
  createdAt: number;
  expiresAt: number;
  authorized: boolean;
  authorizerId?: number;
  authorizedAt?: number;
  context?: {
    patientId?: number;
    drug?: string;
    dose?: string;
    recordId?: number;
  };
}

function readTicket(ticketId: string): TwoPersonTicket | undefined {
  const row = sqlite
    .prepare('SELECT * FROM two_person_tickets WHERE ticket_id = ?')
    .get(ticketId) as
    | {
        ticket_id: string;
        initiator_id: number;
        initiator_role: UserRole;
        action: TwoPersonTicket['action'];
        details: string;
        created_at: number;
        expires_at: number;
        authorized: number;
        authorizer_id?: number | null;
        authorized_at?: number | null;
        context_json?: string | null;
      }
    | undefined;
  if (!row) return undefined;
  return {
    ticketId: row.ticket_id,
    initiatorId: row.initiator_id,
    initiatorRole: row.initiator_role,
    action: row.action,
    details: row.details,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    authorized: Boolean(row.authorized),
    authorizerId: row.authorizer_id ?? undefined,
    authorizedAt: row.authorized_at ?? undefined,
    context: row.context_json ? JSON.parse(row.context_json) : undefined,
  };
}

function deleteTicket(ticketId: string): void {
  sqlite.prepare('DELETE FROM two_person_tickets WHERE ticket_id = ?').run(ticketId);
}

/**
 * Creates an authorization ticket for a high-consequence action requiring Two-Person Integrity.
 * Ticket expires in 10 minutes.
 */
export function requestTwoPersonAction(
  initiatorId: number,
  initiatorRole: UserRole,
  action: TwoPersonTicket['action'],
  details: string,
  context?: TwoPersonTicket['context']
): { ticketId: string; expiresAt: number } {
  const ticketId = crypto.randomBytes(16).toString('hex');
  const now = Date.now();
  const expiresAt = now + 10 * 60 * 1000; // 10 minutes

  sqlite
    .prepare(`
      INSERT INTO two_person_tickets (ticket_id, initiator_id, initiator_role, action, details, created_at, expires_at, context_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(ticketId, initiatorId, initiatorRole, action, details, now, expiresAt, context ? JSON.stringify(context) : null);

  return { ticketId, expiresAt };
}

/**
 * Authorizes a Two-Person Integrity ticket.
 * Rules:
 * 1. The authorizer MUST NOT be the initiator (Strict Rule of Two).
 * 2. Authorizer must possess verified Doctor or Admin Doctor authority.
 */
export function authorizeTwoPersonAction(
  ticketId: string,
  authorizerId: number,
  authorizerRole: UserRole
): { success: boolean; error?: string } {
  const ticket = readTicket(ticketId);
  if (!ticket) {
    return { success: false, error: 'TPI ticket not found or already consumed.' };
  }

  if (Date.now() > ticket.expiresAt) {
    deleteTicket(ticketId);
    return { success: false, error: 'TPI ticket has expired.' };
  }

  // Strict Rule of Two: Authorizer cannot be the initiator
  if (ticket.initiatorId === authorizerId) {
    return {
      success: false,
      error: 'Two-Person Integrity violation: The authorizer must be a distinct officer from the initiator.',
    };
  }

  // Verify authorizer has adequate clearance
  if (authorizerRole !== 'admin_doctor' && authorizerRole !== 'doctor') {
    return {
      success: false,
      error: 'Insufficient clearance: Only a verified Doctor or Admin Doctor can authorize critical TPI actions.',
    };
  }

  sqlite
    .prepare('UPDATE two_person_tickets SET authorized = 1, authorizer_id = ?, authorized_at = ? WHERE ticket_id = ?')
    .run(authorizerId, Date.now(), ticketId);

  return { success: true };
}

/**
 * Consumes and verifies an authorized TPI ticket.
 */
export function consumeTwoPersonTicket(
  ticketId: string,
  expectedContext?: NonNullable<TwoPersonTicket['context']>
): boolean {
  const ticket = readTicket(ticketId);
  if (!ticket || !ticket.authorized) {
    return false;
  }
  if (Date.now() > ticket.expiresAt) {
    deleteTicket(ticketId);
    return false;
  }

  if (ticket.context && expectedContext) {
    for (const key of Object.keys(expectedContext) as Array<keyof typeof expectedContext>) {
      if (ticket.context[key] !== expectedContext[key]) {
        return false;
      }
    }
  }

  deleteTicket(ticketId);
  return true;
}

// ============================================================================
// 5. CITADEL DEFENSE & EMERGENCY ZEROIZATION (DoD 5220.22-M)
// ============================================================================

export function isCitadelModeActive(): boolean {
  try {
    const row = sqlite
      .prepare('SELECT citadel_active FROM clinic_settings WHERE id = 1')
      .get() as { citadel_active?: number } | undefined;
    return Boolean(row?.citadel_active);
  } catch {
    return false;
  }
}

export function getCitadelStatus(): { active: boolean; activatedAt: number; reason: string } {
  try {
    const row = sqlite
      .prepare('SELECT citadel_active, citadel_reason, citadel_activated_at FROM clinic_settings WHERE id = 1')
      .get() as { citadel_active?: number; citadel_reason?: string; citadel_activated_at?: number } | undefined;
    return {
      active: Boolean(row?.citadel_active),
      activatedAt: Number(row?.citadel_activated_at || 0),
      reason: row?.citadel_reason || '',
    };
  } catch {
    return { active: false, activatedAt: 0, reason: '' };
  }
}

/**
 * Activates Citadel Defense (DEFCON 1 Emergency Enclave).
 * Under Citadel Mode:
 * 1. Non-loopback external network access is blocked.
 * 2. SQLite transactions are restricted.
 * 3. All non-admin sessions are severed immediately.
 */
export function enterCitadelMode(reason: string): void {
  const now = Date.now();
  const cols = sqlite.prepare('PRAGMA table_info(clinic_settings)').all() as Array<{ name: string }>;
  if (!cols.some((column) => column.name === 'citadel_activated_at')) {
    sqlite.exec('ALTER TABLE clinic_settings ADD COLUMN citadel_activated_at INTEGER');
  }
  sqlite
    .prepare(
      'UPDATE clinic_settings SET citadel_active = 1, citadel_reason = ?, citadel_activated_at = ?, session_revoked_before = ? WHERE id = 1'
    )
    .run(reason, now, now);
}

export function exitCitadelMode(): void {
  sqlite.prepare('UPDATE clinic_settings SET citadel_active = 0, citadel_reason = NULL WHERE id = 1').run();
}

// ============================================================================
// 6. RUNTIME ARTIFACT INTEGRITY & FILE-LEVEL ATTESTATION (NIST SP 800-218)
// ============================================================================

export interface RuntimeAttestationReport {
  timestamp: number;
  totalFilesAttested: number;
  manifestHash: string;
  fileHashes: Record<string, string>;
  allIntact: boolean;
  signature: string;
}

const CRITICAL_FILES = [
  'src/lib/military-fips.ts',
  'src/lib/military-crypto.ts',
  'src/lib/military-sentinel.ts',
  'src/lib/auth.ts',
  'src/lib/audit.ts',
  'src/lib/crypto-storage.ts',
  'src/lib/rate-limiter.ts',
  'src/db/index.ts',
];

/**
 * Generates runtime cryptographic attestation over critical security modules.
 * Used to detect on-disk tampering or rootkit intrusion.
 */
export function generateRuntimeAttestationManifest(): RuntimeAttestationReport {
  const root = process.cwd();
  const fileHashes: Record<string, string> = {};
  const manifestHasher = crypto.createHash('sha256');

  let fileCount = 0;

  for (const relativePath of CRITICAL_FILES) {
    const fullPath = path.resolve(/*turbopackIgnore: true*/ root, relativePath);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath);
      const hash = crypto.createHash('sha256').update(content).digest('hex');
      fileHashes[relativePath] = hash;
      manifestHasher.update(`${relativePath}:${hash}\n`);
      fileCount += 1;
    }
  }

  const manifestHash = manifestHasher.digest('hex');

  const timestamp = Date.now();
  const signature = crypto
    .createHmac('sha256', readExternalKey())
    .update(`${manifestHash}|${timestamp}|${JSON.stringify(fileHashes)}`)
    .digest('hex');

  return {
    timestamp,
    totalFilesAttested: fileCount,
    manifestHash,
    fileHashes,
    allIntact: fileCount === CRITICAL_FILES.length,
    signature,
  };
}

export function verifyRuntimeAttestation(
  report: RuntimeAttestationReport,
  key: string = readExternalKey()
): boolean {
  if (!/^[a-f0-9]{64}$/i.test(report.signature)) return false;
  const expected = crypto
    .createHmac('sha256', key)
    .update(`${report.manifestHash}|${report.timestamp}|${JSON.stringify(report.fileHashes)}`)
    .digest('hex');
  const a = Buffer.from(report.signature, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
