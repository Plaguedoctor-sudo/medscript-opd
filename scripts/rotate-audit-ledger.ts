/**
 * Authorized rotation of the append-only WORM audit ledger when historical
 * entries contain unmasked PHI. Never edits or rewrites hash-chain entries:
 * the existing ledger is verified, encrypted into dual-custody archive,
 * shredded (NIST SP 800-88), and a fresh chain begins with a signed
 * LEDGER_ROTATED genesis entry referencing the archive receipt.
 *
 * Dry-run by default. Requires --apply and --reason "<authorization reference>".
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { appendWormEvent, verifyWormLog, wormDirectory, readWormEntries } from '../src/lib/audit-worm';
import { getAuditIntegrityKey, getBackupArchiveKey } from '../src/lib/key-domains';
import { readExternalKey } from '../src/lib/external-kms';
import { encryptBufferAesGcm } from '../src/lib/crypto-storage';
import { shredFile } from '../src/lib/backup-inventory';
import { sanitizeAuditDetails } from '../src/lib/phi-sanitizer';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const acknowledgeUnverifiable = args.includes('--acknowledge-unverifiable-chain');
const reasonIdx = args.indexOf('--reason');
const reason = reasonIdx >= 0 ? (args[reasonIdx + 1] || '').trim() : '';

const key = getAuditIntegrityKey();
let verification = verifyWormLog(key, wormDirectory());
if (!verification.valid && verification.entries > 0) {
  const legacy = verifyWormLog(readExternalKey(), wormDirectory());
  if (legacy.valid) {
    console.warn('WARNING: existing ledger is signed with legacy pre-domain-separation key.');
    verification = legacy;
  }
}
if (!verification.valid && verification.entries > 0 && !acknowledgeUnverifiable) {
  console.error(
    `REFUSING ROTATION: existing WORM chain invalid at entry ${verification.brokenAt}. ` +
    'If the legacy signing key is permanently unavailable, re-run with --acknowledge-unverifiable-chain ' +
    'to archive-as-is under a signed receipt and start a fresh verifiable chain.'
  );
  process.exit(1);
}

const directory = wormDirectory();
const logPath = path.join(directory, 'audit.log');
const entries = readWormEntries(directory);
const phiCount = entries.filter((e) => e.details && e.details !== sanitizeAuditDetails(e.details)).length;
const plaintext = fs.existsSync(logPath) ? fs.readFileSync(logPath) : Buffer.alloc(0);
const plaintextSha = crypto.createHash('sha256').update(plaintext).digest('hex');

console.log(`WORM entries: ${entries.length}; PHI-bearing: ${phiCount}; chain valid: ${verification.valid}`);
console.log(`Plaintext SHA-256: ${plaintextSha}`);

if (!apply) {
  console.log('DRY RUN — no files changed. Re-run with --apply --reason "<authorization reference>".');
  process.exit(phiCount === 0 ? 0 : 2);
}
if (!reason) {
  console.error('REFUSING ROTATION: --reason "<authorization reference>" is required.');
  process.exit(1);
}

const archiveDir = path.join(directory, 'archive');
fs.mkdirSync(archiveDir, { recursive: true, mode: 0o700 });
fs.chmodSync(archiveDir, 0o700);
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const archiveName = `audit-${stamp}.log.enc`;
const receiptName = `receipt-${stamp}.json`;
const encrypted = encryptBufferAesGcm(plaintext, getBackupArchiveKey());
const ciphertextSha = crypto.createHash('sha256').update(encrypted).digest('hex');
fs.writeFileSync(path.join(archiveDir, archiveName), encrypted, { mode: 0o600 });
fs.chmodSync(path.join(archiveDir, archiveName), 0o600);

const receiptCore = {
  type: 'WORM_LEDGER_ROTATION_RECEIPT',
  rotatedAt: new Date().toISOString(),
  reason,
  entryCount: entries.length,
  phiBearingEntries: phiCount,
  legacyChainVerification: verification.valid
    ? { valid: true }
    : { valid: false, brokenAt: verification.brokenAt, acknowledged: acknowledgeUnverifiable },
  plaintextSha256: plaintextSha,
  archiveFile: archiveName,
  ciphertextSha256: ciphertextSha,
  archiveKeyDomain: 'backup-archive',
};
const receiptSignature = crypto
  .createHmac('sha256', key)
  .update(JSON.stringify(receiptCore))
  .digest('hex');
const receipt = { ...receiptCore, receiptSignature };
fs.writeFileSync(path.join(archiveDir, receiptName), JSON.stringify(receipt, null, 2) + '\n', { mode: 0o600 });
fs.chmodSync(path.join(archiveDir, receiptName), 0o600);

// Only after the encrypted archive and signed receipt are safely on disk:
// shred the plaintext ledger and start a fresh masked chain.
shredFile(logPath);
const genesis = appendWormEvent({
  timestamp: Date.now(),
  action: 'LEDGER_ROTATED',
  actorRole: 'SYSTEM',
  details: `Prior WORM ledger (${entries.length} entries, ${phiCount} PHI-bearing) archived to ${archiveName} with signed receipt ${receiptSignature.slice(0, 16)}; new masked chain started.`,
  status: 'SUCCESS',
  ipAddress: '127.0.0.1',
}, key);

const after = verifyWormLog(key, directory);
if (!after.valid) {
  console.error('ROTATION FAILED: fresh WORM chain did not verify.');
  process.exit(1);
}
console.log(`ROTATION COMPLETE: archive=${archiveName}, receipt=${receiptName}, genesis seq=${genesis.seq}, verified=${after.entries}.`);
console.log('Store the encrypted archive offline under dual custody per your retention policy.');
