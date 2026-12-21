/**
 * Comprehensive Internal Medicine Specialty Extensions: Cardiology, Endocrine, Nephrology,
 * Pulmonology, Gastroenterology & Hepatobiliary Conditions Relevant to India
 */

import { ClinicalDiseaseProtocol, proto, rx } from './types';

export const INDIA_CLINICAL_SPECTRUM_INTERNAL_PROTOCOLS: ClinicalDiseaseProtocol[] = [
  // --- CARDIOLOGY & VASCULAR EXTENSIONS ---
  proto('ind-int-buergers-tao', "Buerger's Disease (Thromboangiitis Obliterans — Young Indian Bidi Smoker)", 'INDIA_COMMON', 'Cardiology', 'I73.1', 'CSI / SVS Vascular Care India',
    '100% ABSOLUTE ZERO NICOTINE/BIDI/GUTKHA CESSATION (ONLY cure halting limb amputation!) + Cilostazol/Amlodipine vasodilator & meticulous toe protection.',
    'Young man < 45y heavy bidi/cigarette smoker with instep foot claudication, cyanotic cold painful toes, superficial migrating phlebitis, absent pedal pulse',
    [
      rx('Tab.', 'Cilodoc 100 / Amlong 5 + Ecosprin 75', 'CILOSTAZOL + AMLODIPINE + ASPIRIN', '100mg', 'Cilostazol 100mg BD + Aspirin 75mg OD', '30m before meals', '30 days', 'NO drug works if even 1 bidi/cigarette daily continues! Add Nicotine-FREE Bupropion cessation support (NEVER NRT nicotine patch/gum in Buerger — nicotine itself triggers vasospasm!!)!'),
    ],
    'CRITICAL NICOTINE FACT: Even chewing tobacco, passive smoke, OR nicotine patches continue arterial thrombosis! Strictly avoid tight shoes, barefoot trauma, & cold.',
    'Arterial Lower & Upper Limb Color Doppler / CT Angiography ("Corkscrew Collaterals!"), Rule out Diabetes/Lipid Atherosclerosis/Connective Tissue Screen (ANA/APLA)'),

  proto('ind-int-pericarditis', 'Acute Idiopathic / Viral Pericarditis ("Pleuritic Positional Chest Pain" — COPE Protocol)', 'USA_GUIDELINE', 'Cardiology', 'I30.9', 'ESC / ACC Acute Pericarditis Guideline',
    'High-dose Ibuprofen taper + mandatory 3-month Colchicine (HALVES recurrent pericarditis!) — avoid Prednisolone first-line unless TB/autoimmune!',
    'Sharp pleuritic precordial chest pain WORSE lying flat/inspiring & RELIEVED sitting upright leaning forward + diffuse concave PR-depressed ECG',
    [
      rx('Tab.', 'Brufen 600 TDS (Taper q1w) + Goutnil 0.5mg BD (Colchicine x 3 Months!)', 'IBUPROFEN + COLCHICINE + PANTOPRAZOLE', '600mg + 0.5mg', 'Ibuprofen 600mg TDS x 10-14d then taper + Colchicine 0.5mg BD (<70kg OD) x 3 months + PPI!', 'After food', '90 days Colchicine', 'Check Chest X-Ray & Echo carefully — NEVER miss Tuberculous Pericarditis (Subacute fever/weight loss in India -> Needs 4-drug ATT + Steroid)!'),
    ],
    'STRICT NO vigorous exercise/sports for >= 3 months until CRP & symptoms completely normalize (myopericarditis sudden arrhythmia guard!).',
    '12-Lead ECG (Diffuse Concave ST Elevation + PR Depression), 2D Echocardiography (Effusion / Tamponade check!), Serial CRP, Troponin-I (Myopericarditis rule-out!), Chest X-Ray'),

  proto('ind-int-mvp', 'Mitral Valve Prolapse (Benign Symptomatic Palpitations & Panic Overlap)', 'INDIA_COMMON', 'Cardiology', 'I34.1', 'ACC/AHA Valvular Care Guideline',
    'Strong benign reassurance + lifestyle trigger cut + tiny-dose Propranolol ONLY if bothersome palpitations (Antibiotic Dental Prophylaxis NO LONGER NEEDED!).',
    'Lean young woman with transient non-exertional pinching chest twinges, skipped heartbeats, mid-systolic click & mild leaflet billow on Echo',
    [
      rx('Tab.', 'Ciplar 10-20mg (ONLY if symptomatic palpitations/autonomic spikes)', 'PROPRANOLOL', '10mg', '1-0-1 SOS/maintenance', 'After meals (Zero beta-blocker if asthmatic!)', '30 days', 'Infective endocarditis dental antibiotic prophylaxis is NO LONGER indicated for native MVP!'),
    ],
    'Reassure excellent normal longevity; stay well hydrated in Indian summer, cut excess coffee/energy drinks & anxiety.',
    '2D Echocardiogram (Confirm bileaflet thickness < 5mm & absence of severe Mitral Regurgitation), 12-Lead ECG, TSH, Serum Electrolytes/Ferritin'),

  proto('ind-int-prinzmetal', 'Vasospastic (Prinzmetal) Angina — Morning Spasm Prevention', 'USA_GUIDELINE', 'Cardiology', 'I20.1', 'ACC/AHA Coronary Vasospasm Protocol',
    'Calcium-channel blocker (Amlodipine/Diltiazem) + long nitrate preventing coronary artery spasm (STRICTLY AVOID Beta-blockers & Sumatriptan!).',
    'Cyclic early-morning rest chest tightness resolving promptly with Nitroglycerin/Sorbitrate, transient ST elevation during attack, clean coronary angiogram',
    [
      rx('Tab.', 'Dilzem SR 90 / Amlong 5-10 + Monit SR 30', 'DILTIAZEM / AMLODIPINE + ISOSORBIDE MONONITRATE', '90mg + 30mg', 'Diltiazem 1-0-1 (avoid unopposed Beta-blockers!)', 'Before/after meals', '30 days', 'Propranolol/Metoprolol unopposed alpha-constriction worsens coronary spasm cleanly — avoid Sumatriptan & smoking too!'),
    ],
    'Zero smoking/nicotine (chief Indian vasospasm trigger!), keep Sublingual Sorbitrate accessible.',
    '12-Lead ECG during pain if captured, Ambulatory Holter, Coronary Angiography (Rule out obstructive CAD!), Urine Toxicology if young'),

  proto('ind-int-pac-reassure', 'Isolated Premature Atrial / Ventricular Ectopics (PACs/PVCs Benign Burden < 10%)', 'INDIA_COMMON', 'Cardiology', 'I49.3', 'AHA/ACC/HRS Ventricular Arrhythmia Guideline',
    'Check K+/Mg2+/TSH/Hb/Echo FIRST -> Lifestyle stimulant elimination + Metoprolol/Bisoprolol ONLY if bothersome >1-2% symptomatic thumps.',
    'Patient anxious over "skipped heartbeat or heavy chest thud" lying on left side at night, normal Echo/LVEF',
    [
      rx('Tab.', 'Metolar XR 12.5-25 (ONLY if symptomatic distress after K+/Mg2+/TSH checked!)', 'METOPROLOL SUCCINATE', '25mg', '1-0-0', 'Morning after breakfast', '30 days', 'Reassure benign isolated ectopics <10% Holter burden with normal Echo LVEF carry benign prognosis!'),
    ],
    'Stop strong tea/filter coffee excess, nasal sprays, weight-loss stimulants, late nights & dehydration.',
    '12-Lead ECG, 24-Hour Holter Monitor (Quantify Total Ectopic Burden % — >10-15% needs Cardiology EP evaluation for cardiomyopathy!), 2D Echo, Serum K+/Mg2+/TSH/CBC'),

  proto('ind-int-aortic-aneurysm', 'Abdominal / Thoracic Aortic Aneurysm Small Surveillance Medical Protocol', 'USA_GUIDELINE', 'Cardiology', 'I71.4', 'SVS / ACC/AHA Aortic Disease Guideline',
    'Strict BP < 120-130 + Moderate/High Statin + Beta-blocker/ARB reducing wall shear stress + absolute zero smoking & zero Fluoroquinolones!',
    'Smoker > 60y with incidental 3.8-4.5 cm infrarenal abdominal aortic dilatation on abdominal ultrasound/CT',
    [
      rx('Tab.', 'Telma 40 + Metolar XR 25 + Rosuvas 20', 'TELMISARTAN + METOPROLOL + ROSUVASTATIN', '40 / 25 / 20mg', 'Morning (Telma+Metolar) + Bedtime Statin', 'Ongoing lifelong', '90 days', 'STRICT FLUOROQUINOLONE BAN: Avoid Ciprofloxacin/Levofloxacin unless zero alternative (weakens aortic collagen matrix -> rupture risk!)'),
    ],
    'STOP SMOKING IMMEDIATELY (smoking triples aneurysm growth rate!). Repeat Ultrasound every 6-12 months; elective EVAR/repair at >= 5.5 cm men / >= 5.0 cm women.',
    'Serial Abdominal Aortic Duplex Ultrasound (q6-12m), Fasting Lipid Profile, Renal Cr, BP Log',
    'Acute abdominal/back/flank tearing pain + hypotension / syncope = RUPTURED AAA EMERGENCY!'),

  proto('ind-int-post-cabg', 'Post-CABG Bypass Surgery Discharge Secondary Prevention & Sternotomy Care', 'INDIA_COMMON', 'Cardiology', 'Z95.1', 'AHA CABG Secondary Prevention Guideline',
    'Dual Antiplatelet (1yr if ACS / off-pump saphenous graft) + High-Intensity Statin + Beta-Blocker + sternotomy chest bone precautions 8 wks!',
    'Discharged post-CABG open heart bypass patient week 2-6 checking wound, leg saphenous harvest edema & medications',
    [
      rx('Tab.', 'Ecosprin 75 + Clopilet 75 + Atorva 40 + Metolar XR 25', 'ASPIRIN + CLOPIDOGREL + ATORVASTATIN + METOPROLOL', 'Standard Post-CABG', 'As per Cardiothoracic discharge schedule', 'Daily uninterrupted', '30 days', 'Include ACEi/ARB if LVEF <= 40% or Diabetes/HTN; wear below-knee stocking on saphenous vein graft donor leg during daytime walking!'),
    ],
    'STERNAL PRECAUTIONS x 8 WEEKS: Lift NOTHING > 3-4 kg, hug pillow when coughing, do NOT push up from bed using one arm ("roll log & push evenly!"). Walk daily increasing gently + Cardiac Rehab!',
    'Inspect sternal incision cleanliness (Report sternal clicking/oozing/fever immediately!), 2D Echo at 4-6 wks, Fasting Lipids/HbA1c/Cr/K+ q3m'),

  // --- ENDOCRINOLOGY & ELECTROLYTE DISORDERS ---
  proto('ind-int-siadh', 'Chronic Mild Hyponatremia / SIADH (Na+ 126-132 mEq/L, Alert Outpatient)', 'INDIA_COMMON', 'Endocrinology & Diabetes', 'E22.2', 'European / US Hyponatremia Consensus',
    'Strict Fluid Restriction <= 800-1000 ml/day + adequate dietary salt/protein + STOP culprit SSRI/Carbamazepine/Thiazide! (DO NOT rapidly shoot Na+ up!)',
    'Incidental Serum Na+ 128 mEq/L in elder taking Chlorthalidone/Hydrochlorothiazide or Escitalopram/Oxcarbazepine; mild unsteadiness',
    [
      rx('Tab.', 'Hold Culprit Thiazide / SSRI / Carbamezepine + Salt Diet', 'FLUID RESTRICTION (< 800-1000 ML/DAY) + LIBERAL DIETARY SALT', '800ml Fluid Limit', 'Measure total daily beverages (water+tea+soup <= 1 Liter) + mild added salt to meals', 'Monitor Serum Na+ cleanly every 48-72h!', '7 days review', 'Oral Urea / Salt tabs if chronic SIADH; NEVER correct chronic hyponatremia faster than 6-8 mEq/L per 24h (Osmotic Demyelination Guard!)'),
    ],
    'ALWAYS measure Serum Osmolality, Urine Osmolality, Urine Na+, TSH & Morning Cortisol FIRST before assuming idiopathic SIADH (Rule out Heart Failure edema, Cirrhosis, Hypothyroidism, & Addison Adrenal Insufficiency!).',
    'Serum Osmolality, Urine Osmolality & Random Urine Sodium, TSH, 8 AM Cortisol, Renal/LFT, Chest X-Ray PA (Rule out lung carcinoma/TB SIADH trigger!)',
    'Confusion, vomiting, or seizures with Na+ < 120 = Emergency ICU Hypertonic 3% Saline bolus!'),

  proto('ind-int-hyperkalemia-mild', 'Chronic Mild Hyperkalemia in CKD/Heart Failure (K+ 5.2-5.7 mEq/L, Normal ECG)', 'INDIA_COMMON', 'Endocrinology & Diabetes', 'E87.5', 'KDIGO Potassium Management Consensus',
    'Audit & fix culprits FIRST (Stop NSAIDs/Trimethoprim-Septran/K+ salt substitutes/K+ syrups!) + Low-K+ diet + Patiromer/Sodium Zirconium/Calcium Polystyrene resin (AVOID dropping life-saving ACEi/ARB blindly if K+ fixable!).',
    'Stable CKD3/4 diabetic heart failure patient on Telmisartan showing Serum K+ 5.5 mEq/L, NORMAL ECG without peaked T waves',
    [
      rx('Sachet', 'K-Bind / Patiromer / Loop Diuretic Add-On (If volume-replete)', 'CALCIUM POLYSTYRENE SULFONATE / DIURETIC', '15g Sachet', '15g mixed in water BD-TDS ONLY x 2-3 days if K+ >= 5.5 (Add Furosemide/Torsemide if fluid-replete!)', 'Wait for normal bowel motion; avoid pure Sorbitol gut necrosis risk!', '3 days -> Recheck K+', 'Stop ALL NSAIDs, "Low-Sodium Rock/Lite Salt substitutes" (contain pure Potassium Chloride!), & herbal juices!'),
    ],
    'Teach Vegetable "Leaching" (peel, cube & boil potatoes/spinach/tomatoes discarding cooking water — cuts K+ 50%!). Avoid coconut water, bananas, dried fruits, orange juice temporarily.',
    'STAT 12-Lead ECG (Check peaked tented T waves / wide QRS -> ER IV Calcium Gluconate + Insulin-Dextrose STAT!), Verify Non-Hemolyzed Repeat K+, Bicarbonate, Creatinine'),

  proto('ind-int-subclin-hypothyroid', 'Subclinical Hypothyroidism (TSH 4.5-9.9 with Normal Free T4 — When to Treat vs Watch)', 'INDIA_COMMON', 'Endocrinology & Diabetes', 'E02', 'ATA / ITS Subclinical Hypothyroidism Consensus',
    'HOLD lifelong pills in mildly raised TSH < 10 if non-pregnant/asymptomatic/elderly (Repeat TSH+FT4 in 3m!) — TREAT if Pregnant/Trying to Conceive, TSH >= 10, or Positive Anti-TPO with Symptoms!',
    'Routine health checkup showing TSH 6.4 mIU/L with completely NORMAL Free T4; woman asking whether to start Thyronorm',
    [
      rx('Tab.', 'Thyronorm 25mcg (ONLY if Pregnant, Planning Pregnancy, TSH >= 10, OR Anti-TPO+ Symptomatic!)', 'LEVOTHYROXINE SODIUM LOW DOSE', '25mcg', '1-0-0 Empty stomach 45m before food (IF indicated -> else repeat TSH/FT4 cleanly in 3 months!)', 'Morning empty stomach', '60 days review', 'Over-treating elderly > 70y with TSH 5-7 increases atrial fibrillation & osteoporosis fractures cleanly — repeat transient stress TSH before committing lifelong Rx!'),
    ],
    'Check medications/supplements affecting TSH assay (High-dose Biotin hair gummies interfere wildly with lab TSH/FT4!).',
    'Repeat TSH + Free T4 at 8-12 weeks, Anti-TPO Antibodies, Lipid Profile'),

  proto('ind-int-gynecomastia', 'Gynecomastia Evaluation (Pubertal Reassurance vs Drug/Endocrine Audit)', 'INDIA_COMMON', 'Endocrinology & Diabetes', 'N62', 'ASA / Endocrine Society Gynecomastia Guideline',
    'Palpable rubbery concentric subareolar breast tissue audit -> Reassure adolescent puberty (resolves in 1-2 yrs!) OR switch Spironolactone -> Eplerenone & exclude liver/testicular tumors!',
    'Young boy or adult man noticing tender firm disc directly beneath nipple/areola (not soft diffuse fatty pseudogynecomastia)',
    [
      rx('Tab.', 'Drug Culprit Replacement Check (Switch Aldactone Spironolactone -> Inspra Eplerenone!)', 'CULPRIT MEDICATION AUDIT + SHORT TAMOXIFEN SPECIALIST ONLY IF SEVERE ACUTE PAIN', 'Audit First', 'Discontinue offending drug (Spironolactone, Finasteride, Ketoconazole, Cimetidine, Risperidone, Cannabis/Anabolics)', 'Avoid unnecessary breast surgery < 1 year duration!', 'Reassess 3-6m', 'Hard eccentric painless non-tender lump with nipple inversion/bloody discharge = Rule out Male Breast Carcinoma urgently!'),
    ],
    '80% of pubertal gynecomastia regresses spontaneously within 12-24 months — avoid teasing/unindicated hormones.',
    'Check Testicular Exam FIRST (Rule out Leydig/Germ cell tumor!), Liver Function, Serum Creatinine, 8 AM Testosterone, LH, Estradiol, Beta-hCG, TSH, Prolactin'),

  // --- PULMONOLOGY, GI & HEPATOBILIARY EXTENSIONS ---
  proto('ind-int-aspiration-pna', 'Community Aspiration Pneumonia (Stroke / Elderly Dysphagia Coverage)', 'INDIA_COMMON', 'Pulmonology & Respiratory', 'J69.0', 'ATS / IDSA Adult Pneumonia Update',
    'Oral/IV Amoxicillin-Clavulanate 625mg TDS (covers oral streptococci + S. aureus + anaerobes cleanly without adding redundant Metronidazole!)',
    'Stroke/dementia/alcoholic elder coughing violently after tea/meals, fever, right lower zone crackles/infiltrate',
    [
      rx('Tab.', 'Augmentin 625 Duo', 'AMOXICILLIN + CLAVULANATE', '625mg', '1-1-1', 'With thick pureed semi-solid food ONLY if swallow-cleared!', '7 days', 'No need to routinely add Metronidazole onto Augmentin (unless lung abscess/empyema/foul putrid sputum -> Clindamycin)!'),
    ],
    'CRITICAL ASPIRATION PROTECTION: Eat ONLY sitting upright >= 45-90 degrees remaining upright x 30m post-meal! Thickened liquids (buttermilk/curd consistency easier than thin water choke hazard!) + Speech-Swallow Therapy review.',
    'Chest X-Ray PA, Swallowing Bedside Water Evaluation, CBC, CRP, Electrolytes, Pulse Oximetry'),

  proto('ind-int-sarcoidosis-pulm', 'Pulmonary / Nodal Sarcoidosis (CRITICAL: RULE OUT TB FIRST IN INDIA!)', 'INDIA_COMMON', 'Pulmonology & Respiratory', 'D86.0', 'ATS / ERS Sarcoidosis Clinical Guideline',
    'Observe asymptomatic Stage I BHL without blind steroids (70% regress!); treat progressive dyspnea/hypercalcemia/eye/heart involvement with Prednisolone ONLY AFTER Biopsy + CBNAAT excludes TB!',
    'Young-middle adult with incidental symmetrical bilateral hilar nodes + dry cough + erythema nodosum, normal Mantoux anergy, negative AFB/CBNAAT',
    [
      rx('Tab.', 'Wysolone 20-40mg (ONLY if symptomatic progressive ILD / Hypercalcemia / Uveitis / Cardiac — NEVER before TB excluded!)', 'PREDNISOLONE', '20-30mg/day', 'Morning after food then slow 6-12m taper', 'Coordinate Pulmonology EBUS Biopsy FIRST!', '30 days review', 'Non-caseating granulomas in India mimic Tuberculosis 1:1 — always run GeneXpert CBNAAT & AFB culture before starting immunosuppressants!'),
    ],
    'Avoid excess unmonitored Vitamin D/calcium megadoses if hypercalcemia/hypercalciuria present (granuloma 1-alpha-hydroxylase produces excess calcitriol!).',
    'Contrast CT Chest, EBUS-TBNA Lymph Node Biopsy (Histopathology + AFB/CBNAAT Negative!), Serum ACE, Serum Calcium & 24h Urine Calcium, PFT/DLCO, 12-Lead ECG, Eye Slit-Lamp'),

  proto('ind-int-microscopic-colitis', 'Microscopic Colitis (Chronic Watery Diarrhea in Middle-Aged/Elder on PPI/NSAID/SSRI)', 'USA_GUIDELINE', 'Gastroenterology & Hepatology', 'K52.839', 'AGA Microscopic Colitis Management Guideline',
    'STOP culprit PPI (Lansoprazole/Omeprazole/Pantoprazole), NSAIDs & SSRIs FIRST + 8-week oral Budesonide enteric capsules achieving >80% remission!',
    'Chronic non-bloody watery diarrhea waking patient at night in woman > 50y on chronic Omeprazole/NSAID/Sertraline, MACROSCOPICALLY NORMAL Colonoscopy!',
    [
      rx('Cap.', 'Budez CR 3mg (Oral Enteric Budesonide)', 'BUDESONIDE ORAL CAPSULE', '3mg', '3 Caps Once Daily Morning (9mg/d x 4-8 wks -> taper)', 'Before breakfast (90% first-pass hepatic clearance minimizes steroid side effects!)', '56 days', 'CRITICAL STEP: Discontinue culprit Lansoprazole/Pantoprazole/Ibuprofen/Sertraline simultaneously!'),
    ],
    'Stop smoking (strongly accelerates collagenous colitis!), hydrate with ORS.',
    'Colonoscopy WITH RANDOM COLONIC MUCOSAL BIOPSIES (Mandatory! Colonoscopy looks visually 100% normal -> Histology confirms Collagenous vs Lymphocytic Colitis!), Stool Celiac/Infectious rule-out'),

  proto('ind-int-diabetic-gastroparesis', 'Diabetic / Idiopathic Gastroparesis ("Full After Two Bites & Undigested Food Vomiting")', 'USA_GUIDELINE', 'Gastroenterology & Hepatology', 'K31.84', 'ACG Gastroparesis Guideline',
    'Small low-fat low-fiber blenderized meals (6 tiny feeds/day) + shortest effective Metoclopramide/Erythromycin prokinetic rescue + STOP GLP-1/SGLT-opioid delays!',
    'Longstanding Type 1/2 Diabetes with severe post-meal bloating, early satiety, nausea, vomiting hours-old undigested breakfast at night',
    [
      rx('Tab.', 'Perinorm 10 (Metoclopramide — Short <= 4-12 wks max / Lowest effective)', 'METOCLOPRAMIDE HYDROCHLORIDE', '10mg', '1-1-1 (30 mins before tiny meals)', 'Watch closely for acute dystonia / tardive dyskinesia tremors — STOP IMMEDIATELY if involuntary jaw/tongue twitching!', '14 days', 'Hold Semaglutide/Liraglutide/Anticholinergics if exacerbating gastric stasis; optimize blood sugar < 180 mg/dL (acute hyperglycemia itself paralyzes stomach!)'),
    ],
    '6 tiny low-fat soft meals daily (soups, khichdi, shakes — fat & raw rough fiber delay emptying most!). Walk calmly 15-20 mins post meal rather than lying down.',
    'Upper GI Endoscopy (FIRST rule out mechanical Gastric Outlet Pyloric Obstruction!), 4-Hour Solid-Phase Gastric Emptying Scintigraphy, HbA1c, TSH, ANA'),

  proto('ind-int-chronic-er-retention', 'Acute Urinary Retention Post-Catheterization Void Trial (TWOC Alpha-Blocker)', 'INDIA_COMMON', 'Nephrology & Urology', 'R33.9', 'AUA / EAU Acute Urinary Retention Guideline',
    'Immediate sterile Foley decompression + start Tamsulosin 0.4mg for 48-72 hours BEFORE Trial Without Catheter (doubles spontaneous voiding success!)',
    'Elderly male with painful lower abdominal bladder fullness relieved by Foley catheterization after cold/antihistamine/BPH onset',
    [
      rx('Cap.', 'Urimax 0.4', 'TAMSULOSIN HYDROCHLORIDE', '0.4mg', '0-0-1', 'After dinner (Start immediately for >= 48-72h PRIOR to removing Foley catheter!)', '30 days', 'Stop culprit cold decongestants (Sinarest/Phenylephrine), tricyclics (Tryptomer), & anticholinergics!'),
    ],
    'Treat severe constipation straining cleanly (fecal impaction mechanically compresses bladder neck!), return Day 3 morning for comfortable catheter removal & post-void bladder ultrasound.',
    'Measured Initial Residual Urine Volume, Serum Creatinine (Rule out Post-Obstructive AKI/Diuresis!), Urinalysis/Culture, USG KUB & Prostate Volume, Defer Serum PSA 2-4 wks post-catheter trauma!'),

  proto('ind-int-interstitial-cystitis', 'Interstitial Cystitis / Bladder Pain Syndrome ("Culture-Negative Chronic Frequency Pain")', 'USA_GUIDELINE', 'Nephrology & Urology', 'N30.10', 'AUA Interstitial Cystitis Guideline',
    'Stop futile repeat antibiotic courses on sterile urine! Trigger-food elimination diet + bedtime Amitriptyline neuromodulation + pelvic floor relaxation.',
    'Chronic suprapubic bladder pressure/pain worsening as bladder fills and temporarily eased by voiding + urgency/frequency, REPEATED NEGATIVE URINE CULTURES',
    [
      rx('Tab.', 'Tryptomer 10 -> 25mg HS (or Atarax 25mg HS if mast-cell allergy features)', 'AMITRIPTYLINE HYDROCHLORIDE', '10mg', '0-0-1 at bedtime', 'Start low 10mg -> titrate gently over wks', '60 days', 'Calms neurogenic C-fiber bladder wall hyperalgesia cleanly without endless useless Ciprofloxacin cycles!'),
    ],
    'Avoid classic bladder chemical irritants strictly x 4 weeks: coffee, strong tea, citrus juices, tomatoes, chillies, artificial sweeteners, carbonated sodas.',
    'Urine Culture (Confirm negative infection cleanly!), Urinalysis Microhematuria Check (Rule out Bladder Carcinoma In Situ in older smokers via Cystoscopy!), Pelvic Exam'),

  proto('ind-int-rectal-prolapse', 'Early Mucosal / Full Rectal Prolapse Conservative Guard & Surgical Planning', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K62.3', 'ASCRS Rectal Prolapse Guideline',
    'Aggressive Lactulose stool softening banning ALL straining + manual lubricated gentle reduction + Elective Colorectal Surgery planning.',
    'Painless reddish concentric mucosal ring/mass protruding after defecation or walking in child (cystic fibrosis/amoeba/straining watch!) or elder multipara',
    [
      rx('Syr.', 'Duphalac / Cremaffin 20ml HS', 'LACTULOSE SOLUTION', '20ml', 'At bedtime daily', 'Eliminate straining cleanly!', '30 days', 'Teach immediate gentle warm-water + lubricated gauze reduction back inside if acutely edematous (sprinkle fine table sugar over irreducible edematous mucosa shrinks swelling cleanly for reduction!).'),
    ],
    'ZERO prolonged toilet straining! Screen parasitic diarrhea / Cystic Fibrosis Sweat Chloride in persistent pediatric rectal prolapse!',
    'Digital Rectal Exam, Stool O&P in children, Sweat Chloride if pediatric chronic diarrhea/respiratory, Colonoscopy pre-op excluding lead-point polyp/tumor'),

  proto('ind-int-simple-cyst-reassure', 'Asymptomatic Simple Cortical Renal / Benign Hepatic Cyst Counseling', 'INDIA_COMMON', 'Nephrology & Urology', 'N28.1', 'ACR / Bosniak I Benign Cyst Guidance',
    'Zero medication, zero antibiotics & zero repeat surgery needed! Clear patient anxiety reassurance when classic thin-walled anechoic Bosniak I cyst found incidentally.',
    'Incidental ultrasound finding of isolated 2-3 cm smooth thin-walled anechoic fluid cyst in kidney or liver with normal labs',
    [
      rx('Tab.', 'Multivitamin Optional Reassurance (ZERO Medication Indicated!)', 'CLINICAL REASSURANCE ONLY', 'None', 'No pills or puncture drainage needed for asymptomatic benign simple cyst!', 'Repeat ultrasound ONLY if symptomatic loin fullness > 6-8 cm later', 'Counseling', 'Never confuse harmless Bosniak I anechoic water cyst with multi-septated Hydatid Echinococcus cyst or PKD!'),
    ],
    'Reassure patient simple cortical cysts occur in > 25-40% adults > 50 yrs safely without impacting kidney or liver function.',
    'Normal Serum Creatinine & LFT, Verify Ultrasound Bosniak Class I criteria (zero septations, zero calcification, zero solid enhancing nodules!)'),

  proto('ind-int-post-cholecystectomy', 'Post-Laparoscopic Cholecystectomy Bile-Acid Diarrhea / Recovery Protocol', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K91.5', 'BSG Post-Cholecystectomy Syndrome Care',
    'Temporary low-fat soft transition diet + morning Cholestyramine resin if post-meal bile-acid watery urgency develops cleanly.',
    'Loose urgent stools shortly after eating fatty meals weeks after gallbladder removal surgery',
    [
      rx('Cap.', 'Pan-40 + Cholestyramine Resin Sachet (ONLY if urgent post-meal bile diarrhea)', 'CHOLESTYRAMINE RESIN / PANTOPRAZOLE', '4g Sachet', '1 Sachet mixed in juice/water BEFORE breakfast (or morning SOS)', 'Space ALL other thyroid/warfarin/heart pills 4 hours AWAY from Cholestyramine!', '14 days trial', 'Binds continuous unbuffered bile salt splash hitting colon after gallbladder removal cleanly!'),
    ],
    'Smaller lower-fat meals initially for 4-6 weeks while biliary sphincter adapts; inspect umbilical port clean healing; report new yellow eyes or fever urgently (retained CBD stone check!).',
    'LFT (Bilirubin & ALP — MUST rule out retained Common Bile Duct stone via USG/MRCP if severe RUQ pain/jaundice recurs!)'),

  proto('ind-int-pruritus-ani', 'Idiopathic / Hygiene Chronic Pruritus Ani ("Perianal Itch Cycle")', 'INDIA_COMMON', 'Dermatology', 'L29.0', 'ASCRS Pruritus Ani Protocol',
    'Gentle water-bidet wash + cotton pat dry + plain Zinc Oxide protective barrier (+ short Hydrocortisone 1% BD x 7d MAX) + dietary culprit stop!',
    'Chronic maddening perianal itching worse at night with thickened raw scratched skin without hemorrhoids/fissures',
    [
      rx('Oint.', 'Zinc Oxide Barrier Cream + Short Cortisone 1% (7d max)', 'ZINC OXIDE + HYDROCORTISONE 1%', '20g', 'Clean gently plain water -> pat dry completely -> apply barrier cream after every stool', 'STRICTLY STOP scented soap, harsh scrubbing & wet chemical wipes!', '14 days', 'Pinworm Albendazole trial / fungal KOH check if asymmetrical ring border!'),
    ],
    'Wash with gentle plain lukewarm water spray after defecation & pat (NEVER wipe harshly with dry tissue or Dettol soap!). Cut excess coffee, beer, tomatoes, citrus, chillies, chocolate x 2 wks.',
    'Exclude Pinworms (scotch-tape), Perianal Candidiasis / Dermatophytosis, Diabetes (HbA1c), & Rare Anal Bowen/Paget biopsy if refractory well-demarcated plaque!'),

  proto('ind-int-hepatopulm-liver', 'Decompensated Cirrhosis Urgent Red-Flag Complications Bundle', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K74.60', 'EASL / AASLD Cirrhosis Decompensation Guard',
    'Immediate screening for variceal bleeding, ascites SBP, hepatorenal AKI, HCC surveillance & transplant listing checklist.',
    'Known compensated cirrhotic patient developing new ankle swelling, mild asterixis, or dyspnea',
    [
      rx('Tab.', 'Carloc 6.25 + Udiliv 300 (Baseline Liver Support)', 'CARVEDILOL + URSODEOXYCHOLIC ACID', '6.25/300mg', 'As per liver specialist baseline', 'Zero alcohol, ZERO NSAIDs, strict low salt < 2g/d', '30 days review', 'NSAIDs precipitate immediate acute kidney failure (HRS) in cirrhosis — use ONLY Paracetamol <= 2g/day max if pain relief needed!'),
    ],
    '6-monthly Ultrasound + Alpha-Fetoprotein HCC surveillance mandatory even if cirrhosis etiology cured! Vaccinate against Hep A, Hep B, Pneumococcal & Influenza.',
    'LFT, PT/INR, CBC, Serum Creatinine/Na+/K+ (MELD-Na Score!), 6-Monthly Liver Ultrasound + AFP, Upper GI Endoscopy'),

  proto('ind-int-lactose-intol', 'Primary Adult Lactase Deficiency / Post-Infectious Lactose Intolerance', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'E73.9', 'NIH / WGO Lactose Malabsorption Care',
    'Switch raw liquid milk directly to fermented Curd/Dahi, Yogurt, Paneer & buttermilk/chaas (live bacterial lactase digests lactose naturally!) + Calcium/D3 protection.',
    'Bloating, abdominal gurgling, cramps & watery diarrhea strictly 1-2 hours after drinking glass of milk or ice cream',
    [
      rx('Tab.', 'Shelcal-500 (Protect Calcium if skipping dairy!)', 'CALCIUM CARBONATE + VITAMIN D3', '500mg', '0-1-0', 'After lunch', '30 days', 'Indian homemade Curd/Dahi & aged Paneer are usually tolerated cleanly because fermentation breaks down lactose!'),
    ],
    '2-week trial eliminating liquid milk cleanly then test small tolerance with meals or Lactase enzyme drops/soya milk.',
    '2-Week Structured Lactose Elimination & Challenge Diary (Differentiate from Celiac Disease tTG-IgA & IBS!)'),

  proto('ind-int-esophageal-spasm', 'Diffuse Esophageal Spasm / Non-Cardiac Spastic Chest Pain', 'USA_GUIDELINE', 'Gastroenterology & Hepatology', 'K22.4', 'ACG Esophageal Motility Guideline',
    'RULE OUT CARDIAC CORONARY ISCHEMIA FIRST (ECG + Troponin!) -> Diltiazem / Peppermint / Low-dose Amitriptyline relaxing smooth muscle spasm!',
    'Intermittent squeezing chest tightness +/- cold-liquid dysphagia mimicking angina relieved intermittently by warm sips or nitrates',
    [
      rx('Tab.', 'Dilzem 30 (or Tryptomer 10 HS AFTER ECG/ACS cleared!)', 'DILTIAZEM HYDROCHLORIDE', '30mg', '1-1-1', 'Before meals', '21 days', 'CRITICAL CARDIAC RULE: ALWAYS obtain 12-Lead ECG & Troponin BEFORE diagnosing esophageal spasm in any adult chest pain!'),
    ],
    'Avoid extreme ice-cold beverages, gulping large bites hastily, and nocturnal caffeine; swallow warm water gently during spasm.',
    'RULE OUT CAD FIRST (ECG, Troponin, Stress Test!), Upper GI Endoscopy (Rule out Eosinophilic Esophagitis / Stricture!), Barium Swallow ("Corkscrew esophagus") & HRM Manometry'),

  proto('ind-int-calcific-rotator', 'Acute Calcific Supraspinatus Tendinitis ("Hyperacute Unbearable Shoulder Pain")', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M75.30', 'AAOS Acute Shoulder Pain Guideline',
    'Intense short NSAID + Ice + urgent Orthopedic ultrasound-guided saline barbotage lavage / subacromial steroid injection!',
    'Sudden excruciating 10/10 atraumatic nocturnal shoulder pain refusing any tiny arm elevation + dense fluffy calcium clump above humeral head on X-ray',
    [
      rx('Tab.', 'Nucoxia 90 / Ketorol-DT (Short 3-5d intensive bridge to Ortho needle lavage!)', 'ETORICOXIB / KETOROLAC', '90mg', '1-0-0 (+ Pan-40 OD)', 'After breakfast', '5 days', 'Orthopedist ultrasound-guided needle lavage (barbotage) washes out calcific toothpaste deposit giving rapid dramatic cure!'),
    ],
    'Short sling comfort for 48 hours while ice-packing; resume pendulum exercises gently once sharp resorptive crystal crisis cools.',
    'Shoulder AP Internal/External Rotation X-Ray (Visualizes dense supraspinatus calcium hydroxyapatite deposit clearly!)'),

  proto('ind-int-renovascular-htn', 'Suspected Renovascular Hypertension (Flash Pulmonary Edema / Young Severe HTN)', 'USA_GUIDELINE', 'Cardiology', 'I15.0', 'ACC/AHA Secondary Hypertension Guideline',
    'Prompt Renal Artery Doppler / CTA evaluation + Caution before starting ACEi/ARB in suspected BILATERAL Renal Artery Stenosis (sudden AKI jump watch!).',
    'Abrupt severe HTN onset <30y (Fibromuscular Dysplasia FMD) OR smoker >55y with refractory HTN + recurrent flash pulmonary edema + abdominal renal bruit',
    [
      rx('Tab.', 'Amlong 5 / Labebet (Initial Safe Bridge While Checking Renal Doppler!)', 'AMLODIPINE BESYLATE', '5mg', '1-0-0', 'Morning after food', '14 days evaluation', 'Obtain Renal Doppler / Creatinine within 2 wks if starting Telmisartan/Enalapril — a >30% rise in Creatinine flags Bilateral RAS -> STOP ACEi/ARB cleanly!'),
    ],
    'Smoking cessation & lipid statin protection mandatory if atherosclerotic renal artery plaque.',
    'Renal Artery Color Doppler Ultrasound, CT/MR Renal Angiography, Serial Serum Creatinine/K+, Plasma Renin/Aldosterone'),

  proto('ind-int-atrial-flutter', 'Typical Atrial Flutter ("Sawtooth F-Waves 150 bpm Regular Tachycardia")', 'USA_GUIDELINE', 'Cardiology', 'I48.92', 'ACC/AHA/HRS Atrial Fibrillation & Flutter Guideline',
    'EXACT SAME CHA2DS2-VASc Anticoagulation Risk as AFib (`Apixaban 5mg BD`) + Rate Control (`Metoprolol/Bisoprolol`) + Cardiology CTI Ablation (>95% curative!).',
    'Rapid fixed regular heart rate ~150 bpm with 2:1 AV block & sawtooth baseline waves on ECG II/III/aVF',
    [
      rx('Tab.', 'Eliquis 5mg BD + Metolar XR 50 OD', 'APIXABAN + METOPROLOL SUCCINATE', '5mg / 50mg', 'Eliquis 1-0-1 + Metolar 1-0-0', 'Check CHA2DS2-VASc >= 2M/3F!', '30 days', 'NEVER treat Atrial Flutter without AFib-equivalent stroke anticoagulation! Catheter CTI ablation cures typical flutter >95%!'),
    ],
    'Refer Cardiology Electrophysiology for high-success Radiofrequency Cavotricuspid Isthmus (CTI) ablation; avoid binge alcohol ("holiday heart").',
    '12-Lead ECG (2:1 Flutter waves unmasked via vagal/adenosine if needed), 2D Echo, TSH, Serum K+/Mg2+/Creatinine'),
];
