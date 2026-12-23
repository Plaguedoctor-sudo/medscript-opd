# Compliance Control Assessment (self-assessment, not legal advice)

This document maps implemented MedScript OPD controls to healthcare privacy frameworks commonly
used for clinics (India **DPDP Act 2023** and **HIPAA Security Rule** as a reference
baseline). This is an engineering mapping for a deploying clinic — **not** a
certification, legal opinion, or evidence of regulatory approval.

| Control area | DPDP / HIPAA reference | Implemented in software | Residual gap / clinic responsibility |
|---|---|---|---|
| Data minimization / purpose limitation | DPDP §5–6; HIPAA Minimum Necessary | Offline-first local SQLite; no third-party analytics; no cloud PHI transmission by default | Define clinic purpose notices and consent forms |
| Storage encryption at rest | DPDP §8; HIPAA §164.312(a)(2)(iv) | `PRAGMA secure_delete=ON`, AES-256-GCM + scrypt/HKDF, per-record DEK envelopes, encrypted backups | Full-disk encryption / LUKS is deployment-level; verify on clinic hardware |
| Access control & RBAC | DPDP §8; HIPAA §164.312(a)(1) | `requirePermission`/`requireRole` on server actions, doctor checks for clinical writes, 8 roles | Provision unique staff accounts; disable shared logins; periodic access review |
| Authentication | HIPAA §164.312(d) | scrypt PIN/password, min PIN length 6, complexity policy, rate limiting, TOTP MFA, idle auto-lock | Enforce MFA enrollment and credential rotation policy in clinic SOP |
| Audit logging & integrity | DPDP §8; HIPAA §164.312(b) | Append-only ledger, WORM mirror, Merkle anchoring, signed audit exports | Protect WORM mirror off-machine; define audit review cadence |
| Transmission security | HIPAA §164.312(e) | HTTPS-only, HSTS, nonce CSP, optional mTLS, clinic CA | Install and trust new CA on all client tablets; never bypass TLS warnings |
| Key management | DPDP §8; HIPAA §164.312(a)(2)(iv) | External root key, distinct domain keys enforced at boot, external doctor key custody | Backup keys with DB (see `docs/DISASTER-RECOVERY.md`); HSM/KMS not provisioned |
| Backup & recovery | HIPAA §164.308(a)(7) | Encrypted backups, retention/pruning, shredding verification, isolated restore drill | Off-site copies + quarterly bare-metal restore test + RPO/RTO sign-off |
| Incident response | DPDP §8(5); HIPAA §164.308(a)(6) | Honeypot quarantine, tamper alerts, rate-limit lockout | Adopt `compliance/OPERATIONAL-POLICIES.md` and appoint an incident owner |
| Data retention & erasure | DPDP §8(5); HIPAA §164.530(j) | Retention/pruning utilities for backups and logs | Set statutory clinical-record retention period per local law before go-live |
| Business associate / processor terms | DPDP §10; HIPAA BAA | Not applicable when self-hosted with no vendor | Use `compliance/templates/BA-DPA-TEMPLATE.md` if any third party hosts or supports |

## Explicitly NOT covered

- No legal determination of DPDP/HIPAA applicability to your clinic.
- No Business Associate Agreement or Data Processing Agreement executed.
- No formal risk analysis, penetration test, or third-party audit.
- No regulatory filings, NHA ABDM empanelment, or medical-device approval.

Have qualified legal and clinical counsel review this mapping before real-patient use.
