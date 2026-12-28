# Historical PHI in the WORM Audit Ledger — Rotation Procedure

## Problem
Before audit-detail masking was added (PR #82), `src/lib/audit.ts` wrote free-text
`details` verbatim into both `audit_logs` and the append-only WORM mirror
`security/audit-worm/audit.log`. That produced PHI-bearing entries (patient names
and controlled-drug details) in an immutable ledger and its signed exports.

## Decision
**Do not rewrite the hash chain silently.** Instead:
1. Mask all **new** audit details at write time (`sanitizeAuditDetails`).
2. Mask **historical** details at export time (`/api/audit/export`, CSV audit export).
3. Rotate the WORM ledger under an explicit, recorded authorization:
   - verify the existing HMAC hash chain,
   - encrypt the entire plaintext `audit.log` with `encryptBufferAesGcm` under the
     backup-archive key domain into `security/audit-worm/archive/audit-<ts>.log.enc` (0600),
   - write an HMAC-signed receipt `receipt-<ts>.json` with entry counts, SHA-256 of
     plaintext and ciphertext, and the authorization reason,
   - NIST SP 800-88 shred the plaintext `audit.log`,
   - start a fresh chain whose genesis `LEDGER_ROTATED` event references the archive receipt.

Because `audit_logs` has insert-only SQLite triggers (`prevent_audit_log_delete`,
`prevent_audit_log_update`), historical DB rows are **not** altered by this procedure;
they remain tamper-evident and are masked whenever exported. A decision to purge PHI
from the DB ledger itself is a separate legal/dual-custody action outside the application.

## Run (offline, authorized operator only)
```bash
cd /home/alpha/medscript-opd
npx tsx scripts/rotate-audit-ledger.ts --reason "Legal retention approval <ref>, <name>"
# inspect dry-run output, then:
npx tsx scripts/rotate-audit-ledger.ts --apply --reason "Legal retention approval <ref>, <name>"
npx tsx scripts/audit-worm-verify.ts
```
`--apply` **refuses to run** if the existing chain fails verification or if no reason
is supplied. The script is dry-run by default and exits with code 2 when PHI-bearing
entries are detected in dry-run mode (useful for gating checks).

If the legacy signing key is permanently unavailable, the script also refuses by default.
Only with explicit owner authorization, add `--acknowledge-unverifiable-chain`: the
receipt then records `legacyChainVerification: { valid: false, brokenAt, acknowledged: true }`,
the unverifiable plaintext is encrypted and shredded as-is, and a **new, verifiable**
chain is started. Never use this flag merely to hide tampering — investigate first.

## Custody of the encrypted archive
- Store `audit-<ts>.log.enc` and `receipt-<ts>.json` **offline under dual custody**
  (paper/2-of-3 Shamir for the backup-archive key), per your lawyer-approved retention
  period. Do not leave the only copy next to the live appliance.
- To inspect the archive offline: decrypt with `decryptBufferAesGcm(buffer, getBackupArchiveKey())`
  and verify its SHA-256 against `receipt.plaintextSha256`; verify `receipt.receiptSignature`
  with the audit integrity key from the same snapshot.
- Document the rotation in the clinic's legal-hold / incident register; the signed
  receipt provides continuous custody from the old chain to the new one.
