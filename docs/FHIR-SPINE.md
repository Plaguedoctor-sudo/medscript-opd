# M5/M7 v3–v4 — FHIR R4 Encounter / Observation / Condition / DiagnosticReport API

Read-only FHIR R4 endpoints backed directly by the M7 `encounters` / `observations` spine:

- `GET /api/fhir/R4/Encounter?patient=<id>&_count=20` — Bundle `searchset` of Encounter resources
- `GET /api/fhir/R4/Encounter/[id]` — single Encounter by numeric id or `uuid`
- `GET /api/fhir/R4/Observation?patient=&code=&_count=` — merges legacy `lab_reports` results **and** coded spine observations
- `GET /api/fhir/R4/Observation/[id]` — single Observation (`spine-obs-<id>` or `lab-<reportId>-<parameterKey>`)
- `GET /api/fhir/R4/Patient/[id]` — single Patient resource by numeric id (patient:view required)
- `GET /api/fhir/R4/Condition?patient=&code=&_count=` — diagnosis observations wired from prescriptions, with ICD-10 coding only when explicitly present in the source text
- `GET /api/fhir/R4/Condition/[id]` — single Condition (`spine-cond-<observationId>`)
- `GET /api/fhir/R4/DiagnosticReport?patient=&encounter=&_count=` — one report per encounter grouping LAB/ECG/IMAGING spine observations with `result` references to `Observation/spine-obs-<id>`
- `GET /api/fhir/R4/DiagnosticReport/[id]` — single DiagnosticReport (`spine-dr-<encounterId>`)
- `GET /api/fhir/R4/MedicationRequest?patient=&_id=&_count=` and `/MedicationRequest/[id]` — `medreq-rx-<prescriptionId>-<line>` resources derived from sealed prescriptions
- `GET /api/fhir/R4/metadata` — CapabilityStatement advertising the implemented resources and interactions

All bundle `fullUrl` values are **relative local paths** (`/api/fhir/R4/...`) and all subject references use the actual Patient resource id (`Patient/pt-<id>`), so exported bundles never imply an external hosted server.

Newer endpoints share `src/lib/fhir/fhir-guard.ts` for rate limiting, session/RBAC checks,
`OperationOutcome` errors and safe `_count`/`patient` parsing. Every successful query logs
`FHIR_QUERY`; blocked rate limits log `SECURITY_ALERT_TRIGGERED`. Responses set
`Cache-Control: no-store`.

## Honest limits
- **Read-only** — no FHIR write/POST endpoints yet; clinical writes still go through existing server actions.
- No SMART-on-FHIR OAuth2 / scopes yet (session-cookie auth only), so third-party FHIR apps cannot connect directly. `CapabilityStatement.rest.security` states this explicitly rather than claiming OAuth.
- ICD-10 codes are never inferred by engineering: a Condition carries `code.coding` only when the diagnosis string contains an explicit ICD-10 code.
- Vitals wired from prescriptions are recorded as **uncoded** `VITALS` spine observations until terminology mappings are doctor-approved; `spineObservationToFhir` emits text-only `code` for them.
- DiagnosticReport `result` entries reference spine-backed Observation resources only; legacy `lab_reports` continue to appear in the Observation search endpoint.
- Spine tables are additive; legacy rows remain authoritative. Incremental v2 wiring from lab reports, prescriptions and device imports is in place via `src/lib/clinical/encounter-wiring.ts`.
