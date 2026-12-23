# Clinic Operational Policies (templates — adopt and customize before go-live)

These are starting procedures for a deploying clinic, **not** legal advice. The
clinic's designated owner must fill in names, timeframes, and statutory periods.

## 1. Data retention & erasure

- **Clinical records (prescriptions, certificates, eMAR, audit ledger):** retain per
  applicable Indian state medical-record rules / clinic policy (commonly ≥ 3–5 years;
  confirm locally). Do not delete clinical records to free disk space.
- **Encrypted backups:** automated retention/pruning via `npm run backups:prune`;
  keep at least 3 generations with at least one off-site copy.
- **Temporary exports:** cryptographically shred via the built-in shredding utilities
  before deletion.
- **Erasure requests:** DPDP erasure rights must be balanced against statutory medical
  record retention; document every decision in the audit ledger.

## 2. Access review

- **Frequency:** quarterly, and immediately on staff departure or role change.
- **Procedure:** export active `staff_users` via admin console, verify each login maps to
  a real clinician/staff member, remove or disable inactive accounts, confirm no shared
  credentials, verify `admin_doctor` and `manager` assignments, confirm MFA enrollment.
- **Evidence:** signed access-review sheet with date, reviewer, and actions taken.

## 3. Incident response

1. **Detect & contain:** tamper alerts, lockdown mode, quarantine, disable affected
   account, disconnect machine from LAN if compromise suspected.
2. **Preserve:** snapshot `sqlite.db`, audit ledger, WORM mirror, and logs before any
   repair; record SHA-256 digests. Run `npx tsx scripts/doctor-key-audit.ts`.
3. **Assess:** determine whether PHI was accessed or exfiltrated and whether clinical
   sealing was affected.
4. **Notify:** follow DPDP breach-notification obligations and clinic policy; reporting
   contact is in `SECURITY.md`.
5. **Recover:** follow `docs/DISASTER-RECOVERY.md`; never restore DB and doctor keys
   from different snapshots.
6. **Post-incident:** document root cause, corrective actions, and update SOPs.

## 4. Change management

- All changes to production go through PR review and passing CI (branch protection enabled).
- Record version, commit SHA, and cosign/SLSA verification of any release applied.
- Rollback plan: retain previous working SQLite + doctor-key snapshot before upgrade.
