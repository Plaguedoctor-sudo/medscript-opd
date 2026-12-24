# Offline Secondary Storage (LUKS2 + append-only restic)

**No cloud, no streaming, no continuous network replication.** The encrypted secondary disk is unlocked/mounted only during the hourly backup job and re-locked immediately afterwards.

## Layout (3-2-1 + air-gap)
1. **Live:** `sqlite.db` + `cctv-surveillance.db` + `device-telemetry.db` + `security/doctor-keys/`
2. **Local backup (`backups/`):** atomic AES-256-GCM `*.db.enc` + `*.db.companions.enc` (doctor keys + compartments from the same snapshot)
3. **Secondary (hourly):** restic append-only repository at `/mnt/medscript-secondary/restic` on a **separate physical LUKS2-encrypted disk** labelled `MEDSCRIPT-SEC`
4. **Air-gapped:** weekly/monthly encrypted USB vault stored in a locked cabinet

## Independent keys (never share a KMS)
| Secret | File | Purpose |
|---|---|---|
| Primary KMS / host-bound key | external device / host store | DB encryption, clinical seals |
| LUKS2 keyfile | `/etc/medscript/secondary-luks.key` (`0600`, root) | unlock secondary disk |
| Restic password | `/etc/medscript/restic-pass` (`0600`, root) | encrypt restic snapshots |
| Doctor signing keys | `security/doctor-keys/` | ECDSA clinical seals |

Generate and back up the two secondary secrets offline (paper / 2-of-3 Shamir); **never commit them to git or store them next to `MEDSCRIPT_KMS_KEY`**.

## One-time setup
```bash
# Create LUKS2 volume on the second physical disk, label it MEDSCRIPT-SEC
sudo cryptsetup luksFormat --type luks2 /dev/disk/by-label/MEDSCRIPT-SEC /etc/medscript/secondary-luks.key
sudo openssl rand -hex 32 > /etc/medscript/restic-pass && sudo chmod 600 /etc/medscript/restic-pass

sudo systemctl enable --now medscript-secondary-backup.timer
```
The service (`packaging/linux/medscript-secondary-backup.service`) runs hourly as root:
unlock → mount `nodev,noexec,nosuid` → verify distinct device ID → `npm run db:backup`
→ `restic --append-only backup` (`.db.enc` + `.db.companions.enc` + `bom.json`)
→ `restic check --read-data-subset=5%` → manifest + audit event → **umount + cryptsetup close** (always, even on failure).

Automated jobs never run `restic forget` or `prune`; retention/pruning is an explicit offline admin task on a separate copy.

## Monitoring
`npx tsx scripts/health-check.ts` and `GET /api/system/health` include `secondary_backup`:
- >2h since last verified snapshot → `DEGRADED`
- >6h → `CRITICAL` alert (core clinic remains usable locally)
- secondary disk unexpectedly mounted → `DEGRADED`

## Recovery
```bash
# Extract a verified snapshot from the secondary disk (mounts temporarily, SHA-256 verified)
npx tsx scripts/restore-backup.ts --from-secondary <snapshot-id> --target sqlite.db --force

# Emergency failover when the primary DB is corrupt and local backups are unusable
npx tsx scripts/emergency-failover.ts --use-secondary       # dry-run
npx tsx scripts/emergency-failover.ts --use-secondary --apply
```
Both restore the DB **and** its paired companion bundle (doctor keys + compartments), then require `doctor-key-audit.ts` and `boot-security-check.ts` to pass.

## Honest limits
RPO ≈1h, RTO ≤4h target; requires a real second physical disk and offline key custody; append-only history grows until offline prune; no HA or real-time DR. Validate quarterly with a bare-metal restore drill from the secondary disk.
