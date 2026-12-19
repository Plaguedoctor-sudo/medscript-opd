# Host-bound keys when no KMS device is attached

An appliance without an attached external key device may use host-bound key files instead of `security/local-kms.env`. This is an explicit opt-in, not a silent fallback.

## Provisioning

Run `npx tsx scripts/provision-host-bound-keys.ts` with the Node 22 runtime. It writes `session.key`, `phi.key`, and matching `.binding` files to `/etc/medscript/sealed-keys/` with mode `0600`. It never prints key material and refuses to overwrite existing keys.

The binding file is an HMAC-SHA256 of the host identifier from `/etc/machine-id`, keyed by the key material. The application verifies it on every read and refuses a key that does not match the current host.

## Configuration

Set `MEDSCRIPT_HOST_BOUND_KEYS=true` to enable this source. The application uses it only when there is no injected key and no attached KMS device. An explicitly configured `MEDSCRIPT_KMS_DEVICE` remains authoritative and fails closed.

Paths can be overridden with `MEDSCRIPT_HOST_BOUND_KEY_DIR` and `MEDSCRIPT_HOST_ID_PATH`; both must be absolute. Key and binding files must be regular files with no group or world permissions.

## Importing keys already in service

If the appliance already uses `security/local-kms.env`, import those keys instead of generating new ones so existing ciphertext and seals stay decryptable:

```bash
sudo env MEDSCRIPT_HOST_BOUND_KEY_DIR=/etc/medscript/sealed-keys \
  ./node_modules/.bin/tsx scripts/import-local-keys-to-host-bound.ts
```

The importer validates both keys, writes owner-only key and binding files, and refuses to overwrite existing material unless `--force` is passed.

## Rebinding after a legitimate hardware change

When the appliance is repaired or replaced, keep the existing key files and rebind their signatures to the new host identifier:

```bash
npx tsx scripts/rebind-host-bound-keys.ts --force
```

The script reads the current `/etc/machine-id`, validates both keys, rewrites the `.binding` sidecars with mode `0600`, and does not regenerate key material. Existing ciphertext, clinical seals, and audit entries remain valid. Run the boot, PHI, custody, and audit verification scripts after rebinding, then revoke sessions and rotate the session secret if compromise is possible.

## Offline escrow

Create an encrypted bundle and threshold shares with:

```bash
MEDSCRIPT_ESCROW_DIR=/secure/escrow \
  npx tsx scripts/escrow-host-bound-keys.ts --create
```

The default policy is 3-of-5: any three shares restore the bundle, two do not. Override it with `MEDSCRIPT_ESCROW_THRESHOLD` and `MEDSCRIPT_ESCROW_SHARES`. The bundle is encrypted with AES-256-GCM under a random key; that key is split with Shamir secret sharing over GF(256). Shares are written as mode `0600` JSON files and carry a checksum of the encrypted bundle so tampering is detected before restoration. The script never prints key material.

Restore on a new appliance with:

```bash
npx tsx scripts/escrow-host-bound-keys.ts \
  --restore --from /secure/escrow --to /etc/medscript/sealed-keys
npx tsx scripts/rebind-host-bound-keys.ts --force
```

Store shares with separate custodians in separate physical locations, never alongside database backups or on the appliance itself. Escrowed key material must be protected at least as strongly as the keys on the appliance.

## Custody

Host-bound keys are an alternative root of trust to the external device, not a copy of it; do not place both sources into service on the same appliance. Reprovisioning generates new keys and orphans existing ciphertext, so use rebinding for hardware replacement and reserve reprovisioning for a genuinely fresh appliance. Retired host-bound keys must be destroyed only after all ciphertext under them has been rewrapped.
