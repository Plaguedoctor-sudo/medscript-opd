# Security Policy

MedScript OPD is an offline-first outpatient prescription and EMR appliance.
Because it handles protected health information, security reports are taken seriously.

## Supported versions

Security fixes are applied to the `main` branch and released under the current
version in `package.json`. Older releases are not maintained.

## Reporting a vulnerability

Please **do not** open a public GitHub issue for a security problem.

Email: **sonarenitin3@gmail.com**

Include:

- affected version / commit
- steps to reproduce, or a proof of concept
- impact on PHI, authentication, or the audit ledger
- whether the issue is already known publicly

You should receive an acknowledgement within 72 hours. I will keep you informed
of the fix timeline and credit you in the release notes if you want.

Please allow reasonable time to investigate and ship a fix before any public disclosure.

## Scope

In scope: authentication/RBAC, session handling, encryption and key custody,
tamper-evident audit logging, TLS/mTLS, backup/offsite integrity, and dependency
vulnerabilities.

Out of scope: issues requiring physical access to a device already unlocked,
social engineering, and findings in third-party services not shipped with this project.

## Safe harbor

Good-faith security research that avoids accessing or modifying real patient data,
does not degrade service, and follows this reporting process is authorized.

## Automated checks

The repository runs CI build/lint/tests on Node 20 and 22, `npm audit`,
gitleaks secret scanning, Codacy, Snyk SCA/SAST, and (once the repository is public)
GitHub code scanning. See `SECURITY-SAST-TRIAGE.md` for the triage of SAST findings.
