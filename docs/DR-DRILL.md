# M15 — Second-Appliance DR Drill Automation

`scripts/dr-drill.ts` automates an **isolated, non-destructive** restore rehearsal on a **second physical device** (second appliance or separate disk). It never touches the live clinic DB or real doctor key store.

## What it does
1. Validates `--drill-dir` is outside the app directory, not filesystem root, and **on a different physical device** from the primary DB (fail closed).
2. Restores the latest local encrypted backup (or `--from-secondary <snapshot-id>`) + companion bundle into `<drill-dir>/sqlite.db`, `<drill-dir>/doctor-keys/`, and isolated compartment DBs.
3. Runs `doctor-key-audit.ts` against the isolated pair, plus `quick_check`, `foreign_key_check`, and table count.
4. Measures **RPO** (backup age) and **RTO** (restore elapsed), writes a SHA-256-checked JSON report to `backups/dr-drill-<ts>.json`, and logs `DISASTER_RECOVERY_DRILLED`.

## Quarterly procedure
```bash
# Second physical appliance / disk mounted at /mnt/dr-second-device
npx tsx scripts/dr-drill.ts --drill-dir /mnt/dr-second-device
# Or rehearse from the encrypted LUKS2 secondary disk snapshot
npx tsx scripts/dr-drill.ts --drill-dir /mnt/dr-second-device --from-secondary <snapshot-id>
```
Retain the signed report and have the clinic owner sign off on measured RPO/RTO against the ≤24h / ≤4h targets.

## Honest limits
- An isolated restore rehearsal is **not** a full bare-metal clinic rebuild; schedule a real second-appliance go-live test periodically (hardware, CA trust, restored doctor keys, prescription seal verification).
- Requires an actual second physical device; on a single-disk machine the script correctly refuses to run.
- Does not replicate writes in real time; RPO is bounded by the hourly backup cadence.
