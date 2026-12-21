# Snyk Code (SAST) triage — HIGH findings

Scan date: 2026-12-21. Snyk Code reports 89 findings (21 HIGH, 30 MEDIUM, 38 LOW).
All **21 HIGH** findings are the same false-positive pattern: a literal string passed as a
KDF salt, HKDF salt, HMAC key, or cipher key/IV. None is a credential.

## Categories and rationale

### 1. Public domain-separation salts (17 findings)
`src/lib/key-domains.ts` (lines 66, 80, 98, 103, 117, 131), `src/lib/crypto-storage.ts`
(lines 69, 123, 162, 221, 246), `src/lib/state-actor-security.ts` (line 38),
`scripts/audit-anchor.js` (line 37), `scripts/audit-verify.js` (line 42).

These literals (for example `medscript-audit-hmac-salt-v1`,
`medscript-phi-dek-wrap-v3`, `state-actor-sovereign-enclave-v1-salt`) are public
domain-separation constants, comparable to an HKDF `info` label. The actual key material
comes from `readExternalKey()` / `MEDSCRIPT_*_KEY` environment variables. Changing these
strings would break key derivation for data already written to disk, so they must stay
stable. Snyk's taint rule cannot distinguish a public salt from a secret.

### 2. Published known-answer-test vectors (3 findings)
`src/lib/military-fips.ts` lines 71, 82, 83, 108, 109: RFC 4231 HMAC key `0x0b`, the NIST
SP 800-38D AES-GCM key/IV, and an RFC 7914 scrypt passphrase/salt. These are intentionally
hardcoded test vectors used to verify the FIPS self-test at boot. They are public
standards values, not deployment credentials.

### 3. Constant-time dummy value (2 findings)
`src/lib/auth-core/pin-crypto.ts` line 63: `'dummy_pin_padding'` / `'0123456789abcdef'`
are used only to equalize work factor on the early-return path of `verifyPinHash()`.
There is no secret to leak.

## Decision

No source changes. These are false positives by design — altering the constants would
break deterministic key derivation and existing encrypted records, and replacing the KAT
vectors would invalidate the FIPS self-tests.

The Snyk workflow keeps these findings **informational** (`|| true` on the scan steps).
If you want a clean SAST signal, ignore the finding IDs below in the Snyk web UI with a
fixed expiry and the reason "public domain-separation constant / published test vector",
then re-evaluate gating the step.

Finding IDs (HIGH):
`760aea90-9abb-4440-b509-c9cc1e5d45a3`, `81187a52-1070-49ec-92f1-0890aab058b9`,
`aed1e56f-28b4-4c8d-b863-cff265d07f13`, `de9abe6f-8c4e-4f2d-9736-230386667956`,
`eac24a8e-6195-40bd-bb86-1d17a8514248`, `218f4548-71b8-4587-89da-62fbf104289e`,
`d4577d15-2ebc-498d-b093-9d76c5ec6d41`, `4e5e1a41-3a3a-40a1-92fe-42d504c03283`,
`b4133142-ab2e-4ab2-90ea-1c99b37eddad`, `e63221d4-3424-465e-9aee-cfd092f93efb`,
`ee661d75-57e4-49b8-9a18-c68eccc184c9`, `2a8c7e20-b2e1-4a1c-8a18-96f34f80372a`,
`d774732f-b49c-418f-a285-1e64db5af703`, `42a9ffaf-5d12-4357-8195-1e15ebb57407`,
`d90691ec-086c-40c9-806b-50880b79a3a7`, `2542654c-9e56-42a9-ab1d-1a9d98d32b5d`,
`3d6e1ece-5ce2-42ee-af61-aef66508bd81`, `02c616ac-8238-4d70-b34b-cf2ce5293f2c`,
`6093755f-a9c1-4c17-b819-fa31865faf7f`, `486c0727-8dcd-418e-8592-b6338b379111`,
`8d67be43-9803-45ae-a1ad-9e4b06c11f42`.

## MEDIUM and LOW findings (68 total)

### Genuine issue — fixed
12 SQL-injection flags in `scripts/integrate-old-patient-data.py` came from `insert_record()`
interpolating a caller-supplied table name and record keys into the INSERT statement. Even
though the script is a one-off migration helper, the pattern was unsafe. It now validates
identifiers against `^[A-Za-z_][A-Za-z0-9_]*$` and restricts tables to an explicit allowlist;
values remain parameterized. `get_table_columns()` validates its table name too.

### False positives / accepted risk
- **Prototype pollution (8 MEDIUM)** — `HospitalManagerPortal.tsx` and
  `PharmacyDispensingStation.tsx`: array copies (`[...items]`) followed by index assignment.
  No user-controlled prototype keys are merged into objects.
- **Open redirect (2 MEDIUM)** — `server.js:445` and `PrescriptionDispatchModal.tsx:72`:
  the redirect host is checked against an explicit allowlist before use.
- **Cleartext HTTP (2 MEDIUM)** — `server.js:484` and `packages/secure-starter/server.js:225`:
  these are the reverse-proxy/loopback listener behind the TLS terminator, not client-facing URLs.
- **DOM XSS (2 MEDIUM)** — `SettingsForm.tsx`: React-escaped JSX values, no `dangerouslySetInnerHTML`.
- **Resource limits (3 MEDIUM)** — `server.js:331/475/484`: fixed-size request handling in the local service.
- **Path traversal (12 LOW)** — admin CLI scripts (`escrow-host-bound-keys.ts`,
  `push-offsite-backup.ts`, `create-evidence-pack.ts`) that take operator-supplied paths;
  they are root/admin-only maintenance tools, not reachable from the web tier.
- **Hardcoded test values (24 LOW)** — test fixtures and e2e specs; intentional.
- **Non-post-quantum crypto / JavaScript enabled (2 LOW)** — `doctor-pki.ts` RSA (required for
  compatibility) and the Android WebView setting; accepted platform constraints.
- `military-fips.ts:83` SQL-injection flag is the AES-GCM known-answer-test vector, not SQL.

## Current posture
- Snyk SCA: 0 issues. GitHub Dependabot alerts: 0. `npm audit`: 0 vulnerabilities.
- SAST remains informational (`|| true`) until the false positives are ignored in the Snyk UI.
