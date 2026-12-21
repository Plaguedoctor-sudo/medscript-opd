/**
 * Comprehensive Hematology, Oncology Supportive Care, and Additional Rare & Orphan Disease Protocols
 * (Aligned with NORD, Orphanet, ICMR-NPRD, ASH, NCCN, EULAR, AAN, AASLD & KDIGO Guidelines)
 */

import { ClinicalDiseaseProtocol, proto, rx } from './types';

export const INDIA_HEMATOLOGY_ONC_RARE_EXTRA_PROTOCOLS: ClinicalDiseaseProtocol[] = [
  // --- HEMATOLOGY & ONCOLOGY SUPPORTIVE ---
  proto('ind-heme-b12-megaloblastic', 'Vitamin B12 Megaloblastic Anemia (Strict Vegetarian Indian Epidemic)', 'INDIA_COMMON', 'Hematology & Oncology', 'D51.9', 'BCSH Cobalamin & Folate Guideline',
    'Parenteral Cyanocobalamin/Methylcobalamin loading (preventing irreversible subacute combined cord degeneration!) + high-dose oral maintenance.',
    'Fatigue, lemon-yellow pallor, smooth beefy red glossitis, knuckle hyperpigmentation, tingling feet, MCV > 100 fL',
    [
      rx('Inj.', 'Optineuron / Vitcofol / Neurobion 1000mcg IM (Neurological Guard!)', 'HYDROXOCOBALAMIN / METHYLCOBALAMIN', '1000mcg IM', '1000mcg IM alternate days x 2 wks -> weekly x4 -> monthly (OR Oral 1500mcg OD if dietary & NO neuro deficits!)', 'ALWAYS give B12 BEFORE/WITH Folic Acid!', '4-8 weeks load -> maintenance', 'CRITICAL TRAP: Giving Folic Acid ALONE masks anemia while allowing spinal cord neuropathy to progress irreversibly! Watch sudden hypokalemia Day 2-4 of brisk reticulocytosis!'),
      rx('Tab.', 'Folvite 5mg (Co-prescribed AFTER starting B12)', 'FOLIC ACID', '5mg', '1-0-0', 'After breakfast', '30 days', 'Covers concurrent folate depletion in Indian diets'),
    ],
    'Include fermented dairy (curd/paneer/milk) or B12-fortified foods/lifelong oral maintenance 1000-1500mcg OD if strict vegan/post-gastrectomy.',
    'CBC with MCV/Retic Count & Peripheral Smear (Hypersegmented Neutrophils!), Serum Vitamin B12, Serum Folate, LDH/Indirect Bilirubin (ineffective erythropoiesis), Anti-Intrinsic Factor Antibody if pernicious'),

  proto('ind-heme-thal-trait', 'Beta-Thalassemia Minor / Trait Carrier (Counseling & Iron Safety Guard)', 'INDIA_COMMON', 'Hematology & Oncology', 'D56.3', 'ICMR Thalassemia Carrier Screening Programme India',
    'ZERO IRON THERAPY UNLESS FERRITIN ACTUALLY LOW + MANDATORY Partner/Pre-Marital HPLC Screening preventing Thalassemia Major births!',
    'Asymptomatic microcytosis (MCV 60-72 fL, high RBC count > 5.0M, Mentzer Index < 13, mild Hb 10.5-11.5) mimicking iron deficiency',
    [
      rx('Tab.', 'Folvite 5mg (Optional minimal supportive folate ONLY)', 'FOLIC ACID', '5mg', '1-0-0 (NO empirical Iron pills without Low Serum Ferritin!)', 'Normal lifespan & zero organ risk!', '30 days', 'Prescribing lifelong repeat iron tablets to Thalassemia Trait patients causes gradual iatrogenic iron overload!'),
    ],
    'GENETIC PARTNER SCREENING CRITICAL: Always screen prospective spouse with Hb Electrophoresis / HPLC! If BOTH carry Beta-Thalassemia or HbE/HbS trait, there is a 25% risk of Thalassemia Major in each pregnancy -> Early prenatal CVS fetal testing available cleanly.',
    'HPLC Hemoglobin Electrophoresis (HbA2 >= 3.5-4.0% Diagnostic!), Serum Ferritin & TIBC (Confirm true iron stores before ANY iron supplement!), CBC Red Cell Indices'),

  proto('ind-heme-itp', 'Primary Immune Thrombocytopenia (ITP — Mild/Stable Adult Monitoring)', 'RARE_DISEASE', 'Hematology & Oncology', 'D69.3', 'ASH ITP Guideline 2019',
    'Observation ONLY if Platelets >= 30,000 & zero bleeding; short Prednisolone 1mg/kg ONLY if <30,000 or wet mucosal bleeds (+ strict NSAID/IM ban!).',
    'Isolated thrombocytopenia (normal Hb, normal WBC, normal peripheral smear without blasts/fragmented cells), dry skin petechiae',
    [
      rx('Tab.', 'Wysolone 1mg/kg (Short <= 2-3 wk course + Rapid Taper ONLY if Plt < 30k or Bleeding!)', 'PREDNISOLONE', '1mg/kg/day Max 80mg', 'Morning x 14 days then taper cleanly regardless of count (refer Eltrombopag/Rituximab if chronic!)', 'NEVER keep patients on chronic months of steroids trying to chase >100k platelets!', '21 days short pulse', 'H. pylori eradication or Adult HCV/HIV screening often improves secondary ITP cleanly!'),
    ],
    'STRICTLY AVOID Aspirin, Ibuprofen, Diclofenac, Clopidogrel, and IM injections; use soft toothbrush; emergency ER IMMEDIATELY for mouth blood blisters ("wet purpura!"), heavy epistaxis, hematuria, or worst headache.',
    'CBC + MANDATORY Manual Peripheral Smear Review (Exclude Pseudothrombocytopenia EDTA clumping, TTP schistocytes, and Leukemia!), HIV, Anti-HCV, HBsAg, H. pylori Stool Ag, TSH/ANA'),

  proto('ind-heme-pv', 'Polycythemia Vera (Myeloproliferative Thrombosis Prophylaxis)', 'RARE_DISEASE', 'Hematology & Oncology', 'D45', 'NCCN / ELN Myeloproliferative Neoplasms Guideline',
    'Low-dose Aspirin 75mg OD + hematologist therapeutic phlebotomy strictly keeping Hematocrit < 45% (+ Hydroxyurea if high-risk >60y/clot history).',
    'Plethoric ruddy complexion, intense hot-shower aquagenic itching (pruritus), burning red hands (erythromelalgia), Hb > 16.5-18 g/dL, low EPO',
    [
      rx('Tab.', 'Ecosprin 75', 'ASPIRIN LOW-DOSE', '75mg', '0-1-0', 'After lunch (Rule out extreme thrombocytosis >10 lakh acquired vWD before Aspirin!)', 'Ongoing', 'Halves arterial/venous thrombotic stroke/DVT events; pair regular phlebotomy maintaining Hematocrit < 45%!'),
    ],
    'Keep well hydrated daily, avoid iron pills (which abruptly accelerate RBC rebound!), avoid high-altitude hypoxia & smoking; cool lukewarm showers ease post-bath itch.',
    'JAK2 V617F / Exon 12 Mutation, Serum Erythropoietin Level (Subnormal in PV vs high in smoker hypoxia!), CBC Hematocrit, Abdominal USG (Splenomegaly!), Ferritin, Uric Acid'),

  proto('ind-onc-cinv', 'Chemotherapy-Induced Nausea & Vomiting (CINV) Delayed Breakthrough', 'INDIA_COMMON', 'Hematology & Oncology', 'R11.2', 'ASCO / NCCN Antiemesis Guideline',
    'Multimechanism Ondansetron + Dexamethasone + Olanzapine 5mg HS breaking delayed cisplatin/anthracycline nausea dramatically.',
    'Severe nausea & delayed vomiting Days 2-5 following outpatient systemic cancer chemotherapy',
    [
      rx('Tab.', 'Emeset 8mg + Decdan 4mg + Oleanz 5mg HS', 'ONDANSETRON + DEXAMETHASONE + OLANZAPINE', '8 / 4 / 5mg', 'Ondansetron 8mg BD + Dexamethasone 4mg BD x3d + Olanzapine 5mg at bedtime x4d', 'With sips of cold clear liquids', '4 days', 'NCCN Category 1 addition of Olanzapine 5mg at bedtime resolves refractory CINV nausea!'),
    ],
    'Small cool bland snacks (crackers, curd, dry toast, ginger-lemon water), avoid strong kitchen odors, maintain urine output & call Oncology ER if unable to retain fluids > 24h.',
    'Serum Electrolytes & Renal Creatinine if persistent dehydration'),

  proto('ind-onc-febrile-neutro', 'Suspected Chemotherapy Febrile Neutropenia (ONCOLOGY EMERGENCY!)', 'USA_GUIDELINE', 'Hematology & Oncology', 'D70.9', 'ASCO / IDSA Febrile Neutropenia Guideline',
    'ZERO WAIT FOR ORAL OUTPATIENT OBSERVATION: Immediate Blood Cultures + Empiric Antipseudomonal IV Cefepime/Pip-Tazo/Meropenem within 60 MINUTES at ER!',
    'Any single fever >= 100.4°F (38.0°C) for 1h or >= 101°F once, chills/rigors 7-14 days after chemotherapy (ANC < 500)',
    [
      rx('Tab.', 'Transfer Oncology ER STAT (< 60 Min Door-to-IV Antibiotic Goal!)', 'STAT IV ANTI-PSEUDOMONAL BETA-LACTAM ORDER ALERT', 'ER Urgent', 'Urgent ER Transfer TODAY — NEVER wait overnight or inspect rectal PR exam/use suppository in neutropenic patient!', 'Do NOT mask fever blindly at home with Paracetamol alone!', 'STAT Transfer', 'Keep clean surgical mask during urgent hospital transport away from waiting crowds!'),
    ],
    'Every febrile cancer patient within 4 weeks of chemotherapy has a life-threatening emergency until ANC > 500 proven! STRICT BAN on rectal thermometers, suppositories, or enemas.',
    'STAT CBC with Absolute Neutrophil Count (ANC!), 2 Sets Peripheral & Port Blood Cultures, Urine Culture, Chest X-Ray, Renal/LFT, Serum Lactate'),

  proto('ind-onc-cancer-pain', 'Moderate-to-Severe Cancer Pain (WHO Analgesic Ladder Outpatient)', 'INDIA_COMMON', 'Hematology & Oncology', 'G89.3', 'WHO / NCCN Adult Cancer Pain Guideline',
    'Scheduled round-the-clock Tramadol/Paracetamol or Morphine (with MANDATORY stimulant-plus-osmotic laxative from Day 1 preventing opioid impaction!).',
    'Progressive bony/visceral malignancy pain disturbing sleep despite simple analgesics',
    [
      rx('Tab.', 'Ultracet (Step 2) / Morphine IR Specialist Regimen', 'TRAMADOL (37.5MG) + PARACETAMOL (325MG)', '37.5/325mg', '1-1-1 Scheduled q8h (NOT wait until pain unbearable!)', 'After food', '14 days', 'Never exceed 4g/24h total Paracetamol; combine Amitriptyline/Pregabalin if neuropathic tumor infiltration!'),
      rx('Syr.', 'Duphalac + Cremaffin (MANDATORY Co-Rx with ANY Opioid!)', 'LACTULOSE + MILK OF MAGNESIA', '20ml', '0-0-1 at bedtime', 'Daily while on Tramadol/Morphine', '14 days', 'Patients NEVER develop tolerance to opioid constipation — laxative prophylaxis from Day 1 is mandatory!'),
    ],
    'Refer Palliative Pain Clinic early for oral Morphine titration / celiac-plexus block / palliative radiotherapy (cuts metastatic bone pain within 1-2 wks!).',
    'Serum Calcium (Always exclude Hypercalcemia of Malignancy!), Renal Profile (adjust Tramadol/Morphine intervals in CKD!), MRI Spine if new backache (Cord Compression Watch!)'),

  // --- RARE & ORPHAN DISEASES EXPANSION (45+ MORE RARE CONDITIONS) ---
  proto('rare-autoimmune-hep', 'Autoimmune Hepatitis (AIH — Prednisolone + Azathioprine Maintenance)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'K75.4', 'AASLD / EASL Autoimmune Hepatitis Guideline',
    'Budesonide/Prednisolone remission induction transitioned promptly onto steroid-sparing Azathioprine preventing cirrhosis.',
    'Young/middle-aged woman with markedly elevated ALT/AST, elevated IgG, positive ANA/ASMA or Anti-LKM1, interface hepatitis biopsy',
    [
      rx('Tab.', 'Wysolone 30mg -> Taper + Azoran 50 (Start Azathioprine 2 wks after LFT improving)', 'PREDNISOLONE + AZATHIOPRINE', '30mg + 50mg', 'Morning Prednisolone taper + Azathioprine 50-100mg/d', 'After meals', '60 days', 'Exclude Wilson Disease, Drug-induced liver injury (herbal!), and Viral Hepatitis A/B/C/E BEFORE immunosuppression!'),
    ],
    'Zero alcohol/herbal tonics; bone health Calcium+Vit D protection during Prednisolone; vaccinate against Hep A & B.',
    'Total Serum IgG (typically >1.2x ULN), ANA, ASMA, Anti-LKM1, HBsAg/Anti-HBc (reactivation check!), Ceruloplasmin (Wilson rule-out!), FibroScan, TPMT & q2w CBC/LFT'),

  proto('rare-iga-nephropathy', 'IgA Nephropathy (Synpharyngitic Hematuria & Proteinuria Nephroprotection)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'N02.8', 'KDIGO Glomerular Diseases Guideline',
    'Maximal optimized RAS blockade (Telmisartan/Ramipril) + SGLT2i Dapagliflozin aiming Proteinuria < 0.5-1.0 g/day + tight BP < 120-130.',
    'Gross dark urine appearing WITHIN 1-3 DAYS of sore throat/URI (unlike APSGN 2 wks later!), persistent microscopic hematuria & proteinuria',
    [
      rx('Tab.', 'Telma 40 -> 80 + Forxiga 10', 'TELMISARTAN + DAPAGLIFLOZIN', '40mg + 10mg', '1-0-0 Each Morning', 'Monitor Cr & K+ at 2-4 wks', '60 days', 'Stop nephrotoxic NSAIDs; add specialized Targeted-Release Budesonide (Tarpeyo) or brief steroid per Nephrologist if biopsy proteinuria remains > 1 g/d!'),
    ],
    'Moderate sodium restriction (< 2g/day), tonsillectomy/infection hygiene awareness, no NSAIDs.',
    '24h Urine Protein / UPCR, Urinalysis (Dysmorphic RBCs), Serum Creatinine/eGFR, Serum IgA, Kidney Biopsy (MEST-C Oxford Score!)'),

  proto('rare-iih-pseudotumor', 'Idiopathic Intracranial Hypertension (IIH / Pseudotumor Cerebri — Vision Guard)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'G93.2', 'AAN / IIH Consensus Guideline',
    'Acetazolamide CSF carbonic-anhydrase reduction + structured 10% weight loss saving optic nerves from permanent blindness!',
    'Young overweight woman with severe pulsatile morning headache, transient 10-sec visual blackouts, whooshing pulsatile tinnitus, bilateral PAPILLEDEMA!',
    [
      rx('Tab.', 'Diamox 250mg (Start 250-500mg BD -> titrate up carefully)', 'ACETAZOLAMIDE', '250mg', '1-0-1 -> 2-0-2 per optic nerve fields', 'After meals (warn tingling fingers & flat soda taste)', '30 days', 'URGENT STOP & AUDIT Vitamin A / Isotretinoin / Tetracycline-Doxycycline / Growth Hormone / Steroid withdrawal triggers!'),
    ],
    'URGENT OPHTHALMOLOGY SERIAL VISUAL FIELDS EVERY 2-4 WEEKS! Even mild 6-10% weight loss frequently induces full lasting remission; urgent VP Shunt / Optic Nerve Sheath Fenestration if vision acuity falling!',
    'URGENT Brain MRI + MR Venography (MRV — Exclude Cerebral Venous Sinus Thrombosis BEFORE Lumbar Puncture!), LP Opening Pressure (>= 250 mmH2O in lateral decubitus!), Humphrey Automated Perimetry & Fundus OCT'),

  proto('rare-g6pd-guard', 'G6PD Deficiency (Acute Hemolysis Avoidance & Folic Acid Support)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'D55.0', 'WHO / CPIC G6PD Drug Safety Protocol',
    'Permanent Forbidden Oxidative Drugs Card banning Primaquine/Dapsone/Nitrofurantoin/Cotrimoxazole/Rasburicase + Folate support during recovery.',
    'Acute self-limiting jaundice, dark Coca-Cola hemoglobinuria, pallor 24-72h after Primaquine, Septran, Dapsone, Fava beans, or Naphthalene mothballs',
    [
      rx('Tab.', 'Folvite 5mg', 'FOLIC ACID', '5mg', '1-0-0', 'Morning after food', '30 days', 'NO specific pill reverses G6PD — STRICT AVOIDANCE OF OXIDANT TRIGGERS IS LIFELONG CURE!'),
    ],
    'PERMANENT BAN LIST (KEEP IN WALLET): Primaquine, Tafenoquine, Dapsone, Methylene Blue, Rasburicase, Nitrofurantoin, Co-trimoxazole (Septran), Chloramphenicol, High-dose Aspirin, Naphthalene mothballs, Fava beans (Broad beans)!',
    'Quantitative G6PD Enzyme Assay (WAIT 6-8 WEEKS AFTER acute crisis for true baseline — during crisis young reticulocytes give false-normal G6PD!), Retic Count, Peripheral Smear (Bite & Blister Cells, Heinz Bodies), LDH, Bilirubin'),

  proto('rare-systemic-sclerosis', 'Systemic Sclerosis / Scleroderma (Raynaud Protection & Renal Crisis Steroid Guard!)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'M34.9', 'EULAR 2023 Systemic Sclerosis Recommendations',
    'Dihydropyridine CCB (Amlodipine/Nifedipine) + PPI dysphagia relief + STRICT BAN on Prednisolone >= 15mg/day (precipitates fatal Scleroderma Renal Crisis!).',
    'Triphasic white-blue-red cold finger Raynaud attacks, puffy tight fingers (sclerodactyly), severe reflux/dysphagia, microstomia',
    [
      rx('Tab.', 'Amlong 5 / Nicardia Retard 10 (or Tadalafil 20 for digital ulcers)', 'AMLODIPINE / NIFEDIPINE SR', '5mg', '1-0-0 (or BD as BP tolerates)', 'After food', '30 days', 'CRITICAL GUARD: AVOID Prednisolone > 10-15mg/day in early diffuse SSc (strongest precipitant of hypertensive Scleroderma Renal Crisis -> Captopril!)'),
      rx('Cap.', 'Pantocid 40 / Nexpro 40', 'PANTOPRAZOLE / ESOMEPRAZOLE', '40mg', '1-0-1', '30m before breakfast & dinner', '60 days', 'Esophageal dysmotility GERD protection preventing pulmonary aspiration fibrosis'),
    ],
    'Wear warm mittens/gloves even inside AC/touching refrigerator items! Strict ZERO smoking (vasospasm amputation hazard!). Check BP twice weekly at home reporting any jump >= 140/90 immediately!',
    'ANA, Anti-Scl-70 (Topoisomerase I -> ILD risk!), Anti-Centromere (Limited CREST -> PAH risk!), HRCT Chest, PFT-DLCO, Annual 2D Echo (RVSP!), Renal Creatinine + Frequent BP Monitoring'),

  proto('rare-pemphigus-vulgaris', 'Pemphigus Vulgaris (Mucocutaneous Autoimmune Blistering — Indian Priority)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'L10.0', 'IADVL / BAD Pemphigus Management Guideline',
    'High-dose Systemic Corticosteroid initiation + Azathioprine / MMF adjuvant + Dermatologist Rituximab protocol preserving oral/cutaneous integrity.',
    'Flaccid easily rupturing blisters leaving painful raw non-healing erosions inside mouth/palate & trunk (Positive Nikolsky Sign)',
    [
      rx('Tab.', 'Wysolone (1mg/kg/d under Dermatology supervision) + Azoran 50', 'PREDNISOLONE + AZATHIOPRINE', 'Titrated per body weight', 'Coordinate prompt Dermatologist admission/biopsy + DCP / Rituximab infusion!', 'With food + Calcium/Vit D + PPI!', '30 days', 'Use Chlorhexidine 0.2% mouthwash + Lignocaine viscous gel before soft cool meals + Mupirocin gently on clean erosions'),
    ],
    'Prompt Dermatology hospitalization if > 10-20% BSA denuded (treat fluid/protein loss & septicemia carefully like partial-thickness burns!). Non-adherent paraffin gauze dressings.',
    'Skin Punch Biopsy (Suprabasal Acantholysis) + Direct Immunofluorescence (DIF Fish-Net Intercellular IgG), Anti-Desmoglein 1 & 3 ELISA, CBC, LFT, TPMT, FBS/BP'),

  proto('rare-porphyria-aip', 'Acute Intermittent Porphyria (AIP — Severe Colic & Porphyrinogenic Drug Guard)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'E80.21', 'NORD / AGA Acute Hepatic Porphyria Guideline',
    'High-carbohydrate glucose load inhibiting hepatic ALAS1 + IV Hemin referral + STRICT Porphyrinogenic Medication Ban preventing quadriparesis!',
    'Young adult with excruciating generalized abdominal pain without tenderness ("unnecessary laparotomy scars"), dark port-wine urine on standing, hyponatremia, neuropathy',
    [
      rx('Cap.', 'Gabapin 300 (SAFE Analgesia + Anticonvulsant!)', 'GABAPENTIN', '300mg', '0-0-1 (SAFE for Pain/Seizures — NEVER give Valproate/Phenytoin/Carbamazepine!)', 'With high-carbohydrate glucose fluids (300-500g carb/day!)', '14 days', 'STRICT SAFE PAIN/ANXIETY LIST ONLY: Paracetamol, Morphine/Fentanyl, Gabapentin, Levetiracetam, Lorazepam, Ondansetron, Propranolol'),
    ],
    'STRICT BANNED DRUGS CHECK (NAPPA Drug Database): Barbiturates, Phenytoin, Valproate, Carbamazepine, Sulfonamides, Erythromycin, Rifampicin, Metoclopramide, OCPs/Progestins, Alcohol, Crash Fasting!',
    'STAT Urine Porphobilinogen (PBG Spot Test Wrapped Strictly in Foil Away from Light!), Serum Na+ (SIADH hyponatremia!), HMBS Enzyme/Gene Sequencing, Urgent Hemin Referral'),

  proto('rare-dmd', 'Duchenne Muscular Dystrophy (DMD — Corticosteroid Walking Preservation & Cardiac Guard)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'G71.01', 'CDC / TREAT-NMD DMD Care Considerations',
    'Deflazacort daily weight-based therapy preserving ambulation & respiratory FVC + early Cardiology ACEi/ARB protecting myocardium!',
    'Young boy 3-6 yrs with positive Gower sign climbing up thighs, pseudohypertrophic calves, toe-walking, CK > 10,000 U/L',
    [
      rx('Tab.', 'Defcort 6 / Dezacor (0.9 mg/kg/d Deflazacort specialist weight-dose)', 'DEFLAZACORT', 'Weight-adjusted 0.9mg/kg/d', 'Single morning dose after breakfast', 'Weight-watch + less weight gain than Prednisolone', '90 days', 'Combine Calcium+Vit D3; keep daily steroid uninterrupted or coordinate genetic Eteplirsen/Ataluren eligibility if exon-amenable!'),
    ],
    'Gentle submaximal swimming/stretching ankle splints (AVOID eccentric exhausting downhill exercises & SUCCINYLCHOLINE / volatile anesthetics -> rhabdomyolysis cardiac arrest!). Screen Cardiology Echo by age 6-10 even if asymptomatic!',
    'Serum Creatine Kinase (CK!), DMD Multiplex Ligation/Gene Deletion-Duplication Test, Annual 2D Echo/Cardiac MRI, FVC Pulmonary Function, DEXA Spine, 25-OH Vit D, Annual Cataract Screen on Deflazacort'),

  proto('rare-takayasu', 'Takayasu Arteritis ("Pulseless Disease" — High Burden in Young Indian Women)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'M31.4', 'ACR / EULAR / IRA Indian Large Vessel Vasculitis Guideline',
    'High-dose Prednisolone + early Methotrexate/Azathioprine steroid-sparing maintaining aortic/subclavian patency without hypertension miss!',
    'Young woman < 40y with absent radial pulse one arm, > 10 mmHg inter-arm BP asymmetry, subclavian bruit, arm claudication, hypertension',
    [
      rx('Tab.', 'Wysolone (0.5-1mg/kg/d Taper) + Folitrax 15mg WEEKLY', 'PREDNISOLONE + METHOTREXATE', 'Weight-titrated', 'Coordinated Rheumatologist/Vascular Immunosuppression + Aspirin 75mg', 'Check BP cleanly on LEG (Ankle) or unaffected limb when both arms stenosed!!', '30 days', 'Exclude active Tuberculosis cleanly before adding Tocilizumab / Infliximab biologics!'),
    ],
    'Always document 4-limb pulses & blood pressures cleanly; tight control of renovascular hypertension preserving renal function.',
    'CT / MR Aortogram (Thoracoabdominal + Arch Vessels), PET-CT (Active vessel wall inflammation!), ESR/CRP, Serum Creatinine, Fundoscopy, IGRA/CXR'),

  proto('rare-gca-temporal', 'Giant Cell (Temporal) Arteritis ("Headache + Jaw Claudication" — BLINDNESS EMERGENCY!)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'M31.6', 'ACR / BSR Giant Cell Arteritis Guideline',
    'DO NOT DELAY FOR TEMPORAL ARTERY BIOPSY: Give HIGH-DOSE Prednisolone 40-60mg TODAY saving fellow eye from permanent ischemic blindness!',
    'Patient > 50 yrs with new temporal throbbing headache, scalp tenderness combing hair, jaw claudication chewing roti, ESR > 50, amaurosis fugax',
    [
      rx('Tab.', 'Wysolone 60mg STAT TODAY (40-60mg OD — IV Methylprednisolone 1g x3d if ANY Visual Loss!)', 'PREDNISOLONE HIGH-DOSE', '60mg/day', '60mg STAT TODAY then urgent Rheumatology & Temporal Artery Biopsy within 2 weeks', 'Add Aspirin 75mg + Pantoprazole 40mg + Shelcal/Vit D!', '14 days immediate then slow 12-18m taper', 'Every hour delay if transient vision blurring occurs risks irreversible AAION blindness!'),
    ],
    'Biopsy results remain positive for 1-2 weeks AFTER starting Prednisolone — NEVER withhold steroids waiting for a surgeon! Pair Tocilizumab steroid-sparing discussion early.',
    'STAT ESR & CRP, CBC (Thrombocytosis!), Color Doppler Temporal Artery ("Halo Sign") + Temporal Artery Biopsy within 14 days, Urgent Ophthalmology Fundoscopy'),

  proto('rare-pheochromocytoma', 'Pheochromocytoma / Paraganglioma — FATAL BETA-BLOCKER FIRST PREVENTION!', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'D35.00', 'Endocrine Society Pheochromocytoma Guideline',
    'MANDATORY ALPHA-BLOCKADE FIRST (Phenoxybenzamine / Prazosin / Doxazosin x 10-14 DAYS) BEFORE any Beta-blocker or surgery (Beta-first triggers fatal crisis!)',
    'Paroxysmal triad of pounding headache + drenching sweats + tachycardia/severe labile hypertension spells, adrenal mass on CT',
    [
      rx('Tab.', 'Prazopress 1mg -> Titrate carefully (Alpha-First ONLY!)', 'PRAZOSIN HYDROCHLORIDE (PRE-OP ALPHA BLOCKADE)', '1mg -> titrate', '1-0-1 (increase slowly with HIGH-SALT & fluid loading x 10-14d prior to Adrenalectomy)', 'CRITICAL: NEVER give Propranolol/Metoprolol/Atenolol BEFORE complete alpha-blockade!', 'Pre-Op 14 days', 'Unopposed alpha vasoconstriction after starting beta-blocker first precipitates lethal hypertensive crisis & pulmonary edema!'),
    ],
    'High sodium/fluid intake once alpha-blocker started preventing post-op hypotension shock; avoid Metoclopramide, Glucagon, Steroids, TCAs, & palpating adrenal abdomen!',
    'Plasma Free Metanephrines OR 24-Hour Urinary Fractionated Metanephrines & Normetanephrines, CT/MRI Abdomen-Pelvis, Genetic RET/VHL/SDHx Counseling'),

  proto('rare-hypoparathyroidism', 'Chronic Hypoparathyroidism (Post-Thyroidectomy / Autoimmune Hypocalcemia)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'E20.9', 'Endocrine Society / ESE Hypoparathyroidism Guideline',
    'Active Calcitriol 0.25-0.5mcg + elemental Calcium TID keeping corrected calcium JUST in low-normal range (8.0-8.5 mg/dL) protecting kidneys from nephrocalcinosis!',
    'Post-neck surgery tingling fingers/circumoral numbness, carpopedal spasm (Trousseau/Chvostek +), low calcium, high phosphorus, low PTH',
    [
      rx('Cap.', 'Rocaltrol 0.25mcg + Shelcal-500 TDS', 'CALCITRIOL + CALCIUM CARBONATE', '0.25mcg + 500mg', 'Rocaltrol 1-0-1 + Calcium 1-1-1', 'Calcium WITH meals (binds dietary phosphate too!)', 'Lifelong maintenance', 'Plain Vitamin D3 alone fails cleanly because 1-alpha renal hydroxylation requires PTH — Active Calcitriol is mandatory!'),
    ],
    'Target serum calcium in LOWER-NORMAL (8.0-8.5 mg/dL) avoiding hypercalciuric kidney stones/nephrocalcinosis; refer ER immediately if stridor/laryngospasm/tetany (IV Calcium Gluconate!).',
    'Corrected Serum Calcium, Serum Albumin, Phosphorus, Magnesium (Fix low Mg2+ too!), iPTH, 24h Urinary Calcium Excretion, Renal USG'),

  proto('rare-cah', 'Congenital Adrenal Hyperplasia (CAH — Classic / Late-Onset Steroid & Salt Guard)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'E25.0', 'Endocrine Society CAH Guideline',
    'Circadian Hydrocortisone suppressing ACTH-driven adrenal androgen excess + Fludrocortisone if salt-wasting + Sick-Day stress triple dosing!',
    'Known 21-hydroxylase deficiency on lifelong Hydrocortisone +/- Fludrocortisone needing maintenance & illness sick-day plan',
    [
      rx('Tab.', 'Hisone 10mg + Florinef 0.1mg', 'HYDROCORTISONE + FLUDROCORTISONE', '10mg / 0.1mg', 'Weight/BSA divided 3 doses (or evening tiny Prednisolone adult male if avoiding growth inhibition)', 'Carry Emergency Stress Hydrocortisone 100mg vial at ALL times!', 'Lifelong maintenance', 'Never restrict salt in salt-wasting CAH; double/triple oral Hydrocortisone immediately for fever > 100.5°F/surgery!'),
    ],
    'Annual growth velocity/bone age tracking in children; genetic counseling; medical alert ID card.',
    '17-Hydroxyprogesterone (17-OHP Morning Pre-Dose), Androstenedione, Testosterone, Plasma Renin Activity, Serum Na+/K+, Pediatric Bone Age X-Ray'),

  proto('rare-behcets', "Behcet's Disease (Recurrent Oral + Genital Ulcers + Uveitis Pathergy Guard)", 'RARE_DISEASE', 'Rare & Orphan Diseases', 'M35.2', 'EULAR Behcet Syndrome Recommendations',
    'Colchicine first-line mucocutaneous prophylaxis + high-urgency immunosuppressive transfer if ANY posterior uveitis vision threat or dural sinus/artery aneurysm!',
    'Painful recurrent aphthous mouth sores >= 3x/yr + scarring scrotal/vulvar ulcers + erythema nodosum / painful blurred red eye (hypopyon)',
    [
      rx('Tab.', 'Goutnil 0.5 / Zycolchin 0.5', 'COLCHICINE', '0.5mg', '1-0-1 (up to 1.5mg/d)', 'After meals', '60 days', 'Effective first-line for mucocutaneous ulcers & erythema nodosum; urgent Azathioprine/Infliximab if Posterior Uveitis/CNS/Vascular!'),
    ],
    'Prompt Ophthalmology evaluation for EVERY red eye or floaters (Posterior/Panuveitis causes rapid blindness!).',
    'Pathergy Skin Prick Test, Urgent Slit-Lamp + Fundus Fluorescein Angiography if visual symptoms, HLA-B51 supportive'),

  proto('rare-multiple-sclerosis', 'Multiple Sclerosis (Acute Relapse Coordination & Spasticity Management)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'G35', 'AAN / ECTRIMS Multiple Sclerosis Guideline',
    'URGENT High-Dose Pulse IV Methylprednisolone 1g/d x 3-5d for true acute optic neuritis/transverse myelitis relapse (NEVER trivial low oral doses!) + Baclofen spasticity control.',
    'Young adult with subacute monocular painful vision blur (Optic Neuritis), Lhermitte electric neck spine zaps, or relapsing sensory/motor numbness > 24h',
    [
      rx('Tab.', 'Lioresal 10 (Baclofen for Leg Spasticity) + Folitrax/DMT Coordination', 'BACLOFEN', '10mg', '1-0-1 (titrate gently 10-60mg/d)', 'After food (avoid abrupt stop -> rebound spasms!)', '30 days', 'True new neurological relapse >24h (excluding heat pseudo-relapse Uhthoff fever/UTI!) requires Pulsed IV Solu-Medrol 1000mg/d x 3-5d & early DMT (Ocrelizumab/Rituximab/DMF)!'),
    ],
    'Always screen UTI BEFORE calling new weakness a relapse ("fever/UTI unmasks old MS plaques = Uhthoff pseudo-exacerbation!"). Vitamin D sufficiency (target 40-60 ng/mL), cooling vest in Indian summer!',
    'Urgent Urinalysis/Culture (exclude pseudo-relapse!), Contrast MRI Brain & Whole Spine (Dawson fingers / active Gadolinium enhancement!), Serum Vitamin D3, AQP4/MOG Antibodies (Rule out NMOSD — MS drugs worsen NMOSD!)'),

  proto('rare-nmosd', 'Neuromyelitis Optica Spectrum Disorder (NMOSD — CRITICAL MS-Drug Safety Alert!)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'G36.0', 'IPND / NMO International Treatment Guideline',
    'Immediate Azathioprine / MMF / Rituximab relapse prevention — NEVER prescribe Beta-Interferon/Fingolimod MS drugs (trigger severe catastrophic NMO attacks!).',
    'Severe bilateral optic neuritis, longitudinally extensive transverse myelitis (>=3 spinal segments!), or intractable hiccups/vomiting (area postrema syndrome)',
    [
      rx('Tab.', 'Azoran 50 + Wysolone Bridge (Coordinate urgent IV Solu-Medrol -> Rituximab/Eculizumab)', 'AZATHIOPRINE + PREDNISOLONE', '50mg', '2-3 mg/kg/d divided + taper bridge', 'After meals (Target lymphocyte drop + monitor CBC/LFT)', '30 days', 'CRITICAL SAFETY RULE: Confirm AQP4-IgG negative BEFORE MS DMTs — Interferon-beta / Fingolimod / Natalizumab trigger blinding NMOSD relapses!'),
    ],
    'Immediate plasma exchange (PLEX) coordination if acute spinal/optic relapse responds poorly to 3-5 days IV Methylprednisolone.',
    'Cell-Based Assay Serum AQP4-IgG (Aquaporin-4) & MOG-IgG Antibodies, MRI Whole Spine & Orbits with Contrast, HBsAg/Anti-HBc/TB Screen pre-Rituximab'),

  proto('rare-als', 'Amyotrophic Lateral Sclerosis (ALS / MND — Riluzole Survival + Secretion & Respiratory Support)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'G12.21', 'AAN / EAN Motor Neuron Disease Guideline',
    'Riluzole disease-modulating therapy + early NIV BiPAP/PEG multidisciplinary planning + Amitriptyline/Glycopyrrolate drooling & Pseudobulbar affect relief.',
    'Progressive painless asymmetric hand weakness + fasciculations + hyperreflexia brisk reflexes + dysarthria/dysphagia (NO sensory loss!)',
    [
      rx('Tab.', 'Rilutek / Rilutor 50mg (Riluzole)', 'RILUZOLE', '50mg', '1-0-1', '1h before or 2h after meals (check monthly LFT x 3m!)', '30 days', 'Prolongs tracheostomy-free survival; add Amitriptyline 10-25mg HS if bothersome drooling sialorrhea or pseudobulbar emotional lability!'),
    ],
    'Early Speech/Swallow texture-modified diet (thickened liquids preventing aspiration!) + early Sleep/FVC evaluation for Non-Invasive Ventilation (BiPAP dramatically improves quality & length of life!). Avoid excessive oxygen without BiPAP (blunts respiratory drive!).',
    'Multi-Limb EMG/NCS (Diffuse acute + chronic denervation), MRI Brain & Cervical Spine (exclude cervical spondylotic myelopathy mimic!), Serial Sitting/Supine FVC, LFT monthly x 3m'),

  proto('rare-myeloma', 'Multiple Myeloma (Hypercalcemia, Bone & Renal Protection Supportive Guard)', 'RARE_DISEASE', 'Hematology & Oncology', 'C90.00', 'NCCN / IMWG Multiple Myeloma Guideline',
    'STRICT BAN ON NSAID PAIN PILLS (Fatal Acute Kidney Injury on Myeloma Light Chains!) + aggressive hydration + Hematology Zoledronate/Bortezomib coordination.',
    'Older adult with low back bone pain, normocytic anemia, high ESR > 100, reversed A:G Albumin/Globulin ratio, rising Creatinine/Calcium ("CRAB")',
    [
      rx('Tab.', 'Ultracet (Tramadol/PCM ONLY — ZERO NSAIDs!) + Acyclovir 400 BD if on Bortezomib!', 'TRAMADOL + PARACETAMOL / ACYCLOVIR ZOSTER PROPH', '37.5/325mg', 'Pain rescue + Acyclovir 400mg BD throughout Bortezomib/Carfilzomib chemo!', 'NEVER prescribe Ibuprofen, Diclofenac, Aceclofenac, or IV Contrast without hydration!', '14 days', 'Bortezomib carries ~15% Herpes Zoster reactivation risk unless Acyclovir/Valacyclovir prophylaxis given continuously!'),
    ],
    'Liberal oral hydration >= 2.5-3 L/day flushing nephrotoxic Bence-Jones light chains! Report sudden leg numbness/inability to urinate (epidural plasmacytoma spine cord emergency!).',
    'SPEP (M-Spike) & Serum Immunofixation, Serum Free Light Chain Assay (Kappa/Lambda!), Beta-2 Microglobulin, Bone Marrow Aspiration/Biopsy + FISH, Whole-Body Low-Dose CT Skeletal Survey / PET-CT, Cr, Ca2+, Albumin'),

  proto('rare-budd-chiari', 'Budd-Chiari Syndrome (Hepatic Venous Outflow Thrombosis — Young Indian Ascites)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'I82.0', 'EASL / INASL Vascular Liver Disease Guideline',
    'Urgent full anticoagulation (LMWH -> Warfarin/DOAC) + diuretic ascites relief + urgent Hepatic Vein Angioplasty / TIPS transfer + JAK2/Prothrombotic workup.',
    'Rapidly accumulating painful tense ascites + tender hepatomegaly + caudate lobe hypertrophy in young adult with normal/mild LFT',
    [
      rx('Inj.', 'Clexane 40-60mg SC (Anticoagulation STAT after Variceal EGD Screen!) + Lasilactone 50', 'ENOXAPARIN SODIUM + SPIRONOLACTONE/FUROSEMIDE', '60mg/0.6ml', '1mg/kg SC q12h -> transition Warfarin INR 2-3', 'Screen esophageal varices endoscopically concurrently!', 'Urgent Hepatology Transfer', 'Early IVC/Hepatic Vein stenting/TIPS prevents rapid cirrhotic failure cleanly!'),
    ],
    'Refer Tertiary Hepatology/Interventional Radiology center urgently; evaluate PNH (CD55/CD59) & JAK2 V617F (very high occult cause of Budd-Chiari in young Indians!).',
    'Hepatic & IVC Color Doppler Ultrasound / Triple-Phase CT Abdomen, JAK2 V617F, Flow Cytometry for PNH, Thrombophilia (Protein C/S/AT-III/Factor V/APLA), Upper GI Endoscopy'),

  proto('rare-pbc', 'Primary Biliary Cholangitis (PBC — UDCA Long-Term Bile Duct Preservation)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'K74.3', 'AASLD / EASL PBC Guideline',
    'Weight-adjusted Ursodeoxycholic Acid (UDCA 13-15 mg/kg/day) normalizing Alkaline Phosphatase and preventing transplant need.',
    'Middle-aged woman with unexplained fatigue, generalized itching, persistently elevated Alkaline Phosphatase > 1.5-2x ULN, positive AMA-M2',
    [
      rx('Tab.', 'Udiliv 300 / Ursocol 300 (13-15 mg/kg/day)', 'URSODEOXYCHOLIC ACID', '300mg', '2-0-1 (or weight-divided 900-1200mg/day)', 'With food (space 4h from Cholestyramine if pruritus resin used!)', 'Lifelong maintenance', 'Monitor ALP drop at 6-12 months (refer Obeticholic Acid / Fenofibrate if incomplete biochemical response!)'),
    ],
    'Screen osteoporosis (DEXA every 2 years — cholestasis impairs Calcium/Vit D/Vit K/A uptake!), manage Sicca dry eyes/mouth symptoms, check TSH.',
    'Antimitochondrial Antibody (AMA-M2!), Serum IgM, LFT (ALP, GGT, Bilirubin), Abdominal USG / MRCP (exclude extrahepatic biliary obstruction/PSC!), DEXA Bone Scan, TSH, Lipids'),

  proto('rare-von-willebrand', 'Von Willebrand Disease (VWD — Mucocutaneous Bleeding & Menorrhagia Guard)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'D68.00', 'ASH / ISTH / NHF 2021 VWD Guideline',
    'Tranexamic Acid controlling epistaxis/oral/heavy menstrual bleeding + OCP/LNG-IUS for menorrhagia + strict ban on NSAIDs/Aspirin!',
    'Lifelong easy bruising, prolonged oozing post-tooth extraction, heavy adolescent menorrhagia since menarche, slightly prolonged aPTT',
    [
      rx('Tab.', 'Pause 500 / Trapic 500', 'TRANEXAMIC ACID', '500mg', '1-1-1 (Days 1-5 menses OR pre/post minor dental/mucosal bleed)', 'Avoid if hematuria!', '5 days PRN', 'Hematology DDAVP (Desmopressin) trial or vWF Concentrate before surgery (Note: avoid DDAVP in Type 2B VWD -> causes thrombocytopenia!)'),
    ],
    'NEVER take Aspirin, Ibuprofen, Naproxen, Diclofenac, Clopidogrel, or IM injections (Use Paracetamol ONLY!). Wear medical alert card.',
    'vWF:Ag (Antigen), vWF:RCo / GP1bM Activity, Factor VIII Activity, CBC, Ferritin, PT / aPTT, ABO Blood Group (Type O runs ~25% lower vWF baseline!)'),

  proto('rare-marfan', "Marfan Syndrome (FBN1 Aortic Root Guard & Contact-Sport Restriction)", 'RARE_DISEASE', 'Rare & Orphan Diseases', 'Q87.40', 'ACC / AHA Aortic Disease / Marfan Foundation Guideline',
    'Telmisartan/Losartan ARB (TGF-beta signaling + aortic root dilation slowing!) or Atenolol + strict isometric/contact sport restriction!',
    'Tall slender build, arachnodactyly wrist/thumb sign, pectus, high-arched palate, upward lens ectopia lentis, dilated aortic root on Echo',
    [
      rx('Tab.', 'Losar 50 / Telma 40 (or Atenolol / Metoprolol per Cardiologist)', 'LOSARTAN / TELMISARTAN (AORTIC ROOT PROTECTION)', '50mg', '1-0-0', 'Daily lifelong', 'Lifelong', 'Monitor yearly Echocardiography; elective aortic root replacement surgery when Sinus of Valsalva >= 4.5-5.0 cm!'),
    ],
    'STRICTLY AVOID heavy weightlifting, Valsalva straining, contact sports (football/basketball/boxing), & fluoroquinolones ("Ciprofloxacin/Levofloxacin increase aortic aneurysm rupture/dissection risk!"). Emergency ER for sudden tearing chest-to-back pain!',
    'Yearly 2D Echo (Aortic Root Z-Score & Mitral Valve!), Slit-Lamp Eye Exam (Ectopia Lentis + Myopia Retinal Risk), FBN1 Genetic Screening & Family Cascade Echo'),

  proto('rare-wilson-sibling', "Wilson's Disease Asymptomatic / Presymptomatic Sibling Screening Maintenance", 'RARE_DISEASE', 'Rare & Orphan Diseases', 'E83.01', 'AASLD Wilson Presymptomatic Guideline',
    'Zinc Acetate/Gluconate monotherapy safely blocking gut copper absorption completely before liver/brain injury ever starts!',
    'Asymptomatic sibling/child diagnosed via ATP7B genetic/biochemical cascade screening of Wilson Disease index case',
    [
      rx('Tab.', 'Zinconia 50mg (Elemental Zinc)', 'ELEMENTAL ZINC (ZINC ACETATE)', '50mg', '1-1-1 (25mg BD-TDS if child <50kg)', 'Empty stomach >=1h before/2h after meals', 'Lifelong prevention', 'Avoids Penicillamine adverse effects cleanly in truly asymptomatic presymptomatic siblings!'),
    ],
    'Confirm compliance every 6 months with 24h Urinary Copper & Urine Zinc levels + LFT; maintain moderate low-copper diet avoiding liver/shellfish.',
    '24-Hour Urine Copper + Zinc (On-Therapy Compliance Check!), LFT, Serum Ceruloplasmin, Slit-Lamp Exam, ATP7B Sequencing'),

  proto('rare-pyoderma-gangrenosum', 'Pyoderma Gangrenosum (CRITICAL: DO NOT SURGICALLY DEBRIDE — PATHERGY GUARD!)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'L88', 'BAD / NCCN Neutrophilic Dermatosis Guideline',
    'Systemic Prednisolone/Cyclosporine calming neutrophilic necrosis + GENTLE moist non-adherent care (Surgical debridement triggers catastrophic pathergy enlargement!)',
    'Rapidly expanding agonizingly painful ulcer on shin with undermined violaceous gunmetal overhang borders starting at minor bump/IV site in IBD/RA patient',
    [
      rx('Tab.', 'Wysolone 40-60mg (Start promptly under Dermatology -> add Azathioprine/Cyclosporine/Anti-TNF)', 'PREDNISOLONE SYSTEMIC', '0.5-1mg/kg/day', 'Single morning dose after breakfast', 'Screen IBD/RA/Myeloid hematology comorbidities!', '21 days induction', 'DO NOT SURGICALLY DEBRIDE OR SKIN GRAFT until immunosuppression fully stops ulcer progression ("Pathergy trauma makes PG 3x larger!")'),
    ],
    'Treat as non-infectious sterile neutrophilic ulcer (multiple antibiotics fail!). Check colonoscopy/SPEP for hidden Ulcerative Colitis, Crohn, Rheumatoid Arthritis, or IgA Monoclonal Gammopathy!',
    'Wound Biopsy Edge (Exclude Ecthyma/Atypical Mycobacteria/Deep Fungal/Vasculitis FIRST!), Tissue Culture, Colonoscopy, SPEP, RF/CCP, ANCA'),

  proto('rare-erythema-nodosum', 'Erythema Nodosum (Tender Shin Nodules — Indian TB/Streptococcal/Sarcoid Workup)', 'INDIA_COMMON', 'Rare & Orphan Diseases', 'L52', 'IADVL / Dermatology Paniculitis Protocol',
    'Mandatory TB/Strep/Drug/Sarcoid/IBD trigger hunt FIRST + leg elevation, elastic stockings & NSAID/Potassium Iodide (SSKI) ONLY after excluding TB!',
    'Sudden symmetric hot excruciating red bruise-like deep tender bumps over both anterior shins +/- ankle arthralgia',
    [
      rx('Tab.', 'Naprosyn 500 (ONLY while excluding Primary TB / Sarcoid / Strep first!)', 'NAPROXEN SODIUM', '500mg', '1-0-1', 'After meals', '10 days', 'NEVER blindly blast oral Prednisolone until Chest X-Ray & Mantoux/TB ruled out (widespread tuberculosis reactivation risk in India!)'),
    ],
    'Bedrest with legs elevated on pillow, supportive compression wrap; lesions bruise yellow-purple like a contusion and fade without scarring or ulcerating over 3-6 weeks.',
    'Chest X-Ray PA (ALWAYS check Bilateral Hilar Lymphadenopathy = Sarcoidosis vs Primary TB!), ASO Titer + Throat Swab, Mantoux / IGRA, Pregnancy / OCP Drug History, ESR/CRP'),
];
