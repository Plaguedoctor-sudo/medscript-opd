# M5/M7 v3 — FHIR R4 Encounter & Spine Observation API

Read-only FHIR R4 endpoints backed directly by the M7 `encounters` / `observations` spine:

- `GET /api/fhir/R4/Encounter?patient=<id>&_count=20` — Bundle `searchset` of Encounter resources
- `GET /api/fhir/R4/Encounter/[id]` — single Encounter by numeric id or `uuid`
- `GET /api/fhir/R4/Observation?patient=&code=&_count=` — now merges legacy `lab_reports` results **and** coded spine observations
- `GET /api/fhir/R4/metadata` — CapabilityStatement lists `Encounter` and `Observation`

All endpoints require an authenticated session with `patient:view` (Encounter) or `lab:view`/`diagnostic:view` (Observation), enforce FHIR query rate limits, return `OperationOutcome` on errors, and log `FHIR_QUERY` audit events.

## Honest limits
- **Read-only** — no FHIR write/POST endpoints yet; clinical writes still go through existing server actions.
- No SMART-on-FHIR OAuth2 / scopes yet (session-cookie auth only), so third-party FHIR apps cannot connect directly.
- Spine tables are additive; existing prescriptions/lab reports do not yet automatically create Encounter rows (incremental v2 wiring remains).
