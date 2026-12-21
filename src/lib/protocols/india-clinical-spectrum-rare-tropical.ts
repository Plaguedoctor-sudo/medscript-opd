/**
 * Rare & Orphan Disease Expansion (30+ More Genetic/Metabolic/Autoimmune Disorders) +
 * Regional Indian Endemic Tropical Diseases, Toxicology Emergencies & Hematology Conditions
 */

import { ClinicalDiseaseProtocol, proto, rx } from './types';

export const INDIA_CLINICAL_SPECTRUM_RARE_TROPICAL_PROTOCOLS: ClinicalDiseaseProtocol[] = [
  // --- ADDITIONAL RARE & ORPHAN DISEASES (32 PROTOCOLS) ---
  proto('rare-exp-gaucher', 'Gaucher Disease Type 1 (Splenomegaly & Bone Crisis Guard)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'E75.22', 'ICMR-NPRD / NORD Gaucher Consensus',
    'Supportive Bone-Calcium protection & trauma prevention + Tertiary Metabolic Center Referral for Enzyme Replacement (Imiglucerase/Velaglucerase) or Eliglustat!',
    'Massive unexplained splenomegaly, thrombocytopenia, deep Erlenmeyer-flask bone aches, fatigue, low glucocerebrosidase',
    [
      rx('Tab.', 'Shelcal-500 + Dolo 650 Bone Pain Comfort (AVOID NSAIDs/Aspirin when thrombocytopenic!)', 'CALCIUM + VITAMIN D3 + PARACETAMOL', '500mg', '0-1-0 (Ca) + PCM SOS', 'Coordinate free NPRD Center of Excellence ERT therapy!', '90 days', 'NEVER perform hasty splenectomy without Gaucher enzymatic/genetic rule-out (accelerates devastating bone infarction & lung infiltrates)!'),
    ],
    'STRICTLY AVOID contact/impact sports (massive spleen rupture risk!). Prompt orthopedic evaluation of sudden severe hip/femur pain (Osteonecrosis Avascular Infarct crisis!).',
    'Beta-Glucosidase Leukocyte Enzyme Assay, GBA1 Gene Sequencing, Chitotriosidase/Lyso-Gb1 Biomarker, MRI Femur/Spine, CBC, DEXA'),

  proto('rare-exp-pompe', 'Pompe Disease (Late-Onset Acid Alpha-Glucosidase Myopathy — Diaphragm Guard)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'E74.02', 'AANEM / NORD Pompe Guideline',
    'Sitting & SUPINE spirometry respiratory surveillance + non-invasive nocturnal BiPAP + Enzyme Replacement Therapy (Alglucosidase/Avalglucosidase) coordination!',
    'Progressive limb-girdle pelvic muscle weakness + EARLY diaphragm orthopnea ("short breath lying flat on pillow!") + raised CK',
    [
      rx('Tab.', 'Co-Enzyme & Protein Nutrition Support + Nocturnal BiPAP Pulmonology Referral', 'MULTIDISCIPLINARY RESPIRATORY & ERT COORDINATION', 'Care Plan', 'Check Supine vs Upright FVC (>= 10-15% postural drop indicates Diaphragm weakness needing Sleep BiPAP!)', 'Vaccinate Pneumococcal & Influenza annually!', 'Ongoing Specialist', 'High-protein ~25-30% lean-muscle diet paired with gentle submaximal aerobic exercise avoiding exhaustive fatigue!'),
    ],
    'Immediate pulmonary BiPAP assessment for morning headaches or daytime sleepiness (nocturnal hypercapnia occurs even while still ambulatory!).',
    'Dried Blood Spot (DBS) Acid Alpha-Glucosidase (GAA) Enzyme Test + GAA Sequencing, Sitting & SUPINE FVC Spirometry, Sleep Study Polysomnography, Serum CK'),

  proto('rare-exp-fabry', 'Fabry Disease (X-Linked Burning Acroparesthesia & Early Kidney/Heart Shield)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'E75.21', 'NORD / European Fabry Consensus',
    'Carbamazepine/Gabapentin relieving agonizing burning palm/sole crises + maximal Telmisartan renal proteinuria shield + ERT (Agalsidase) / Migalastat center link!',
    'Boy/man (or heterozygous female!) with childhood burning palm/sole crises triggered by fever/exercise, red belly-button Angiokeratomas, anhidrosis, early CKD/LVH',
    [
      rx('Tab.', 'Tegretol 200 / Gabapin 300 (Acroparesthesia Crises)', 'CARBAMAZEPINE / GABAPENTIN', '200mg', '1-0-1', 'With meals', '30 days', 'Pair Telmisartan/Ramipril strictly if ANY proteinuria >= 30mg/g; prevent heat stroke (patients cannot sweat cleanly!)!'),
    ],
    'Avoid overheating summer sports without mist cooling; check male & female relatives cleanly across X-linked pedigree!',
    'Alpha-Galactosidase A Leukocyte/DBS Enzyme (Males!) + GLA Gene Sequencing (Mandatory in Females since female enzyme can be normal!), Lyso-Gb3, Urine ACR/Cr, 2D Echo (LVH), Cornea Verticillata Slit-Lamp'),

  proto('rare-exp-hereditary-sphero', 'Hereditary Spherocytosis (Folate, Gallstone Watch & Parvovirus Aplastic Guard)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'D58.0', 'BSH Hereditary Spherocytosis Guideline',
    'Daily Folic Acid 5mg lifelong + Bilirubin/Pigment Gallstone USG watch + immediate Parvovirus B19 Aplastic Crisis ("sudden Hb drop + ZERO Retics") emergency blood alert!',
    'Mild lifelong jaundice, splenomegaly, pigmented bilirubin gallstones in youth, microspherocytes + elevated MCHC > 35-36 g/dL on CBC',
    [
      rx('Tab.', 'Folvite 5mg', 'FOLIC ACID', '5mg', '1-0-0', 'Morning daily lifelong', 'Ongoing', 'NEVER give Iron pills blindly unless true concomitant Serum Ferritin deficiency proven!'),
    ],
    'Pre-Splenectomy Vaccination Bundle MANDATORY >= 2 wks before elective splenectomy if severe hemolytic anemia (PCV13/PPSV23 + Meningococcal ACWY/B + Hib!). Fever post-splenectomy requires urgent IV Ceftriaxone!',
    'EMA Binding Flow Cytometry Test (Gold Standard!) / Incubated Osmotic Fragility, CBC (High MCHC, High RDW, High Retics!), Direct Coombs DAT (NEGATIVE — separates from AIHA!), Ultrasound Gallbladder'),

  proto('rare-exp-pnh', 'Paroxysmal Nocturnal Hemoglobinuria (PNH — Thrombosis & Hemolysis Guard)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'D59.5', 'IPIG / ASH PNH Clinical Protocol',
    'Lifelong Folic Acid + Oral Iron (ONLY replacing urinary hemosiderin iron loss!) + urgent Hematology Complement-Inhibitor / Budd-Chiari Thrombosis prophylaxis!',
    'Coombs-negative hemolytic anemia + pancytopenia/marrow failure + dramatic dark early-morning urine OR unusual abdominal portal/hepatic/cerebral vein thrombosis',
    [
      rx('Tab.', 'Folvite 5mg + Orofer-XT (Replace urinary iron hemosiderin loss if Ferritin low)', 'FOLIC ACID + FERROUS ASCORBATE', '5mg / 100mg', '1-0-0', 'Coordinate urgent Hematology for Eculizumab / Ravulizumab / Pegcetacoplan C5/C3 complement blockade!', 'Ongoing', 'STRICTLY anticoagulate immediately if ANY hepatic/mesenteric/cerebral vein thrombosis develops; vaccinate Meningococcal FIRST before complement blockers!'),
    ],
    'Immediate ER evaluation if acute tearing abdominal pain (mesenteric/portal/hepatic Budd-Chiari clot), severe dysphagia/chest pain, or acute AKI!',
    'High-Sensitivity Peripheral Blood Flow Cytometry (FLAER / CD55 & CD59 Deficiency on Granulocytes/Monocytes/RBCs — NOT Ham/Sucrose test!), LDH, Retics, DAT Negative, Ferritin, Venous Doppler if abdominal pain'),

  proto('rare-exp-cystic-fibrosis', 'Cystic Fibrosis (CF — Sweat Chloride, Creon Enzymes & Airway Clearance Care)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'E84.9', 'CFF / IAP Indian Cystic Fibrosis Protocol',
    'With-every-meal Pancreatin (Creon) + 3x/week Azithromycin anti-inflammatory + Salbutamol/Hypertonic 7% Nebulized airway clearance + CFTR modulator screen!',
    'Child/young adult with chronic Pseudomonas productive bronchiectasis, nasal polyps, salty sweat skin taste, steatorrhea, failure to thrive',
    [
      rx('Cap.', 'Creon 10000 / 25000 + Azithral 250/500 (MWF Anti-inflammatory if Pseudomonas chronic!)', 'PANCREATIN ENZYMES + AZITHROMYCIN', 'Weight-Titrated', 'Enzymes IMMEDIATELY BEFORE EVERY fatty meal/milk snack + Mon-Wed-Fri Azithromycin!', 'Check NTM (Non-Tuberculous Mycobacteria) sputum negative BEFORE chronic Azithromycin monotherapy!', 'Ongoing', 'Double daily salt hydration during hot Indian summer ("Pseudo-Bartter hyponatremic hypokalemic alkalosis dehydration shock risk!")!'),
    ],
    'Twice-daily Vest/PEP airway physiotherapy, 120-150% extra high-calorie/high-fat/high-salt diet + ADEK fat-soluble vitamins, annual OGTT CF-Related Diabetes screen from age 10y!',
    'Quantitative Pilocarpine Sweat Chloride (> 60 mmol/L Diagnostic!), CFTR Mutation Panel, Sputum Bacterial + AFB/NTM Culture, Chest CT, Fecal Elastase'),

  proto('rare-exp-a1at', 'Alpha-1 Antitrypsin Deficiency (Young Non-Smoker Emphysema + Cirrhosis)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'E88.01', 'ATS / ERS Alpha-1 Antitrypsin Guideline',
    'Tiova/Foracort bronchodilators + absolute ZERO smoking & secondhand smoke + Hep A/B vaccination + Augmentation therapy evaluation!',
    'Patient < 45y minimal/zero smoking history presenting with panacinar basal lung emphysema + unexplained chronic transaminitis/liver fibrosis',
    [
      rx('Inh.', 'Tiova 18mcg / Foracort 200', 'TIOTROPIUM + ICS/LABA IF ASTHMA OVERLAP', '18mcg', '1 Rotacap Morning daily', 'Zero cigarettes/chulha smoke + zero alcohol!', 'Ongoing', 'Screen ALL 1st-degree family members with Serum AAT level & Pi phenotype!'),
    ],
    'Strict smoking/dust avoidance, annual flu + pneumococcal vaccines, hepatologist liver stiffness check.',
    'Serum Alpha-1 Antitrypsin Level + Protease Inhibitor (PI*ZZ/SZ) Phenotyping/Genotyping, Spirometry/DLCO, HRCT Chest (Basilar Panlobular Emphysema!), LFT & FibroScan'),

  proto('rare-exp-sma', 'Spinal Muscular Atrophy (SMA — Motor Function & Respiratory Clear Guard)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'G12.9', 'ICMR-NPRD / Treat-NMD SMA Care Standard',
    'Physiotherapy CoughAssist airway clearance + spine scoliosis/nutrition support + Urgent Genetic Nodal Center referral for Risdiplam oral / Nusinersen / Zolgensma!',
    'Symmetric proximal flaccid muscle weakness (legs > arms), absent deep tendon reflexes, tongue fasciculations, alert bright cognition, SMN1 exon-7 deletion',
    [
      rx('Syr.', 'Evrysdi (Risdiplam Oral Center Coordination) + Vitamin D3/Calcium', 'RISDIPLAM CENTER COORDINATION + VIT D3', 'Specialty NPRD', 'Enroll immediately at Tertiary Rare Disease Genetic Center for SMN2 splicing modifier access!', 'NEVER neglect early sleep study & assisted cough airway physiotherapy during simple colds!', 'Ongoing Specialist', 'Ensure RSV/Flu/Pneumococcal protection and prompt Chest PT + Antibiotics at earliest chest congestion!'),
    ],
    'Keep gentle ROM splinting preventing joint contractures, monitor swallowing fatigue & curve scoliosis bracing.',
    'SMN1 Exon 7 Deletion + SMN2 Copy Number (MLPA Genetic Test!), Sleep Study Polysomnography, Seated FVC Pulmonary Monitoring, Spine X-Ray'),

  proto('rare-exp-huntington', "Huntington's Disease (Chorea Suppression, Psychiatry & Dysphagia Nutrition)", 'RARE_DISEASE', 'Rare & Orphan Diseases', 'G10', 'AAN / EHDN Huntington Guideline',
    'Risperidone/Olanzapine OR VMAT2 Deutetrabenazine/Tetrabenazine calming disabling chorea + SSRI irritability relief + high-calorie thickened safe diet!',
    'Mid-life adult with family dominant history showing involuntary dance-like chorea, impersistent grip ("milkmaid"), executive irritability, CAG expansion',
    [
      rx('Tab.', 'Sizodon 1mg (or Tetrabenazine Revocon 25mg — Monitor Depression/Suicide Closely!)', 'RISPERIDONE / TETRABENAZINE', '1mg', '0.5-1mg BD (ONLY treat chorea if bothersome/causing falls!)', 'Screen severe depression strictly BEFORE Tetrabenazine!', '30 days', 'High-calorie intake ~3500-4000 kcal/day prevents profound wasting weight loss! Speech/swallow safety reduces aspiration pneumonia (leading cause death)!'),
    ],
    'Offer compassionate confidential predictive/reproductive genetic counseling before family testing; driving safety evaluation.',
    'HTT Gene CAG Trinucleotide Repeat Count (> 36-40 Full Penetrance!), Annual Swallow & Psychiatric Suicide Screen, MRI Brain (Caudate Atrophy)'),

  proto('rare-exp-myotonic-dm1', 'Myotonic Dystrophy Type 1 (DM1 — Cardiac Conduction & Anesthesia Danger!)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'G71.11', 'Myotonic Dystrophy Foundation Consensus',
    'MANDATORY ANNUAL 12-LEAD ECG + HOLTER (Hidden AV Block Pacemaker Save!) + Post-Op Anesthesia Monitoring Card + Modafinil if severe daytime hypersomnia!',
    'Inability to relax tightly gripped handshake ("grip myotonia"), facial hatchet wasting, premature frontal balding, early cataracts, diabetes',
    [
      rx('Tab.', 'Annual ECG-Holter + Modalert 100mg (ONLY if severe daytime hypersomnia & ECG clean!)', 'CARDIAC CONDUCTION SCREENING + MODAFINIL PRN', 'Cardiac First', 'Screen PR > 200ms / QRS > 120ms / Bundle Block EVERY YEAR regardless of zero palpitations!', 'Warn anesthetists: EXTREME sensitivity to Propofol/Opioids/Benzos & Succinylcholine (triggers prolonged spasm + apnea!)', 'Annual Screen', 'Screen HbA1c insulin resistance, cataracts & nighttime central/obstructive sleep apnea cleanly!'),
    ],
    'Carry Cardiac & Anesthesia Alert Card everywhere; evaluate Mexiletine ONLY if crippling painful myotonia AFTER Cardiology clears zero conduction block!',
    'Annual 12-Lead ECG + 24h Holter Monitor + 2D Echo, DMPK CTG Repeat Genetic Test, HbA1c, Slit-Lamp Christmas-Tree Cataract Check, Sleep Study'),

  proto('rare-exp-tsc', 'Tuberous Sclerosis Complex (TSC — Infantile Spasms / Renal AML Surveillance)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'Q85.1', 'International TSC Consensus Guideline 2021',
    'Vigabatrin IMMEDIATELY for Infantile Epileptic Spasms + Everolimus mTOR inhibition for SEGA brain/Renal Angiomyolipoma > 3cm!',
    'Ash-leaf hypomelanotic macules (Wood lamp!), facial nose angiofibromas, Shagreen lower-back patch, seizures, renal cysts/angiolipomas',
    [
      rx('Tab.', 'Levera 500 (or Specialist Vigabatrin / Everolimus mTOR Center Protocol)', 'LEVETIRACETAM / VIGABATRIN / EVEROLIMUS', 'Specialty', 'Immediate Pediatric Neurology referral if infant flexion/salaam spasms (hypsarrhythmia EEG!) -> Vigabatrin is 1st-line cure!', 'Watch Vigabatrin peripheral visual field risk; monitor Renal AML annually >3cm preventing fatal Wunderlich bleed!', 'Ongoing Specialist', 'Screen every newborn/child with Brain MRI, Renal Ultrasound & Cardiac Echo (rhabdomyomas regress naturally!)!'),
    ],
    'Educate parents on urgent acute flank pain emergency (bleeding >4cm Renal Angiomyolipoma -> embolization!).',
    'MRI Brain (Cortical Tubers/SENs/SEGA q1-3y), Renal MRI/USG (Angiomyolipomas!), Echocardiogram, Wood Lamp Skin Exam, TSC1/TSC2 Gene Test'),

  proto('rare-exp-sturge-weber', 'Sturge-Weber Syndrome (Facial Port-Wine Stain -> Glaucoma & Seizure Guard)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'Q85.89', 'NORD / NINDS Sturge-Weber Care Protocol',
    'Early Ophthalmology Tonometry (30-50% develop childhood glaucoma!) + Levetiracetam/Oxcarbazepine seizure control + low-dose Aspirin preventing stroke-like events!',
    'Unilateral congenital port-wine facial nevus involving V1 upper eyelid/forehead + focal seizures + tram-track intracranial calcifications',
    [
      rx('Tab.', 'Ecosprin 75 (Pediatric 3-5mg/kg Aspirin) + Levera Seizure Guard', 'LOW-DOSE ASPIRIN + LEVETIRACETAM', 'Weight-Adjusted', 'Daily low-dose Aspirin stabilizes venous leptomeningeal microvascular sludging preventing stroke-like hemiparesis!', 'Mandatory periodic IOP tonometry starting in infancy (check enlarged cloudy buphthalmos eye cleanly!)!', 'Ongoing Neuro-Eye', 'Pulse-Dye Laser dermatology early improves facial port-wine aesthetics dramatically!'),
    ],
    'Prompt Paracetamol fever control during childhood infections (fever triggers severe prolonged stroke-like seizures in SWS!).',
    'Contrast MRI Brain (Leptomeningeal Angioma!), Frequent IOP Intraocular Pressure Check (Optometry/Ophthal), EEG'),

  proto('rare-exp-goodpasture', 'Goodpasture / Anti-GBM Disease ("Hemoptysis + Rapid Kidney Failure" — EMERGENCY!)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'M31.0', 'KDIGO Anti-GBM Glomerulonephritis Guideline',
    'DO NOT WATCH AS SIMPLE PNEUMONIA: Immediate ICU Transfer for Daily Plasmapheresis + Cyclophosphamide + Pulse IV Methylprednisolone!',
    'Young smoker / adult coughing bloody sputum (Diffuse Alveolar Hemorrhage!) + acute dark oliguric AKI Cr jumping daily + active RBC casts',
    [
      rx('Inj.', 'EMERGENCY NEPHROLOGY / ICU TRANSFER FOR STAT PLASMAPHERESIS + IV CYCLOPHOSPHAMIDE!', 'STAT PLASMAPHERESIS + PULSE STEROID EMERGENCY', 'Emergency ICU', 'Immediate STAT Anti-GBM & ANCA serology + Nephrology Dialysis/PLEX standby TODAY — renal recovery drops steeply if Cr > 5.7/dialysis-dependent!', 'ZERO delay waiting outpatient days!', 'Emergency Transfer', 'Stop smoking & hydrocarbon exposure permanently (triggers alveolar basement membrane antibody exposure!).'),
    ],
    'Critical pulmonary-renal emergency — early plasmapheresis clears circulating anti-alpha3 Type IV collagen antibodies saving lungs and kidneys!',
    'STAT Anti-GBM Antibody, c-ANCA & p-ANCA, Renal Biopsy (Linear IgG Ribbon Fluorescence!), Chest CT (Diffuse Ground Glass DAH), Serial Cr & Hb'),

  proto('rare-exp-alport', 'Alport Syndrome (Hereditary Hematuria, High-Tone Deafness & Lens Protection)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'Q87.81', 'KDIGO / European Alport Syndrome Guideline',
    'Start Telmisartan / Ramipril IMMEDIATELY once microalbuminuria/proteinuria (or high-risk male mutation) delays ESRD dialysis by 15+ years!',
    'Child/young man with persistent microscopic hematuria since childhood, progressive sensorineural high-tone hearing loss, anterior lenticonus, CKD family history',
    [
      rx('Tab.', 'Telma 40 (or Pediatric Ramipril Max Tolerated Dose)', 'TELMISARTAN / RAMIPRIL NEPHROPROTECTION', '40mg', '1-0-0 Early lifelong RAS inhibition even BEFORE BP becomes high!', 'Monitor Serum Creatinine & K+ cleanly after initiation', 'Ongoing lifelong', 'Strictly avoid nephrotoxic NSAIDs & aminoglycoside ear/kidney toxins (Gentamicin/Amikacin)!'),
    ],
    'Annual Pure Tone Audiometry (fit hearing aids early aiding school speech!) + Ophthal slit-lamp; screen maternal/sibling urine cleanly.',
    'Urinalysis + UPCR/uACR every 6m, COL4A5/COL4A3/COL4A4 Genetic Panel, Audiometry, Slit-Lamp Eye Exam, Renal Function'),

  proto('rare-exp-bartter-gitelman', 'Gitelman / Bartter Syndrome ("Hypokalemic Alkalosis Despite Normal/Low BP")', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'E26.81', 'ERKNet / KDIGO Tubulopathy Consensus',
    'Lifelong oral Potassium Chloride + Magnesium Oxide/Chloride supplementation + Liberal Salt Diet + Spironolactone/Amiloride if refractory cramping!',
    'Adolescent/adult with recurrent leg muscle cramps/tetany paralysis, salt craving, fatigue, BP 98/60, Serum K+ 2.4, Mg2+ 1.2, high HCO3-, ZERO diuretic use!',
    [
      rx('Syr.', 'Potklor (Oral KCl Diluted) + Oral Magnesium 400mg BD', 'POTASSIUM CHLORIDE + MAGNESIUM SUPPLEMENT', '40-80 mEq/day divided', 'Divided cleanly with meals + Liberal dietary salt!', 'Fix Magnesium alongside K+ or potassium continues dumping into urine!', 'Lifelong', 'Exclude surreptitious diuretic/laxative/vomiting FIRST via Urine Chloride! Target symptom relief & mild safe K+ >= 3.0 rather than toxic giant swings'),
    ],
    'Keep extra ORS/coconut water handy during Indian summer sweat/diarrhea illnesses.',
    'Serum Electrolytes (K+, Mg2+, Ca2+, Cl-, HCO3-), 24h Urine Calcium/Creatinine Ratio (Gitelman: LOW Urine Calcium < 0.2!), Blood Gas, Plasma Renin/Aldosterone'),

  proto('rare-exp-central-di', 'Central Arginine Vasopressin Deficiency / Diabetes Insipidus (Desmopressin)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'E23.2', 'Endocrine Society AVP Deficiency Consensus',
    'Desmopressin Melt/Nasal titrated CAREFULLY keeping mild breakthrough urine output between doses preventing dangerous Water Intoxication Hyponatremia!',
    'Abrupt extreme polyuria (> 4-8 Liters dilute colorless urine/day), unbearable ice-cold water nocturia every 1-2h post-pituitary surgery/trauma/histiocytosis',
    [
      rx('Tab.', 'Minirin 0.1mg / Nasal Desmopressin (Allow >= 1h aquaresis breakthrough daily!)', 'DESMOPRESSIN ACETATE', '0.1mg', '0.1mg BD-HS (Skip/delay 1 afternoon dose weekly allowing mild polyuria so Serum Na+ never drops dangerously!)', 'NEVER push excess fluids mechanically above thirst when Desmopressin active!', 'Ongoing Endocrinologist', 'Always verify Hypopituitarism Screen (Morning Cortisol & TSH!) — Untreated Adrenal Insufficiency masks DI until Hydrocortisone started!!'),
    ],
    'Always drink strictly to true thirst sensation when on Desmopressin; carry emergency ID card during hospitalization so IV fluids aren\'t dumped blindly!',
    'Paired Morning Serum Osmolality/Na+ vs Urine Osmolality (< 300 mOsm/kg inappropriately dilute!), Pituitary MRI (Absent Bright Spot / Stalk thickening!), Anterior Pituitary Panel'),

  proto('rare-exp-cushings', "Cushing's Syndrome Comorbidity & Steroid-Suppression Audit Protocol", 'RARE_DISEASE', 'Rare & Orphan Diseases', 'E24.9', 'Endocrine Society Cushing Syndrome Guideline',
    'HUNT HIDDEN EXOGENOUS DEXAMETHASONE / SKIN STEROIDS / HERBAL JOINT POWDERS FIRST! Treat hypertension, diabetes, hypokalemia & VTE/PJP risk during Endocrine localization!',
    'Moon facies, buffalo hump, wide purple abdominal striae > 1cm, thin bruisable skin, proximal thigh weakness, sudden Diabetes/HTN',
    [
      rx('Tab.', 'Telma 40 + Metformin + Potassium Check (DO NOT abruptly yank Exogenous Steroid if Iatrogenic!)', 'ENDOGENOUS LOCALIZATION VS SLOW IATROGENIC STEROID TAPER', 'Diagnostic Guard', 'ALWAYS ask about OTC "asthma/joint pain herbal powders" or Clobetasol fairness creams BEFORE ordering Pituitary MRI!', 'If endogenous ACTH-dependent/Adrenal tumor -> refer Endocrine Surgery & cover Spironolactone/Ketoconazole prep cleanly!', 'Specialist Plan', 'Iatrogenic steroid withdrawal must taper PHYSIOLOGICALLY SLOWLY checking 8 AM Cortisol recovery (prevents adrenal crisis)!'),
    ],
    'Strict infection/osteoporosis vigilance & fall protection (proximal gluteal myopathy!).',
    'Medication & Herbal Cream Audit FIRST!, Late-Night Salivary Cortisol x2, 1mg Overnight Dexamethasone Suppression Test (ODST), 24h Urine Free Cortisol, Plasma ACTH (AFTER hypercortisolism confirmed!)'),

  proto('rare-exp-acromegaly', 'Acromegaly Comorbidity & Pituitary Transsphenoidal Surgery Prep', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'E22.0', 'Endocrine Society Acromegaly Guideline',
    'Prompt Neurosurgical pituitary adenoma workup alongside strict Sleep Apnea, Cardiomyopathy/Echo, Diabetes & Colonoscopy screening!',
    'Widening rings/shoe size, coarse jaw/brow prognathism, macroglossia, sweaty palms, carpal tunnel, hypertension/diabetes, bitemporal hemianopsia',
    [
      rx('Tab.', 'Telma 40 / Metformin SR (Screen HTN/DM/Sleep Apnea while arranging Neuro-Endo Transsphenoidal Resection!)', 'MULTISYSTEM COMORBIDITY CONTROL + SURGICAL REFERRAL', 'Specialist Plan', 'Coordinate Octreotide LAR / Lanreotide / Cabergoline pre/post-op with Endocrinology!', 'Screen Obstructive Sleep Apnea & Echocardiogram cleanly pre-anesthesia (difficult large-tongue airway warning!)', 'Ongoing Specialist', 'Perform baseline screening Colonoscopy cleanly (elevated colonic polyp risk)!'),
    ],
    'Warn patient old photos confirm gradual facial shifts cleanly; notify anesthetists regarding large tongue/jaw intubation airway planning!',
    'Serum IGF-1 (Age-Matched!), Oral Glucose Tolerance GH Suppression Test (GH > 0.4-1 ng/mL failure to suppress!), Contrast MRI Pituitary Sella, Visual Perimetry, Echo, Sleep Study, Colonoscopy'),

  proto('rare-exp-hyperparathyroid', 'Primary Hyperparathyroidism ("Stones, Bones, Abdominal Groans & Moans")', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'E21.0', '5th International Workshop Primary Hyperparathyroidism',
    'High >= 3L oral hydration (Prevent dehydration Calcium spikes!) + STOP ALL Thiazide diuretics & Lithium + Parathyroidectomy Surgery vs Cinacalcet!',
    'Incidental persistent Hypercalcemia (> 10.5 mg/dL) with elevated/non-suppressed iPTH, recurrent kidney stones, osteopenia, dyspepsia',
    [
      rx('Tab.', 'Cinacalcet 30mg (ONLY if severe symptomatic hypercalcemia > 11.5 awaiting surgery / unfit for neck exploration)', 'ORAL HYDRATION >= 3L + THIAZIDE BAN +/- CINACALCET', 'Hydration + Stop Thiazides', 'DO NOT restrict dietary calcium severely (worsens hungry PTH bone loss!); maintain normal ~800mg diet + fix low Vitamin D gently!', 'Refer Endocrine Surgeon for Parathyroidectomy if Ca > 1mg/dL above upper limit, Age < 50, DEXA T <= -2.5, Kidney Stones, or eGFR < 60!', 'Surgical Prep', 'STOP Hydrochlorothiazide/Chlorthalidone & Lithium immediately!'),
    ],
    'Maintain 2.5-3 liters fluid daily continuously; immediate ER IV Normal Saline + Calcitonin/Zoledronate if serum calcium >= 13-14 mg/dL drowsiness!',
    'Corrected Serum Calcium + Albumin, Intact PTH, Serum Phosphorus (Low!), 25-OH Vitamin D, Creatinine/eGFR, 24h Urinary Calcium (Exclude FHH!), DEXA (Distal 1/3 Radius!), Neck USG + Tc-Sestamibi Scan'),

  proto('rare-exp-hht', 'Hereditary Hemorrhagic Telangiectasia (HHT / Osler-Weber-Rendu — AVMs Guard)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'I78.0', 'International HHT Clinical Guideline',
    'Nasally humidifying ointments + oral Tranexamic Acid cutting frequent epistaxis bleeds + aggressive Iron repletion + Brain/Lung/Liver AVM screening!',
    'Recurrent spontaneous nosebleeds starting in childhood, pinpoint red mucocutaneous telangiectasias on lips/tongue/fingertips, family bleeding',
    [
      rx('Tab.', 'Pause 500 + Orofer-XT / IV Iron FCM', 'TRANEXAMIC ACID + IRON REPLETION', '500mg', 'Tranexamic 500mg TDS during epistaxis runs (Verify NO Lung AVM / DVT contraindication!) + Oral/IV Iron!', 'Apply nasal saline gel BD protecting fragile mucosal vessels from crust tearing!', '14 days', 'MANDATORY SCREENING FOR ALL HHT PATIENTS: Bubble Echocardiogram (Pulmonary AVM -> fatal stroke/brain abscess if untreated!) & Brain MRI!'),
    ],
    'Require antibiotic prophylaxis before dental procedures & inline IV air-filters if Pulmonary AVM present (paradoxical septic/air brain embolus guard!). Avoid NSAIDs/Aspirin unless vital!',
    'Transthoracic Saline Contrast Bubble Echocardiogram (PAVM Screen!), Brain MRI (Cerebral AVM!), CBC + Ferritin, Endoscopy only if GI melena refractory to iron'),

  proto('rare-exp-psc', 'Primary Sclerosing Cholangitis (PSC — IBD Colonoscopy & Pruritus Surveillance)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'K83.01', 'AASLD / EASL PSC Guideline',
    'Screen EVERY PSC patient via Colonoscopy for silent Ulcerative Colitis + Cholestyramine/UDCA trial + MRCP/CA19-9 Cholangiocarcinoma surveillance!',
    'Young adult male (or Ulcerative Colitis patient) with persistently raised ALP/GGT, fluctuating jaundice, cholestatic itch, beaded bile ducts on MRCP',
    [
      rx('Tab.', 'Cholestyramine / Rifampicin Low-Dose (Pruritus) + UDCA 15mg/kg Monitoring', 'CHOLESTYRAMINE RESIN / URSODEOXYCHOLIC ACID', '4g Sachet', 'Cholestyramine 4g before breakfast (Space ALL meds 4h!) for bile itch — Avoid high toxic >28mg/kg UDCA in PSC!', 'Perform FULL Colonoscopy + Biopsies even if zero diarrhea (70-80% have silent IBD requiring ANNUAL colon cancer surveillance!!)', 'Ongoing Hepatology', 'Febrile RUQ rigors/jaundice flare requires prompt Ciprofloxacin/Augmentin cholangitis antibiotics & ERCP dominant stricture brushing!'),
    ],
    'Prompt Transplant hepatology relationship early; DEXA bone density every 2-3 years; avoid alcohol.',
    'MRCP Biliary Tree ("Strings-of-Beads!"), LFT (ALP/GGT/Bilirubin), MANDATORY Colonoscopy at Diagnosis + Yearly if UC+, Serum IgG4 (Exclude steroid-responsive IgG4-SC!), CA 19-9 + Annual USG/MRI'),

  proto('rare-exp-eds-hypermob', 'Ehlers-Danlos Hypermobility Syndrome (Joint Stabilization PT & POTS Hydration)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'Q79.60', 'EDS Society Clinical Care Guideline',
    'Low-impact closed-chain muscle strengthening physiotherapy ("stability beats extreme flexibility stretching!") + POTS salt/fluid hydration + Exclude Vascular Type!',
    'Extreme joint hypermobility (Beighton >= 5/9), chronic recurrent subluxations, velvety hyperextensible skin, atrophic scarring, orthostatic dizziness',
    [
      rx('Tab.', 'Dolo 650 PRN + Liberal Electrolyte Water (4L/d if co-existing POTS!)', 'PARACETAMOL + PHYSICAL STABILITY REHABILITATION', '650mg', 'Avoid stretching hypermobile joints further! Build isometric muscle splinting strength around shoulders/knees/hips!', 'Always check Cardiovascular Echo Aortic Root + distinguish Classical/Hypermobile vs Vascular vEDS (thin translucent skin + arterial/organ rupture risk!)!', 'PT Program', 'Avoid chronic opioids or excessive bracing causing rapid muscle deconditioning cleanly!'),
    ],
    'Orthopedic supportive arch insoles, ergonomic sleeping pillows, pacing pain-fatigue flare management.',
    'Beighton Hypermobility Score, Baseline 2D Echocardiogram (Aortic Root), Orthostatic Standing HR/BP (POTS Screen!), Vascular EDS Genetic Testing if arterial/bowel history'),

  proto('rare-exp-sarcoid-multi', 'Extrapulmonary / Multi-Organ Sarcoidosis (Cardiac/Eye/Hypercalcemia Screen)', 'RARE_DISEASE', 'Rare & Orphan Diseases', 'D86.8', 'ATS Sarcoidosis Diagnosis & Screening Guideline',
    'Mandatory TB rule-out -> Screen Eye Slit-Lamp + ECG + Serum Calcium in ALL Sarcoidosis + Prednisolone +/- Methotrexate if organ involvement!',
    'Biopsy-proven non-caseating granulomas (TB excluded!) with Lupus Pernio nose plaques, uveitis blurred eye, bell palsy, or hypercalcemia',
    [
      rx('Tab.', 'Wysolone 20-40mg (After Confirming CBNAAT/AFB Negative!) + Folitrax Maintenance if Chronic', 'PREDNISOLONE + METHOTREXATE SPARING', '30mg taper', 'Morning after meal; refer urgent Cardiology MRI/PET if unexplained palpitations/AV block/syncope (Cardiac Sarcoid sudden block!)!', 'Strictly stop OTC Vitamin D / Calcium pills if Hypercalcemia present!', '30 days', 'Every Sarcoidosis patient needs baseline Ophthalmic Slit-Lamp & 12-Lead ECG even if chest-only!'),
    ],
    'Avoid heavy sun exposure/unsupervised Vitamin D bursts triggering hypercalcemia kidney stones.',
    'Confirm Biopsy + Negative AFB/CBNAAT, Mandatory 12-Lead ECG, Ophthalmology Slit-Lamp, Serum Calcium, Alkaline Phosphatase, ACE, Cr'),

  // --- ADDITIONAL INDIAN REGIONAL TROPICAL & TOXICOLOGY PROTOCOLS ---
  proto('ind-trop-clm', 'Cutaneous Larva Migrans ("Creeping Foot Track From Walking Barefoot")', 'INDIA_COMMON', 'Infectious & Tropical Medicine', 'B76.9', 'CDC / IADVL Cutaneous Larva Migrans Guideline',
    'Single-dose oral Ivermectin 12mg (200 mcg/kg) OR Albendazole 400mg OD x 3 days eradicating burrowing dog/cat hookworm larva cleanly!',
    'Fiercely itchy serpiginous raised winding red track advancing 1-2 cm/day on sole of foot, buttocks or hands after barefoot beach/wet soil walk',
    [
      rx('Tab.', 'Ivecop 12 (or Zentel 400mg OD x 3 consecutive days)', 'IVERMECTIN / ALBENDAZOLE', '12mg', '1 Tab Stat OR Albendazole 400mg OD after fatty dinner x 3 days', 'Avoid freezing/cutting track — worm is already ahead of visible red edge!', '1-3 days', 'Relieves creeping itch dramatically within 24-48 hours cleanly'),
    ],
    'Always wear footwear walking over damp shaded coastal sand/stray dog soil areas.',
    'Clinical Serpiginous Migrating Track Inspection (Zero biopsy/lab needed!)'),

  proto('ind-trop-taenia', 'Intestinal Taeniasis ("Tape-Worm Segments Passed in Stool" — Avoid Neurocysticercosis!)', 'INDIA_COMMON', 'Infectious & Tropical Medicine', 'B68.9', 'WHO / IDSA Cestode Protocol',
    'Single-dose Praziquantel 5-10 mg/kg OR Niclosamide — RULE OUT co-existing CNS Neurocysticercosis / Ocular cyst before high-dose Praziquantel!',
    'Patient passing flat motile white ribbon segments (proglottids) in stool/underwear +/- mild abdominal hunger',
    [
      rx('Tab.', 'Distocide / Praziquantel (Single 10mg/kg Adult ~600mg Dose — Check Seizure History FIRST!)', 'PRAZIQUANTEL', '600mg', '10 mg/kg Single Dose (Adult ~600mg Stat)', 'Ensure ZERO history of seizures/headaches/subcutaneous nodules before Praziquantel (triggers dying brain cyst edema!)', 'Single dose', 'Niclosamide 2g chewed once is non-absorbed luminal alternative completely safe if CNS NCC risk!'),
    ],
    'Screen whole family for Taenia solium egg carrier (autoinfection/food-handler fecal-oral egg ingestion causes brain Neurocysticercosis even in strict vegetarians!). Thoroughly cook pork cleanly.',
    'Stool Microscopy (Taenia eggs / Proglottids) — Neuro Exam & Ophthal check prior to cysticidal dosing'),

  proto('ind-trop-trichuriasis', 'Whipworm (Trichuris trichiura) Heavy Infection / Rectal Prolapse Child', 'INDIA_COMMON', 'Infectious & Tropical Medicine', 'B79', 'WHO Soil-Transmitted Helminth Guideline',
    '3-DAY Albendazole/Mebendazole course (Single 1-day Albendazole misses >50% Trichuris whipworms!)',
    'Child from rural hygiene setting passing mucoid bloody tenesmus diarrhea or straining rectal prolapse, barrel-shaped eggs in stool',
    [
      rx('Tab.', 'Zentel 400mg (or 10ml Susp >= 2y)', 'ALBENDAZOLE 3-DAY COURSE', '400mg', '1 Tab AT NIGHT x 3 CONSECUTIVE DAYS', 'After dinner', '3 full days', '3 consecutive daily doses triple Trichuris cure rate cleanly over single dose! Check & treat iron anemia too'),
    ],
    'Clean toilets, handwashing, wash raw vegetables thoroughly.',
    'Stool Microscopy (Barrel-shaped bipolar plug eggs), CBC + Iron'),

  proto('ind-trop-hms', 'Hyperreactive Malarious Splenomegaly (HMS — Tropical Massive Spleen Syndrome)', 'INDIA_COMMON', 'Infectious & Tropical Medicine', 'B54', 'NVBDCP / WHO Tropical Splenomegaly Criteria',
    'Prolonged weekly Chloroquine prophylaxis (6-12 months!) shrinking massive IgM-driven spleen dramatically after excluding Kala-Azar, Cirrhosis & Lymphoma!',
    'Endemic malaria region adult with huge spleen > 10 cm below costal margin, markedly high polyclonal Serum IgM, hypersplenism pancytopenia, NO parasites on smear!',
    [
      rx('Tab.', 'Lariago 250-500mg Weekly (Long-Term Malarial Antigen Suppression)', 'CHLOROQUINE PHOSPHATE WEEKLY', '500mg (300mg Base)', '1 Weekly Maintenance Dose x 6-12 Months', 'Monitor regression of spleen cm & rise in Hb/Platelets cleanly over 3-6m!', '180 days review', 'Exclude Kala-Azar (rK39!), Portal Hypertension Cirrhosis, & Splenic Marginal Zone Lymphoma FIRST before labeling HMS!'),
    ],
    'Strict evening mosquito bednet usage; avoid blunt abdominal sports trauma to giant fragile spleen.',
    'Serial Peripheral Smears, rK39 Kala-Azar Rule-Out, Serum IgM (> 2 SD above mean!), Abdominal USG & Portal Doppler, CBC'),

  proto('ind-tox-corrosive', 'Household Corrosive Acid / Harpic / Drain Alkali Ingestion — EMERGENCY DO-NOT-INDUCE VOMITING!', 'INDIA_COMMON', 'Emergency & Toxicology', 'T54.9', 'WSES / Indian GI Toxicology Caustic Guideline',
    'STRICTLY ZERO VOMITING, ZERO GASTRIC LAVAGE, ZERO ACTIVATED CHARCOAL & ZERO NEUTRALIZING SOLUTIONS! Immediate NPO + IV Fluid + Early Endoscopy 6-24h!',
    'Accidental/suicidal swallow of bathroom toilet acid cleaner (HCl/Harpic) or drain lye causing drooling, oral burns, dysphagia, chest/epigastric agony',
    [
      rx('IVF.', 'IMMEDIATE ER NPO TRANSFER (NO Charcoal / NO Neutralizing Vinegar-Milk / NO Ryles Tube Blindly!)', 'AIRWAY & NPO STABILIZATION + EARLY ENDOSCOPY <24h', 'Emergency ER', 'Keep NPO strictly upright sitting; prepare urgent Fiberoptic Laryngoscopy / GI Endoscopy within 6-24 hours (Grade Zargar 0-IIIb!)', 'Attempting emesis or neutralizing acid-with-alkali generates exothermic heat burning esophagus TWICE!!', 'Emergency ICU', 'Chest/Abdominal Erect X-Ray + CT chest immediately if subcutaneous neck crepitus or severe chest pain (Esophageal Perforation)!'),
    ],
    'Observe carefully for delayed esophageal stricture (2-6 weeks later dysphagia!) even if mouth burns look mild.',
    'STAT Airway Stridor Check, Erect CXR / Contrast CT Neck-Chest-Abdomen (Rule out Perforation!), Upper GI Endoscopy at 6-24h (Zargar Grade 1-3b!), ABG/CBC'),

  proto('ind-tox-celphos', 'Suspected Aluminium Phosphide ("Celphos" Wheat Tablet Poisoning — CRITICAL ICU!)', 'INDIA_COMMON', 'Emergency & Toxicology', 'T60.4', 'PGIMER / AIIMS Phosphide Toxicology Protocol India',
    'NEVER WASH STOMACH WITH PLAIN WATER (Moisture liberates lethal Phosphine PH3 gas!!): Use Coconut Oil/Liquid Paraffin Gastric Aspiration + IV MgSO4 + Early ECMO/VA Transfer!',
    'North Indian rural/grain poisoning with garlic/rotten-fish breath odor, intractable refractory shock, arrhythmias, severe lactic acidosis',
    [
      rx('Inj.', 'EMERGENCY ICU TRANSFER IMMEDIATELY (ZERO Water Lavage — Use Coconut Oil + Potassium Permanganate/Paraffin Gently if <1-2h!)', 'IV MAGNESIUM SULFATE + VASOPRESSORS + HYDRO-CORTISONE ICU RESCUE', 'ICU Urgent', 'Immediate Transfer to Tertiary Toxicology ICU with Invasive Ventilator / IABP-ECMO Capability!', 'DO NOT delay transfer or dump liters of plain water down NG tube (water violently accelerates Phosphine gas release!!)', 'Emergency ICU', 'Early aggressive IV Magnesium Sulfate infusion stabilizes myocardial membrane arrhythmia slightly while awaiting clearance!'),
    ],
    'Time-critical toxicology ICU emergency; ventilate room thoroughly protecting staff from exhaled phosphine fumes.',
    'STAT ABG (Severe High-Anion-Gap Lactic Acidosis!), Serum Electrolytes (Mg2+/K+), Continuous ECG Arrhythmia Monitor, Echocardiogram, LFT/Renal Profile'),

  proto('ind-tox-paracetamol', 'Acute Paracetamol / Acetaminophen Overdose (> 150mg/kg -> Early NAC Cure!)', 'INDIA_COMMON', 'Emergency & Toxicology', 'T39.1', 'WHO / Toxbase / Rumack-Matthew NAC Protocol',
    'If < 1-4h alert ingestion: Activated Charcoal 50g PO; Start Intravenous N-Acetylcysteine (NAC) immediately if >= 150mg/kg ingested or > 4h Rumack line (NEAR 100% LIVER SAVE < 8h!)',
    'Intentional/accidental excess Dolo/Calpol tablet ingestion (>= 7.5-10g in adult) within past 24 hours, mild nausea/RUQ ache',
    [
      rx('Inj.', 'Mucomix / Nacfil IV Infusion (21-Hour Prescott / Two-Bag NAC Protocol)', 'N-ACETYLCYSTEINE INTRAVENOUS', '200mg/ml', 'Bag 1: 150mg/kg IV over 1h (or 200mg/kg over 4h Two-Bag reducing flushing!) -> Bag 2: 100mg/kg over 16h', 'NEVER wait past 8 hours post-ingestion while awaiting Serum Paracetamol level!', 'Emergency Hospital', 'Give NAC immediately if presentation > 8 hours after overdose, staggered multi-hour overdose, or unknown ingestion time!'),
    ],
    'Check Serum ALT, INR, Serum Creatinine, & Psychiatric safety counseling prior to hospital discharge.',
    'STAT 4-Hour Post-Ingestion Serum Acetaminophen Level (Rumack-Matthew Nomogram), LFT (ALT/AST), PT / INR, Venous Lactate & pH, Renal Cr, Glucose'),

  proto('ind-tox-methanol', 'Illicit Liquor ("Hooch") Methanol Toxicity ("Snowstorm Blindness + Severe Acidosis")', 'INDIA_COMMON', 'Emergency & Toxicology', 'T51.1', 'EXTRIP / ICMR Methanol Outbreak Protocol India',
    'IMMEDIATE BLOCKADE WITH FOMEPIZOLE OR IV/ORAL ETHANOL + IV SODIUM BICARBONATE + FOLINIC ACID + STAT HEMODIALYSIS!',
    'Blurred "snowfield" blindness/fixed pupils + tachypnea hyperventilation + vomiting hours after consuming spurious country liquor',
    [
      rx('Inj.', 'URGENT DIALYSIS ICU TRANSFER: Fomepizole / Ethanol Blockade + IV Folinic Acid (Leucovorin) 50mg q6h + NaHCO3!', 'ALCOHOL DEHYDROGENASE BLOCKADE + HEMODIALYSIS', 'ICU Urgent', 'Immediate IV Fomepizole (or clean Ethanol loading preventing toxic Formic Acid buildup!) + URGENT Hemodialysis!', 'Folinic Acid (Leucovorin) accelerates toxic Formic Acid clearance saving optic nerve!', 'Emergency ICU', 'Notify local outbreak public health unit immediately to trace spurious batch!'),
    ],
    'Strict ICU airway, potassium, magnesium, and vision monitoring.',
    'STAT ABG (Severe High Anion Gap Acidosis pH < 7.2!), Serum Osmolal Gap, Lactate, Serum Electrolytes, Urinalysis (Formic acid / Calcium Oxalate Rule-out Ethylene Glycol!), Fundoscopy (Optic Disc Hyperemia)'),

  proto('ind-tox-co-winter', 'Winter Coal Heater / Sigri Carbon Monoxide (CO) Inhalation Poisoning', 'INDIA_COMMON', 'Emergency & Toxicology', 'T58.9', 'CDC / UHMS Carbon Monoxide Guideline',
    'Remove immediately to fresh air + HIGH-FLOW 100% NON-REBREATHER OXYGEN STAT (Standard Pulse Ox reads FALSE 99% NORMAL!!)!',
    'Entire family waking dizzy/headachy/vomiting/confused in closed winter room using charcoal sigri or gas geyser (Normal finger SpO2!)',
    [
      rx('Inj.', '100% High-Flow Non-Rebreather Mask O2 (15 L/min) — Check Carboxyhemoglobin ABG Co-Oximetry!', '100% NORMOBARIC OXYGEN STAT (HYPERBARIC IF LOC/PREGNANT/COHb >25%!)', '15 L/min FiO2 100%', 'Administer continuous 100% FiO2 O2 IMMEDIATELY regardless of normal fingertip SpO2 (SpO2 CANNOT distinguish COHb from OxyHb!!)', 'Refer Hyperbaric O2 Chamber if syncope, neurological deficit, chest pain, or Pregnancy!', 'Emergency ER', 'Educate strict ban on indoor unventilated charcoal/wood sigris & improperly vented bathroom LPG geysers!'),
    ],
    'Screen pregnancy (fetal hemoglobin binds CO tightly — lower threshold for Hyperbaric O2!) & warn 2-4 wk Delayed Neuropsychiatric Sequelae check!',
    'STAT Venous/Arterial Blood Gas WITH CO-OXIMETRY (% Carboxyhemoglobin COHb > 3% non-smoker / > 10% smoker!), Lactate, 12-Lead ECG, Troponin'),

  proto('ind-heme-aiha', 'Warm Autoimmune Hemolytic Anemia (AIHA — Steroids + Folate + Transfusion Alert)', 'RARE_DISEASE', 'Hematology & Oncology', 'D59.1', 'BCSH / International AIHA Consensus',
    'Prompt Prednisolone 1 mg/kg/day (+ Folic Acid 5mg!) inducing remission while urgently flagging Blood Bank DAT+ crossmatch challenges!',
    'Rapidly worsening pallor, lemon jaundice, dark urine, splenomegaly, High Retics, High LDH, Positive Direct Coombs (DAT IgG+) & Spherocytes',
    [
      rx('Tab.', 'Wysolone 1mg/kg/day (Morning) + Folvite 5mg Daily', 'PREDNISOLONE + FOLIC ACID', '60mg/day', 'Start morning high-dose steroid under Hematology (or Rituximab if refractory!) + Folic Acid 5mg daily!', 'Keep RBC transfusions ONLY for life-threatening cardiopulmonary hypoxia ("Least-Incompatible" extended-matched blood safely given slowly under steroids!)', '21 days induction', 'ALWAYS hunt secondary triggers: SLE, CLL Lymphoma, Mycoplasma, Cephalosporin/Methyldopa drug trigger!'),
    ],
    'Avoid cold chills if Cold Agglutinin IgM subtype (keep room warm & warm IV fluids if cold-induced!); monitor steroid sugar & bone protection.',
    'Direct Antiglobulin Test (DAT Poly + IgG/C3d Monospecific!), CBC/Retics/Peripheral Smear (Microspherocytes!), LDH, Indirect Bilirubin, Haptoglobin (Undetectable!), ANA/SPEP/CT Lymphoma Screen'),

  proto('ind-heme-anemia-chronic', 'Anemia of Chronic Disease / Inflammation (Avoid Toxic Blind Iron Excess!)', 'INDIA_COMMON', 'Hematology & Oncology', 'D63.8', 'NEJM / ASH Inflammation Iron Handling Care',
    'Treat underlying Rheumatoid Arthritis, CKD, TB, or IBD inflammation cleanly rather than dumping toxic oral/IV iron into high-Ferritin hepcidin trap!',
    'Mild-moderate normocytic/microcytic anemia Hb 9.5-10.5 in known TB/RA/CKD patient with Low Serum Iron, LOW TIBC, and HIGH Ferritin (> 100-300)',
    [
      rx('Tab.', 'Treat Primary Inflammation First (Iron ONLY if mixed True Iron Deficiency TSAT < 20% + Ferritin < 100!)', 'PRIMARY INFLAMMATION CONTROL', 'Targeted Care', 'Notice LOW TIBC + HIGH Ferritin (>100-200) cleanly separates ACD from pure Iron Deficiency (High TIBC + Low Ferritin < 30)!', 'Blind IV Iron during active infection (TB/sepsis) feeds bacterial siderophores & damages liver!', 'Underlying Care', 'Coordinate Nephrology EPO if advanced CKD stage 3b-5!'),
    ],
    'Evaluate co-existing B12/Folate or occult GI blood loss if MCV drops unusually low.',
    'CBC, Reticulocyte Index, Serum Iron + TIBC + Transferrin Saturation (TSAT%) + Serum Ferritin (Interpret alongside CRP/ESR!)'),

  proto('ind-onc-mucositis', 'Chemotherapy / Head-Neck Radiation Oral Mucositis Soothing Protocol', 'INDIA_COMMON', 'Hematology & Oncology', 'K12.31', 'MASCC / ISOO Oncology Mucositis Guideline',
    'Frequent 2-hourly Bland Baking-Soda + Normal Saline mouth swishes + Benzydamine/Lignocaine gel before meals (avoid harsh alcohol-containing antiseptic washes!)',
    'Painful fiery erythematous ulcers on buccal mucosa/tongue unable to eat spicy/hot meals post-5FU/Methotrexate/Head-Neck Radiation',
    [
      rx('Gel', 'Bland Salt-Baking Soda Rinse (0.5 tsp Salt + 0.5 tsp Soda in 1L Water) + Dologel/Lox 2% Pre-Meal', 'SODIUM BICARBONATE SALINE RINSE + LIGNOCAINE VISCOUS', 'Q2H Rinse', 'Swish bland baking soda saline gently every 2 hours & post-meals; dab topical benzydamine/lignocaine 15m BEFORE lukewarm pureed food!', 'Avoid alcohol mouthwashes (dry & sting!) & check white thrush Candida superinfection -> add Fluconazole!', '14 days', 'Offer cool nutrient smoothies, soft khichdi/curd/custard; immediate Oncology admission if dehydration or fever/ANC < 500!'),
    ],
    'Ultra-soft bristle toothbrush / foam swab cleaning gently; lubricate dry cracked lips cleanly with plain Vaseline.',
    'Visual Oral Cavity Mucositis Grading (WHO Grade 1-4), Screen Oral Candidiasis, CBC (ANC check if febrile!)'),

  proto('ind-onc-hypercalcemia', 'Malignancy Hypercalcemia / Severe Acute Hypercalcemia (> 13 mg/dL Emergency)', 'USA_GUIDELINE', 'Hematology & Oncology', 'E83.52', 'Endocrine Society / ASCO Hypercalcemia Guideline',
    'IMMEDIATE Hospital Admission for Aggressive 0.9% Normal Saline Rehydration FIRST (200-300ml/hr) + IV Zoledronic Acid 4mg + SC Calcitonin!',
    'Known lung/breast/myeloma cancer patient with confusion, constipation, extreme thirst, polyuria & Corrected Calcium >= 13-14 mg/dL',
    [
      rx('IVF.', 'Normal Saline 0.9% Aggressive IV Hydration (STOP Calcium/Vit D/Thiazides!) + Urgent IV Zoledronate Transfer!', 'ISOTONIC SALINE + IV BISPHOSPHONATE EMERGENCY', 'Emergency Hospital', 'Immediate IV 0.9% Normal Saline rehydration correcting volume depletion BEFORE adding Furosemide ONLY if fluid overloaded!', 'IMMEDIATELY STOP all Calcium, Vitamin D, Thiazides, & Lithium!', 'Emergency Transfer', 'Remember Calcium drops slowly over 48-72h on Zoledronate (Calcitonin SC bridges fastest first 24-48h!)'),
    ],
    'Prognostic alert — involve Medical Oncology / Palliative team promptly to review cancer therapy & goals cleanly.',
    'STAT Corrected Calcium + Ionized Calcium, Renal Creatinine/eGFR, Serum Electrolytes (K+/PO4/Mg2+), PTH (Suppressed!) & PTHrP / SPEP, ECG (Short QTc!)'),

  proto('ind-onc-cord-compression', 'Suspected Malignant Spinal Cord Compression ("Cancer + New Back Pain/Weak Legs" — EMERGENCY MRI!)', 'USA_GUIDELINE', 'Hematology & Oncology', 'G95.20', 'NICE / ASCO Metastatic Spinal Cord Compression Emergency',
    'Give STAT Dexamethasone 10-16mg IV/PO TODAY + STRICT FLAT BEDREST + EMERGENCY SAME-DAY WHOLE SPINE MRI (< 24h) saving permanent paralysis!',
    'Known breast/prostate/lung/myeloma cancer patient with progressive localized thoracic backache, band-like chest paresthesia, stumbling gait or bladder hesitancy',
    [
      rx('Tab.', 'Decdan / Dexona 16mg STAT Loading TODAY -> EMERGENCY WHOLE SPINE MRI + RADIATION/SPINE SURGERY!', 'DEXAMETHASONE HIGH-DOSE SPINAL CORD PROTECTION', '10-16mg STAT', 'Administer 10-16mg PO/IV IMMEDIATELY upon suspicion while arranging SAME-DAY Whole-Spine MRI & Oncology Emergency transfer!', 'Patients who arrive unable to walk rarely regain walking — catching cord compression at BACK PAIN stage saves ambulation!!', 'STAT Emergency', 'Maintain neutral log-roll spine care until MRI stability confirmed; avoid spinal manipulation!'),
    ],
    'Direct urgent hotline transfer to Oncology Radiation + Neurosurgery team.',
    'URGENT Same-Day Contrast MRI Whole Spine (Cervical-Thoracic-Lumbar!), Neurological Motor/Sensory Level & Bladder Residual Volume'),

  proto('ind-onc-svco', 'Superior Vena Cava Obstruction (SVCO — Swollen Face/Neck & Chest Veins — Biopsy-First Guard!)', 'USA_GUIDELINE', 'Hematology & Oncology', 'I87.1', 'NCCN Thoracic Oncology SVCO Protocol',
    'Keep upright sitting + CECT Chest/Biopsy diagnosis PRIOR to steroids/radiation (unless airway stridor!) so lymphoma/small-cell pathology is not erased!',
    'Smoker or lymphoma patient with puffy swollen plethora of face/eyelids worse bending forward, distended non-pulsatile neck veins & dilated upper chest venules',
    [
      rx('Tab.', 'Keep Head Upright 45-60° -> URGENT THORACIC ONCOLOGY TRANSFER FOR CECT + STENT / BIOPSY!', 'URGENT CECT + AIRWAY WATCH', 'Urgent Transfer', 'Unless laryngeal stridor/cerebral edema threat -> try obtaining rapid Tissue Biopsy FIRST before blasting Dexamethasone (Lymphoma shrinks overnight erasing biopsy diagnosis!!)', 'Interventional Radiology Endovascular SVC Stent relieves facial swelling within 24 hours!', 'Urgent Oncology', 'Avoid placing IV cannulae or taking blood pressure on congested upper arms (use lower leg if needed!).'),
    ],
    'Keep sitting upright comfortably; monitor respiratory stridor closely.',
    'URGENT Contrast CT Thorax with Venous Phase, Urgent Tissue Core Biopsy (Lung CA vs Lymphoma!), Pulse Oximetry'),
];
