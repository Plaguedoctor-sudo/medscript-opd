/**
 * Cardiology, Vascular, Endocrinology, Diabetes Subtypes, Thyroid, Nephrology & Urology Protocols
 * Relevant to Indian Outpatient & Specialty Clinics
 */

import { ClinicalDiseaseProtocol, proto, rx } from './types';

export const INDIA_CARDIO_METABOLIC_RENAL_PROTOCOLS: ClinicalDiseaseProtocol[] = [
  // --- CARDIOLOGY & VASCULAR ---
  proto('ind-card-iso-systolic', 'Isolated Systolic Hypertension in Elderly (> 65 yrs)', 'INDIA_COMMON', 'Cardiology', 'I10', 'ACC/AHA & ESH Geriatric Hypertension Guideline',
    'Low-dose Dihydropyridine CCB (Amlodipine/Cilnidipine) preventing wide-pulse-pressure stroke without orthostatic falls.',
    'Asymptomatic elderly patient with BP 160/74 mmHg, stiff arteries, dizziness on standing',
    [
      rx('Tab.', 'Cilacar 10 (or Amlong 2.5-5mg)', 'CILNIDIPINE / AMLODIPINE', '10mg', '1-0-0', 'Morning after breakfast', '30 days', 'N-type/L-type CCB minimizes reflex tachycardia & ankle edema; target gentle SBP 130-139 mmHg'),
    ],
    'Check lying-to-standing BP before escalating dose; sit at edge of bed 1 min before rising; moderate salt reduction (avoid overly aggressive hyponatremia in frail elderly).',
    'Serum Electrolytes (Na+/K+), Serum Creatinine/eGFR, Fasting Lipid Profile, 12-Lead ECG, Orthostatic BP Log',
    'Avoid rapid BP drops in elderly (cerebral hypoperfusion / hip fracture fall risk).'),

  proto('ind-card-htn-urgency', 'Hypertensive Urgency OPD Stabilization (BP >= 180/110, NO Organ Damage)', 'INDIA_COMMON', 'Cardiology', 'I16.0', 'ACC/AHA Hypertensive Crisis Outpatient Management',
    'Calm quiet rest + gradual oral titration lowering BP 20-25% over 24-48h (NO sublingual Nifedipine!).',
    'Routine visit or headache showing BP 190/112 mmHg WITHOUT chest pain, focal neuro deficit, or dyspnea',
    [
      rx('Tab.', 'Amlong 5 + Telma 40 (Resume missed meds / titrate orally)', 'AMLODIPINE + TELMISARTAN', '5mg + 40mg', '1 Tab Stat ORALLY (recheck after 30-60 mins rest)', 'After rest in quiet room', '30 days follow-up in 48h', 'STRICTLY NEVER give Sublingual Nifedipine capsule (causes sudden precipitous stroke/MI hypotension!)'),
    ],
    'Quiet 30-minute rest lowers stress-driven BP spikes significantly; check medication non-adherence or recent NSAID/nasal decongestant ingestion; 48-72h physician review mandatory.',
    'Targeted End-Organ Rule-Out TODAY: 12-Lead ECG, Serum Creatinine/K+, Urinalysis (Protein/RBCs), Fundoscopy (papilledema rule-out!)',
    'ANY chest pain, dyspnea, neuro deficit, papilledema, or hematuria = Hypertensive EMERGENCY (Call Ambulance for ICU IV Labetalol/Nitroglycerin!).'),

  proto('ind-card-htn-pregnancy', 'Chronic / Gestational Hypertension in Pregnancy (Safe Agents ONLY)', 'INDIA_COMMON', 'Cardiology', 'O13.9', 'ACOG / FOGSI Pregnancy Hypertension Guideline',
    'Pregnancy-safe Labetalol or Nifedipine Retard or Methyldopa controlling BP cleanly (strictly banning ACEi/ARB!).',
    'Pregnant patient (> 20 wks or pre-existing) with persistent BP >= 140/90 mmHg',
    [
      rx('Tab.', 'Labebet 100 (or Nicardia Retard 10mg)', 'LABETALOL HYDROCHLORIDE', '100mg', '1-0-1 (titrate to 200mg BD-TDS)', 'After food', '14 days (weekly ANC check)', 'STRICTLY CONTRAINDICATED: Telmisartan, Losartan, Enalapril, Ramipril, Atenolol (fetal renal/IUGR toxicity!)'),
      rx('Tab.', 'Ecosprin 75 / 150mg (Pre-eclampsia prophylaxis if high-risk <16-36 wks)', 'ASPIRIN LOW-DOSE', '150mg', '0-0-1', 'At bedtime (12 to 36 wks gestation)', 'Until 36 wks GA', 'Reduces preterm pre-eclampsia in high-risk pregnancy'),
    ],
    'Daily fetal kick count (DFMC >= 10 kicks/12h), weekly urine dipstick & BP log, left lateral rest, normal salt home diet.',
    '24-Hour Urine Protein or Spot UPCR, CBC (Platelets!), LFT (AST/ALT), Serum Creatinine, Uric Acid, LDH, Obstetric Growth & Doppler Ultrasound',
    'IMMEDIATE OBSTETRIC EMERGENCY if BP >= 160/110, severe frontal headache, visual flashes/blurring, epigastric/RUQ pain, or seizures (Imminent Eclampsia -> MgSO4!).'),

  proto('ind-card-resistant-htn', 'Resistant Hypertension (4th-Line Mineralocorticoid Antagonist Add-On)', 'INDIA_COMMON', 'Cardiology', 'I10', 'ACC/AHA Resistant Hypertension Statement',
    'Adding low-dose Spironolactone 25mg onto optimized ARB + CCB + Thiazide-like diuretic.',
    'Uncontrolled BP >= 140/90 despite adherent maximal 3-drug therapy (ARB + CCB + Chlorthalidone)',
    [
      rx('Tab.', 'Aldactone 25 (Add onto existing A+C+D triple pill e.g. Telma-Tri)', 'SPIRONOLACTONE', '25mg', '1-0-0', 'Morning after breakfast', '30 days', 'Most effective 4th-line drug (PATHWAY-2); ONLY start if K+ <= 4.5 and eGFR >= 45 ml/min'),
    ],
    'Use true cuff sizing, rule out white-coat effect via ABPM, stop OTC NSAIDs/liquorice/decongestants, screen Obstructive Sleep Apnea.',
    'Serum Potassium & Creatinine (recheck at 2 weeks!), Aldosterone-to-Renin Ratio (Primary Aldosteronism screen), Renal Artery Doppler, 24h ABPM',
    'Hold Spironolactone and check ECG immediately if K+ > 5.5 mEq/L.'),

  proto('ind-card-rhd-prophylaxis', 'Rheumatic Heart Disease (RHD) — Secondary Penicillin Prophylaxis (India Priority)', 'INDIA_COMMON', 'Cardiology', 'I09.9', 'WHO / CSI / IAP Indian RHD Secondary Prevention Guideline',
    'Strict 3-to-4 weekly IM Benzathine Penicillin preventing recurrent Group A Strep valvulitis progression.',
    'History of Acute Rheumatic Fever or echocardiographic Mitral/Aortic Stenosis/Regurgitation',
    [
      rx('Inj.', 'Penidure LA-12 (Benzathine Penicillin)', 'BENZATHINE PENICILLIN G', '1.2 Million Units (>27kg) / 0.6 MU (<27kg)', 'Deep IM Injection every 21-28 DAYS strictly', 'Emergency Anaphylaxis Kit standby; Skin Test/Lignocaine diluent', 'Until age 21-40y or lifelong per valve status', 'Use Erythromycin/Azithromycin daily ONLY if documented severe Penicillin allergy'),
    ],
    'Maintain dental hygiene & antibiotic endocarditis prophylaxis only for prosthetic valves/cyanotic/prior IE; avoid missing injection schedule.',
    'Annual 2D Echocardiography (Valve gradients, LVEF, PASP), Baseline ECG, ASO Titer / CRP (if active carditis suspicion)',
    'NEVER inject Benzathine Penicillin IV; monitor patient for 30 minutes post-injection.'),

  proto('ind-card-ms-warfarin', 'Rheumatic Mitral Stenosis with AFib / Mechanical Valve — Warfarin Protocol', 'INDIA_COMMON', 'Cardiology', 'I05.0', 'ACC/AHA Valvular Heart Disease Guideline',
    'Vitamin K Antagonist Warfarin/Acitrom with structured INR monitoring (DOACs STRICTLY BANNED!).',
    'Rheumatic moderate-to-severe Mitral Stenosis or Prosthetic Mechanical Valve needing anticoagulation',
    [
      rx('Tab.', 'Warf 5 (or Acitrom 2mg)', 'WARFARIN SODIUM', '5mg / Titrate by INR', 'Individualized OD dose at 6 PM daily', 'Fixed evening time daily', '14 days (Repeat PT/INR)', 'Target INR 2.0-3.0 (MS/AVR) or 2.5-3.5 (Mechanical MVR). NEVER substitute Apixaban/Rivaroxaban!'),
    ],
    'KEEP GREEN LEAFY VEGETABLE INTAKE STEADY (do not wildly binge or completely starve spinach/cabbage, as sudden vitamin K shifts wreck INR!). Carry Warfarin Anticoagulant Card.',
    'PT / INR (every 3-7 days initially -> weekly -> monthly once stable in therapeutic window), CBC, LFT',
    'INR > 4.5 or any gum/GI/intracranial bleed: hold Warfarin and administer Vitamin K1 / PCC per bleeding protocol.'),

  proto('ind-card-pad', 'Peripheral Arterial Disease (PAD — Intermittent Claudication)', 'INDIA_COMMON', 'Cardiology', 'I73.9', 'ACC/AHA Lower Extremity PAD Guideline',
    'Antiplatelet + High-Intensity Statin + Cilostazol PDE3 vasodilator increasing pain-free walking distance.',
    'Cramping calf/buttock pain reliably triggered by walking fixed distance and relieved within 10 mins rest',
    [
      rx('Tab.', 'Cilodoc 100 / Pletoz 100 (Check LVEF first)', 'CILOSTAZOL', '100mg', '1-0-1', '30 mins before or 2h after breakfast/dinner', '30 days', 'STRICTLY CONTRAINDICATED in ANY history of Heart Failure!'),
      rx('Tab.', 'Clopilet 75 + Rosuvas 20', 'CLOPIDOGREL + ROSUVASTATIN', '75mg + 20mg', '0-1-0 (Clopi) / 0-0-1 (Rosu)', 'Lunch / Bedtime', '30 days', 'Cuts systemic MI/stroke risk by ~25% in PAD'),
    ],
    'ABSOLUTE SMOKING CESSATION is mandatory! Supervised graded walking program (walk until moderate claudication pain, rest, repeat for 30-45 mins daily). Inspect feet nightly.',
    'Ankle-Brachial Index (ABI < 0.90 diagnostic), Arterial Color Doppler Lower Limbs, Fasting Lipid Profile, HbA1c, 2D Echo (exclude HF before Cilostazol)',
    'URGENT VASCULAR SURGERY TRANSFER ("6 Ps": acute severe Pain, Pallor, Pulselessness, Paresthesia, Paralysis, Poikilothermia) = Acute Limb Ischemia (< 6h limb salvage!).'),

  proto('ind-card-svt-prevent', 'Paroxysmal Supraventricular Tachycardia (PSVT — Chronic Suppression)', 'INDIA_COMMON', 'Cardiology', 'I47.1', 'ACC/AHA/HRS SVT Management Guideline',
    'Beta-blocker or non-DHP CCB prophylaxis reducing recurrent AVNRT/AVRT palpitations & Valsalva vagal instruction.',
    'Sudden-onset/sudden-offset rapid regular palpitations (HR 160-220 bpm), neck pounding',
    [
      rx('Tab.', 'Metolar XR 25 / Dilzem SR 90', 'METOPROLOL SUCCINATE / DILTIAZEM', '25mg', '1-0-0', 'Morning after food', '30 days', 'AV node slowing maintenance; refer Cardiology/EP for curative RF Catheter Ablation'),
    ],
    'Teach Modified Valsalva Maneuver (blow forcibly into 10ml syringe barrel x 15s then lie flat with legs raised 45 degrees x 15s) to terminate stable attacks. Avoid excess caffeine, energy drinks, and cold decongestants.',
    '12-Lead Baseline ECG (look for Delta wave / WPW syndrome!), 24-72h Holter Monitor, TSH, Serum Electrolytes, 2D Echo',
    'PRE-EXCITATION WARNING (WPW): Avoid Digoxin, Verapamil, Diltiazem, or Adenosine if pre-excited AFib suspected -> Refer Urgent Cardiology Ablation!'),

  proto('ind-card-hypertriglyceridemia', 'Severe Hypertriglyceridemia (TG > 500 mg/dL — Pancreatitis Prevention)', 'INDIA_COMMON', 'Cardiology', 'E78.1', 'Endocrine Society / ACC Triglyceride Consensus',
    'Fenofibrate PPAR-alpha lowering triglycerides cleanly alongside Omega-3 & strict alcohol/sugar elimination.',
    'Incidental milky serum or fasting Triglycerides 550-1200 mg/dL with metabolic syndrome/fatty liver',
    [
      rx('Tab.', 'Lipicard 160 / Fenocor 145', 'FENOFIBRATE MICRONIZED', '145mg-160mg', '0-0-1', 'With dinner', '30 days', 'Avoid combining with Gemfibrozil; adjust/monitor renal creatinine cautiously'),
      rx('Tab.', 'Rosuvas 10 (Add/Continue if high ASCVD/LDL)', 'ROSUVASTATIN CALCIUM', '10mg', '0-0-1', 'At bedtime', '30 days', 'Targets non-HDL cholesterol concurrently'),
    ],
    'STRICTLY ZERO alcohol, refined sugar, fruit juices, jaggery, and fried maida; low total fat (< 15% calories if TG > 1000) + Omega-3 rich fish/flaxseed.',
    'Fasting Lipid Profile (repeat 4-6 wks), HbA1c/FBS (uncontrolled DM drives high TG!), TSH, LFT, Serum Creatinine, Serum Amylase/Lipase if abdominal pain',
    'Severe epigastric pain radiating to back with TG > 1000 = Hypertriglyceridemia-Induced Acute Pancreatitis (Urgent IPD NPO + IV Insulin drip!).'),

  proto('ind-card-stably-angina', 'Chronic Stable Effort Angina — Anti-Ischemic Optimization', 'INDIA_COMMON', 'Cardiology', 'I20.9', 'ACC/AHA Chronic Angina Guideline',
    'Beta-blocker + long-acting Nitrate/Ranolazine symptom relief paired with sublingual NTG rescue.',
    'Predictable substernal chest tightness on climbing stairs / brisk walking relieved within 5 min rest',
    [
      rx('Tab.', 'Metolar XR 50 + Ecosprin AV 75/20', 'METOPROLOL + ASPIRIN + ATORVASTATIN', '50mg + 75/20mg', '1-0-0 (Metolar) / 0-0-1 (Ecosprin AV)', 'Morning / Bedtime', '30 days', 'Reduces myocardial oxygen demand + plaque stabilization'),
      rx('Tab.', 'Imdur 30 / Monit SR 30', 'ISOSORBIDE MONONITRATE SR', '30mg', '1-0-0', 'Morning only (10-12h nitrate-free night gap prevents tolerance!)', '30 days', 'Keep Sublingual Sorbitrate 5mg/NTG in pocket — NEVER combine with Sildenafil/Tadalafil!'),
    ],
    'Sit immediately and place Sorbitrate 5mg under tongue if chest pain occurs; call ambulance if 1 dose does not relieve within 5 mins.',
    '12-Lead ECG, Stress Test (TMT) / Stress Echo or Coronary CT Angiography, 2D Echo, HbA1c, Fasting Lipid Profile, CBC (exclude anemia!)',
    'New rest angina, crescendo severity, or prolonged > 15-20 mins angina = Unstable Angina / ACS (Immediate ER Loading!).'),

  // --- ENDOCRINOLOGY, DIABETES SUBTYPES & METABOLIC ---
  proto('ind-endo-prediabetes', 'Prediabetes / Impaired Glucose Tolerance (Diabetes Prevention India)', 'INDIA_COMMON', 'Endocrinology & Diabetes', 'R73.03', 'ADA / ICMR-INDIAB Prediabetes Protocol',
    'Structured 7% weight-loss lifestyle intervention + Metformin SR added for high-risk BMI/PCOS/GDM/Age <60.',
    'HbA1c 5.7% - 6.4% or Fasting Blood Sugar 100 - 125 mg/dL during preventive checkup',
    [
      rx('Tab.', 'Glycomet-SR 500 (If BMI >= 25 Asian cut-off or prior GDM)', 'METFORMIN HYDROCHLORIDE SR', '500mg', '0-0-1', 'With dinner', '90 days', 'Reduces T2DM progression by 31% (DPP trial)'),
    ],
    '7% weight reduction + 150-225 min/week brisk walk/resistance exercise cuts T2DM progression by 58%! Replace sweetened chai/juices/white rice excess with high-fiber dal, sabzi, whole grains.',
    'Annual HbA1c & 75g OGTT, Fasting Lipid Profile, Liver Enzymes (MASLD screen)',
    undefined),

  proto('ind-endo-gdm', 'Gestational Diabetes Mellitus (GDM — DIPSI / FOGSI / ADA India Protocol)', 'INDIA_COMMON', 'Endocrinology & Diabetes', 'O24.419', 'DIPSI / MoHFW GDM National Guideline India',
    'Medical Nutrition Therapy (2 wks target FBS <95 / 1h <140 / 2h <120) +/- Metformin / Human Insulin.',
    'Elevated 2h 75g DIPSI Glucose >= 140 mg/dL during pregnancy screening (24-28 wks or 1st visit)',
    [
      rx('Inj.', 'Actrapid / Human Mixtard (or Metformin per obstetric endocrinology)', 'HUMAN INSULIN SC', 'Titrate per SMBG', 'Pre-meal / Bedtime NPH as per FBS vs PPBS', 'Keep daily 4-point SMBG glucometer log', 'Until Delivery', 'Insulin does NOT cross placenta (gold standard); target 2h PPBS <= 120 mg/dL and FBS <= 90-95 mg/dL'),
    ],
    'Small frequent low-GI meals + bedtime complex snack preventing ketosis, brisk 15-20 min post-meal walks, repeat 75g OGTT 6 weeks postpartum!',
    '4-Point SMBG (Fasting + 2h Post-B/L/D), HbA1c, Fetal Growth Ultrasound every 4 weeks, Urine Ketones, Thyroid Profile',
    'Uncontrolled hyperglycemia risks macrosomia, polyhydramnios, shoulder dystocia & neonatal hypoglycemia.'),

  proto('ind-endo-fibrocalcific-dm', 'Fibrocalculous Pancreatic Diabetes / Lean Young Indian DM (Nutrition & Insulin)', 'INDIA_COMMON', 'Endocrinology & Diabetes', 'E13.9', 'ICMR Young Diabetes / RSSDI Pancreatic DM Guideline',
    'Basal-bolus insulin sparing Sulfonylurea failure + Pancreatin enzyme replacement for steatorrhea.',
    'Young lean patient (BMI < 19) with severe hyperglycemia, chronic abdominal pain, oily stools, pancreatic calcifications',
    [
      rx('Inj.', 'Lantus + Actrapid (Basal-Bolus Insulin)', 'INSULIN GLARGINE + REGULAR INSULIN', 'Weight-titrated SC', 'Basal HS + Pre-meal Bolus', 'Careful brittle hypoglycemia watch (lost glucagon response!)', 'Ongoing', 'Sulfonylureas and Metformin alone frequently fail due to severe beta-cell loss'),
      rx('Cap.', 'Creon 25000', 'PANCREATIN ENZYME', '25,000 USP Lipase', '1-1-1', 'IMMEDIATELY WITH first bite of every meal', '30 days', 'Restores fat/protein digestion resolving weight loss & steatorrhea'),
    ],
    'Strict ZERO alcohol & smoking (halting pancreatitis progression), multiple nutrient-dense high-protein meals with enzymes, frequent SMBG (ketosis-resistant yet brittle hypoglycemia risk).',
    'X-Ray Abdomen / CT Pancreas (ductal stones/calcifications), HbA1c, Fecal Elastase, Fat-Soluble Vitamins (D3, B12), CA 19-9 surveillance if older/weight loss',
    'Monitor for pancreatic adenocarcinoma risk with new painless jaundice or sudden rapid weight loss.'),

  proto('ind-endo-graves-hyper', 'Hyperthyroidism / Graves Disease (Antithyroid + Adrenergic Blockade)', 'INDIA_COMMON', 'Endocrinology & Diabetes', 'E05.00', 'ATA Hyperthyroidism Guideline',
    'Carbimazole/Methimazole thyroid hormone synthesis inhibition + Propranolol tremor/tachycardia symptom relief.',
    'Weight loss despite increased appetite, tremors, heat intolerance, palpitations, exophthalmos, suppressed TSH',
    [
      rx('Tab.', 'Neo-Mercazole 10 (Carbimazole)', 'CARBIMAZOLE', '10mg', '1-1-1 (or 20-30mg/day divided/OD)', 'After meals', '30 days (Repeat FT4/FT3 at 4-6 wks)', 'Use PTU (Propylthiouracil) ONLY in 1st Trimester Pregnancy!'),
      rx('Tab.', 'Ciplar 20 / Inderal 20', 'PROPRANOLOL HYDROCHLORIDE', '20mg', '1-1-1', 'After meals', '21 days', 'Taper off once FT4 normalizes; avoid if asthma/COPD'),
    ],
    'Stop Carbimazole immediately & obtain urgent STAT CBC if sore throat, high fever, or mouth ulcers occur (rare <0.3% agranulocytosis). Stop smoking (worsens Graves ophthalmopathy!).',
    'TSH, Free T4, Free T3, TRAb (TSH Receptor Antibody), Baseline CBC & LFT, Thyroid Ultrasound / Radioiodine Uptake Scan (Differentiate Thyroiditis!)',
    'THYROID STORM EMERGENCY (Fever > 103°F, HR > 140, delirium, vomiting): Immediate ICU PTU loading + Lugol Iodine (1h AFTER PTU) + IV Hydrocortisone + Propranolol!'),

  proto('ind-endo-thyroiditis', 'Subacute De Quervain Painful Thyroiditis (Viral Post-URI)', 'INDIA_COMMON', 'Endocrinology & Diabetes', 'E06.1', 'ATA Thyrotoxicosis Guideline',
    'NSAID / Short Prednisolone pain & inflammation control + Propranolol ONLY (DO NOT prescribe Carbimazole!).',
    'Severe anterior neck pain radiating to jaw/ears 2-3 wks after viral URI, tender firm thyroid, high ESR, low TSH',
    [
      rx('Tab.', 'Ciplar 20 (Symptomatic tachycardia)', 'PROPRANOLOL', '20mg', '1-0-1', 'After meals', '14 days', 'ONLY symptomatic beta-blockade — Carbimazole does NOT work on preformed hormone leak!'),
      rx('Tab.', 'Ibuprofen 400 (or Prednisolone 30mg short if severe neck pain)', 'IBUPROFEN / PREDNISOLONE', '400mg', '1-0-1', 'After meals', '7-10 days', 'Pain relief responds rapidly within 24-48h to Prednisolone if NSAID fails'),
    ],
    'Self-limiting triphasic course (hyperthyroid -> transient hypothyroid -> recovery over 3-6 months); recheck TSH at 6-8 weeks.',
    'ESR (typically > 50 mm/hr) & CRP, TSH + Free T4, Tc-99m Pertechnetate Scan (Markedly LOW uptake distinguishes from Graves!)',
    undefined),

  proto('ind-endo-hypogonadism', 'Adult-Onset Symptomatic Low Testosterone / Pituitary Workup Guard', 'INDIA_COMMON', 'Endocrinology & Diabetes', 'E29.1', 'Endocrine Society Male Hypogonadism Guideline',
    'Morning two-sample fasting Total Testosterone confirmation + metabolic optimization BEFORE considering TRT.',
    'Persistent low libido, morning fatigue, loss of body hair, mild anemia in middle-aged diabetic/obese man',
    [
      rx('Tab.', 'Shelcal-500 + Uprise-D3 (Metabolic & Bone Optimization)', 'CALCIUM + CHOLECALCIFEROL', '500mg', '0-1-0', 'After lunch', '60 days', 'Do NOT initiate exogenous Testosterone prior to 2 fasting 8-AM levels + LH/FSH + PSA & fertility wish assessment!'),
    ],
    'Exogenous testosterone suppresses spermatogenesis (causes reversible infertility!). Weight loss & sleep apnea cure often normalize borderline obesity-related low T.',
    '8 AM Fasting Total & Free Testosterone (x2 separate days!), Serum LH, FSH, Prolactin, TSH, CBC (Hematocrit!), Serum PSA, HbA1c',
    'Refer Endocrinology/Urology prior to Testosterone replacement if desiring children or Hematocrit > 50% or Prostate nodule.'),

  // --- NEPHROLOGY & UROLOGY ---
  proto('ind-neph-ckd3', 'Chronic Kidney Disease Stage 3 (eGFR 30-59) — Progression Halt Protocol', 'INDIA_COMMON', 'Nephrology & Urology', 'N18.3', 'KDIGO 2024 CKD Evaluation & Management Guideline',
    'Combined Maximal RAS blockade (Telmisartan/Ramipril) + SGLT2 inhibitor (Dapagliflozin/Empagliflozin) + Statin cutting dialysis progression >40%.',
    'Persistent eGFR 30-59 ml/min/1.73m² with or without microalbuminuria/proteinuria',
    [
      rx('Tab.', 'Telma 40 (Max tolerated ARB)', 'TELMISARTAN', '40mg', '1-0-0', 'Morning after food', '30 days', 'Accept <= 30% creatinine rise initially unless hyperkalemia K+ > 5.5'),
      rx('Tab.', 'Forxiga 10 / Jardiance 10 (KDIGO SGLT2i down to eGFR 20)', 'DAPAGLIFLOZIN / EMPAGLIFLOZIN', '10mg', '1-0-0', 'Morning', '30 days', 'Proven kidney & cardiovascular mortality shield regardless of diabetic status'),
      rx('Tab.', 'Atorva 20', 'ATORVASTATIN CALCIUM', '20mg', '0-0-1', 'At bedtime', '30 days', 'Atorvastatin safe without renal dose adjustment; lowers CKD cardiovascular risk'),
    ],
    'STRICTLY AVOID ALL NSAID painkillers (Brufen, Voveran, Combiflam, Zerodol) & nephrotoxic herbal/heavy-metal remedies! Moderate protein ~0.8 g/kg/day, salt < 2g/day.',
    'Serum Creatinine / eGFR & K+ (2-4 weeks after starting ARB), Spot Urine ACR (Albumin-Creatinine Ratio), CBC, Calcium, Phosphorus, iPTH, Ultrasound KUB',
    'Avoid contrast CT without hydration precautions; refer Nephrology promptly if eGFR < 30, uACR > 300, or rapid decline > 5 ml/min/year.'),

  proto('ind-neph-ckd4-5', 'Advanced CKD Stage 4-5 Non-Dialysis — Metabolic & Anemia Management', 'INDIA_COMMON', 'Nephrology & Urology', 'N18.4', 'KDIGO CKD-MBD & Anemia Guideline',
    'Sodium Bicarbonate acidosis correction + Calcium-free Phosphate Binder + Erythropoietin/Iron + Salt/K+ restriction.',
    'Advanced CKD (eGFR < 30) with fatigue, Hb 8.5 g/dL, hyperphosphatemia, metabolic acidosis',
    [
      rx('Tab.', 'Nodosis 500 (Metabolic Acidosis)', 'SODIUM BICARBONATE', '500mg', '1-1-1', 'Between meals', '30 days', 'Target Serum HCO3- 22-26 mEq/L slowing muscle wasting & CKD decline'),
      rx('Tab.', 'Renvela 400 / Foseal 400', 'SEVELAMER CARBONATE', '400mg', '1-1-1', 'Strictly WITH first bite of meals', '30 days', 'Non-calcium phosphate binder preventing vascular calcification'),
      rx('Inj.', 'Eprex 4000 / Wepox 4000 PFS', 'ERYTHROPOIETIN ALPHA', '4000 IU', '1 PFS Subcutaneously Once/Twice Weekly', 'Check Ferritin >100 & TSAT >20% first!', '4 weeks', 'Target Hb 10.0-11.5 g/dL ONLY (DO NOT push Hb >13 -> stroke/clot risk!)'),
    ],
    'Preserve non-dominant forearm veins (NO BP cuffs, venipuncture, or IV cannulae on non-dominant arm -> protect future AV Fistula!). Low potassium/phosphorus/salt renal diet.',
    'Renal Panel (BUN, Cr, eGFR, Na+, K+, HCO3-), Ca2+, PO4, iPTH, Iron Profile (Ferritin/TSAT), Hepatitis B Vaccine Immunity Check',
    'EMERGENCY DIALYSIS REFERRAL (AEIOU): Refractory Acidosis, K+ > 6.0-6.5 with ECG changes, Intractable Fluid Overload/Pulmonary Edema, Uremic Encephalopathy/Pericarditis.'),

  proto('ind-neph-nephrotic', 'Nephrotic Syndrome Support (Edema Decongestion & Lipid/VTE Guard)', 'INDIA_COMMON', 'Nephrology & Urology', 'N04.9', 'KDIGO Glomerular Diseases Guideline',
    'Loop diuretic edema control + maximal antiproteinuric Telmisartan + Statin + DVT/Infection vigilance while awaiting biopsy/immunosuppression.',
    'Periorbital morning puffiness, generalized anasarca pitting edema, frothy urine, proteinuria > 3.5 g/day',
    [
      rx('Tab.', 'Dytor 20 (Torsemide)', 'TORSEMIDE', '20mg', '1-0-0', 'Morning after breakfast', '14 days', 'More reliable oral bioavailability in gut-wall edema than oral Furosemide'),
      rx('Tab.', 'Telma 40', 'TELMISARTAN', '40mg', '1-0-0', 'Morning', '30 days', 'Lowers intraglomerular protein leak; check Cr/K+'),
      rx('Tab.', 'Atorva 20', 'ATORVASTATIN CALCIUM', '20mg', '0-0-1', 'At bedtime', '30 days', 'Treats nephrotic hyperlipidemia'),
    ],
    'Low-salt diet (< 2g/day), moderate high-biological-value protein (~0.8-1.0 g/kg), daily weight tracking. Avoid immobilization (hypercoagulable state!).',
    '24-Hour Urine Protein / Spot UPCR, Serum Albumin, Lipid Profile, Creatinine/Electrolytes, ANA/dsDNA/Complement/HBV/HCV/HIV, Nephrology Biopsy Referral',
    'Urgent evaluation for acute unilateral leg swelling/chest pain (Renal Vein Thrombosis / PE high risk if Serum Albumin < 2.0 g/dL!) or peritonitis fever.'),

  proto('ind-neph-apsgn', 'Acute Post-Streptococcal Glomerulonephritis (APSGN — Child/Young Adult)', 'INDIA_COMMON', 'Nephrology & Urology', 'N00.9', 'IAP / KDIGO Post-Infectious GN Protocol',
    'Strict fluid & salt restriction + Furosemide diuresis for hypertension/edema + Penicillin/Azithromycin eradicating lingering Strep.',
    'Dark smoky coca-cola colored urine, facial puffiness & BP rise 1-3 weeks after sore throat or skin impetigo',
    [
      rx('Tab.', 'Lasix 40 (or Child 1-2mg/kg)', 'FUROSEMIDE', '40mg', '1-0-0 (titrate to edema/BP response)', 'Morning', '7-10 days', 'Controls fluid overload hypertension; add Amlodipine if BP remains elevated'),
      rx('Tab.', 'Azithral 500 (if active throat/pyoderma persists)', 'AZITHROMYCIN', '500mg', '1-0-0', 'After meal', '5 days', 'Clears remaining Group A Strep carriage; does not reverse existing GN'),
    ],
    'STRICT salt-free & measured fluid restriction (previous day urine output + 400ml/m² insensible loss) until diuresis & hematuria clear.',
    'Urinalysis (Dysmorphic RBCs & RBC Casts), ASO Titer / Anti-DNase B, Serum C3 (Low acutely -> normalizes in 6-8 weeks!), Creatinine, Electrolytes, BP 4-hourly',
    'Admit immediately for IV Furosemide / Nicardipine / Labetalol if Hypertensive Encephalopathy (headache, vomiting, seizures), pulmonary edema, or rapidly rising creatinine.'),

  proto('ind-uro-prostatitis', 'Chronic Bacterial Prostatitis / Acute Epididymo-Orchitis (4-Wk Penetration)', 'INDIA_COMMON', 'Nephrology & Urology', 'N41.1', 'AUA / EAU Genitourinary Infection Guideline',
    'Lipophilic prostate-penetrating Levofloxacin 28-day regimen + alpha-blocker symptom ease + scrotal support.',
    'Perineal deep ache, painful ejaculation, recurrent UTI relapses, tender boggy prostate / swollen tender epididymis',
    [
      rx('Tab.', 'Levomac 500 (Prostatitis penetration)', 'LEVOFLOXACIN HEMIHYDRATE', '500mg', '1-0-0', 'Same time daily', '28 days (14d for Epididymo-orchitis; add Ceftriaxone 500mg IM STAT if sexually active <35y!)', 'Avoid prostatic massage in ACUTE febrile prostatitis (bacteremia/sepsis risk!)'),
      rx('Cap.', 'Urimax 0.4', 'TAMSULOSIN', '0.4mg', '0-0-1', 'After dinner', '28 days', 'Relaxes bladder neck easing post-void emptying'),
      rx('Tab.', 'Zerodol-P (or Ibuprofen)', 'ACECLOFENAC + PARACETAMOL', '100mg/325mg', '1-0-1', 'After food', '7 days', 'Anti-inflammatory relief + scrotal elevation supporter'),
    ],
    'Young men < 35 yrs with acute scrotal pain must ALWAYS rule out Testicular Torsion FIRST (< 6h surgical salvage!) & receive STI Ceftriaxone + Doxycycline cover.',
    'Urine Routine & Culture, Midstream Post-Prostatic Massage Urine (Chronic ONLY!), Scrotal Color Doppler Ultrasound (Emergency rule out Torsion!), Serum PSA (Wait 4 wks post-infection)',
    'Sudden severe testicular pain + high-riding horizontal lie + absent cremasteric reflex = TESTICULAR TORSION (EMERGENCY OT < 6 HOURS!).'),

  proto('ind-uro-nocturia-oab', 'Overactive Bladder (OAB — Urge Incontinence & Urgency)', 'INDIA_COMMON', 'Nephrology & Urology', 'N39.41', 'AUA / SUFU Overactive Bladder Guideline',
    'Bladder training behavioral therapy + beta-3 agonist Mirabegron avoiding anticholinergic cognitive/dry-mouth burden.',
    'Sudden irresistible urgency to urinate, frequency > 8x/day, nocturia, occasional urge leakage',
    [
      rx('Tab.', 'Mirago 25 / Betmiga 25', 'MIRABEGRON', '25mg', '1-0-0 (May escalate to 50mg after 4-8 wks)', 'Morning swallow whole', '30 days', 'Check BP periodically; contraindicated in severe uncontrolled HTN >= 180/110'),
    ],
    'Scheduled timed voiding bladder drill (gradually stretch interval by 15 mins), pelvic floor Kegel contractions, cut tea/coffee/cola/late-night water.',
    'Urinalysis & Culture (rule out UTI!), Fasting Glucose (rule out DM polyuria!), PVR Bladder Scan (< 100ml before starting!), Bladder Diary 3 days',
    undefined),

  proto('ind-uro-ed', 'Erectile Dysfunction — Metabolic & PDE5 Inhibitor Safe Protocol', 'INDIA_COMMON', 'Nephrology & Urology', 'N52.9', 'AUA / USI Erectile Dysfunction Guideline',
    'Cardiovascular/Nitrate safety screen followed by Tadalafil PRN or low-dose daily regimen + metabolic workup.',
    'Persistent inability >= 3 months to achieve or maintain penile erection sufficient for sexual performance',
    [
      rx('Tab.', 'Megalis 10 / Tadacip 10 (or 5mg OD daily)', 'TADALAFIL', '10mg', '1 Tab 1-2 hours prior OR 5mg 0-0-1 Daily', 'Independent of food/alcohol', 'PRN (Max 1/day)', 'ABSOLUTE BAN if patient takes ANY Nitroglycerin, Sorbitrate, Imdur, or recreational poppers!'),
    ],
    'ED in Indian men aged > 35 is an early sentinel marker of coronary atherosclerosis — screen Diabetes, Lipids & Hypertension! Address smoking, stress & poor sleep.',
    '8 AM Fasting Testosterone, HbA1c, Fasting Lipid Profile, TSH, Resting 12-Lead ECG / Exercise Tolerance Assessment',
    'Rare priapism (erection > 4 hours) is a urological emergency requiring immediate cavernosal aspiration.'),

  proto('ind-uro-preg-uti', 'Pregnancy Asymptomatic Bacteriuria / Acute Cystitis (Trimester-Safe Only)', 'INDIA_COMMON', 'Nephrology & Urology', 'O23.40', 'ACOG / IDSA Pregnancy UTI Protocol',
    'Mandatory treatment of even asymptomatic bacteriuria using pregnancy-safe Cefixime/Amox-Clav/Nitrofurantoin (Trimester-guided).',
    'Antenatal urine culture positive >= 10^5 CFU/mL or mild pregnancy dysuria without fever',
    [
      rx('Tab.', 'Taxim-O 200 (Safe ALL Trimesters)', 'CEFIXIME TRIHYDRATE', '200mg', '1-0-1', 'After meals', '7 days', 'OR Nitrofurantoin 100mg BD x 5-7d ONLY between Weeks 14-36 (Avoid 1st Tri & >=37 wks at term!). AVOID Ciprofloxacin & TMP-SMX!'),
    ],
    'High water intake >= 2.5L/day; obtain repeat Test-of-Cure Urine Culture 1-2 weeks after finishing antibiotics.',
    'Urine Culture & Sensitivity (Test of Cure Mandatory!), Obstetric Fetal Well-Being Check',
    'Pyelonephritis in pregnancy (fever + flank pain) requires immediate hospitalization for IV Ceftriaxone (high preterm labor & ARDS risk!).'),

  // --- ADDITIONAL CARDIO/METABOLIC PROTOCOLS TO ENSURE FULL SPECTRUM ---
  proto('ind-card-dyslipidemia', 'Primary ASCVD Dyslipidemia Prevention (ACC/AHA Pooled Risk)', 'INDIA_COMMON', 'Cardiology', 'E78.5', 'ACC/AHA Cholesterol Management Guideline',
    'Moderate-to-high intensity Statin therapy targeting LDL < 70-100 mg/dL in elevated South Asian cardiovascular risk.',
    'LDL-C 130-189 mg/dL, elevated Lp(a) or CAC score > 0 or Diabetes age 40-75',
    [
      rx('Tab.', 'Atorva 20 / Rosuvas 10', 'ATORVASTATIN / ROSUVASTATIN', '20mg', '0-0-1', 'At bedtime', '60 days', 'Re-check fasting lipids in 6-12 weeks for >= 30-50% LDL lowering response'),
    ],
    'Cut trans fats (bakery biscuits/vanaspati/reheated frying oil), increase soluble fiber (oats, isabgol, apples, dals), walnuts/flaxseed, brisk aerobic exercise 150 min/week.',
    'Fasting Lipid Profile, Baseline ALT (LFT), HbA1c, TSH (rule out hypothyroidism causing high cholesterol!), CK ONLY if significant muscle ache',
    undefined),

  proto('ind-endo-obesity', 'Clinical Obesity & Prediabetes Cardiometabolic Intensive Protocol', 'INDIA_COMMON', 'Endocrinology & Diabetes', 'E66.9', 'ICMR Asia-Pacific Obesity >= 25 kg/m² Guideline',
    '500 kcal structured dietary deficit + resistance exercise + Oral Semaglutide/Metformin option for severe BMI/comorbidities.',
    'BMI >= 25-30 kg/m² (Asian cut-off), abdominal waist > 90cm M / > 80cm F, sleep apnea, knee OA, fatty liver',
    [
      rx('Tab.', 'Rybelsus 3mg (Initiate 3mg x30d -> 7mg/14mg per BMI/DM indication)', 'ORAL SEMAGLUTIDE', '3mg starting dose', '1-0-0', 'Empty stomach with <=120ml plain water; wait 30m before breakfast/meds', '30 days (Monthly escalation)', 'Alternative/Adjunct: Metformin SR 500mg-1000mg if Prediabetes/PCOS'),
    ],
    'Prioritize 1.0-1.2 g/kg lean protein (paneer, dal, soya, egg whites, fish/chicken) + high-volume non-starchy veg to preserve muscle during weight loss; resistance training 3x/wk.',
    'Fasting Glucose/HbA1c, Lipid Profile, TSH, Morning Cortisol if Cushingoid, LFT/FibroScan, Sleep Apnea STOP-BANG Screen',
    'GLP-1RA contraindicated in personal/family Medullary Thyroid Carcinoma (MTC), MEN2, or active pancreatitis.'),

  proto('ind-card-dvt-proph', 'Post-Orthopedic Surgery / High-Risk Immobilization VTE Prophylaxis', 'INDIA_COMMON', 'Cardiology', 'Z79.01', 'ASH / ACCP VTE Surgical Prophylaxis',
    'Subcutaneous Enoxaparin 40mg OD or oral Rivaroxaban 10mg OD preventing post-arthroplasty/pelvic DVT.',
    'Post-TKR/THR hip-knee replacement, pelvic fracture, or prolonged medical bedrest with normal CrCl',
    [
      rx('Tab.', 'Rivaban 10 / Xarelto 10 (or Inj. Clexane 40mg SC OD)', 'RIVAROXABAN PROPHYLACTIC', '10mg', '1-0-0', 'Daily (after post-op hemostasis confirmed)', '14 days (Knee) to 35 days (Hip/Pelvic)', 'Check CrCl >= 30 ml/min and platelets'),
    ],
    'Early ankle-pump physiotherapy exercises, graduated anti-embolism stockings, hydrate well; report calf pain/swelling or chest tightness.',
    'Renal Creatinine/eGFR, CBC Platelets, Baseline PT/aPTT',
    undefined),

  proto('ind-card-orthostatic', 'Symptomatic Orthostatic Hypotension / Postural Dizziness', 'INDIA_COMMON', 'Cardiology', 'I95.1', 'ESC Syncope / Orthostatic Hypotension Protocol',
    'Culprit deprescribing (alpha-blockers/diuretics/vasodilators) + salt/water bolus + compression stockings (+/- Fludrocortisone/Midodrine).',
    'Lightheadedness, tunnel vision, near-fainting within 3 minutes of standing up (>20/10 mmHg BP drop)',
    [
      rx('Tab.', 'Florinef 0.1mg (ONLY if non-pharmacologic & deprescribing fail & NO supine HTN/HF)', 'FLUDROCORTISONE ACETATE', '0.1mg', '0.5-1 Tab Morning', 'Morning with liberal fluids', '14 days (monitor BP & K+)', 'First review and taper unnecessary antihypertensives, Tamsulosin, Furosemide, or Amitriptyline!'),
    ],
    'Drink 500ml cool water quickly BEFORE getting out of bed! Cross legs / clench thighs if dizzy, sleep with head-of-bed elevated 10 degrees, wear waist-high compression stockings.',
    'Supine -> 1-min -> 3-min Standing BP Measurement, 12-Lead ECG, CBC (Anemia!), Serum Na+/K+, TSH, Morning Cortisol, HbA1c (Autonomic Neuropathy)',
    'Look out for supine nocturnal hypertension if starting Fludrocortisone or Midodrine.'),

  proto('ind-neph-hematuria', 'Painless Gross Hematuria Evaluation & Cystoscopy Triage Protocol', 'INDIA_COMMON', 'Nephrology & Urology', 'R31.0', 'AUA Microhematuria / Gross Hematuria Guideline',
    'Structured urgent urologic imaging + urine culture rule-out banning empirical repeat antibiotics without malignancy/stone clearance.',
    'Painless visible red/pink urine +/- clots in adult > 35-40 years, smoking history',
    [
      rx('Tab.', 'Folvite 5mg (If mild blood-loss anemia while workup runs)', 'FOLIC ACID / SUPPORTIVE', '5mg', '1-0-0', 'After food', '14 days', 'Do NOT assume UTI and treat blindly with antibiotics without Urine Culture & CT/Cystoscopy!'),
    ],
    'Urgent Urology consultation for cystoscopy + CT Urography — painless gross hematuria carries ~10-20% urothelial cancer risk in adults/smokers!',
    'Urinalysis (RBC morphology: dysmorphic = glomerular vs eumorphic = urologic), Urine Culture, Serum Creatinine, CT Urography / Multiphasic CT KUB, Urine Cytology, Cystoscopy Referral',
    'Severe clot retention blocking urination = Urgent Urologist 3-way Foley catheter irrigation.'),
];
