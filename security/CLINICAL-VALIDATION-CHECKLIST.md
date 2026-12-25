# Clinical Validation Checklist (not completed)

Unit tests verify that dosing/interaction/allergy functions run and return expected
values, but they are **not** clinical validation. Before real-patient use, a qualified
clinician and the clinic's legal adviser must sign off on the items below.

- [ ] Formulary drug list (`src/lib/formulary/core-opd-drugs.ts`) reviewed against
      current national formulary / approved clinic drug list.
- [ ] Dosage frequencies, meal timing, and duration labels reviewed for ambiguity.
- [ ] Drug–drug interaction rules (`src/lib/drug-interactions.ts`) reviewed by a
      clinician; limitations documented in the UI.
- [ ] Allergy checker (`src/lib/allergy-checker.ts`) verified against known
      cross-reactivity classes and false-negative behaviour.
- [ ] Pediatric growth curves and immunization schedule verified against current
      national guidelines.
- [ ] Prescription, medical certificate, and discharge-summary templates approved for
      legal/clinical wording and statutory fields.
- [ ] Audit/legal-hold and record-retention periods set per local law.
- [ ] "Advisory only — licensed practitioner remains responsible" notice visible where
      decision-support output is shown.
- [ ] A named clinical lead accepts responsibility for content review and updates.
- [ ] Liability coverage / professional indemnity confirmed for software use.

**Current status:** unchecked. The doctor-owned code-baseline review and sign-off sheet is in
`comprehensive_drug_drug_interactions_allergy_reference.md` (sections 1–5 and Doctor Sign-Off).
For legal disclaimer, liability allocation and compliance appraisal of the current application, see `medscript_opd_comprehensive_legal_document_disclaimer_compliance_appraisal.md`.
See `README.md` disclaimer and `security/FINAL-GO-NO-GO.md`.
