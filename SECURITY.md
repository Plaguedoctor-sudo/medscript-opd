# Security Policy

## Medical Data Privacy & Architecture Principles

MedScript OPD is built around an **offline-first, local-storage architecture**:
- **Local Data Storage**: Patient records, consultations, and prescriptions are stored in a local SQLite database on the clinic machine (optional ABDM/WhatsApp/third-party integrations are only used if explicitly configured and enabled).
- **No Built-in Telemetry**: The application does not send analytics or telemetry to third-party servers.
- **Defense in Depth**:
  - `scrypt` password/PIN hashing with `crypto.timingSafeEqual` comparisons.
  - Rate-limited consultation desk authentication (5 failed attempts &rarr; 5-minute lockout).
  - Inactivity screen auto-lock for unattended consultation consoles.
  - POSIX file permissions (`chmod 600` on SQLite database files, `chmod 700` on backup directories).
  - HTTP security headers (`X-Frame-Options: DENY`, `nosniff`, nonce-based CSP, `no-store` anti-caching headers on clinical responses).
  - Chained local audit logging for authentication and clinical record mutations.

---

## Supported Versions

Only the latest active minor release is actively maintained:

| Version | Supported          | Status |
| ------- | ------------------ | ------ |
| 1.2.x   | :white_check_mark: | Active (Current) |
| 1.0.x   | :white_check_mark: | Critical fixes only |
| < 1.0   | :x:                | Unsupported |

---

## Target Response Goals

Best-effort target response timelines for reported vulnerabilities (no formal commercial SLA applies; software is provided under Apache-2.0):

| Severity (CVSS v3.1) | Target Acknowledgment | Target Remediation |
| :------------------- | :-------------------- | :----------------- |
| **Critical (9.0–10.0)** | ~24–48 Hours        | ~48–72 Hours       |
| **High (7.0–8.9)**      | ~48–72 Hours        | ~7 Days            |
| **Medium (4.0–6.9)**    | ~7 Days             | ~30 Days           |
| **Low (0.1–3.9)**       | ~14 Days            | Next Scheduled Minor |

---

## Supply Chain & Automated Checks

- **CycloneDX SBOM**: Production builds generate a CycloneDX SBOM (`bom.json`) via `@cyclonedx/cyclonedx-npm`.
- **Automated Audits & CI**: CI runs `npm run typecheck`, `npm run lint`, `npm test`, `npm run audit:ci`, `gitleaks`, CodeQL, Codacy, and Snyk checks.
- **Dependabot**: Scans `npm` daily and `github-actions` weekly (see `.github/dependabot.yml`).
- See `SECURITY-SAST-TRIAGE.md` and `PUBLIC_RELEASE_CHECKLIST.md` for repository security audit context, and `security/FINAL-GO-NO-GO.md` for uncertified gates (external penetration test, FIPS module validation, authority certification).

---

## Reporting a Vulnerability

If you discover a security vulnerability in MedScript OPD:

1. **Do NOT report security issues via public GitHub issues.**
2. Open a private [GitHub Security Advisory](https://github.com/Plaguedoctor-sudo/medscript-opd/security/advisories) or email `veidmne9@anonaddy.me`.
3. Include a clear description, reproduction steps, and affected environment details.

## Safe harbor

Good-faith security research that avoids accessing or modifying real patient data,
does not degrade service, and follows the reporting process above is authorized.
