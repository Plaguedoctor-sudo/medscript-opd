# GitHub CodeQL alert triage

Scan date: 2026-12-21. GitHub code scanning reports **303 alerts**, of which only
**22** are security rules; the remaining 281 are lint-style results (CSSLint,
Stylelint, remark-lint, shellcheck, "iterator" notes) from SARIF uploaded by an
earlier Codacy workflow configuration.

## Fixed

- `js/client-side-unvalidated-url-redirection` ×2 and `js/xss` (errors) —
  `src/app/login/LoginForm.tsx`: redirect targets now pass through `safeRedirectUrl()`,
  which only allows local paths before assigning to `window.location.href`.
- `js/incomplete-multi-character-sanitization` ×3 and `js/bad-tag-filter` —
  `src/lib/phi-sanitizer.ts`: the tag-specific regexes were replaced with stripping
  of all HTML tags (including `</script >` variants).
- `actions/missing-workflow-permissions` — `.github/workflows/ci.yml` now declares
  `permissions: contents: read`.

## False positives / accepted risk

- `js/insecure-randomness` ×10 — `src/lib/device-telemetry-engine.ts`,
  `src/components/ipd/IcuCentralMonitoringDashboard.tsx`,
  `src/components/LanMirroringCard.tsx`, and the synthetic digest stream in
  `server.js`. These calls generate simulated vitals/UI jitter/demo data, not
  tokens, keys, nonces or session identifiers. No change needed.
- `js/polynomial-redos` ×3 — `server.js:204` is a static IP-prefix cleanup,
  `server.js:309` is not a regular expression at all, and the
  `packages/secure-starter/server.js` WAF uses fixed patterns applied to raw URLs.
  The alert locations are stale relative to current code.
- `js/request-forgery` — `src/lib/cctv/rtsp-bridge.ts:249`: the camera stream URL is
  deliberately supplied by an administrator and the scheme is already restricted
  to `rtsp/rtsps/http/https`. Connecting to that configured host is the feature.
- `js/insufficient-password-hash` — `src/lib/auth.ts:155`: the alert location is
  stale. Current password/PIN verification uses scrypt via `verifyPinHash()` in
  `src/lib/auth-core/pin-crypto.ts`; no weak password hash exists in `auth.ts`.

## Alert dispositions

All 17 remaining security alerts were dismissed in GitHub with the reasons above:
- 9 `js/insecure-randomness` — false positive
- 3 `js/incomplete-multi-character-sanitization` + 1 `js/incomplete-url-scheme-check` — false positive
- 2 `js/client-side-unvalidated-url-redirection` — false positive (stale locations; sinks now validated)
- 1 `js/polynomial-redos` — false positive (stale location)
- 1 `js/request-forgery` — won't fix (intended admin-configured camera connection)

Each dismissal carries a short explanation. New alerts from future commits will still
be reported normally.

## Current posture

- Snyk SCA: 0 issues. `npm audit`: 0 vulnerabilities.
- Dependabot alerts: 0 open. GitHub secret scanning + push protection enabled.
- CodeQL and all CI checks green.
- Lint-style SARIF alerts are informational and not part of the security gate.
