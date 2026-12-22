# Ayushman Bharat Digital Mission (ABDM) Integration Specification
## National Health Authority (NHA) | Government of India

This specification outlines the technical steps to certify and register **MedScript OPD** as an empanelled Electronic Medical Records (EMR) / Hospital Information System under ABDM.

---

### 1. Developer Registration (Target Production Workflow)
To pursue formal NHA ABDM certification in a clinic deployment:
1. Navigate to the **ABDM Sandbox Portal**: [https://sandbox.abdm.gov.in](https://sandbox.abdm.gov.in).
2. Register your own **Health Facility / Healthcare Technology Provider** organization and clinical contact details.
3. Obtain Sandbox API credentials (`CLIENT_ID`, `CLIENT_SECRET`) for generating gateway tokens.

> **Status**: MedScript OPD currently implements offline schema structures, FHIR R4 bundle serialization, and a local sandbox test harness (`src/lib/abdm/`). It is **not** pre-certified by NHA; live gateway integration requires your own registered facility credentials and formal NHA exit interview.

---

### 2. Certification Milestones for Empanelment

```mermaid
flowchart LR
    M1["Milestone 1 (M1)
ABHA Onboarding"] --> M2["Milestone 2 (M2)
HIP: Health Record Push"] --> M3["Milestone 3 (M3)
HIU: Consent & Record Pull"]
    
    M1 -.-> D1["Create 14-digit ABHA
Verify Aadhaar/Mobile OTP
Issue ABHA Address (@abdm)"]
    M2 -.-> D2["Generate FHIR R4 Bundle
OPD Prescription JSON
Encrypted Health Data Transfer"]
    M3 -.-> D3["Consent Artifact Management
Patient Consent Authorization
Retrieve Longitudinal Records"]
```

#### Milestone 1 (M1): ABHA Creation & Authentication
- Capture patient 14-digit ABHA ID and ABHA address (`name@abdm`).
- Integrate OTP authentication endpoints via ABDM Gateway.
- Store ABHA reference securely in `patients` table (`patients.abha_id`, `patients.abha_address`).

#### Milestone 2 (M2): Health Information Provider (HIP)
- Convert MedScript OPD prescriptions into **FHIR R4 Composition** bundles:
  - `Bundle.type = 'document'`
  - `Composition` resource with Clinical Findings, Diagnosis (ICD-10 / SNOMED CT).
  - `MedicationRequest` resources with drug name, dosage, frequency, and instructions.
- Provide callback endpoints for encrypted health data transfer using Diffie-Hellman Key Exchange (RFC 5114).

#### Milestone 3 (M3): Health Information User (HIU)
- Enable Plaguedoctor-sudo to raise a consent request for viewing a patient's historical records from other hospitals.
- Handle consent status notifications and decryption of incoming FHIR medical records.

---

### 3. Exit Interview & Production Empanelment
- Once Sandbox testing passes all automated test suites, request an **Exit Interview** with the NHA technical team.
- NHA issues the **Official ABDM Compliant EMR Certification** and lists MedScript OPD on the national ABDM software registry (`abdm.gov.in`).
