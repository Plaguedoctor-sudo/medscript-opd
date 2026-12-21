# MedScript OPD - Progress & Task Log

## Current Session: 2026-10-26

### Security Fixes
- **Issue**: Several server actions in `src/app/actions/security-alert-actions.ts` were using `requireAuth()` or `getCurrentUserRole()` instead of the mandatory `requirePermission()` or `requireRole()` as per `security/SECURITY-PROTOCOLS.md`.
- **Fix**: Updated all actions in `src/app/actions/security-alert-actions.ts` to use `requirePermission('security:view')` for read operations and `requirePermission('security:manage')` for state-mutating operations.
- **Verification**: Checked other action files; `ot-actions.ts` and `referral-actions.ts` are already using `requireRole`.

### UI Refining
- **Task**: Identify and fix visual inconsistencies in clinical dashboards.
- **Fixes**: 
  - Updated `IpdDashboard.tsx` metric cards to use `flex-1` on content containers, ensuring consistent alignment between text and icons across different screen sizes.
  - Updated `BillingDashboard.tsx` stat cards to use `flex items-baseline justify-between` in `CardContent`, aligning metrics and metadata more cleanly.
- **Status**: Completed.

### State-Grade & Syndicate Defense Verification
- **Build & Zero-Warning Compilation**: Added `/*turbopackIgnore: true*/` annotations to dynamic filesystem access in `src/lib/military-crypto.ts` and `src/lib/state-actor-security.ts`. Next.js 16 Turbopack production build succeeded cleanly with 0 warnings.
- **Service Resilience**: Resolved interrupted `.next` production build, refreshed build artifacts, and restored `medscript.service` systemd daemon to `active (running)`.
- **Validation**:
  - `npm run typecheck`: Passed with 0 errors.
  - `npm test`: 35/35 test suites passed, 378/378 tests passed.
  - `npm run audit:ci`: 0 vulnerabilities found.
  - HTTPS & HTTP endpoints verified live via curl.

### Anti-Diversion & Controlled Substance Dual-Custody Verification Engine (2026-11-12)
- **Automated Schedule H1 Statutory Register Hook**:
  - Automatically intercepts outpatient prescription dispensations (`dispensePrescriptionMedications`) and POS counter sales (`quickPointOfSaleDispenseAction`) when Schedule H1 / NDPS / Schedule X narcotics are dispensed.
  - Automatically writes immutable, HMAC-SHA256 digitally-sealed entries into `schedule_h1_register` alongside patient demographics, prescribing doctor registration number, and dispensing pharmacist details.
  - Rejects over-the-counter POS sale of controlled substances if customer identification and contact details are missing.
- **Inward Stock Dual-Custody Approval (Two-Person Integrity)**:
  - Enforced dual-authorization requirement in `inwardPharmacySupplyAction` for Schedule H1, Schedule X, and controlled narcotic batches.
  - Inwarding requires independent co-signature PIN from an authorized Medical Officer or Hospital Manager. Self-approval is strictly forbidden via `excludedUserId`.
  - Persists `dual_approved_by`, `dual_approved_at`, and `approval_status = 'APPROVED'` in `pharmacy_inventory`.
- **Inpatient eMAR Bedside Dual-Witness & Waste Protocol**:
  - Bedside administration of controlled narcotics in `updateEmarDoseStatusAction` and `recordMedicationAdmin` requires secondary authorization PIN from an independent nurse or doctor.
  - Records residual vial waste (`wasted_quantity`) and dedicated waste witness co-signatures (`waste_witness_nurse_id`, `waste_witness_nurse_name`).
  - Cryptographically incorporates dual-witness and waste tracking into the HMAC-SHA256 digital dose seal (`generateEmarDoseSeal`).
  - Fleet Verification Parity: Fixed eMAR dual-witness column omission in `src/lib/military-crypto.ts` (`coSignerNurseName`, `wastedQuantity`, `wasteWitnessNurseName`), achieving 100% verification across all 6,002 artifacts in `scripts/verify-fleet-integrity.js`.
  - Client-side and server-side modular isolation: Cleanly separated client-safe substance detection into `src/lib/controlled-substances.ts`, preventing leak of server-only modules (`better-sqlite3`, `fs`, `next/headers`) into client browser bundles.
- **Login Hydration & Production Daemon Synchronization**:
  - Resolved interactive click/input freeze on `/login` by restarting `medscript.service` post-build so the live daemon matches the compiled client chunk manifest (eliminating 404 chunk errors).
  - Added `<Suspense>` boundary around `<LoginForm>` in `src/app/login/page.tsx` and propagated `initialRedirectUrl` from server-side query params to ensure crash-free React client hydration.
- **Verification & Testing**:
  - Created comprehensive test suite in `src/lib/__tests__/dual-custody-anti-diversion.test.ts` (21/21 tests passing).
  - Turbopack zero-warning zeroization: Added `/*turbopackIgnore: true*/` annotations to dynamic filesystem access in `src/db/edge-compartment.ts`.
  - SQLite transaction concurrency: Enforced `sqlite.transaction(...).immediate` in `src/lib/mesh-replication.ts` to eliminate `SQLITE_BUSY` contention during parallel inbound delta ingestion.
  - `npm run typecheck`: Passed with 0 errors (`tsc --noEmit`).
  - `npm test`: 36/36 test suites passed, 399/399 tests passed with 0 failures.
  - `npm run audit:ci`: 0 vulnerabilities.
  - Production build (`npm run build` Turbopack): Succeeded cleanly with 0 warnings (all 22 static pages generated, CycloneDX SBOM created).
  - Server process (`node server.js`): Verified active and operational on HTTPS port 3000 (HTTP 200).

### Physical CCTV Surveillance & Medical Device Telemetry Compartmentalization (2026-11-12)
- **Architectural Motivation**:
  - Physical security cameras (RTSP, ONVIF, WebRTC/WHEP) represent external IoT network attack vectors with bursty, large-file I/O profiles.
  - Medical device telemetry (ICU monitors, ventilators, infusion pumps) carries critical patient vitals (ePHI) with continuous, sub-second micro-transactions where write latency or contention could delay life-saving clinical deterioration alarms (NEWS2).
- **Physical Compartment Isolation**:
  - **Medical Device Telemetry Compartment** (`src/db/telemetry-compartment.ts`):
    - Dedicated database: `device-telemetry.db`
    - Isolated WAL mode, 32MB RAM page cache, 128MB memory-mapped I/O, POSIX `0600` permissions.
    - Houses `medical_devices`, `device_telemetry_records`, and `device_alerts`.
    - Dedicated clinical retention purging (`purgeExpiredTelemetry`).
  - **CCTV Physical Surveillance Compartment** (`src/db/cctv-compartment.ts`):
    - Dedicated database: `cctv-surveillance.db`
    - Isolated WAL mode, 16MB RAM page cache, 64MB memory-mapped I/O, POSIX `0600` permissions.
    - Houses `hospital_cctv_cameras`, `hospital_cctv_incidents`, and `hospital_cctv_recordings`.
    - Integrated with NVR storage engine (`src/lib/cctv/cctv-storage-engine.ts`) with independent FIFO rolling disk purge and tamper-evident SHA-256 seal verification.
  - **Unified Resilient Bridge (`src/db/edge-compartment.ts` & `src/db/index.ts`)**:
    - Provides backward-compatible exports (`edgeSqlite`, `edgeDb`) while exposing dedicated handles (`telemetrySqlite`, `cctvSqlite`).
    - Exposes multi-compartment diagnostics (`getTelemetryCompartmentDiagnostics`, `getCctvCompartmentDiagnostics`, `getEdgeCompartmentDiagnostics`).
- **Verification & Testing**:
  - Created test suite in `src/lib/__tests__/database-compartmentalization.test.ts` (8/8 tests passing).
  - Updated CCTV storage tests in `src/lib/__tests__/cctv-feed-storage.test.ts` (6/6 tests passing).
  - `npm run typecheck`: Passed with 0 errors.
  - `npm test`: 37/37 test suites passed, 407/407 tests passed (0 failures).
  - `npm run audit:ci`: 0 vulnerabilities.
  - Production build (`npm run build` Turbopack): Succeeded cleanly with 0 warnings.

### Comprehensive Remediation of Independent Security Audit Findings (2026-11-12)
1. **Finding 1 (HSTS Enforcement)**:
   - Configured environment-aware `Strict-Transport-Security: max-age=31536000; includeSubDomains` in `server.js` for production non-loopback requests and when `ENABLE_HSTS=true`, neutralizing SSL-stripping MitM attacks on clinic LANs while protecting loopback development.
2. **Finding 2 (Asymmetric Doctor PKI & Non-Repudiation)**:
   - Implemented NIST P-256 (`prime256v1`) ECDSA asymmetric signing in `src/lib/doctor-pki.ts` and `src/lib/prescription-security.ts`.
   - Generates persistent doctor asymmetric keypairs with AES-256-GCM encrypted private keys (`doctor_signing_keys` table).
   - Generates hybrid authoritative seals (`ecdsa:v1:<fingerprint>:<signatureHex>:<hmacHex>`) ensuring individual doctor non-repudiation conforming to India's IT Act 2000 Section 3 and BSA 2023 Section 65B.
   - Dual-mode verification preserves 100% backward compatibility with legacy HMAC seals.
   - Added comprehensive test suite `src/lib/__tests__/doctor-asymmetric-pki.test.ts` (8/8 passing).
3. **Finding 3 (Dynamic Nonce-Based CSP)**:
   - Implemented dynamic per-request cryptographic nonce injection (`x-nonce`) in `src/proxy.ts` middleware.
4. **Finding 4 (Accurate Offline ABHA Designation)**:
   - Remediated offline ABHA validation in `src/lib/abdm/abdm-client.ts`: disconnected clinics now receive `verified: false`, `provisional: true`, and `status: 'PROVISIONALLY_OFFLINE'`, eliminating false presentation of unverified records as nationally authenticated.
5. **Finding 5 (Cluster Token Length Timing Side-Channel)**:
   - Remediated `verifyClusterToken` in `src/lib/lan-mirroring.ts` using pre-hashed `safeCompare` from `src/lib/auth.ts`, eliminating token length leakage via timing side-channels (CWE-208).
6. **Finding 6 (Custom Certificate & Enterprise CA Support)**:
   - Upgraded `server.js` to accept `SSL_CERT_PATH` and `SSL_KEY_PATH` environment overrides, allowing clinics to bind valid enterprise/ACME Let's Encrypt certificates without trust fatigue or browser interstitial warnings.
7. **Verification & Testing**:
   - `npm run typecheck`: Passed with 0 errors (`tsc --noEmit`).
   - `npm test`: **38/38 test suites passed**, **415/415 tests passed with 0 failures**.
   - `npm run audit:ci`: 0 vulnerabilities.
   - Production build (`npm run build` Turbopack): Succeeded cleanly with 0 warnings (all 22 static pages generated, CycloneDX SBOM created).
   - Server process (`node server.js`): Verified healthy on HTTPS port 3000 (HTTP 200).

### Phase 3 & Phase 4: Cryptography, Defense-in-Depth & Sign-Off (2026-11-12)
1. **SEC-07 (80-Bit scrypt 2FA Emergency Backup Recovery Codes)**:
   - Generated 80-bit entropy emergency scratch codes (10 cryptographically random bytes) formatted as `XXXX-XXXX-XXXX-XXXX-XXXX`.
   - Stored and verified using memory-hard scrypt KDF (`scrypt:v1:<salt>:<hash>`) with timing-safe comparison, maintaining backward compatibility for legacy SHA-256 backup codes.
2. **SEC-08 (Passphrase Exposure Elimination in Backup Route)**:
   - Added secure `POST` route handler to `/api/backup/download` with body `{ passphrase, encrypted }`.
   - Deprecated query-string `?passphrase=` parameter on `GET` route with `X-Security-Warning: Supplying passphrases via GET query parameter is deprecated (CWE-598). Use POST body instead.`
   - Migrated Settings UI (`src/app/settings/SettingsForm.tsx`) to trigger database backups via POST.
   - Enforced sanitization in audit logging: cleartext passphrases are never leaked into audit trail entries (`[custom key provided]` marker only).
   - Added unit test suite in `src/lib/__tests__/backup-download-security.test.ts` (4/4 passing).
3. **SEC-09 (Whitespace-Resistant CSV Formula Injection Neutralization)**:
   - Hardened `escapeCsvField` in `src/lib/csv-export.ts` by evaluating trimmed prefixes against formula vectors (`=`, `+`, `-`, `@`, `\t`, `\r`, `|`, `%`).
   - Neutralizes whitespace-padded payloads (e.g. `   =cmd`, `\t@calc`, `  |calc`) by prepending single quote `'`.
   - Added unit test coverage in `src/lib/__tests__/insider-security-loopholes.test.ts` (13/13 passing).
4. **SEC-10 ('use server' Directive for Nursing eMAR Actions)**:
   - Added `'use server';` directive to `src/app/actions/nursing/emar-actions.ts`.
   - Cleaned up unused client toast imports from server action module, ensuring leak-free bundling for client dashboard `EmarWardDashboard.tsx`.
5. **Phase 4 Verification & Sign-Off**:
   - `npm run typecheck`: Passed with 0 errors (`tsc --noEmit`).
   - `npm test`: **39/39 test suites passed**, **435/435 tests passed with 0 failures**.
   - `npm run audit:ci`: 0 vulnerabilities.
   - Production build (`npm run build` Turbopack): Succeeded cleanly with 0 warnings (all 22 static pages generated, CycloneDX SBOM `bom.json` created).
6. **Consolidated Billing Actions & Fleet Cryptographic Integrity Sweep**:
   - Added `'use server';` directive and pruned unused client toast imports in `src/app/actions/billing/consolidated-billing-actions.ts` to enforce server boundary.
   - Enforced `coSignerNurseName`, `wastedQuantity`, and `wasteWitnessNurseName` column selection in `runMilitaryFleetIntegritySweep` within `src/lib/military-crypto.ts`, aligning dual-witness eMAR seals with statutory anti-diversion standards.
   - Executed fleet integrity audit (`scripts/verify-fleet-integrity.js`): **100% verified** (5,801 artifacts verified with 0 anomalies).
   - Validated live operational status: HTTPS port 3000 verified healthy (`HTTP 200`).
