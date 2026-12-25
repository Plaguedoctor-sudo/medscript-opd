# Medical Knowledge Review & Sign-Off (Doctor-Owned)

**Purpose:** this file lists the actual clinical logic embedded in MedScript OPD so you can
validate it as a licensed physician. **Engineering will not change any dosage, interaction,
allergy, calculator or controlled-drug rule without your written sign-off.**

**How to use:** for each row mark `✅ Agree` / `❌ Change` and write the correction in the
notes column. At the end, sign the sign-off block. Corrections will be implemented as code
changes with your note referenced in the commit.

---

## 1. Drug–Drug Interaction Rules (`src/lib/drug-interactions.ts`)

| # | Rule ID | Severity | Trigger (regex on medication names) | Recommendation in code | Your verdict / correction |
|---|---|---|---|---|---|
| 1 | `aspirin-nsaid` | HIGH | aspirin/ecosprin + ibuprofen/diclofenac/aceclofenac/naproxen/mefenamic | Avoid; if mandatory, IR aspirin ≥2h before NSAID + PPI | ☐ |
| 2 | `aspirin-clopidogrel` | MODERATE | aspirin + clopidogrel/clopilet/deplatt | Verify DAPT indication, co-prescribe PPI, bleeding counselling | ☐ |
| 3 | `clopidogrel-omeprazole` | MODERATE | clopidogrel + omeprazole (not pantoprazole) | Switch to pantoprazole/rabeprazole (CYP2C19) | ☐ |
| 4 | `raas-nsaid` | HIGH | telmisartan/losartan/enalapril/ramipril + NSAID | Avoid prolonged NSAID; paracetamol; monitor creatinine/BP | ☐ |
| 5 | `raas-potassium` | CRITICAL | ACEi/ARB + spironolactone/eplerenone/potassium | Monitor K⁺ (<5.0 mEq/L) and renal function; avoid K⁺ supplements | ☐ |
| 6 | `quinolone-cation` | HIGH | ciprofloxacin/ofloxacin/levofloxacin/moxifloxacin + calcium/iron/zinc/sucralfate/antacid | Quinolone ≥2h before or 4–6h after cations | ☐ |
| 7 | `qtc-macrolide-ondansetron` | HIGH | azithromycin/moxifloxacin/ciprofloxacin/clarithromycin + ondansetron | Caution in baseline QTc/cardiac disease/electrolyte imbalance | ☐ |
| 8 | `betablocker-ccb` | CRITICAL | metoprolol/atenolol/bisoprolol/carvedilol + verapamil/diltiazem | Avoid in routine OPD; switch CCB to amlodipine if rate control needed | ☐ |
| 9 | `tramadol-serotonin` | CRITICAL | tramadol + escitalopram/sertraline/fluoxetine/linezolid/duloxetine | Avoid (serotonin syndrome + seizure risk); non-serotonergic analgesic | ☐ |
| 10 | `thyroxine-minerals` | MODERATE | levothyroxine/thyronorm/eltroxin + calcium/iron | Empty stomach 30–60 min before breakfast; minerals ≥4h later | ☐ |
| 11 | `sulfonylurea-quinolone` | MODERATE | glimepiride/gliclazide/glipizide + cipro/levo/ofloxacin | Close glucose monitoring; carry carbohydrates | ☐ |
| 12 | `paracetamol-duplicate` | HIGH | paracetamol/acetaminophen/dolo/calpol + same | Verify total daily paracetamol ≤3–4 g | ☐ |

**Coverage gaps to decide on:** no rules yet for warfarin/DOAC interactions, lithium + NSAID/ACEi,
methotrexate + NSAID, MAOI + tyramine, oral contraceptives + enzyme inducers, or age/renal dose
adjustments. Add desired rules here: ______________________________________________

---

## 2. Allergy Classes (`src/lib/allergy-checker.ts`)

| Class | Aliases / cross-reactivity keywords in code | Your verdict / correction |
|---|---|---|
| Penicillin | penicillin, amox, amoxicillin, ampicillin, augmentin, beta-lactam + related drug keywords | ☐ |
| Cephalosporin | cephalosporin, ceftriaxone, cefixime, cefpodoxime, cefuroxime, monocef | ☐ |
| NSAID | nsaid, diclofenac, ibuprofen, aceclofenac, aspirin, voveran | ☐ |
| Sulfa | sulfa, sulfonamide, sulfamethoxazole, bactrim, septran, cotrimoxazole | ☐ |
| Paracetamol | paracetamol, acetaminophen, dolo, calpol, crocin | ☐ |
| Quinolone | ciprofloxacin, levofloxacin, ofloxacin, norfloxacin, moxifloxacin, ciro, levomac, zanocin | ☐ |
| Macrolide | azithromycin, clarithromycin, erythromycin, roxitromycin, azee, zithro, klacid | ☐ |

**Questions:** Is penicillin/cephalosporin cross-reactivity too broad? Should any class be split
or removed? ___________________________________________________________________

---

## 3. Controlled Substances & Statutory Lists

- **Schedule H1 (46 drugs)** — `src/lib/pharmacy/schedule-h1.ts` and `src/lib/controlled-substances.ts`:
  Alprazolam, Balofloxacin, Buprenorphine, Capreomycin, Cefdinir, Cefditoren, Cefixime,
  Cefoperazone, Cefotaxime, Cefpirome, Cefpodoxime, Ceftazidime, Ceftriaxone, Cefuroxime,
  Chlordiazepoxide, Clofazimine, Clonazepam, Clorazepate, Cycloserine, Diazepam, Diphenoxylate,
  Doripenem, Ertapenem, Ethambutol, Ethionamide, Feropenem, Flurazepam, Gatifloxacin,
  Gemifloxacin, Imipenem, Isoniazid, Levofloxacin, Meropenem, Midazolam, Moxifloxacin,
  Nitrazepam, Oxazepam, Paromomycin, Pentazocine, Pyrazinamide, Rifabutin, Rifampicin,
  Sodium Oxybate, Sparfloxacin, Thiacetazone, Tramadol, Zolpidem.
  → Verify against current Drugs and Cosmetics Rules (3rd Amendment, 2013) + subsequent updates: ☐

- **Schedule X / NDPS / dual-witness list** — `NARCOTIC_AND_SCHEDULE_X_DRUGS`:
  Morphine, Fentanyl, Ketamine, Pethidine, Methadone, Oxycodone, Hydromorphone,
  Remifentanil, Sufentanil, Codeine, Secobarbital, Amobarbital, Pentobarbital, Glutethimide,
  Amphetamine, Methylphenidate, Sufentanil *(duplicate entry in code)*, Alfentanil, Midazolam,
  Lorazepam, Buprenorphine, Pentazocine.
  → Verify classification and note the duplicate `Sufentanil`: _______________________ ☐

---

## 4. Clinical Calculators & Thresholds

| Module | Rule in code | Your verdict / correction |
|---|---|---|
| `src/lib/clinical/diagnostics-calculator.ts` | QTc Bazett `QT/√RR` and Fridericia `QT/∛RR`; Male normal ≤450, borderline 451–470, prolonged >470 ms; Female normal ≤460, borderline 461–480, prolonged >480 ms; >500 ms = high TdP risk | ☐ |
| `src/lib/clinical/diagnostics-calculator.ts` | Cardiothoracic Ratio >50% on PA view = Cardiomegaly (otherwise Normal ≤50%) | ☐ |
| `src/lib/device-telemetry-engine.ts` | NEWS2 scoring thresholds and clinical alarm limits (SpO₂<85%, HR<40, PIP>34 cmH₂O, infusion occlusion, etc.) | ☐ |
| `src/lib/pediatrics/growth-charts.ts` | WHO 0–5 yr weight/height percentile curves and Z-score interpretation | ☐ |
| `src/lib/pediatrics/immunization-schedule.ts` | IAP-recommended infant/toddler vaccine schedule (BCG, OPV-0, HepB birth, DTP 1–3, IPV 1–3, Hib, Rotavirus, PCV, Influenza 6m, TCV 6m, plus later doses) | ☐ |
| `src/lib/vitals-calculator.ts` | BMI / vitals interpretation ranges | ☐ |

---

## 5. Formulary, Dosing Labels & Document Templates

- **Formulary files:** `src/lib/formulary/core-opd-drugs.ts`, `core-extended-drugs.ts`,
  `specialty-*.ts`, `drug-library.ts`, `manufacturers.ts` — brand/generic/strength/dosage rows.
  Allergen/interaction checks match on **medication name strings**, not coded drug IDs.
- **Dosing matrix labels** (`src/app/prescription/new/form.tsx`): frequencies `1-0-1`, `1-1-1`,
  `SOS`, meal timing `After food` / `Before food` / `As needed (SOS)`, duration `5 days` /
  `1 month`, prefixes `Tab.`, `Cap.`, `Inj.`, `Syr.`, `Oint.`, `Drops`, `Inhaler`.
- **Clinical documents:** prescription PDF (`src/app/prescription/[id]/preview.tsx`),
  medical certificate (`src/components/MedicalCertificateModal.tsx`), discharge summary
  (`src/app/ipd/...`), eMAR administration records.

**Validate:** dosing labels, default frequencies, certificate wording, statutory fields,
"advisory only" disclaimers: ____________________________________________________ ☐

---

## Doctor Sign-Off

| Field | Value |
|---|---|
| Physician name | |
| Medical Council Registration No. | |
| Facility | |
| Date | |
| Overall verdict | ☐ Approved for supervised pilot with synthetic data  ☐ Corrections required (attached) |
| Signature | |

> Engineering will implement only the corrections you mark here. Until sections 1–5 are signed,
> `security/CLINICAL-VALIDATION-CHECKLIST.md` and `security/FINAL-GO-NO-GO.md` remain NO-GO
> for real-patient clinical use.
