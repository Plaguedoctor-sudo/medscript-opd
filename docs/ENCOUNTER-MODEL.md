# M7 — Longitudinal Encounter / Observation Spine

Additive data model that gives OpenMRS-like visit continuity without breaking the existing prescription-centric tables.

## New tables
- `encounters`: `uuid`, `patient_id`, `encounter_type` (`OPD|IPD|EMERGENCY|FOLLOW_UP|LAB|DIAGNOSTIC`), `encounter_date`, `status`, `chief_complaint`, optional `reference_type`/`reference_id` linking back to an existing prescription, lab report, admission or imported record.
- `observations`: `encounter_id`, `patient_id`, `category` (`VITALS|LAB|ECG|IMAGING|CLINICAL`), optional standard coding (`code_system`, `code`, `code_display`), `value_text`/`value_number`/`unit`, `source`, `source_id`, optional `digital_seal`.

## API (`src/lib/clinical/encounter-spine.ts`)
`createEncounter`, `getEncounter`, `findEncounterByReference`, `addObservation`, `getObservationsForEncounter`, `getEncounterTimeline`.

**Safety invariant:** `addObservation()` refuses `CROSS_PATIENT_LINK_REJECTED` if the encounter's patient does not match the observation's patient. Every create records `ENCOUNTER_CREATED` / `OBSERVATION_RECORDED` audit events.

## Migration strategy (incremental, no big-bang rewrite)
1. v1 (now): tables + helper API + tests; legacy UI and clinical actions unchanged.
2. v2: new prescriptions/lab reports/device imports create or reuse an encounter and write coded observations alongside their legacy rows.
3. v3: FHIR R4 `Encounter` and `Observation` resources read directly from this spine (replacing the lab-results-only mapping), and reporting/chronology UI uses `getEncounterTimeline()`.

No clinical content or code mappings are inferred — terminology remains doctor/engineering-approved via `docs/TERMINOLOGY.md`.
