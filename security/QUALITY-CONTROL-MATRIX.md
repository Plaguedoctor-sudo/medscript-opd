# Quality & Security Control Matrix (self-assessment)

**Status: self-assessment, NOT a certification.** This document maps controls actually
implemented in this repository to verifiable evidence. It does not substitute for an
accredited audit, FIPS 140-3 validation, an independent penetration test, or regulatory
approval. See `security/FINAL-GO-NO-GO.md` for the externally blocked gates.

## OWASP ASVS 4.0 / NIST CSF 2.0 mapping

| Area | Control implemented | Evidence |
|---|---|---|
| V2 Authentication | scrypt PIN/password hashing, min PIN length 6, dual-key rate limiting, session binding, TOTP MFA + backup codes | `src/lib/auth-core/pin-crypto.ts`, `src/lib/auth.ts`, `src/lib/totp.ts`, `src/lib/__tests__/` (770 tests) |
| V3 Session Management | 1h session lifetime, idle auto-lock, per-token revocation, HMAC-signed tokens with IP/subnet binding | `src/lib/auth-core/session-token.ts`, `src/lib/__tests__/session-ip-binding.test.ts` |
| V4 Access Control | RBAC on every server action via `requirePermission`/`requireRole`, doctor checks for clinical mutations | `src/lib/auth.ts`, `src/lib/role-scope.ts`, `src/lib/__tests__/server-actions-rbac-matrix.test.ts` |
| V5 Input Validation | Zod validation, WAF/body inspection, SQL parameterization, allowlisted SQL identifiers | `src/lib/phi-sanitizer.ts`, `server.js`, `scripts/integrate-old-patient-data.py`, `.github/workflows/codeql.yml` |
| V6 Cryptography | AES-256-GCM + scrypt/HKDF domain separation, per-record DEK envelopes, ECDSA clinical seals, distinct domain keys enforced at boot | `src/lib/crypto-storage.ts`, `src/lib/key-domains.ts`, `scripts/boot-security-check.ts` |
| V7 Error Handling & Logging | Append-only audit ledger, tamper-evident WORM mirror, Merkle anchoring, no PHI in public logs | `src/lib/audit.ts`, `src/lib/audit-worm.ts` |
| V8 Data Protection | `PRAGMA secure_delete = ON`, encrypted backups by default, shredding verification, external key custody | `src/db/index.ts`, `src/lib/backup-restore.ts`, `scripts/restore-backup.ts` |
| V9 Communications | HTTPS-only + HSTS, nonce CSP, optional mTLS, clinic-CA trust without disabling verification | `src/proxy.ts`, `src/lib/clinic-tls.ts`, `scripts/generate-ssl.sh` |
| V10 Supply Chain | CycloneDX SBOM, Dependabot, npm audit, Snyk SCA/SAST, CodeQL, gitleaks, secret scanning + push protection, SLSA provenance, cosign keyless signing, OpenSSF Scorecard | `bom.json`, `.github/workflows/`, `SECURITY-SAST-TRIAGE.md`, `SECURITY-CODEQL-TRIAGE.md` |
| V11 Web/Frontend | CSP without `unsafe-eval`, React-escaped output, typed clinical sanitizer | `src/proxy.ts`, `src/lib/phi-sanitizer.ts` |
| V14 Configuration | Fail-closed boot check, production localhost auto-admin disabled, key-domain distinctness | `scripts/boot-security-check.ts`, `src/lib/auth.ts` |
| Availability / Recovery | Isolated backup/restore drill with verification | `scripts/backup-restore-drill.ts`, `scripts/restore-backup.ts`, `src/lib/__tests__/backup-restore-drill.test.ts` |

## Verifiable automated gates

- CI: `npx tsc --noEmit`, `npm run lint` (0 warnings), `npm test` (770 passing), `npm run audit:ci`, `npm run security:scan-secrets`, `npm run build`, `npm run sbom`
- Security: CodeQL Advanced, Snyk SCA + SAST, Codacy, Gitleaks, GitHub secret scanning + push protection, Dependabot, OpenSSF Scorecard
- Supply chain: CycloneDX SBOM, SLSA build provenance attestations, keyless cosign signatures on release artifacts
- Quality evidence: 0 open Dependabot alerts, 0 open CodeQL/Snyk security alerts (triaged dispositions documented); 3 open OpenSSF Scorecard **process** alerts (`CodeReviewID`, `CIIBestPracticesID`, `FuzzingID`) disclosed in `SECURITY-CODEQL-TRIAGE.md`, `SECURITY.md`, `SECURITY-PROTOCOLS.md`

## Explicitly NOT achieved (do not claim)

| Certification / gate | Status |
|---|---|
| FIPS 140-3 validated cryptographic module | Not obtained; `npm run fips:verify-module` fails closed |
| Independent penetration test | Not commissioned; `npm run assurance:pentest` fails closed |
| ISO/IEC 27001, SOC 2, HITRUST | Not audited; no certification body engagement |
| NHA ABDM production empanelment | Not granted |
| State-secret / national authority certification | Not granted; owner sign-off pending |
| Clinical / medical-device regulatory approval | Not obtained; software is for clinical documentation workflow support only |

## How to verify these claims yourself

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run audit:ci
npm run security:scan-secrets
npm run sbom
bash scripts/backup-restore-drill.ts   # isolated restore drill
```

GitHub Actions run the same checks on every push/PR; published artifacts carry verifiable
SLSA provenance and cosign signatures.
