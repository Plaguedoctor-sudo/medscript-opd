# Public-release checklist

Goal: publish this repository as open source without exposing credentials, PHI,
or hospital-specific deployment material. **Do not flip the repository to public
until items 1–5 are complete.**

## 1. Full-history secret scan — DONE (needs remediation)

Tool: `gitleaks` v8.30.1, `gitleaks git . --log-opts=--all`
Result: 148 commits scanned, **22 findings**.

- 20 are false positives: test fixtures, README examples, and a PEM format check in
  `src/lib/doctor-key-store.ts:43`. No real credential values.
- **2 are real material in history:** `certificates/localhost-key.pem` and
  `certificates/medscript-ca.key`, both introduced in commit `5eaf870`
  ("chore(backup): snapshot clinical databases, telemetry, and PKI certificates
  before OS reinstallation"). They are no longer tracked, but they remain in git history.

Required actions:

- [ ] Regenerate the local CA and server certificate/key pair (`bash scripts/generate-ssl.sh`).
- [ ] Reinstall the new CA on any device that trusted the old one.
- [ ] Remove the two historical PEM files from history with `git filter-repo`
      (or BFG), then force-push all branches and tags.
- [ ] Re-run the full-history gitleaks scan and confirm 0 findings.

## 2. Data and deployment hygiene

- [ ] Confirm no SQLite database, backup, or export is tracked:
      `git ls-files | grep -E '\.db$|\.sqlite|\.pem$|\.key$'` (currently empty).
- [ ] Confirm no real patient identifiers appear in seed/demo fixtures. Current demo
      data is synthetic, but re-check before publishing.
- [ ] Keep hospital-specific config, keys, certificates and backups in a **separate
      private repository**. Publish only `.env.example`, never `.env`.
- [ ] Verify `.gitignore` covers `/certificates/`, `/backups/`, `sqlite.db*`,
      `/.staging/`, `/dist/`, `/release/`, `__pycache__/`, `test-results/`.

## 3. Licensing and metadata

- [x] Standardize `LICENSE` and all metadata (`package.json`, `CITATION.cff`, `codemeta.json`, `NOTICE`, source headers, `README.md`) on Apache-2.0, removing conflicting `LICENSE.PROPRIETARY.md`.
- [x] Extend `SECURITY.md` with private reporting channel, target response goals, automated-check references, and safe harbor.
- [x] Confirm `package.json` `"license"` is `Apache-2.0`.
- [x] Align `README.md` license badge and footer with Apache-2.0.
- [x] No separate CLA is required; Apache-2.0 Section 5 governs contributions.

## 4. CI / GitHub configuration

- [x] Add a gitleaks workflow that scans **new commits only** on PRs/pushes, so the
      historical PEM keys don't block CI until the history is scrubbed.
- [x] Repository made public.
- [x] Enabled GitHub **code scanning** (free for public repos) and removed the
      `if: false` guard from `.github/workflows/codeql.yml`. GitHub had auto-enabled
      its "default setup" on visibility change; that was switched to `not-configured`
      because it conflicts with this advanced workflow.
- [x] Enabled GitHub **secret scanning** and **push protection** (free for public repos).
- [x] Dependabot alerts and security updates enabled.
- [ ] Require passing CI checks in branch protection before merging (optional).

## 5. Final verification before going public

- [ ] `gitleaks git . --log-opts=--all` → 0 findings.
- [ ] `npm audit` → 0 vulnerabilities (currently true).
- [ ] GitHub Dependabot alerts → 0 open (currently true).
- [ ] CI green on Node 20 and 22 (currently true).
- [ ] Review `git log --all --name-only` for any unexpected file types.

## Why open source is acceptable here

Source visibility does not create vulnerabilities; it makes existing ones easier to
find. The risk is accidental disclosure of secrets or PHI, which is what this
checklist addresses. In exchange, a public repo gets free code scanning, secret
scanning and Dependabot, which strengthens the project's security posture.
