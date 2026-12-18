# Host-bound keys when no KMS device is attached

An appliance without an attached external key device may use host-bound key files instead of `security/local-kms.env`. This is an explicit opt-in, not a silent fallback.

## Provisioning

Run `npx tsx scripts/provision-host-bound-keys.ts` with the Node 22 runtime. It writes `session.key`, `phi.key`, and matching `.binding` files to `/etc/medscript/sealed-keys/` with mode `0600`. It never prints key material and refuses to overwrite existing keys.

The binding file is an HMAC-SHA256 of the host identifier from `/etc/machine-id`, keyed by the key material. The application verifies it on every read and refuses a key that does not match the current host.

## Configuration

Set `MEDSCRIPT_HOST_BOUND_KEYS=true` to enable this source. The application uses it only when there is no injected key and no attached KMS device. An explicitly configured `MEDSCRIPT_KMS_DEVICE` remains authoritative and fails closed.

Paths can be overridden with `MEDSCRIPT_HOST_BOUND_KEY_DIR` and `MEDSCRIPT_HOST_ID_PATH`; both must be absolute. Key and binding files must be regular files with no group or world permissions.

## Custody

Moving a key file to different hardware requires reprovisioning. Retired host-bound keys must be destroyed only after all ciphertext under them has been rewrapped. Host-bound keys are an alternative root of trust to the external device, not a copy of it; do not place both sources into service on the same appliance.
