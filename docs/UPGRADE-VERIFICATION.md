# M16 — Signed Update Verification & Rollback Rehearsal

Before applying any `.deb` or artifact update, verify **both** the Ed25519 signature on its release manifest **and** that the pre-upgrade rollback snapshot actually restores cleanly.

## Verify command
```bash
npx tsx scripts/verify-upgrade-artifact.ts \
  --artifact dist/medscript-opd_1.2.0_amd64.deb \
  --manifest dist/medscript-opd_1.2.0_amd64.deb.manifest.json \
  --signature <hex-or-base64-Ed25519-signature> \
  --public-key /etc/medscript/update-public.pem \
  --check-rollback backups/pre-upgrade-snapshot-<ts>.db
```
- Manifest canonical JSON (sorted keys) is signed with **Ed25519** (`crypto.verify`).
- Artifact `sha256` and `sizeBytes` must both match the signed manifest.
- `--check-rollback` copies the snapshot into a temp staging DB and runs `quick_check`, `foreign_key_check` and table-count validation — never touching the live DB.
- Any failure exits 1 and writes `UPGRADE_ARTIFACT_VERIFICATION` (`FAILURE`) audit event; success writes `SUCCESS`.

## Key custody
The Ed25519 **public key** lives on the clinic appliance; the **private signing key** stays offline with the maintainer (never on the clinic machine). Keep the rollback snapshot + doctor-key companion paired (`docs/DISASTER-RECOVERY.md`).

## Honest limits
- Existing in-app component upgrade records (`src/lib/system-upgrade.ts`) still use HMAC `verifyUpgradeArtifact` for their mock component catalogue; this milestone adds true asymmetric verification for distributable release artifacts.
- Verification is a gate you must run before applying an update; it does not auto-install or roll back a failed update.
