# Disaster Recovery & Key/DB Consistency

This document covers local appliance recovery. It is **not** a high-availability
design: MedScript OPD is intentionally single-node and offline-first.

## Recovery objectives (targets, not yet independently audited)

| Metric | Target | Notes |
|---|---|---|
| RPO (Recovery Point Objective) | ≤ 24 hours | Requires encrypted daily backups stored off the clinic machine |
| RTO (Recovery Time Objective) | ≤ 4 hours | Single workstation; includes key custody restore and boot checks |
| Verification | Every restore must pass `doctor-key-audit.ts` + `boot-security-check.ts` + a seeded clinical read | A restore is not complete until a doctor can verify a real prescription seal |

## Critical coupling: SQLite + external doctor signing keys

Doctor private keys live **outside** SQLite (default `security/doctor-keys/doctor-<id>.key`,
mode `0600`), while `doctor_signing_keys` in SQLite stores the registered public key and
fingerprint. Clinical sealing fails closed with `DOCTOR_KEY_STORE_MISMATCH` if a key file
and the database record come from different generations.

**Rule:** always back up and restore `sqlite.db` and the doctor key directory **together**
from the same verified snapshot. Never mix a restored DB with current key files, or vice versa.

Pre-flight / post-restore audit:

```bash
npx tsx scripts/doctor-key-audit.ts
```

Exit code 1 means the key store is inconsistent — do **not** sign clinical records.
Do not silently overwrite key files to clear a mismatch; restore the matching pair or
deliberately rotate the doctor key using the documented workflow.

## Backup procedure

```bash
npm run db:backup                 # creates encrypted sqlite.db + companion bundle in backups/
npm run backups:encrypt           # verify encryption policy
npm run backups:inventory         # list and check backup inventory
sha256sum backups/<latest>.db.enc backups/<latest>.db.companions.enc   # record digests off-machine
```

`scripts/backup.js` writes two files with the same timestamp:
- `medscript-backup-<ts>.db.enc` — encrypted main SQLite database
- `medscript-backup-<ts>.db.companions.enc` — AES-256-GCM encrypted JSON bundle of
  doctor signing-key files and the CCTV/telemetry compartment databases

Copy **both** files to off-site storage (separate physical device or location).
Keep at least 3 generations; rotation prunes both files together.

## Bare-metal restore procedure

1. Install Node 22.24.0 and run `npm ci` on the replacement machine.
2. Restore `sqlite.db` and the companion bundle together from the **same** timestamp:
   ```bash
   npx tsx scripts/restore-backup.ts \
     --backup backups/medscript-backup-<ts>.db.enc \
     --target sqlite.db --restore-companion --force
   ```
   (Add `--force` only when intentionally overwriting an existing target.)
3. Run `npx tsx scripts/doctor-key-audit.ts` — must report `AUDIT PASSED`.
4. Run `npx tsx scripts/boot-security-check.ts` — fail-closed checks must pass.
5. Start the service and open a known prescription; verify its ECDSA seal with
   `npm run audit:verify`.
6. Record the restore time, snapshot digest, and any discrepancies in your clinic log.

## Isolated drill (non-destructive)

```bash
npx tsx scripts/backup-restore-drill.ts
```

This exercises backup + restore in an isolated staging path. It does **not** replace a
periodic bare-metal restore test on separate hardware. Schedule a real drill quarterly
and retain the signed drill report for audit.
