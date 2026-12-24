# M8 — DICOM Viewer Integration (Orthanc + OHIF)

MedScript OPD stores DICOM Part 10 files sealed in `patient_documents`. This milestone adds the **local DICOMWeb viewer configuration** — no PHI leaves the clinic LAN.

## Components
- `packaging/linux/orthanc/orthanc.json` — Orthanc DICOM C-STORE (`:4242`), HTTP (`:8042`), **DICOMWeb** (`:8043`, loopback), CORS allowlist for the app origin; `orthanc-ingest.ts` forwards stored instances to `/api/device-import`.
- `packaging/linux/orthanc/ohif-config.js` — OHIF Viewer v3 config pointing at Orthanc DICOMWeb.
- `GET /api/dicom/viewer-url?studyUid=<uid>` — authenticated (`diagnostic:view` or `lab:view`), validates the StudyInstanceUID against the DICOM UID grammar (`^[0-9]+(\.[0-9]+)+$`, ≤64 chars), returns the configured OHIF URL or fails closed. Audit logged.

## Setup
1. Install Orthanc and OHIF Viewer (MIT) locally; serve OHIF static `dist/` at `http://127.0.0.1:8080` with `ohif-config.js` as `config.js`.
2. Set `MEDSCRIPT_OHIF_URL=http://127.0.0.1:8080` in the service environment.
3. Firewall DICOMWeb/HTTP ports to localhost/clinic VLAN; Orthanc config has `AuthenticationEnabled: false` — **do not expose port 8042/8043 off-box** without adding auth.

## Honest limits
- OHIF static build is **not bundled** in this repo (large third-party frontend); you build/install it separately.
- Viewer launch URL requires a `StudyInstanceUID` from the stored DICOM; no automatic study-list UI wiring yet.
- No diagnostic reporting or PACS store-and-forward beyond Orthanc.
