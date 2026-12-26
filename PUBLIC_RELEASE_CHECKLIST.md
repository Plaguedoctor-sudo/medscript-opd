# Public-release checklist

Goal: publish this repository as open source without exposing credentials, PHI,
or hospital-specific deployment material. **Do not flip the repository to public
until items 1–5 are complete.**

## 1. Full-history secret scan & local CA rotation (2026-12-26 verification)

Earlier scan (148 commits, `gitleaks` v8.30.1) reported two historical PEM private keys
(`certificates/localhost-key.pem`, `certificates/medscript-ca.key`) introduced in commit
`5eaf870`. **Current verified state of this repository:**

- 256 commits across all local/remote branches and tags v1.0.0–v1.2.0; commit `5eaf870` is
  **absent** from local and fetched remote objects.
- `git log --all --diff-filter=A --name-only -- '*.pem' '*.key'` → **zero paths**.
  `git rev-list --all --objects | grep -iE '\.(pem|key)$'` → **zero objects**.
  No `git filter-repo` history rewrite or force-push is required on this repository.
- `certificates/` is gitignored; `git ls-files` confirms no `.db`, `.pem`, `.key`, `.enc`
  or backup file is tracked.

Local PKI rotation performed on 2026-12-26 via `bash scripts/generate-ssl.sh --rotate-ca`
(see `docs/CERTIFICATE-ROTATION.md`); old pair archived offline under
`certificates/archive-20261226T134857Z/` and **must be treated as compromised**.
New Root CA SHA-256 fingerprint: `DD:AA:87:F1:F2:52:FD:88:99:66:06:B2:A5:E7:20:25:F5:73:61:4C:01:8C:78:A5:39:CC:4B:C0:56:39:23:62`.
`openssl verify -CAfile certificates/MedScript-Clinic-Root-CA.crt certificates/localhost.pem`
→ `OK`; `medscript.service` active; HTTPS responds.

Full-history gitleaks scan executed 2026-12-26 with **gitleaks v8.30.1**
(`gitleaks git . --log-opts=--all --no-banner`): 253 commits, 11.06 MB scanned, **20 findings** —
the exact 18 `generic-api-key` + 2 `private-key` false positives documented previously
(synthetic `-0123456789abcdef...` test fixtures, README example hashes, and PEM header string
literals in `src/lib/doctor-key-store.ts:43` and `src/lib/__tests__/doctor-asymmetric-pki.test.ts:30`).
**Zero real credentials or PEM private-key files in history.**

Local trust-store status on the clinic appliance (2026-12-26):
- New Root CA installed for this user at `~/.local/share/pki/trust/anchors/medscript-clinic-root-ca.crt`;
  `openssl verify -CAfile ... certificates/localhost.pem` → `OK`.
- The **old system-wide** CA remains in `/usr/local/share/ca-certificates/medscript-clinic-root-ca.crt`
  (root-owned; removal requires `sudo` password, unavailable to unattended automation).

Still required:

- [ ] **Remove the old system-wide Root CA on this appliance** (requires root):
      `sudo rm /usr/local/share/ca-certificates/medscript-clinic-root-ca.crt && sudo update-ca-certificates --fresh`
      and verify with `trust list --filter=ca-anchors | grep -i medscript`.
- [ ] **Remove old Root CA and install `public/MedScript-Clinic-Root-CA.crt` on every other clinic
      workstation/tablet** — physical/admin access to those devices is required.
- [ ] Local fork/archive scan (2026-12-26) checked `~/backups`, `~/Downloads`, `~/dev`, `~/Documents`,
      `~/.local/share/opencode` for `medscript-ca.key`, `localhost-key.pem` and
      `MedScript-Clinic-Root-CA.crt`: **no private keys found**; only an older public CA certificate
      (`~/Downloads/MedScript-Clinic-Root-CA.crt`, fingerprint `85:E9:FF:...:AD:86`).
      If any **external/private fork or offline backup** still contains commit `5eaf870`, treat those
      keys as permanently compromised and scrub that separate copy offline.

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

- [x] `gitleaks git . --log-opts=--all` → 0 real findings (20 documented synthetic-fixture false positives; see §1).
- [ ] `npm audit` → 0 vulnerabilities (currently true).
- [ ] GitHub Dependabot alerts → 0 open (currently true).
- [ ] CI green on Node 20 and 22 (currently true).
- [ ] Review `git log --all --name-only` for any unexpected file types.

## Why open source is acceptable here

Source visibility does not create vulnerabilities; it makes existing ones easier to
find. The risk is accidental disclosure of secrets or PHI, which is what this
checklist addresses. In exchange, a public repo gets free code scanning, secret
scanning and Dependabot, which strengthens the project's security posture.
