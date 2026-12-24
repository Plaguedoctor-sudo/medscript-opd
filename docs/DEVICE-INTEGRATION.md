# Device & Diagnostic Import Integration (v1)

## What is supported

| Source | Format | Storage | UI / Retrieval |
|---|---|---|---|
| Lab analyzers, LIS | **HL7 v2.x ORU^R01** (MSH/PID/OBR/OBX) | `lab_reports` (sealed) | Lab reports module |
| Lab analyzers (ASTM) | **ASTM E1394** (H/P/O/R/L) | `lab_reports` (sealed) | Lab reports module |
| ECG machines | **HL7 aECG XML** and **CSV waveform** | `ecg_records` + sealed `patient_documents` (`ECG_WAVEFORM`) | ECG/PACS module; lossless waveform re-analysis |
| X-ray / CR / DR / CT / MR / US | **DICOM Part 10** (uncompressed Explicit/Implicit VR Little Endian) | sealed `patient_documents` (`IMAGING_DICOM`); CR/DX also `xray_records` | Patient documents / PACS viewer |

Entry point: `importDeviceDocumentAction(format, payload)` in
`src/app/actions/device-import-actions.ts` — requires `diagnostic:manage`.

## Shared patient identity (no wrong-patient auto-link)

`src/lib/device-import/patient-identity.ts` resolves the patient in strict order:
1. exact EMR `patients.id`
2. unique `reg_no` (clinic MRN, case-insensitive)
3. unique `abha_id`
4. `patient_external_ids` mapping (`system + external_id`)

If zero or multiple patients match, the import **fails closed** — no patient is
auto-created and no record is attached. Once matched, `linkDevicePatientId()`
stores the device's external ID so subsequent imports from that machine resolve
reliably even if the machine uses a different ID scheme.

Every import writes a row to `device_imports` with the SHA-256 of the raw payload,
source system, matched patient, record type/id, and summary, plus an audit event
`DEVICE_DOCUMENT_IMPORTED`. Imported clinical records are marked `PRELIMINARY` or
carry "clinician review required" notes — they are **not** auto-verified.

## Limitations (honest)

- **No live device listener/socket.** v1 accepts uploaded or API-submitted files;
  no TCP/HL7 MLLP listener, no DICOM C-STORE SCP, no ASTM serial port reader.
- **No compressed DICOM codecs** (JPEG/JPEG2000/RLE). Export uncompressed from the
  modality. Pixel data is archived intact; no DICOM rendering/viewer is added.
- **No waveform interpretation.** Heart rate is estimated from lead II (or first
  lead) R-peaks; rhythm/intervals require clinician review.
- **No hardware-in-the-loop validation.** Parser tests use synthetic fixtures
  (including a generated DICOM Part 10 file); no real ECG/X-ray/analyzer was connected.
- **Not a certified medical device or PACS/LIS.** No DICOM conformance statement,
  no IHE integration profile, no NHA ABDM certification.

## Commissioning a machine

1. Register the patient in EMR first and note the `reg_no` (MRN).
2. Configure the modality/analyzer to export in one of the supported formats with
   patient ID = clinic `reg_no` (recommended).
3. Set `MEDSCRIPT_DOCTOR_KEY_DIR` and verify `npx tsx scripts/doctor-key-audit.ts`
   passes before importing clinical records.
4. Import a synthetic test record, confirm it appears under the intended patient,
   check `device_imports` and the audit ledger, then delete the test record.
5. Keep external device IDs mapped via `patient_external_ids` and validate with a
   clinician before marking imported results reviewed.
