# MedScript OPD — Comprehensive Legal Document, Disclaimer & Compliance Appraisal

**Prepared:** 2026-12-25  
**Software:** MedScript OPD (`medscript-opd`, v1.2.0)  
**Repository:** `https://github.com/Plaguedoctor-sudo/medscript-opd`  
**License:** Apache License, Version 2.0 (`LICENSE`, `NOTICE`)  
**Copyright:** © 2026 Plaguedoctor-sudo  
**Status:** Open-source legal disclaimer and draft factual disclosure for independent legal review. **This is not a legal opinion, compliance certificate, clinical validation, or regulatory approval.** No certification or fitness-for-clinical-use claim is made.

---

## PART I: OPEN-SOURCE DISCLAIMER, LIMITATION OF LIABILITY & ASSUMPTION OF RISK

### 1. Open-Source "AS-IS" Provision (No Warranty)

MedScript OPD is a free, open-source software project distributed strictly on an **"AS IS"** and **"AS AVAILABLE"** basis under the **Apache License, Version 2.0**.

To the maximum extent permitted by applicable law, the designer, original author, maintainers, and contributors (**"the Authors"**) expressly disclaim **all warranties and conditions of any kind**, whether express, implied, statutory, or otherwise, including but not limited to:

- Implied warranties of **merchantability**, **fitness for a particular purpose**, **title**, and **non-infringement**;
- Any warranty that the software is free of errors, bugs, security vulnerabilities, or data-loss risks;
- Any warranty of **clinical accuracy**, **medical safety**, **diagnostic reliability**, or **fitness for clinical or patient-care use**;
- Any warranty of compliance with healthcare, data-protection, evidentiary, pharmaceutical, or medical-device regulations in any jurisdiction.

### 2. Complete Disclaimer of Responsibility & Liability

**The designer and Authors take NO responsibility whatsoever for any use, misuse, deployment, modification, or reliance upon this software.**

In no event and under no legal theory—whether in tort (including negligence or medical malpractice), contract, strict liability, statutory duty, or otherwise—shall the designer, Authors, or contributors be liable to any user, clinic, hospital, physician, patient, or third party for any damages, including:

- **Clinical or personal harm:** Misdiagnosis, incorrect prescriptions, adverse drug events, missed drug–drug interactions or allergies, dosing errors, delayed care, bodily injury, or death;
- **Data loss or security incidents:** Corruption, loss, unauthorized disclosure, ransomware, or breach of Protected Health Information (PHI) or other clinic records;
- **Regulatory or legal penalties:** Fines, license suspensions, failed audits, rejected electronic evidence, or statutory non-compliance;
- **Business or financial losses:** Clinic downtime, loss of revenue, loss of goodwill, or indirect, incidental, special, exemplary, or consequential damages.

This limitation applies even if the Authors have been advised of the possibility of such damages.

### 3. Not a Medical Device & Advisory-Only Features

- **No Regulatory Approval:** MedScript OPD is **not** a certified or approved medical device, Software as a Medical Device (SaMD), or regulated Clinical Decision Support (CDS) system. No regulatory approval has been sought or obtained from any national or international authority.
- **Advisory Only:** All clinical calculators (e.g., QTc, cardiothoracic ratio, NEWS2, BMI, pediatric growth), drug–drug interaction checks, allergy alerts, and statutory drug schedules (e.g., Schedule H1, Schedule X / NDPS) are **strictly advisory and unverified**.
- **Sole Physician Responsibility:** The licensed medical practitioner retains **100% sole professional and legal responsibility** for all clinical judgments, diagnoses, prescriptions, drug-safety checks, medical certificates, statutory entries, and patient care. Engineering will not alter clinical rules without signed physician approval.

### 4. Full Assumption of Risk & Indemnification by the Deployer / Clinic

Any individual, physician, clinic, or organization choosing to download, compile, configure, or operate MedScript OPD does so **entirely at their own risk** and assumes full, exclusive responsibility for:

1. **Independent Legal & Clinical Review:** Obtaining qualified legal counsel and signed physician validation before any use with real patient data;
2. **Infrastructure & Key Custody:** Managing local servers, root-only secrets, encryption keys, backups, disaster-recovery drills, physical security, and access controls;
3. **Statutory Duties:** Maintaining legally mandated medical-record retention periods, patient consent workflows, breach-notification procedures, legal holds, and statutory registers;
4. **Indemnification:** Holding harmless and indemnifying the designer, Authors, and contributors against any claims, lawsuits, regulatory actions, or damages arising out of the deployer's use or distribution of the software.

### 5. Third-Party Components & Licensing

This project may interact with or bundle third-party open-source libraries and optional local tools (such as Orthanc, OHIF, DICOMWeb, or PDF/font libraries). All third-party components are governed by their respective licenses (see `LICENSE`, `NOTICE`, and `bom.json`), and the Authors assume no responsibility for their functionality, licensing, or security.

---

## PART II: FACTUAL DISCLOSURE & TECHNICAL ARCHITECTURE (FOR COUNSEL)

### 6. Application Identity & Deployment Model

| Item | Fact |
|---|---|
| Name / Purpose | MedScript OPD — offline-first outpatient prescription and electronic medical records (EMR) documentation tool for independent physicians, outpatient clinics, and polyclinics |
| Repository / License | `github.com/Plaguedoctor-sudo/medscript-opd`, Apache License 2.0 (`LICENSE`, `NOTICE`), © 2026 Plaguedoctor-sudo |
| Runtime | Node.js `22.24.0`, Next.js 16, React 19, SQLite (WAL mode, `synchronous = FULL`) |
| Deployment | Single-node local installation (Linux `systemd` / Flatpak, Windows standalone/service, macOS); local HTTPS via clinic-generated PKI (`scripts/generate-ssl.sh`) |
| Network Posture | **Offline-first / local-LAN only.** No cloud storage, no continuous streaming replication, no third-party SaaS dependency for clinical data. Optional local-LAN device listeners and FHIR read endpoints are bound to the clinic network. |
| Intended User | Licensed medical practitioner and clinic staff under the practitioner's professional responsibility |

### 7. Functional Scope

- **Consultation & Prescription Workflow:** Patient registration, consultation notes, diagnosis, rapid prescription entry with brand/generic display, dosage-form prefixes (`Tab.`, `Cap.`, `Inj.`, `Syr.`, `Oint.`, `Drops`, `Inhaler`), dosing frequencies (`1-0-1`, `1-1-1`, `SOS`), meal timing, duration, 1-click repeat prescriptions, and digitally sealed PDF prescription output.
- **Clinical Records:** Longitudinal vitals, trends and flowsheets, lab reports, ECG waveforms, DICOM imaging references, inpatient rounds / eMAR / discharge summaries, referrals, medical certificates, pediatric growth and immunization modules, and clinical calculators (QTc, cardiothoracic ratio, NEWS2, BMI, vitals).
- **Pharmacy & Billing:** Stock, inward supply, POS dispensing, Schedule H1 statutory register, dual-custody / dual-witness controls for controlled substances, eMAR waste witnessing, billing, and CSV exports.
- **Decision-Support Advisories (Advisory Only):** 12 named drug–drug interaction rules (`src/lib/drug-interactions.ts`), 7 allergy classes (`src/lib/allergy-checker.ts`), Schedule H1 (46 entries) and Schedule X / NDPS dual-witness lists (`src/lib/pharmacy/schedule-h1.ts`, `src/lib/controlled-substances.ts`), and calculator thresholds. Full doctor-owned review is in `comprehensive_drug_drug_interactions_allergy_reference.md`.
- **Standards Interoperability (Read/Ingest + Bounded Outbound):**
  - **Ingest:** HL7 v2.x `ORU^R01`, ASTM E1394, HL7 aECG XML, ECG CSV, uncompressed DICOM Part 10; fail-closed patient identity matching (`src/lib/device-import/`).
  - **Local Listeners:** HL7 MLLP `:2575`, ASTM TCP `:2576`, Orthanc DICOM C-STORE `:4242`; `/api/device-import` with token + IP allowlist.
  - **Outbound:** HL7 v2 `ORM^O01` lab order forwarding to allowlisted LIS hosts with ACK verification.
  - **FHIR R4 Read-Only API:** `/api/fhir/R4/*` (`Patient`, `Encounter`, `Observation`, `Condition`, `DiagnosticReport`, `MedicationRequest`, `Bundle`, `CodeSystem`, `metadata`). Session-cookie RBAC only; no SMART-on-FHIR OAuth2.
  - **Terminology:** Doctor-approved concept mappings (`src/lib/terminology/concepts.ts`).

### 8. Data Categories, Flows & Implemented Security Controls

| Category | Examples | Storage & Handling |
|---|---|---|
| Patient PHI | Name, age, gender, contact details, ABHA ID/address, clinical notes, diagnoses, prescriptions, lab/ECG/imaging results | Local SQLite (`sqlite.db`, WAL mode, POSIX `0600`, `PRAGMA secure_delete = ON`); PHI fields encrypted with AES-256-GCM using scrypt/HKDF-derived keys and per-record DEK envelopes (`src/lib/crypto-storage.ts`) |
| Credentials & Auth Secrets | Staff passwords, desk PINs, TOTP MFA secrets and backup codes, session secrets | `scrypt` hashing; MFA backup codes use 80-bit entropy + scrypt; dual-key rate limiting (client IP + target account) |
| Cryptographic Keys | Primary KMS / host-bound key, doctor P-256 ECDSA signing keys, secondary LUKS2 keyfile, restic password, clinic TLS CA/certs | Separate key domains enforced at boot (`scripts/boot-security-check.ts`); doctor keys in `security/doctor-keys/`; LUKS2 keyfile and restic password in root-only `/etc/medscript/` (`0600`). **No shared KMS.** |
| Device Telemetry & CCTV | ICU monitor / ventilator / infusion pump telemetry and NEWS2 alarms; physical CCTV camera/incident metadata | Isolated SQLite compartments `device-telemetry.db` and `cctv-surveillance.db` |
| Audit & Seals | Append-only audit ledger, WORM mirror, Merkle anchors, ECDSA clinical seals | `src/lib/audit.ts`, `src/lib/audit-worm.ts`, `src/lib/doctor-pki.ts`; insert-only triggers and tamper alerts |
| Backups | Encrypted `*.db.enc` + `*.db.companions.enc`, SBOM | Local `backups/`; **hourly** secondary restic append-only repository on a separate physical LUKS2-encrypted disk (`MEDSCRIPT-SEC`), mounted only during backup and immediately unmounted/closed; air-gapped encrypted USB vault (`docs/SECONDARY-STORAGE.md`) |

**Additional Controls Implemented:**
- **Data Egress:** None for routine clinical operation. Exports are operator-initiated. ABDM/ABHA validation is **offline-provisional only** (`verified: false`, `provisional: true`, `status: 'PROVISIONALLY_OFFLINE'`).
- **Access & Cryptography:** 1-hour session lifetime, idle auto-lock, HMAC-signed session tokens with IP/subnet binding, RBAC (`requirePermission` / `requireRole`), dual-custody co-signature for controlled substances, ECDSA P-256 doctor seals (`ecdsa:v1:...`), HMAC-SHA256 document seals, and cryptographic shredding of temporary export snapshots.
- **Network & Fail-Closed Safety:** HTTPS-only + HSTS, nonce-based CSP, `X-Frame-Options: DENY`, WAF/SSRF/host-header trust policy, optional mTLS, boot security check, DB `quick_check` gate, doctor-key/DB fingerprint mismatch blocks sealing, unmatched device patient identity blocks import, and `device_imports` deduplication.
- **Supply-Chain Evidence:** CycloneDX SBOM (`bom.json`), Dependabot, `npm audit` (0 vulnerabilities), CodeQL, Snyk, Codacy, Gitleaks, SLSA build-provenance attestations, cosign keyless release signing, OpenSSF Scorecard. CI baseline as of 2026-12-25: 769/769 tests passing, 0 lint warnings, 0 TypeScript errors.

### 9. Parties, Roles & Responsibility Allocation

| Role | Scope of Authority | Retained Legal / Operational Duties |
|---|---|---|
| Prescribing Physician | Consultation, diagnosis, prescriptions, certificates, statutory registers | Independent clinical judgment; review and sign-off of advisory rules (`comprehensive_drug_drug_interactions_allergy_reference.md`, `security/CLINICAL-VALIDATION-CHECKLIST.md`). |
| Clinic Operator | Local infrastructure, key custody, backups, staff access | Maintain root-only `/etc/medscript/` (`0600`) secrets, LUKS2 secondary disk unmount discipline, retention/legal-hold rules, indemnity/consent policies. |
| Software Designer / Authors | Open-source codebase under Apache License 2.0 (`LICENSE`, `NOTICE`) | Provide source/SBOM (`bom.json`) and CI evidence **as-is** with **zero responsibility** and without warranting clinical fitness, certification, or statutory compliance. |
| Reviewing Counsel | Jurisdictional interpretation and sign-off | Evaluate Indian/state statutes, evidentiary rules, licensing obligations, and contracts; complete Part IV review record. |

---

## PART III: STATUTORY, REGULATORY & RISK APPRAISAL

### 10. Statutory & Regulatory Touchpoints

Counsel should determine applicability to the specific clinic, state, and deployment. **The software does not assert compliance with any of the following:**

| Regime / Instrument | Open Legal Questions | Current Repository Posture |
|---|---|---|
| **DISHA / ABDM (NHA) — India** | Patient consent, ABHA handling, localization, breach reporting, offline-only validity | No NHA ABDM production empanelment; offline-provisional status only. |
| **Drugs & Cosmetics Act / Rules — India** | Schedule H1 register contents/retention, Schedule X / NDPS dual-witness duties, computer-generated prescription validity, flagged "duplicate Sufentanil" entry | Advisory lists/registers implemented; physician verification pending. |
| **BSA 2023 §65B / IT Act 2000 §3** | Admissibility of electronic clinical records, ECDSA doctor seals, and key-custody chain | Technical seals and WORM audit present; evidentiary sufficiency uncertified. |
| **Clinical Establishments / State Rules** | Mandatory OPD/IPD retention periods, legal-hold procedures, clinic licensing | Configurable/procedural; clinic-specific legal determination required. |
| **Medical Negligence / Professional Responsibility** | Allocation of liability for advisory-only decision support and calculators | Licensed practitioner remains 100% solely responsible; doctor sign-off unsigned. |
| **Medical Device / SaMD / CDS Classification** | Whether advisories, calculators, or device imports trigger device regulation | No medical-device or CDS approval sought or obtained. |
| **Foreign Data Law (GDPR / UK GDPR / HIPAA)** | Lawful basis, DPIAs, BAAs, breach notification, cross-border transfers | Out of scope; not evaluated by this document. |
| **Consumer Protection & Product Liability** | Enforceability of open-source "AS-IS" disclaimers when offered to third-party clinics | Apache-2.0 disclaimers included; local enforceability to be confirmed by counsel. |

### 11. Explicitly NOT Achieved / NOT Verified (Risk Register)

Counsel must treat every row below as a live risk unless independent evidence is supplied later:

| Risk / Gap | Honest Status |
|---|---|
| Clinical validation & doctor sign-off | **Not signed.** `comprehensive_drug_drug_interactions_allergy_reference.md` has a blank sign-off block; `security/CLINICAL-VALIDATION-CHECKLIST.md` is unchecked. |
| Independent penetration test | **Not commissioned.** `npm run assurance:pentest` fails closed; brief at `security/PENTEST-BRIEF.md`. |
| FIPS 140-3 validated cryptographic module | **Not obtained.** `npm run fips:verify-module` fails closed; uses Node/OpenSSL primitives. |
| ISO/IEC 27001, SOC 2, HITRUST | **Not audited;** no certification body engaged. |
| NHA ABDM production empanelment | **Not granted.** |
| State-secret / national authority certification | **Not granted.** `security/FINAL-GO-NO-GO.md` records NO-GO for such claims. |
| Medical-device / CDS regulatory approval | **Not obtained.** |
| Second-appliance DR drill (physical LUKS2 disk) | **Not executed** on development host; RPO ≤24h / RTO ≤4h are **targets, not audited guarantees**. |
| High availability / real-time replication | **Not implemented.** Single-node system; failover restores last verified backup, losing subsequent writes. |
| SMART-on-FHIR OAuth2 / scopes | **Not implemented.** FHIR API uses local session-cookie RBAC only. |
| Hardware HSM / external SIEM / immutable off-site lock | **Optional/unverified** external dependencies (`security/FINAL-GO-NO-GO.md` steps 33, 47, 56, 64, 76). |

### 12. Evidence Index

- **Architecture & Features:** `README.md`, `docs/ENCOUNTER-MODEL.md`, `docs/FHIR-SPINE.md`, `docs/TERMINOLOGY.md`, `docs/DEVICE-INTEGRATION.md`, `docs/DICOM-VIEWER.md`
- **Security & Assurance:** `security/SECURITY-PROTOCOLS.md`, `security/QUALITY-CONTROL-MATRIX.md`, `security/THREAT-MODEL.md`, `security/FINAL-GO-NO-GO.md`, `SECURITY.md`, `SECURITY-SAST-TRIAGE.md`, `SECURITY-CODEQL-TRIAGE.md`
- **Continuity & Keys:** `docs/SAFETY-AND-FAILOVER.md`, `docs/SECONDARY-STORAGE.md`, `docs/DR-DRILL.md`, `docs/UPGRADE-VERIFICATION.md`, `security/KEY-CUSTODY.md`, `security/HOST-BOUND-KEYS.md`
- **Clinical & Legal Review Inputs:** `comprehensive_drug_drug_interactions_allergy_reference.md`, `security/CLINICAL-VALIDATION-CHECKLIST.md`, `security/PENTEST-BRIEF.md`, `PUBLIC_RELEASE_CHECKLIST.md`
- **Machine-Verifiable Checks:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run audit:ci`, `npm run security:scan-secrets`, `npm run sbom`; GitHub Actions on `main`

### 13. Specific Questions for Legal Appraisal

1. Which Indian statutes, state rules, and clinical-establishment conditions apply to this deployment, and what retention periods and statutory register fields are mandatory?
2. Are the implemented prescription, certificate, and discharge-summary templates, statutory fields, and "computer-generated" validity notices legally sufficient, including ECDSA sealing and BSA §65B / IT Act evidentiary requirements?
3. Are the advisory-only disclaimers and physician sign-off workflow sufficient to allocate clinical responsibility, or are additional notices required in the UI/PDF outputs?
4. Does any feature (interaction/allergy alerts, QTc/NEWS2/growth calculators, device import) trigger medical-device or clinical-decision-support regulation?
5. Does offline-only storage with hourly encrypted secondary disk + air-gapped USB meet DISHA/ABDM data-protection and breach-notification obligations for this clinic's context?
6. What professional indemnity, consent, and patient-data-export/legal-hold policies must the clinic adopt alongside the software?
7. Are there licensing or third-party obligations (Apache-2.0 attribution, Orthanc/OHIF, font/PDF libraries) that require specific notices in a clinic deployment?
8. What contractual terms between the clinic, the prescribing doctors, and any software distributor should accompany deployment?

---

## PART IV: COUNSEL REVIEW & EXECUTION RECORD

### 14. Counsel Review Record (To Be Completed by the Lawyer)

| Field | Value |
|---|---|
| Advocate / Lawyer Name | |
| Bar Council Registration No. | |
| Firm / Chamber | |
| Date of Review | |
| Scope Reviewed | ☐ Part I Disclaimer & Liability Waiver  ☐ Part II Factual Disclosure  ☐ Part III Statutory & Risk Register  ☐ Accompanying source documents (§12) |
| Opinion Summary | ☐ Proceed with conditions listed below  ☐ Further information required  ☐ Not advisable for real-patient use |
| Required Corrections / Conditions | |
| Signature | |

> **Final Notice:** No deployment with real patient data is authorized by this document. External assurance gates and the physician's signed clinical validation remain independently required. If you do not agree to assume 100% of the legal, clinical, technical, and operational risks associated with this open-source software, **do not install, modify, or use MedScript OPD**.