# MedScript OPD — Legal Appraisal Dossier (Factual Disclosure for Counsel)

**Prepared:** 2026-12-25  
**Software version:** `medscript-opd` 1.2.0 (`package.json`)  
**Status:** Draft factual disclosure for independent legal review. **This is not a legal opinion, compliance certificate, clinical validation, or regulatory approval.** No certification or fitness-for-clinical-use claim is made.

**How to use this file:** it describes what the application actually does, what data it holds, which controls are implemented, and which statutory questions remain open. Counsel should treat every "Not achieved / Not verified" row in §9 as a live risk unless independent evidence is supplied later. Engineering will not alter clinical rules without signed physician approval.

---

## 1. Application identity and deployment model

| Item | Fact |
|---|---|
| Name / purpose | MedScript OPD — offline-first outpatient prescription and electronic medical records (EMR) documentation tool for independent physicians, outpatient clinics and polyclinics |
| Repository / license | `github.com/Plaguedoctor-sudo/medscript-opd`, Apache License 2.0 (`LICENSE`, `NOTICE`), copyright © 2026 Plaguedoctor-sudo |
| Runtime | Node.js `22.24.0`, Next.js 16, React 19, SQLite (WAL mode, `synchronous = FULL`) |
| Deployment | Single-node local installation (Linux `systemd` / Flatpak, Windows standalone/service, macOS); local HTTPS via clinic-generated PKI (`scripts/generate-ssl.sh`) |
| Network posture | **Offline-first / local-LAN only.** No cloud storage, no continuous streaming replication, no third-party SaaS dependency for clinical data. Optional local-LAN device listeners and FHIR read endpoints are bound to the clinic network. |
| Intended user | Licensed medical practitioner and clinic staff under the practitioner's professional responsibility |

## 2. Functional scope (what the software does)

- **Consultation & prescription workflow:** patient registration, consultation notes, diagnosis, rapid prescription entry with brand/generic display, dosage-form prefixes (`Tab.`, `Cap.`, `Inj.`, `Syr.`, `Oint.`, `Drops`, `Inhaler`), dosing frequencies (`1-0-1`, `1-1-1`, `SOS`), meal timing, duration, 1-click repeat prescriptions, digitally sealed PDF prescription output.
- **Clinical records:** longitudinal vitals, trends and flowsheets, lab reports, ECG waveforms, DICOM imaging references, inpatient rounds / eMAR / discharge summaries, referrals, medical certificates, pediatric growth and immunization modules, clinical calculators (QTc, cardiothoracic ratio, NEWS2, BMI, vitals).
- **Pharmacy & billing:** stock, inward supply, POS dispensing, Schedule H1 statutory register, dual-custody / dual-witness controls for controlled substances, eMAR waste witnessing, billing and CSV exports.
- **Decision-support advisories (advisory only):** 12 named drug–drug interaction rules (`src/lib/drug-interactions.ts`), 7 allergy classes (`src/lib/allergy-checker.ts`), Schedule H1 (46 entries) and Schedule X / NDPS dual-witness lists (`src/lib/pharmacy/schedule-h1.ts`, `src/lib/controlled-substances.ts`), calculator thresholds. Full doctor-owned review in `comprehensive_drug_drug_interactions_allergy_reference.md`.
- **Standards interoperability (read/ingest + bounded outbound):**
  - Ingest: HL7 v2.x `ORU^R01`, ASTM E1394, HL7 aECG XML, ECG CSV, uncompressed DICOM Part 10; fail-closed patient identity matching (`src/lib/device-import/`).
  - Local listeners: HL7 MLLP `:2575`, ASTM TCP `:2576`, Orthanc DICOM C-STORE `:4242`; `/api/device-import` with token + IP allowlist.
  - Outbound: HL7 v2 `ORM^O01` lab order forwarding to allowlisted LIS hosts with ACK verification (`src/lib/device-import/` / outbound ORM module).
  - FHIR R4 **read-only** API (`/api/fhir/R4/*`): `Patient`, `Encounter`, `Observation`, `Condition`, `DiagnosticReport`, `MedicationRequest` (search), `Bundle`, `CodeSystem`, `metadata`. Session-cookie RBAC only; no SMART-on-FHIR OAuth2. Backed by the additive M7 `encounters` / `observations` spine plus legacy tables.
  - Terminology scaffolding with doctor-approved concept mappings (`src/lib/terminology/concepts.ts`).

## 3. Data categories and flows

| Category | Examples | Storage / handling |
|---|---|---|
| Patient PHI | Name, age, gender, contact details, ABHA ID/address, clinical notes, diagnoses, prescriptions, lab/ECG/imaging results | Local SQLite (`sqlite.db`) in WAL mode; PHI fields encrypted with AES-256-GCM using scrypt/HKDF-derived keys and per-record DEK envelopes (`src/lib/crypto-storage.ts`); `PRAGMA secure_delete = ON`; POSIX `0600` |
| Credentials & authentication secrets | Staff passwords, desk PINs, TOTP MFA secrets and backup codes, session secrets | scrypt hashing; MFA backup codes use 80-bit entropy + scrypt; dual-key rate limiting (client IP + target account) |
| Cryptographic keys | Primary KMS / host-bound key, doctor P-256 ECDSA signing keys, secondary LUKS2 keyfile, restic password, clinic TLS CA/certs | Separate key domains enforced at boot (`scripts/boot-security-check.ts`); doctor keys in `security/doctor-keys/`; LUKS2 keyfile and restic password in root-only `/etc/medscript/` (`0600`). **No shared KMS.** |
| Device telemetry & CCTV | ICU monitor / ventilator / infusion pump telemetry and NEWS2 alarms; physical CCTV camera/incident metadata | Dedicated isolated SQLite compartments `device-telemetry.db` and `cctv-surveillance.db` (`src/db/telemetry-compartment.ts`, `src/db/cctv-compartment.ts`) |
| Audit & seals | Append-only audit ledger, WORM mirror, Merkle anchors, ECDSA clinical seals | `src/lib/audit.ts`, `src/lib/audit-worm.ts`, `src/lib/doctor-pki.ts`; insert-only triggers and tamper alerts |
| Backups | Encrypted `*.db.enc` + `*.db.companions.enc` (doctor keys + compartments from the same snapshot), SBOM | Local `backups/`; **hourly** secondary restic append-only repository on a separate physical LUKS2-encrypted disk (`MEDSCRIPT-SEC`), mounted only during backup and immediately unmounted/closed; air-gapped encrypted USB vault (`docs/SECONDARY-STORAGE.md`) |

**Data egress:** none for routine clinical operation. Optional exports are operator-initiated (CSV reports, sealed PDF prescriptions, FHIR Bundle export, encrypted backup). ABDM/ABHA validation is **offline-provisional only** — disconnected clinics receive `verified: false`, `provisional: true`, `status: 'PROVISIONALLY_OFFLINE'` (`src/lib/abdm/abdm-client.ts`); no national gateway authentication is claimed.

## 4. Security and continuity controls actually implemented

- **Authentication & access control:** `scrypt` PIN/password verification, configurable desk PIN policy (`validateCredentialPolicy`), TOTP MFA with scrypt scratch codes, 1-hour session lifetime, idle auto-lock, HMAC-signed session tokens with IP/subnet binding, RBAC via `requirePermission` / `requireRole` on server actions, explicit doctor checks for clinical document mutations, dual-custody independent co-signature for controlled substances (`src/lib/auth.ts`, `src/lib/role-scope.ts`, `src/lib/auth-core/`).
- **Cryptography:** AES-256-GCM + scrypt/HKDF for PHI, per-record DEK envelopes, key-versioning/rotation, ECDSA P-256 doctor signing keys producing hybrid authoritative seals (`ecdsa:v1:...`), deterministic HMAC-SHA256 seals on clinical documents, `secure_delete = ON`, cryptographic shredding of temporary export snapshots.
- **Network / web hardening:** HTTPS-only + HSTS, nonce-based CSP (no `unsafe-eval`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `poweredByHeader: false`, WAF/inbound body inspection, SSRF and host-header trust policy (`x-medscript-verified-ip`, never `X-Real-IP`), honeypot paths with automated quarantine, optional mTLS, clinic Root CA pinning.
- **Fail-closed clinical safety:** boot security check, DB `quick_check` gate, doctor-key/DB fingerprint mismatch blocks sealing, unmatched/ambiguous device patient identity blocks import, `device_imports` deduplication on `source_format + payload_sha256`, backup verification before failover (`docs/SAFETY-AND-FAILOVER.md`, `scripts/health-check.ts`, `scripts/emergency-failover.ts`).
- **Supply-chain evidence:** CycloneDX SBOM (`bom.json`), Dependabot, `npm audit` (0 vulnerabilities), CodeQL, Snyk, Codacy, Gitleaks, GitHub secret scanning/push protection, SLSA build-provenance attestations, cosign keyless release signing, OpenSSF Scorecard. CI: 769/769 tests passing, 0 lint warnings, 0 TypeScript errors, 7 required status checks green on `main` as of 2026-12-25.

## 5. Statutory and regulatory touchpoints for counsel's opinion

Counsel should determine applicability to the specific clinic, state and deployment; **the software does not assert compliance with any of the following**:

1. **DISHA (Digital Information Security in Healthcare Act) / ABDM (NHA) — India:** patient consent, ABHA handling, health-record storage/localization, data-breach reporting, and whether offline-only deployment and "PROVISIONALLY_OFFLINE" ABHA presentation satisfy applicable rules. NHA ABDM production empanelment is **not granted**.
2. **Drugs and Cosmetics Act / Rules — India:** Schedule H1 register contents and retention, Schedule X / NDPS dual-witness and record-keeping duties, prescription validity and computer-generated prescription formalities, and the "duplicate Sufentanil" entry flagged for physician verification in `comprehensive_drug_drug_interactions_allergy_reference.md`.
3. **Indian Evidence Act / Bharatiya Sakshya Adhiniyam (BSA 2023) §65B and IT Act 2000 §3:** admissibility of electronic clinical records and ECDSA doctor seals; whether the implemented sealing, audit chain and key custody meet evidentiary requirements.
4. **Clinical Establishments (Registration and Regulation) Act / state clinical establishment and medical-records rules:** mandatory retention periods for OPD/IPD records, legal-hold procedures, and clinic licensing obligations.
5. **Professional responsibility / medical negligence:** software supplies **advisory-only** interaction, allergy and calculator output; the licensed practitioner remains solely responsible for clinical judgment, diagnosis, prescriptions, and statutory entries. Review `security/CLINICAL-VALIDATION-CHECKLIST.md` and the unsigned doctor sign-off block in `comprehensive_drug_drug_interactions_allergy_reference.md`.
6. **Data-protection and cross-jurisdiction law:** if deployed outside India or for EU/UK/US persons, GDPR / UK GDPR / HIPAA obligations (lawful basis, DPIA, breach notification, BAAs) are **not evaluated** by this dossier.
7. **Consumer protection & product liability:** disclaimers, "as-is" Apache-2.0 license (`LICENSE`), and whether offering clinical documentation software to third-party clinics triggers any product/service liability or professional indemnity requirements.
8. **Medical-device / software-as-a-medical-device classification:** whether the advisory decision-support and calculator features fall under any medical-device or CDS regulatory definition; no medical-device approval has been sought or obtained.
9. **Third-party components:** Orthanc / OHIF / DICOMWeb are optional local integrations with their own licenses; see `bom.json` for the full dependency inventory.

## 6. Explicitly NOT achieved / NOT verified (do not claim otherwise)

| Item | Honest status |
|---|---|
| Clinical validation & doctor sign-off | **Not signed.** `comprehensive_drug_drug_interactions_allergy_reference.md` contains the doctor-owned review and blank sign-off block; `security/CLINICAL-VALIDATION-CHECKLIST.md` is unchecked. |
| Independent penetration test | **Not commissioned.** `npm run assurance:pentest` fails closed; brief at `security/PENTEST-BRIEF.md`. |
| FIPS 140-3 validated cryptographic module | **Not obtained.** `npm run fips:verify-module` fails closed; cryptography uses Node/OpenSSL primitives, not a validated module. |
| ISO/IEC 27001, SOC 2, HITRUST | **Not audited; no certification body engaged.** |
| NHA ABDM production empanelment | **Not granted.** |
| State-secret / national authority certification | **Not granted.** `security/FINAL-GO-NO-GO.md` records NO-GO for such claims. |
| Medical-device / CDS regulatory approval | **Not obtained.** |
| Second-appliance DR drill with physical LUKS2 disk | **Not executed** on the development host (single disk); `scripts/dr-drill.ts` is automated for a second physical appliance. RPO ≤24h / RTO ≤4h are **targets, not audited guarantees**. |
| High availability / real-time replication | **Not implemented.** Single-node system; failover restores last verified backup, losing subsequent writes. |
| SMART-on-FHIR OAuth2 / scopes | **Not implemented.** FHIR API uses local session-cookie RBAC only. |
| Hardware HSM / external SIEM / immutable off-site object lock | **Optional/unverified** external dependencies (`security/FINAL-GO-NO-GO.md` steps 33, 47, 56, 64, 76). |

## 7. Evidence index

- Architecture & features: `README.md`, `docs/ENCOUNTER-MODEL.md`, `docs/FHIR-SPINE.md`, `docs/TERMINOLOGY.md`, `docs/DEVICE-INTEGRATION.md`, `docs/DICOM-VIEWER.md`
- Security & assurance: `security/SECURITY-PROTOCOLS.md`, `security/QUALITY-CONTROL-MATRIX.md`, `security/THREAT-MODEL.md`, `security/FINAL-GO-NO-GO.md`, `SECURITY.md`, `SECURITY-SAST-TRIAGE.md`, `SECURITY-CODEQL-TRIAGE.md`
- Continuity & keys: `docs/SAFETY-AND-FAILOVER.md`, `docs/SECONDARY-STORAGE.md`, `docs/DR-DRILL.md`, `docs/UPGRADE-VERIFICATION.md`, `security/KEY-CUSTODY.md`, `security/HOST-BOUND-KEYS.md`
- Clinical & legal review inputs: `comprehensive_drug_drug_interactions_allergy_reference.md`, `security/CLINICAL-VALIDATION-CHECKLIST.md`, `security/PENTEST-BRIEF.md`, `PUBLIC_RELEASE_CHECKLIST.md`
- Machine-verifiable checks: `npm run typecheck`, `npm run lint`, `npm test`, `npm run audit:ci`, `npm run security:scan-secrets`, `npm run sbom`; GitHub Actions on `main`

## 8. Specific questions for legal appraisal

1. Which Indian statutes, state rules and clinical-establishment conditions apply to this deployment, and what retention periods and statutory register fields are mandatory?
2. Are the implemented prescription/certificate/discharge-summary templates, statutory fields and "computer-generated" validity notices legally sufficient, including ECDSA sealing and §65B/IT Act evidentiary requirements?
3. Are the advisory-only disclaimers and physician sign-off workflow sufficient to allocate clinical responsibility, or are additional notices required in the UI/PDF outputs?
4. Does any feature (interaction/allergy alerts, QTc/NEWS2/growth calculators, device import) trigger medical-device or clinical-decision-support regulation?
5. Does offline-only storage with hourly encrypted secondary disk + air-gapped USB meet DISHA/ABDM data-protection and breach-notification obligations for this clinic's context?
6. What professional indemnity, consent, and patient-data-export/legal-hold policies must the clinic adopt alongside the software?
7. Are there licensing or third-party obligations (Apache-2.0 attribution, Orthanc/OHIF, font/PDF libraries) that require specific notices in a clinic deployment?
8. What contractual terms between the clinic, the prescribing doctors and the software distributor should accompany deployment?

## 9. Counsel review record (to be completed by the lawyer)

| Field | Value |
|---|---|
| Advocate / lawyer name | |
| Bar Council registration no. | |
| Firm / chamber | |
| Date of review | |
| Scope reviewed | ☐ §1–§5 factual disclosure  ☐ §6 risk register  ☐ accompanying source documents in §7 |
| Opinion summary | ☐ Proceed with conditions listed below  ☐ Further information required  ☐ Not advisable for real-patient use |
| Required corrections / conditions | |
| Signature | |

> No deployment with real patient data is authorised by this dossier. External assurance gates and the physician's clinical sign-off remain independently required.
