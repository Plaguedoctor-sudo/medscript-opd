# Clinical Safety & Failover Mechanisms

This is a **single-node, offline-first** system. It does not claim high availability.
The safety design follows one rule:

> **Fail closed on clinical integrity; degrade gracefully on optional integrations.**

## Fail-closed (never degrade silently)

| Failure | Behaviour |
|---|---|
| SQLite `quick_check` fails | `GET /api/system/health` returns 503; `scripts/health-check.ts` exits 1; `scripts/emergency-failover.ts` prepares verified recovery |
| Doctor key/DB fingerprint mismatch (`DOCTOR_KEY_STORE_MISMATCH`) | Clinical sealing refuses to sign; run `npx tsx scripts/doctor-key-audit.ts` and restore DB + keys from the **same** snapshot |
| Boot check failure (missing/short keys, `MEDSCRIPT_ALLOW_LOCALHOST_AUTO_ADMIN=true`, non-distinct key domains) | Service refuses to start |
| Unmatched or ambiguous patient in device import | Import rejected; no record attached, no patient auto-created |
| Backup decryption or integrity verification failure | No plaintext backup written; failover refuses to promote |

## Secondary / backup paths (keeps the clinic working)

| Subsystem failure | Secondary path |
|---|---|
| External Android KMS device missing or unreadable | Falls back to host-bound key custody with warning (`src/lib/external-kms.ts`, `src/lib/phi-kms.ts`) |
| Primary SQLite corrupted | `scripts/emergency-failover.ts` verifies latest encrypted backup + companion bundle, quarantines corrupt DB, promotes verified snapshot, restores doctor keys & compartments in one step |
| Corrupted restore attempt | `restore-backup.ts` creates a pre-restore safety copy and runs integrity/foreign-key checks before finalising |
| Duplicate device delivery / listener retry | `device_imports` deduplicates on `source_format + payload_sha256` — retries never duplicate clinical records |
| MLLP / ASTM / Orthanc / WhatsApp / ABDM integration down | Core consultation, prescribing, pharmacy and EMR remain fully local; health status shows `DEGRADED`, not `CRITICAL` |
| Doctor key directory lost | Encrypted companion bundle in `backups/<ts>.db.companions.enc` restores the exact key set matching the DB snapshot |

## Health & monitoring

```bash
npx tsx scripts/health-check.ts           # human readable; exit 1 on CRITICAL
npx tsx scripts/health-check.ts --json    # for monitoring
npx tsx scripts/doctor-key-audit.ts       # key/DB consistency preflight
```

`GET /api/system/health` (requires `security:manage`) returns `HEALTHY`, `DEGRADED`,
or `CRITICAL` with subsystem details (no PHI). `packaging/linux/medscript-health-check.service`
+ `.timer` run the check every 15 minutes.

## Emergency failover runbook

1. Stop the service to prevent writes to the corrupt DB: `sudo systemctl stop medscript`.
2. Inspect without changes: `npx tsx scripts/emergency-failover.ts` (dry-run).
3. Apply: `npx tsx scripts/emergency-failover.ts --apply`.
4. Confirm `POST-FAILOVER HEALTH: HEALTHY` and `npx tsx scripts/doctor-key-audit.ts`.
5. Start the service, open a known prescription and verify its ECDSA seal.
6. Keep the quarantined corrupt DB for forensics; never delete it before review.

## Honest limits

- No second machine / real-time replication / automatic HA; RPO ≤24h and RTO ≤4h are **targets**, not audited guarantees.
- Failover restores the last verified backup — recent writes after that backup are lost.
- Backup encryption keys and doctor keys must themselves be protected and backed up off-machine; losing both key sets is unrecoverable.
