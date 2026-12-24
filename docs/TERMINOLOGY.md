# M6 — Standards Terminology Scaffolding

Structure for OpenMRS CIEL / FHIR CodeSystem interoperability. **No clinical codes are preloaded.** All local-to-standard mappings require licensed clinician approval (`approved_by`) before they are used in FHIR resources or clinical decision support.

## Tables
- `concept_dictionaries` — dictionary name, version, canonical `system` URI, source
- `concepts` — `(system, code, display, is_active)` with unique `(system, code)`
- `concept_mappings` — local term (`local_type`, `local_key`) → standard `(system, code)`, with `approved_by`

## Generic import format
`system,code,display` CSV (header optional):
```csv
system,code,display
http://loinc.org,718-7,Hemoglobin [Mass/volume] in Blood
http://snomed.info/sct,271649006,Systolic blood pressure
```
Programmatic API (`src/lib/terminology/concepts.ts`):
```ts
const dictId = registerDictionary({ name: 'LOINC subset', version: '2.74', system: 'http://loinc.org' });
importConcepts(dictId, parseConceptCsv(csv));
await approveConceptMapping({
  localType: 'lab_parameter', localKey: 'Hemoglobin',
  system: 'http://loinc.org', code: '718-7', approvedBy: 'Dr. ...',
});
```
Full CIEL dictionary loading can use the same `importConcepts()` once a clinician approves the concept set; a CIEL-specific column mapper is not included in v1.

## FHIR surface
- `GET /api/fhir/R4/metadata` — CapabilityStatement (includes `CodeSystem`)
- `GET /api/fhir/R4/CodeSystem?url=<system>` — FHIR R4 `CodeSystem` (content `fragment`, capped at 200 concepts)
- `GET /api/fhir/R4/Observation?patient=&code=` — emits `code.coding` only when an **approved** mapping exists

## Safety rules
- Unapproved mappings are never emitted in FHIR responses.
- Mapping approval writes `SECURITY_SETTINGS_UPDATED` audit event with the approver's name.
- Terminology code accuracy and mapping maintenance are technical responsibilities; **medical knowledge (dosage, interactions, clinical authenticity) is doctor-owned** (`security/CLINICAL-VALIDATION-CHECKLIST.md`).
