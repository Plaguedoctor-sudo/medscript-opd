# MedScript OPD Key Custody Record

Applies to the external session master key, PHI KEKs (versioned), per-record PHI DEKs, LAN cluster and mesh secrets, clinical seal keys, and doctor signing keys.

## 1. Generation
- Keys are generated only by authorized security officers on the appliance using `crypto.randomBytes(32)` (256-bit) or an approved hardware RNG.
- Session master key: `scripts/kms-key.js` / `MEDSCRIPT_KMS_KEY`.
- PHI KEK: `scripts/phi-check.ts` / `generatePhiKey()`. New versions are generated with `PHI_PER_RECORD_DEK=true` and a distinct hex key of at least 32 bytes.
- Doctor ECDSA P-256 keys: `generateDoctorKeyPair()`; private halves are written to the external doctor key store (`MEDSCRIPT_DOCTOR_KEY_DIR`), never to SQLite.
- Default, seasonal, or documented example credentials are prohibited by `boot-security-check.ts` and `scan-secrets.js`.

## 2. Storage
- The application database never stores a master secret, PHI KEK, or doctor private key.
- KEKs reside on the external key device (`MEDSCRIPT_PHI_KEY_DEVICE_PATH`) or as injected environment secrets; version `vN` older keys are retained as `MEDSCRIPT_PHI_KEY_VN` so legacy envelopes remain decryptable.
- Per-record DEKs are wrapped with the current KEK and stored only inside `enc:v4:<version>:...` envelopes.
- Master secrets are at least 32 hex characters, pass weak-key checks at boot, and are distinct from one another.

## 3. Rotation
- Scheduled rotation: `npm run keys:rotate:check` reports due state; `npm run keys:rotate` rewraps every PHI envelope from `vN` to `vN+1`.
- Incident-driven rotation: `npm run keys:rotate:incident` forces rotation regardless of schedule.
- Rotation is transactional: a decryption failure aborts and rolls back the entire job (`zero decrypt failures` gate).
- New key material is supplied via `MEDSCRIPT_PHI_KEY_NEXT`; the operator deploys `MEDSCRIPT_PHI_KEY_VERSION`, `MEDSCRIPT_PHI_KEY`, and the retained prior version key before restarting the service.
- Session, LAN, mesh, and seal secrets are rotated through their respective scripts; all pre-rotation sessions are revoked with `npm run security:revoke-sessions`.

## 4. Backup
- External key material is backed up offline with access restricted to the security officer and stored separately from database backups.
- Versioned keys must be retained for the full lifetime of ciphertext written under them.
- Database backups must be encrypted with a passphrase supplied via POST (never a query string) and must not contain recoverable key material.

## 5. Destruction
- Retired keys are destroyed only after every envelope under that version has been rewrapped and verified (`scripts/rotate-phi-keys.ts` reports zero failures).
- In-memory derived key material is zeroized after use and at process exit (`zeroizePhiKeyMaterial`).
- Temporary export snapshots are overwritten with random bytes before unlink (NIST SP 800-88).
- Doctor private keys removed from custody are shredded with `deleteDoctorPrivateKey()`.

## 6. Custody evidence
- This record is signed with HMAC-SHA256 under the external session master key: `npm run keys:custody:sign`.
- Integrity is verified offline with `npm run keys:custody:verify`.
- Signing key material is never included in the signature file or this document.
