# MedScript OPD - Security Audit Remediation Action Plan

**Target System:** MedScript OPD (Outpatient & Electronic Medical Records Appliance)  
**Version:** 1.1.1  
**Audit Baseline:** OWASP Top 10 (2021), DISHA, ABDM (NHA M1–M3), HIPAA Security Rule (45 CFR § 164), NIST SP 800-53 Rev. 5, NIST SP 800-88  
**Reference Document:** Comprehensive Application Security Assessment & Source Code Audit Report  

---

## Executive Overview of Remediation Scope

```mermaid
flowchart TD
    subgraph P1["Phase 1: High-Priority & Critical Remediations"]
        SEC01["SEC-01: Host Header Batch Sanitization"]
        SEC02["SEC-02: Staff User RBAC & Privilege Hardening"]
        SEC03["SEC-03: PHI At-Rest Encryption (CSV & Registration)"]
    end

    subgraph P2["Phase 2: Network, Boundary & Privacy Hardening"]
        SEC04["SEC-04: Kiosk Demographic Privacy Safeguards"]
        SEC05["SEC-05: LAN Mirroring SSRF & Metadata Filtering"]
        SEC06["SEC-06: Verified IP Gateway Token Validation"]
    end

    subgraph P3["Phase 3: Cryptography & Defense-in-Depth"]
        SEC07["SEC-07: 80-Bit scrypt 2FA Recovery Codes"]
        SEC08["SEC-08: POST Body Migration for Backup Passphrase"]
        SEC09["SEC-09: Whitespace-Resistant CSV Sanitizer"]
        SEC10["SEC-10: 'use server' Directive for Nursing eMAR"]
    end

    subgraph P4["Phase 4: Verification & Compliance Sign-Off"]
        TESTS["Run Vitest Suite (415+ Tests)"]
        TYPECHECK["Run TypeScript Strict Check"]
        AUDIT["Run npm audit:ci & SBOM Generator"]
    end

    P1 --> P2 --> P3 --> P4
```

---

## 1. Main Action List & Detailed Sublists

### Phase 1: High-Priority & Critical Remediations (Immediate Action)

#### 1.1. SEC-01: Neutralize Host Header Script Injection in SSL Installer
- [x] **Target File:** `src/app/api/ssl/download-installer/route.ts`
- [x] **Subtasks:**
  - [x] Extract raw `host` header and validate against strict domain/IP pattern `^[a-zA-Z0-9.-]+(:[0-9]{1,5})?$`.
  - [x] Discard any input containing CRLF (`\r`, `\n`), quotation marks (`"`, `'`), ampersands (`&`), pipes (`|`), or semicolons (`;`).
  - [x] Fall back safely to `localhost:3000` or server bound host if validation fails.
  - [x] Sanitize host interpolation within both batch `echo` statement and PowerShell `DownloadFile` command.
  - [x] Add regression test in `src/lib/__tests__/ssl-certificates.test.ts` verifying rejection of malicious injection payloads.

#### 1.2. SEC-02: Enforce Separation of Duties & Restrict Staff Administration to Admin Doctor
- [x] **Target Files:**
  - `src/app/login/actions.ts`
  - `src/lib/role-scope.ts`
  - `src/app/settings/StaffManagementSection.tsx`
- [x] **Subtasks:**
  - [x] In `src/app/login/actions.ts`:
    - [x] Update `createStaffUser`: Restrict caller authority strictly to `admin_doctor`. Prevent non-admin users from creating any account with `role = 'admin_doctor'`.
    - [x] Update `updateStaffUser`: Enforce that only `admin_doctor` can update other accounts or reset passwords. Forbid standard doctors from updating user ID `1` (CMO) or promoting accounts to `admin_doctor`.
    - [x] Update `toggleStaffUserStatus`: Restrict account deactivation/activation to `admin_doctor`.
    - [x] Update `deleteStaffUser`: Restrict account deletion to `admin_doctor`.
    - [x] Update `revokeStaffSessionAction`: Restrict session termination to `admin_doctor`.
  - [x] In `src/lib/role-scope.ts`:
    - [x] Remove `'settings:staff_management'` and `'security:manage'` from the standard `doctor` permission array in `ROLE_PERMISSIONS`.
    - [x] Retain `'settings:staff_management'` exclusively under `admin_doctor`.
  - [x] Update UI guards in `StaffManagementSection.tsx` so staff manipulation buttons are hidden for non-admin doctors.
  - [x] Add test cases in `src/lib/__tests__/security-policy-compliance.test.ts` verifying regular doctors receive an unauthorized error when attempting staff mutations.

#### 1.3. SEC-03: Enforce AES-256-GCM + scrypt PHI Encryption on Bulk CSV Import & Registration
- [x] **Target Files:**
  - `src/app/patients/actions.ts`
  - `src/app/patients/register/actions.ts`
- [x] **Subtasks:**
  - [x] Import `encryptPhiV2` from `@/lib/crypto-storage` in `src/app/patients/actions.ts`.
  - [x] In `importPatientsFromCsvAction`: Apply `encryptPhiV2()` to `phone` and `abhaId` prior to executing `insertStmt.run(...)`.
  - [x] Import `encryptPhiV2` in `src/app/patients/register/actions.ts`.
  - [x] In `registerPatientAction`: Encrypt `phone` and `abhaId` with `encryptPhiV2()` before inserting into the SQLite database.
  - [x] Add a migration or verification script verifying that existing records in `patients` table can be seamlessly read by `decryptPhi()`.
  - [x] Add regression tests in `src/lib/__tests__/crypto-storage.test.ts` confirming newly imported and registered patient rows contain `enc:v2:` formatted ciphertext in SQLite blocks.

---

### Phase 2: Network, Boundary & Privacy Hardening (Medium Priority)

#### 2.1. SEC-04: Prevent Patient Demographic Enumeration on Public Waiting Room Kiosk
- [x] **Target File:** `src/app/checkin/actions.ts`
- [x] **Subtasks:**
  - [x] Modify `lookupReturningPatientAction`: Redact internal database `id`, exact `age`, and `gender` from the unconfirmed public response.
  - [x] Return only the masked patient name (e.g., `J*** D*e`) and masked phone/registration identifiers.
  - [x] Support encrypted phone numbers at rest (`enc:v2:`) in lookup and self-checkin verification.
  - [x] Maintain the dual-layer rate limiting (`checkKioskLookupRateLimit` per-IP and global cluster velocity).
  - [x] Update kiosk test cases in `src/lib/__tests__/mitre-threat-hunting.test.ts`.

#### 2.2. SEC-05: Enforce SSRF & Cloud Metadata IP Filtering on LAN Mirroring Peer Configuration
- [x] **Target Files:**
  - `src/app/settings/lan-mirror-actions.ts`
  - `src/lib/lan-mirroring.ts`
- [x] **Subtasks:**
  - [x] Implement `validatePeerEndpointUrl` helper with comprehensive SSRF validation.
  - [x] Explicitly reject URLs targeting cloud metadata (`169.254.169.254`, `metadata.google.internal`, `instance-data`), broadcast (`255.255.255.255`), link-local (`fe80::`, `169.254.0.0/16`), or non-HTTP/HTTPS protocols.
  - [x] In `saveLanMirrorConfigAction`: Reject configuration saves if `peerUrl` fails SSRF verification.
  - [x] In `checkPeerHeartbeat` and `syncFromPeer`: Re-validate parsed hostname before dispatching outbound HTTP requests.
  - [x] Add unit tests in `src/lib/__tests__/lan-peer-mirroring.test.ts` testing rejection of AWS/GCP metadata URLs and malicious IP targets.

#### 2.3. SEC-06: Seal Verified IP Header Spoofing Vulnerability via Signed Gateway Token
- [x] **Target Files:**
  - `server.js`
  - `src/proxy.ts`
  - `src/lib/auth.ts`
- [x] **Subtasks:**
  - [x] In `server.js`: When setting `x-medscript-verified-ip`, attach an HMAC-SHA256 signature header (`x-medscript-gateway-sig`) computed over `gateway:clientIp` using `INTERNAL_GATEWAY_SECRET`.
  - [x] In `src/proxy.ts`: Inspect inbound `x-medscript-verified-ip`. If present without a valid `x-medscript-gateway-sig`, strip both headers immediately to prevent upstream header injection.
  - [x] In `src/lib/auth.ts` (`isLocalHostRequest`): Verify that the verified IP header is accompanied by a valid signature before accepting loopback authentication bypass.
  - [x] Ensure `next dev` and `next start` development workflows remain supported via fallback local secret generation.
  - [x] Add test cases verifying that direct client requests with spoofed `x-medscript-verified-ip: 127.0.0.1` are stripped and denied unauthenticated desktop admin bypass.

---

### Phase 3: Cryptography & Defense-in-Depth Optimization (Hygiene & Polish)

#### 3.1. SEC-07: Harden 2FA Emergency Backup Recovery Codes with 80-Bit Entropy & scrypt KDF
- [x] **Target File:** `src/lib/totp.ts`
- [x] **Subtasks:**
  - [x] Increase raw random entropy in `generateEmergencyBackupCodes` from 4 bytes to 10 bytes (80 bits).
  - [x] Format recovery codes into distinct alphanumeric blocks (20 hex characters with hyphens).
  - [x] Replace unsalted single-round SHA-256 with memory-hard scrypt KDF (`scrypt:v1:<salt>:<hash>`).
  - [x] Update `verifyAndConsumeBackupCode` to support scrypt verification with constant-time equality checks.
  - [x] Maintain backward-compatibility fallback for existing SHA-256 backup hashes.
  - [x] Update unit tests in `src/lib/__tests__/document-and-credential-security.test.ts`.

#### 3.2. SEC-08: Eliminate Query-String Passphrase Exposure in Database Backup Download Route
- [x] **Target File:** `src/app/api/backup/download/route.ts`
- [x] **Subtasks:**
  - [x] Add a `POST` handler to `/api/backup/download` that receives `{ passphrase, encrypted }` within the encrypted HTTP request body.
  - [x] Deprecate query-string `?passphrase=...` on the `GET` route, emitting a warning and accepting custom passphrases exclusively via `POST` or single-use session tokens.
  - [x] Update the Settings backup UI component (`src/app/settings/SettingsForm.tsx`) to trigger the backup export via POST.
  - [x] Verify audit log records reflect export events without logging cleartext passphrases.
  - [x] Add unit test suite in `src/lib/__tests__/backup-download-security.test.ts`.

#### 3.3. SEC-09: Harden CSV Formula Injection Sanitizer Against Leading Whitespace
- [x] **Target File:** `src/lib/csv-export.ts`
- [x] **Subtasks:**
  - [x] In `escapeCsvField`: Trim leading whitespace before evaluating formula triggers:
    ```typescript
    let str = String(val);
    const trimmed = str.trimStart();
    if (/^[=+\-@\t\r|%]/.test(trimmed)) {
      str = `'${trimmed}`;
    }
    ```
  - [x] Ensure that formulas starting with spaces (e.g., `"  =SUM(A1:A10)"` or `"\t@cmd"`) are properly neutralized by prepending `'`.
  - [x] Add unit test suite in `src/lib/__tests__/insider-security-loopholes.test.ts` testing leading whitespace formula vectors.

#### 3.4. SEC-10: Add Missing `'use server'` Directive to Nursing eMAR Actions
- [x] **Target File:** `src/app/actions/nursing/emar-actions.ts`
- [x] **Subtasks:**
  - [x] Add `'use server';` directive to line 1 of `src/app/actions/nursing/emar-actions.ts`.
  - [x] Verify clean compilation and bundling when imported by `'use client'` component `EmarWardDashboard.tsx`.

---

### Phase 4: Verification, Regression Testing & Compliance Sign-Off

#### 4.1. Comprehensive Test Suite & Static Verification
- [x] **Commands:**
  - [x] `npm run typecheck` (`tsc --noEmit`) - Ensure 0 TypeScript errors.
  - [x] `npm test` (`vitest run`) - Ensure all 39 test suites and 435 tests pass with 0 failures.
  - [x] `npm run audit:ci` - Ensure 0 high/critical npm dependencies vulnerabilities.
  - [x] `npm run build` - Verify full Next.js production compilation and standalone bundle creation.
  - [x] `npm run sbom` - Re-generate `bom.json` CycloneDX software bill of materials.

#### 4.2. Regulatory Standards Compliance Sign-Off
- [x] **ABDM & DISHA:** Verify patient ABHA identifiers and telephone contact details are encrypted at rest across all entry paths.
- [x] **HIPAA § 164.312:** Verify Separation of Duties (clinical doctor vs administrative CMO), audit log hash chaining, and emergency break-glass logging.
- [x] **NIST SP 800-88:** Verify temporary file zeroization and SQLite `PRAGMA secure_delete = ON` compliance.
