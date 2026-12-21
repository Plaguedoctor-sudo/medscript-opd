/**
 * Comprehensive Specialty Protocols: Neurology, Psychiatry, OB/GYN, Pediatrics,
 * Dermatology, Orthopedics, Surgery & Dental Outpatient Conditions in India
 */

import { ClinicalDiseaseProtocol, proto, rx } from './types';

export const INDIA_CLINICAL_SPECTRUM_SPECIALTIES_PROTOCOLS: ClinicalDiseaseProtocol[] = [
  // --- NEUROLOGY & PSYCHIATRY ---
  proto('ind-spc-nocturnal-enuresis', 'Paediatric Primary Monosymptomatic Nocturnal Enuresis ("Bedwetting > 5-6 yrs")', 'INDIA_COMMON', 'Pediatrics', 'F98.0', 'ICCS / IAP Nocturnal Enuresis Guideline',
    'Enuresis bedwetting moisture alarm (highest long-term cure) + star-reward dry-night chart +/- short Desmopressin spray/melt for camps/sleepovers.',
    'Child >= 6 years wetting bed 3+ nights/wk with normal daytime voiding, normal urinalysis & bowel habits',
    [
      rx('Tab.', 'Minirin Melt 0.1-0.2mg (Short camp/travel or alarm adjunct >=6y)', 'DESMOPRESSIN ACETATE', '0.1-0.2mg', '0-0-1 strictly 1h pre-bedtime', 'ZERO fluids 1h before -> morning after (hyponatremia guard!)', '14 days trial', 'FIRST check & treat hidden Chronic Constipation + Screen UTI/Diabetes/Spina Bifida occulta!'),
    ],
    'NEVER punish, shame, or wake child angrily! Drink generous 80% daily fluids during morning/school then taper liquids 2h pre-bed, double-void right before sleeping.',
    'Urinalysis (Specific Gravity & Glucose/Pus Rule-Out), Lumbosacral Spine Exam (Tuft/dimple check), Bowel Diary'),

  proto('ind-spc-nph', 'Normal Pressure Hydrocephalus (NPH — Reversible Dementia Gait Triad)', 'USA_GUIDELINE', 'Neurology & Psychiatry', 'G91.2', 'AAN Adult Hydrocephalus Practice Guideline',
    'Diagnostic MRI Evans Index + large-volume Lumbar Tap Test prior to Neurosurgery VP Shunt (Drugs do NOT cure NPH!).',
    'Older adult with subacute magnetic "glued-to-floor" wide-based gait instability, urinary urgency incontinence & slowed cognition ("Wet, Wacky, Wobbly")',
    [
      rx('Tab.', 'Medication Hold Audit (Refer Neurosurgery for Tap Test & VP Shunt!)', 'DIAGNOSTIC NEUROSURGERY CSF TAP TEST', '30-50ml LP Test', 'Perform timed 10-meter walk test BEFORE and AFTER 30-50ml Lumbar Puncture CSF tap!', 'Avoid unnecessary Acetazolamide delay', 'Referral Protocol', 'Shunt-responsive NPH is one of few truly REVERSIBLE dementias if recognized early before severe dementia settles!'),
    ],
    'Immediate fall-proofing (walker, nightlights, anti-slip bathroom); avoid sedatives worsening gait.',
    'MRI Brain (Ventriculomegaly disproportionate to sulci, Evans Index > 0.3, Callosal Angle < 90°), Timed Up-and-Go Pre/Post 40ml CSF Tap Test'),

  proto('ind-spc-serotonin-syn', 'Serotonin Syndrome Drug Toxicity Alert (SSRI + Tramadol / Linezolid / Dextromethorphan!)', 'USA_GUIDELINE', 'Neurology & Psychiatry', 'G90.89', 'Hunter Serotonin Toxicity Criteria Protocol',
    'STOP ALL serotonergic agents IMMEDIATELY (Nexito/Sertraline + Ultracet/Tramadol/Lizolid/Cough Syrup) + Lorazepam agitation control + Cyproheptadine!',
    'Agitation, diaphoresis, ocular/ankle inducible clonus, hyperreflexia, tremor, fever hours after adding Tramadol, Linezolid, or Ondansetron onto an SSRI!',
    [
      rx('Tab.', 'Practin 4mg (Cyproheptadine 5-HT2A Antagonist) + Ativan 1mg', 'CYPROHEPTADINE + LORAZEPAM', '4mg', '12mg STAT orally then 4-8mg q6h if mild OR IMMEDIATE ER IV COOLING + BENZOS!', 'STOP Escitalopram/Sertraline/Duloxetine + Tramadol/Linezolid IMMEDIATELY!', 'Emergency Monitor', 'Severe rigidity + hyperthermia > 39-40°C = ICU External Cooling + IV Lorazepam + Intubation (NOT Dantrolene/Bromocriptine!).'),
    ],
    'Medication reconciliation audit crucial in OPD: NEVER combine SSRIs/SNRIs carelessly with Linezolid (Zyvox), Tramadol, Dextromethorphan cough syrups, or Triptans without counseling/monitoring!',
    'Hunter Toxicity Bedside Exam (Spontaneous/Inducible Ankle/Ocular Clonus + Hyperreflexia!), Serum CPK, Creatinine/Electrolytes, ECG'),

  proto('ind-spc-tardive', 'Drug-Induced Tardive Dyskinesia (Antipsychotic / Metoclopramide Lip-Smacking)', 'USA_GUIDELINE', 'Neurology & Psychiatry', 'G24.01', 'APA / AAN Tardive Dyskinesia Guideline',
    'Slowly taper/switch culprit Risperidone/Haloperidol/Perinorm/Levosulpiride to Quetiapine/Clozapine — DO NOT add Trihexyphenidyl Pacitane (WORSENS TD!!)!',
    'Involuntary chewing, lip smacking, tongue fly-catching protrusion, piano-playing fingers months after antipsychotic or gut Levosulpiride/Metoclopramide',
    [
      rx('Tab.', 'Stop Pacitane/Anticholinergic Gradual Taper + Switch to Qutipin/Clozapine', 'PSYCHIATRIC ANTIPSYCHOTIC SWITCH / VMAT2 INHIBITOR', 'Review Psychiatry', 'Avoid sudden antipsychotic cold-turkey (unmasks severe withdrawal dyskinesia!); refer Psychiatry for VMAT2 Inhibitor (Valbenazine)!', 'STOP Trihexyphenidyl/Benztropine gradually — unlike acute dystonia, anticholinergics WORSEN Tardive Dyskinesia!', 'Specialist Plan', 'Audit OTC "gastric combo pills" containing hidden Levosulpiride / Flupenthixol (huge iatrogenic TD epidemic in India!)'),
    ],
    'Document baseline & 6-monthly AIMS score carefully for every patient on dopamine blockers.',
    'Abnormal Involuntary Movement Scale (AIMS) Score, Medication Audit (PPI + Levosulpiride Combos!), Serum Ceruloplasmin if < 40y'),

  proto('ind-spc-delirium', 'Acute Confusional State / Elderly Delirium Precipitant Hunt Protocol', 'INDIA_COMMON', 'Neurology & Psychiatry', 'F05', 'NICE / AGS Delirium Prevention & Search',
    'HUNT CULPRIT FIRST (UTI, Pneumonia, Hyponatremia, Hypoglycemia, Urinary Retention, Constipation, Anticholinergics/Benzos!) BEFORE giving antipsychotics!',
    'Acute waxing-waning over hours-days inattention, fluctuating night agitation/hallucinations ("sundowning") in hospitalized or febrile elder',
    [
      rx('Tab.', 'STOP Deliriogenic Culprits + Non-Pharmacologic Reorientation (Haloperidol 0.5mg LOWEST PRN ONLY if self-harm threat!)', 'MULTIFACTORIAL PRECIPITANT REVERSAL', 'Trigger Fix', 'Treat Infection/Hypoxia/Retention/Electrolytes FIRST; keep calm well-lit room, family presence, glasses & hearing aids IN!', 'AVOID Lorazepam/Alprazolam/Phenergan/Cetzine in elderly delirium (paradoxically worsens confusion unless alcohol withdrawal!)', 'Urgent Workup', 'Post-op elderly delirium dramatically improves once catheter/pain/fecal impaction/oxygenation corrected!'),
    ],
    'Reorient gently with large wall clock, calendar, daytime sunlight blinds open, familiar family caregiver at bedside.',
    'STAT Fingerstick Glucose, Pulse Oximetry, Urinalysis/Culture, CBC, Serum Na+/K+/Ca2+/Cr, Bladder PVR Scan (Silent urinary retention!), ECG, Chest X-Ray'),

  proto('ind-spc-pmdd', 'Premenstrual Dysphoric Disorder (PMDD Severe Luteal Mood Swings)', 'USA_GUIDELINE', 'Neurology & Psychiatry', 'N94.3', 'ACOG PMDD Management Guideline',
    'Escitalopram/Sertraline (effective both continuously OR luteal-phase Days 14-Menses onset!) beating standard depression SSRI lag.',
    'Severe cyclic irritability, tearfulness, hopelessness & bloating predictably starting 7-10 days pre-menses & vanishing completely on cycle Day 2-3',
    [
      rx('Tab.', 'Nexito 10 / Serlift 50', 'ESCITALOPRAM / SERTRALINE', '10mg', '1-0-0 Continuous (OR Luteal-Phase Days 14 -> Day 1 of Flow)', 'After breakfast', '60 days (2 cycles diary confirm)', 'SSRIs uniquely alleviate PMDD mood symptoms within 24-72 hours unlike 4-wk MDD lag! Drospirenone+EE pill alternative if contraception desired'),
    ],
    'Keep 2-cycle prospective daily symptom tracker (DRSP), cut evening salt/caffeine/sugar premenstrually, aerobic exercise, Calcium 1200mg/day eases bloating & mood.',
    '2-Month Daily Prospective Symptom Calendar, TSH & CBC (rule out hypothyroidism/anemia exacerbators)'),

  proto('ind-spc-somatic-disorder', 'Somatic Symptom Disorder / Health Anxiety (Structured Reassurance Schedule)', 'USA_GUIDELINE', 'Neurology & Psychiatry', 'F45.1', 'APA / NICE Somatoform Care Protocol',
    'Scheduled brief proactive follow-up visits (preventing ER shopping!) + Escitalopram/Duloxetine if comorbid anxiety + CBT avoiding repeated futile scans.',
    'Multiple shifting distressing body symptoms > 6m with extensive repeated normal labs, CTs & doctor-shopping causing intense worry',
    [
      rx('Tab.', 'Nexito 10 (If persistent distressing autonomic anxiety / low mood)', 'ESCITALOPRAM', '10mg', '1-0-0', 'After food', '60 days', 'Never tell patient "nothing is wrong, it\'s in your head" — validate genuine distressing physical pain while explaining sensitized mind-body alarm!'),
    ],
    'Book brief calm monthly scheduled OPD review cleanly so patient need not visit ER or repeat unnecessary MRIs/blood panels for new sensations!',
    'Consolidate existing complete workup once (avoid repetitive radiation CTs!), Screen PHQ-9 & GAD-7'),

  proto('ind-spc-shiftwork-sleep', 'Shift-Work Circadian Sleep Disorder (IT / BPO / Night-Duty Workers)', 'INDIA_COMMON', 'Neurology & Psychiatry', 'G47.26', 'AASM Circadian Rhythm Guideline',
    'Dark blackout room + strategic short Melatonin 3mg pre-daytime sleep + blue-light blocking sunglasses driving home from morning shift!',
    'Night-shift software/healthcare worker suffering broken daytime sleep, fatigue, & gut dyspepsia',
    [
      rx('Tab.', 'Meloset 3mg (Circadian anchor ONLY pre-planned main sleep)', 'MELATONIN SUSTAINED/IMMEDIATE', '3mg', '1 Tab 30 mins BEFORE target daytime/night bedtime', 'Completely darkened cool quiet room + phone Silent', '21 days', 'Zero caffeine within 5 hours of shift end; wear wraparound dark sunglasses on sunny morning commute home preventing cortical wake reset!'),
    ],
    'Keep sleep window uniform across consecutive night shifts; strategic short 20-min nap pre-shift; light low-fat dinner early.',
    'Epworth Sleepiness Scale, Screen OSA & Shift Gastritis'),

  // --- OB/GYN & WOMEN'S HEALTH EXTENSIONS ---
  proto('ind-spc-endometritis', 'Postpartum / Post-Abortal Mild-Mod Endometritis Step-Down Transition', 'INDIA_COMMON', 'Obstetrics & Gynecology', 'O86.12', 'ACOG / CDC Postpartum Infection Protocol',
    'Oral broad-spectrum Amoxicillin-Clavulanate + Metronidazole following defervescence after IV Clindamycin-Gentamicin OR mild late presentation.',
    'Low-grade fever, foul-smelling lochia, subinvoluted tender uterus Days 3-14 post-delivery/MTP without peritonitis',
    [
      rx('Tab.', 'Augmentin 625 + Metrogyl 400 (Complete 7d after 24-48h afebrile)', 'AMOXICILLIN + CLAVULANATE + METRONIDAZOLE', '625/400mg', '1-1-1', 'After meals (Breastfeeding Monitor Infant Loose Stools)', '7 days', 'Urgent OB/GYN Ultrasound to rule out Retained Products of Conception (RPOC needing MVA evacuation!)'),
    ],
    'Immediate hospital return if fever > 102°F, severe abdominal pain, heavy clots, or foul shock (Sepsis IV Clinda+Gentamicin!).',
    'Pelvic Ultrasound (Rule out RPOC!), CBC, Blood Culture, Endometrial Swab, Urine Culture'),

  proto('ind-spc-pop-pessary', 'Symptomatic Pelvic Organ Prolapse (Grade I-II Non-Surgical & Pessary Care)', 'INDIA_COMMON', 'Obstetrics & Gynecology', 'N81.4', 'ACOG / IUGA Pelvic Organ Prolapse Guideline',
    'Supervised Kegel pelvic floor muscle training + Vaginal Ring Pessary sizing + Local Vaginal Estriol cream if menopausal mucosa erosions!',
    'Multipara elder feeling "something coming down per vaginum" worsening evening/standing/coughing, pelvic heaviness',
    [
      rx('Cream', 'Evalon Estriol Cream (Menopausal mucosa prep for Pessary / decubitus prevention!)', 'ESTRIOL VAGINAL CREAM', '15g Tube', 'Apply 0.5g vaginally HS x 14d then 2x/wk maintenance', 'Improves thinned tissue integrity cleanly (Avoid if active ER+ breast cancer/undiagnosed PMB!)', '60 days', 'Manage chronic cough (COPD/Asthma!) & chronic constipation straining cleanly!'),
    ],
    'Daily Pelvic Floor Physiotherapy ("lift & hold" 10s x 10 reps TDS!), prevent constipation straining, avoid lifting heavy >5kg water buckets.',
    'POP-Q Grading Exam, Post-Void Bladder Scan (Incomplete Voiding!), Urinalysis, Gynecology Ring Pessary Fitting / Vaginal Hysterectomy + Repair review'),

  proto('ind-spc-lichen-sclerosus', 'Vulvar Lichen Sclerosus ("Porcelain-White Itchy Fused Vulva" — Cancer Guard!)', 'USA_GUIDELINE', 'Obstetrics & Gynecology', 'L90.0', 'BAD / ISSVD / ACOG Vulvar Lichen Sclerosus Guideline',
    'Potent Clobetasol Propionate 0.05% OINTMENT structured 12-week taper (NOT weak hydrocortisone!) preventing painful scarring & ~4-5% SCC transformation!',
    'Postmenopausal severe intractable vulvar itching/dyspareunia, thinned crinkly white cigarette-paper skin narrowing introitus ("figure-of-8")',
    [
      rx('Oint.', 'Tenovate 0.05% OINTMENT (Ointment vehicle better & less stinging than cream!)', 'CLOBETASOL PROPIONATE 0.05% OINTMENT', '15g', 'Nightly x 4 wks -> Alternate nights x 4 wks -> Twice weekly lifelong maintenance!', 'Pea-sized (~0.5 FTU) precisely onto pale plaques cleanly!', '84 days induction', 'Annual Lifelong Gynecology Inspection mandatory — ANY thick persistent nodule/ulcer needs prompt Punch Biopsy excluding Squamous Cell Carcinoma!'),
    ],
    'Wash gently using plain water + bland white petrolatum/Vaseline ONLY (NO scented soaps/dettol/panty-liners!), wear loose white cotton innerwear.',
    'Vulvar Punch Biopsy if atypical, thick hypertrophic, bleeding, or failing 6 weeks of Clobetasol (Rule out dVIN / Vulvar SCC!)'),

  proto('ind-spc-fibroadenoma', 'Benign Breast Fibroadenoma & Cyclical Mastalgia Counseling', 'INDIA_COMMON', 'Obstetrics & Gynecology', 'D24.9', 'NCCN / Triple Assessment Breast Lump Protocol',
    'MANDATORY "Triple Assessment" (Exam + Ultrasound/Mammogram + FNAC/Core Biopsy) BEFORE benign reassurance! Cyclical ache responds to supportive bra + short topical Diclofenac gel.',
    'Young woman < 30y with smooth mobile well-circumscribed painless "breast mouse" lump OR bilateral premenstrual breast fullness ache',
    [
      rx('Gel', 'Volini Gel (Cyclical Mastalgia Pain ONLY) + Supportive Well-Fitted Sports Bra', 'DICLOFENAC GEL TOPICAL', '30g', 'Apply gently over tender quadrant BD-TDS premenstrually', 'Add Primosa (Evening Primrose 500mg) BD ONLY if persistent severe cyclic ache!', '14 days', 'Reassure patient < 30y with Triple-Negative Benign Fibroadenoma < 2-3cm safely undergoes serial 6-monthly USG watch!'),
    ],
    'Prompt surgery review ONLY if lump > 3-4cm, rapid growth (exclude Phyllodes tumor!), patient anxiety, or atypical biopsy.',
    'MANDATORY TRIPLE ASSESSMENT: Clinical Breast Exam + High-Resolution Breast Ultrasound (<35y) or Bilateral Diagnostic Mammogram (>=35-40y) + USG-Guided Core Needle Biopsy / FNAC if indeterminate (BIRADS 4+)!'),

  proto('ind-spc-missed-ocp', 'Combined Oral Contraceptive Missed-Pill Protocol & Counseling (Mala-N / Yasmin)', 'INDIA_COMMON', 'Obstetrics & Gynecology', 'Z30.41', 'WHO SPR / CDC US Selected Practice Recommendations',
    'Exact missed-pill guidance: 1 missed -> take ASAP + continue normal time (NO backup needed!); >= 2 missed -> take most recent ONLY + 7 days Condom Backup!',
    'Woman on daily Mala-N / Overal-L / Yasmin anxious after missing 1 or 2 pills asking pregnancy risk',
    [
      rx('Tab.', 'Continue Active Hormone Pills Daily + 7-Day Condom Backup if >= 2 Missed!', 'CONTRACEPTIVE MISSED-PILL GUIDE', 'Active Tab', '1 Pill Missed (<48h): Take 1 ASAP & continue regular schedule | >= 2 Pills Missed (>=48h): Take latest pill NOW (discard older skipped pills), finish pack & use condoms x 7 DAYS!', 'If >= 2 pills missed in Week 3: SKIP hormone-free placebo week & jump straight into new pack!', 'Cycle Guidance', 'Review contraindications clearly (Migraine with aura, HTN, Smoke >35y, prior DVT = Switch off Estrogen to POP / IUD!)'),
    ],
    'Evaluate Emergency Contraception if >= 2 pills missed in Week 1 AND unprotected intercourse occurred within last 5 days.',
    'Blood Pressure Check every 6 months, Urine Pregnancy Test if withdrawal bleed missed after 2 missed pills'),

  // --- PEDIATRICS & NEONATOLOGY EXTENSIONS ---
  proto('ind-spc-happy-spitter', 'Infantile Regurgitation ("Happy Spitter" Physiological GER — ZERO PPI!)', 'INDIA_COMMON', 'Pediatrics', 'K21.9', 'ESPGHAN / NASPGHAN Infant GERD Guideline',
    'Parental reassurance + smaller frequent burped upright holds 20-30 mins post-feed — STRICTLY AVOID prescribing Pantoprazole/Lansoprazole/Domperidone to healthy growing babies!',
    'Thriving joyful 2-6 month baby spitting up small mouthfuls effortlessly post-feeds with NORMAL steady weight gain & happy smiling demeanor',
    [
      rx('Drops', 'Nutritional Counseling ONLY (NO PPI/Antacid Indicated for Happy Spitter!)', 'FEEDING POSTURE & REASSURANCE ONLY', 'Non-Drug', 'Hold upright 20-30 mins after feed, burp gently midway, avoid overfeeding & tight diapers!', 'Peaks ~4m then vanishes cleanly by 12m as lower esophageal sphincter matures!', 'Growth Chart Check', 'PPIs in benign healthy infants increase pneumonia, gut C. diff & bone fracture risk WITHOUT reducing painless spitting!'),
    ],
    'Keep baby ALWAYS sleeping SUPINE ON FIRM FLAT BACK ("Back to Sleep — SIDS Prevention! Do NOT tilt crib dangerously or lie prone!").',
    'Plot Weight-for-Age & Length on WHO Growth Chart (True GERD ONLY if poor weight gain, bloody spit, arching distress refusal, or apneic choking; RULE OUT Pyloric Stenosis if forceful non-bilious projectile vomiting weeks 2-8!)'),

  proto('ind-spc-cmpa', "Cow's Milk Protein Allergy Infant (CMPA — Bloody Mucoid Infant Stools)", 'INDIA_COMMON', 'Pediatrics', 'K52.29', 'ESPGHAN / IAP Cow Milk Protein Allergy Protocol',
    'Strict Maternal Dairy/Milk/Ghee/Curd Elimination (if breastfed!) OR Extensively Hydrolyzed Formula (eHF) x 2-4 weeks — NEVER just lactose-free dairy or Soy <6m!',
    'Happy 1-5 month baby passing streaks of fresh red blood + mucus in loose stools +/- eczema / colic distress (normal weight gain)',
    [
      rx('Tab.', 'Shelcal-500 1000mg/day to BREASTFEEDING MOTHER (While Eliminating Dairy!)', 'MATERNAL CALCIUM + VIT D3 REPLETION ON DAIRY ELIMINATION', '500mg BD Mom', 'Breastfeeding mom stops ALL milk, curd, paneer, ghee, butter, biscuits/whey x 2-4 wks cleanly!', 'Continue Breastfeeding! Use Extensively Hydrolyzed Formula ONLY if exclusively formula-fed', '28 days', 'Blood flecks normally disappear cleanly within 72h-14 days of complete hidden-casein removal!'),
    ],
    'Most infant allergic proctocolitis resolves completely allowing guarded milk ladder reintroduction around age 12 months!',
    'Stool Microscopy (Exclude bacterial Dysentery / Intussusception / Anal Fissure FIRST!), Plot Infant Growth Weight'),

  proto('ind-spc-breath-holding', 'Paediatric Breath-Holding Spells (Cyanotic / Pallid Syncope + Ferritin Link!)', 'INDIA_COMMON', 'Pediatrics', 'R06.89', 'IAP / AAN Pediatric Breath-Holding Protocol',
    'Calm non-reinforcing parent training + Check CBC & Serum Ferritin -> Iron Syrup 3-6 mg/kg/day halves or cures attacks dramatically!',
    'Toddler 6m-4yrs triggered by frustration/fall starts crying noiselessly -> turns blue/pale -> limp faint (+/- few brief jerks) < 60s recovering swiftly',
    [
      rx('Drops', 'Tonoferon / Elemental Iron 4mg/kg/day (Proven to halve BHS episodes!)', 'ELEMENTAL IRON + FOLIC ACID PAEDIATRIC', '3-5mg/kg/day', 'Daily divided drops even if borderline normal Hb with low-normal Ferritin < 30!', 'Avoid dairy milk within 1h of drops', '90 days', 'Reassure terrifying spell is 100% BENIGN involuntary vagal/expiratory reflex (NEVER causes brain damage, epilepsy, or death -> outgrows by age 5-6 yrs!)'),
    ],
    'During episode: Lay child gently flat sideways on floor (restores brain blood flow instantly!), DO NOT shake, slap, throw water, or reinforce tantrums afterward cleanly.',
    '12-Lead ECG (MANDATORY ONCE in atypical/exercise/pallid syncope to rule out Long QT Syndrome!!), CBC + Serum Ferritin & TIBC'),

  proto('ind-spc-osgood-schlatter', 'Osgood-Schlatter Traction Apophysitis ("Teenage Runner Painful Tibial Bump")', 'INDIA_COMMON', 'Pediatrics', 'M92.52', 'AAP Adolescent Sports Knee Guideline',
    'Relative load reduction (substitute swimming during flare — NO rigid leg casting!), Infrapatellar tendon strap + post-sport ice + hamstring/quad stretch!',
    'Athletic 11-15 yr boy/girl in growth spurt with tender bony swelling strictly over tibial tubercle below kneecap worse jumping/kneeling',
    [
      rx('Tab.', 'Calpol 500 PRN Post-Sport Pain + Infrapatellar Knee Strap', 'PARACETAMOL + PATELLAR TENDON STRAP', '500mg', 'Ice tibial bump 15m post-sports + wear strap beneath patella during sports', 'Gentle quadriceps & hamstring stretches daily!', '30 days', 'Self-limiting benign growth-plate inflammation closing cleanly once tibial apophysis fuses (~16-18 yrs) — avoid local steroid injections into patellar tendon!'),
    ],
    'Safe pain scale rule: moderate activity allowed if pain stays <= 3/10 without limping cleanly next morning.',
    'Clinical Point-Tenderness Exam over Tibial Tubercle (Lateral Knee X-Ray ONLY if trauma, night bone pain, fever, or weight loss -> rule out osteosarcoma/infection!)'),

  proto('ind-spc-umbilical-gran', 'Neonatal Umbilical Granuloma ("Pink Moist Button Post-Cord Fall" — Table Salt Trick!)', 'INDIA_COMMON', 'Pediatrics', 'P83.8', 'IAP Evidence-Based Salt Cautery Neonatal Care',
    'Clean ordinary pinch of Table Salt occlusion 30 mins BD x 3-5 days (safe painless outpatient cure!) OR single clinic Silver Nitrate stick cautery!',
    'Newborn week 2-4 after cord detachment with pea-sized pink moist weeping tissue nodule at navel base',
    [
      rx('Oint.', 'Pure Pinch Clean Table Salt Protocol (Cover clean moist gauze 30 min then rinse off BD x 3-5 days)', 'PINCH CLEAN TABLE SALT HYPERTONIC DESICCATION (OR 75% SILVER NITRATE CLINIC)', 'Pinch Salt BD', 'Clean navel water -> apply Vaseline to surrounding normal skin -> pinch salt over pink nodule -> cover 30m -> wash completely clean!', 'If persistent wet urine/fecal fluid oozing -> STOP & refer Pediatric Surgery for Patent Urachus / Omphalomesenteric Duct!!', '5 days', 'Avoid sloppy OTC antibiotic creams or cow dung/oil — salt desiccates mucosal granuloma painlessly >95%!'),
    ],
    'Keep diaper folded cleanly below umbilical stump ensuring open dry airflow.',
    'Check surrounding abdominal skin erythema/induration (Periumbilical redness/foul pus/fever = Neonatal Omphalitis EMERGENCY IV Antibiotics!)'),

  // --- DERMATOLOGY, ORTHO, SURGERY & DENTAL EXTENSIONS ---
  proto('ind-spc-hidradenitis', 'Hidradenitis Suppurativa Hurley Stage I ("Recurrent Axillary/Groin Scarring Sinuses")', 'USA_GUIDELINE', 'Dermatology', 'L73.2', 'AAD / EHS Hidradenitis Suppurativa Guideline',
    'Topical Clindamycin 1% lotion + Chlorhexidine/Benzoyl Peroxide wash + 12-week Doxycycline 100mg BD + strict smoking/friction cessation!',
    'Recurrent deep painful inflamed armpit/inguinal nodules forming draining tunnels & bridged rope-like scars (NOT simple boils!)',
    [
      rx('Cap.', 'Doxy-100 + Clindac-A Gel / Benzac Wash', 'DOXYCYCLINE + TOPICAL CLINDAMYCIN', '100mg', 'Doxycycline 1-0-1 + Topical Clindamycin 1% BD + BPO wash', 'Full glass water upright post-Doxycycline', '60-84 days', 'Avoid painful repeated surgical I&D squeezing (increases tunneling!) — Dermatologist intralesional Triamcinolone calms acute painful cysts within 48h!'),
    ],
    'MANDATORY WEIGHT OPTIMIZATION & SMOKING CESSATION (smoking strongly drives neutrophilic HS flaring!). Wear loose non-chafing cotton underwear; avoid razor shaving flares (laser hair reduction helps!).',
    'HbA1c, Fasting Lipid Profile, CBC, ESR/CRP, Hurly Staging — Refer Dermatology Early for Adalimumab/Secukinumab if Stage II-III draining tracts!'),

  proto('ind-spc-acanthosis', 'Acanthosis Nigricans ("Velvety Dark Neck/Axilla Skin — Insulin Resistance Marker!")', 'INDIA_COMMON', 'Dermatology', 'L83', 'IADVL / Endocrine Cutaneous Marker Care',
    'Treat underlying Hyperinsulinemia FIRST (Metformin if Prediabetes/PCOS + Weight Loss!) + gentle topical Urea/Salicylic/Retinoid softening (STOP harsh scrubbing!).',
    'Thick velvety hyperpigmented dark patches over nape of neck, axillae, knuckles in overweight adolescent/adult',
    [
      rx('Cream', 'Moisturex Urea-Lactic Cream + Treat Insulin Resistance (Diet + Exercise / Metformin)', 'UREA 10% + LACTIC ACID 10% EMOLLIENT', '100g', 'Apply lightly nightly over thickened velvety skin; gentle cleanser ONLY!', 'STOP scrubbing neck fiercely with pumice stones/bleach creams — mechanical friction worsens pigmentation!', '60 days', 'SUDDEN explosive rapid severe darkening over palms ("Tripe Palms") & neck in thin adult > 50y = Paraneoplastic Gastric Cancer Alert!'),
    ],
    '5-10% weight reduction & cutting sugar/maida reliably fades metabolic neck velvety thickening as fasting insulin drops cleanly!',
    'MANDATORY Fasting Insulin + FBS + HbA1c (HOMA-IR!), Lipid Profile, TSH, PCOS Screen if irregular menses'),

  proto('ind-spc-fde', 'Fixed Drug Eruption (FDE — Exact Recurrent Dark Patch From Painkiller/Antibiotic)', 'INDIA_COMMON', 'Dermatology', 'L27.0', 'IADVL Cutaneous ADR Pharmacovigilance Protocol',
    'STOP OFFENDING DRUG IMMEDIATELY (Tinidazole, Ornidazole/O2, Cotrimoxazole, Paracetamol/Ibuprofen, Fluconazole, Doxycycline) + Issue Printed Drug Allergy Card!',
    'Round sharply demarcated dusky-violet blister/patch erupting in the EXACT SAME lip, hand, or genital spot within hours of swallowing cold/fever/loose-motion pill',
    [
      rx('Cream', 'Momate 0.1% + Atarax 10 + MANDATORY Allergy Warning Card', 'MOMETASONE + OFFENDING DRUG ELIMINATION', '15g', 'Apply thin film BD x 7d after discontinuing culprit drug permanently!', 'Check ALL combination cold/loose-motion meds — Ornidazole/O2, Septran, & NSAIDs cause >75% of Indian FDEs!', '7 days', 'Oral Prednisolone 30mg x 5d ONLY if extensive multiple blistering Generalized Bullous FDE (mimics SJS!)'),
    ],
    'Carry exact culprit Generic Molecule Allergy Card everywhere ("re-exposure enlarges & bullously blisters the lesion cleanly every time!").',
    'Strict 14-day Drug Chronology Chart; Record Allergy inside EHR Patient Profile immediately!'),

  proto('ind-spc-sjs-ten', 'Suspected Stevens-Johnson Syndrome / TEN ("Blistering + Oral/Eye Ulcers After Pill" — BURNS ICU EMERGENCY!)', 'USA_GUIDELINE', 'Dermatology', 'L51.1', 'BAD / IADVL / NCCN SJS-TEN Emergency Protocol',
    'STOP ALL NEW SUSPECT DRUGS INSTANTLY TODAY (Allopurinol, Carbamazepine, Phenytoin, Lamotrigine, Sulfas/Cotrimoxazole, Nevirapine, NSAIDs!) + IMMEDIATE BURNS/DERM ICU ADMISSION!',
    'Painful dusky targetoid blisters detaching epidermis + hemorrhagic crusted lips + painful red eye erosions + fever days 4-28 post new medication',
    [
      rx('Tab.', 'STOP SUSPECT PILLS INSTANTLY -> EMERGENCY BURNS / TERTIARY ICU TRANSFER TODAY!', 'IMMEDIATE CULPRIT DRUG CESSATION & BURNS ICU SUPPORT', 'Emergency Transfer', 'Do NOT discharge home with oral antihistamines — requires immediate Burns-Unit fluid resuscitation, Cyclosporine/Etanercept decision & Ophthalmic symblepharon lysis!', 'Record suspected drug prominently in EHR Allergy Lock!', 'STAT Emergency', 'Early Ophthalmology bedside exam mandatory within 24h to prevent permanent corneal blindness!'),
    ],
    'Every hour of continued culprit drug intake accelerates epidermal sheet detachment & mortality (SCORTEN prognosis!).',
    'Urgent Same-Day Ophthalmology + Burns ICU Admission, Nikolsky Sign Exam, SCORTEN Labs (Urea, Glucose, Bicarb, CBC, LFT, Electrolytes)'),

  proto('ind-spc-keloid', 'Keloid & Hypertrophic Scar ("Raised Chest/Ear-Piercing Scar" Care)', 'INDIA_COMMON', 'Dermatology', 'L91.0', 'IADVL / International Scar Advisory Protocol',
    'NEVER blindly excise keloid with knife alone (100% recurs LARGER!) — refer Dermatology/Plastic for monthly Intralesional Triamcinolone + Silicone Gel Sheet!',
    'Firm smooth rubbery claw-like raised scar growing BEYOND original ear-piercing, chest acne, or surgery incision border',
    [
      rx('Gel', 'Cica-Care / Kelo-Cote Silicone Gel Sheet', 'MEDICAL GRADE SILICONE SCAR SHEET / GEL', '15g', 'Apply gently onto clean dry scar 12-24h daily x 3 months + book Dermatology Intralesional Triamcinolone injection!', 'NEVER agree to standalone scalpel cut excision without concurrent steroid/radiotherapy!', '90 days', 'Silicone gel sheet + Intralesional Triamcinolone (Kenacort 10-40mg/ml monthly x 4-6 sessions) flattens >75% safely!'),
    ],
    'Avoid unnecessary ear/nose piercings, chest tattoos, or acne picking in keloid-prone skin.',
    'Visual assessment (Differentiate Hypertrophic confined within incision vs True Keloid extending beyond wound margins!)'),

  proto('ind-spc-mallet-finger', 'Mallet Finger ("Dropped Fingertip Unable to Straighten" — Strict 6-Wk Splint)', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'S63.4', 'AAOS / ASSH Finger Extensor Guideline',
    'STRICT UNBROKEN 6-WEEK DIP FULL-EXTENSION STACK SPLINT (Even 1 accidental bend at Week 5 restarts the entire 6-week healing clock to Day 0!)',
    'Jammed fingertip against cricket ball / bedsheet tucked tightly showing painless drooped DIP tip unable to actively straighten',
    [
      rx('Tab.', 'Zerodol-P PRN (Only mild initial soreness) + Stack / Aluminum Mallet Splint DIP ONLY!', 'CONTINUOUS 24/7 DIP EXTENSION SPLINTING', '6-8 Weeks Unbroken', 'Wash finger daily ONLY while holding fingertip pressed FLAT on table keeping DIP completely straight!', 'DO NOT splint PIP middle knuckle (leaves middle joint mobile cleanly preventing stiffness!)', '42-56 days strict', 'Check X-Ray Finger AP/Lateral FIRST — >30-40% bony articular subluxation needs Hand Surgeon pinning!'),
    ],
    'Warn patient explicitly: Bending fingertip ONCE even for 5 seconds while changing tape stretches delicate healing tendon requiring restarting full 6 weeks!',
    'True Lateral & AP Finger X-Ray (Distinguish Tendinous Mallet vs Bony Mallet Avulsion Fracture!)'),

  proto('ind-spc-sialolithiasis', 'Submandibular Salivary Stone (Sialolithiasis — Painful Eating Jaw Swelling)', 'INDIA_COMMON', 'Dental & Oral Medicine', 'K11.5', 'AAO-HNS Salivary Obstruction Protocol',
    'Vigorous hydration + Sour Lemon Drop sialogogues + gentle bimanual gland massage + warm compress (Augmentin ONLY if purulent duct suppuration!)',
    'Painful tense swelling directly below jawbone reliably swelling UP while eating sour pickles/meals & subsiding slowly 1-2h later',
    [
      rx('Tab.', 'Augmentin 625 Duo (Strictly IF fever, hot overlying redness, or pus draining Wharton duct!)', 'AMOXICILLIN + CLAVULANATE', '625mg', '1-1-1 (Only if acute suppurative sialadenitis present!)', 'After food', '7 days', 'Most small ductal stones <3-4mm milk out spontaneously with warm compress + lemon juice drops + >3L/day fluids!'),
    ],
    'Suck sugar-free sour lemon drops + massage gently from jawline forward toward floor of mouth after warm compress; ENT sialendoscopy removes impacted stones without removing gland!',
    'Bimanual Floor-of-Mouth Palpation + Mandibular Occlusal X-Ray / Salivary Gland Ultrasound / Non-Contrast CT'),

  proto('ind-spc-dry-socket', 'Alveolar Osteitis ("Dry Socket" Throbbing Day 3 Post-Tooth Extraction)', 'INDIA_COMMON', 'Dental & Oral Medicine', 'M27.3', 'ADA Post-Extraction Pain Guideline',
    'DO NOT prescribe blind systemic antibiotics cleanly — urgent gentle saline irrigation + Eugenol-ZnO Alvogyl medicated socket dressing by Dentist relieves agony instantly!',
    'Severe worsening foul-smelling throbbing jaw/ear pain Days 2-4 after wisdom tooth extraction with bare white bony socket (lost clot!)',
    [
      rx('Tab.', 'Ketorol-DT 10 (Bridge until Dentist Eugenol Dressing TODAY)', 'KETOROLAC + CHLORHEXIDINE GENTLE RINSE', '10mg', '1-0-1 (<3d) + Urgent Dentist Socket Pack Dressing TODAY!', 'Avoid vigorous spitting/straws!', '3 days bridge', 'Antibiotics do NOT fix Dry Socket — local Dentist Eugenol analgesic pack cures throbbing within 30 mins cleanly!'),
    ],
    'Zero smoking, zero drinking through straws, gentle warm saline soak (roll head cleanly instead of forceful spitting).',
    'Oral Socket Exam (Empty exposed bone without swelling/pus -> Dry Socket vs Fluctuant Pus/Fever -> Post-Extraction Infection!)'),

  proto('ind-spc-patellofemoral', 'Patellofemoral Pain Syndrome ("Runner\'s Knee / Movie-Goer Kneecap Ache")', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M22.2', 'JOSPT Patellofemoral Pain Clinical Guideline',
    'Hip abductor & VMO quadriceps strengthening rehabilitation (NOT just rest!) + temporary stair avoidance + short NSAID gel.',
    'Young adult/runner with vague front-of-kneecap pain worse walking DOWNSTAIRS, squatting, or sitting bent-knee ("theater sign")',
    [
      rx('Gel', 'Volini Gel 1% PRN + Structured Glute Medius & VMO PT Rehab', 'DICLOFENAC TOPICAL GEL', '30g', 'Apply gently around patella BD + Perform Straight-Leg & Clamshell Hip Abductor PT!', 'Supportive arch shoes if flatfoot overpronation!', '21 days', 'Knee braces/scans rarely change management — targeted hip + quad strengthening solves >80% reliably!'),
    ],
    'Walk slightly flatter routes reducing deep knee bends/downhill runs for 3 wks while building hip gluteus strength.',
    'Clarke Grind / Step-Down Clinical Test (No X-Ray needed < 6 wks unless trauma/locking/effusion!)'),

  proto('ind-spc-costochondritis', 'Costochondritis / Tietze Chest-Wall Chondritis (AFTER Cardiac Clearance!)', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M94.0', 'Chest Pain Musculoskeletal Diagnosis',
    'FIRST verify normal ECG/cardiopulmonary vital stability -> topical/oral short NSAID + warm compress + strong benign chest-wall reassurance!',
    'Sharp localized point tenderness reproducible firmly by pressing 2nd-5th costochondral rib junctions beside sternum, worse twisting/deep breath',
    [
      rx('Tab.', 'Zerodol-P / Volini Gel (STRICTLY AFTER ECG/Vitally Stable Cleared!)', 'ACECLOFENAC + PARACETAMOL', '100/325mg', '1-0-1', 'After food', '5 days', 'Reassure self-resolving harmless rib-cartilage inflammation (once ACS/PE/Pneumothorax reliably cleared!)'),
    ],
    'Local gentle heat pack 15 mins twice daily, avoid heavy chest-press workouts or sudden heavy twisting for 2 weeks.',
    'MANDATORY 12-Lead ECG + SpO2/BP Check in any adult presenting chest pain before diagnosing costochondritis (Troponin if any CAD risk factors!)'),

  proto('ind-spc-seborrheic-adult', 'Adult Seborrheic Dermatitis ("Flaky Itchy Dandruff, Eyebrow & Nose-Fold Scales")', 'INDIA_COMMON', 'Dermatology', 'L21.9', 'IADVL / AAD Seborrheic Dermatitis Guideline',
    'Alternating Ketoconazole 2% / Zinc Pyrithione scalp wash (5-min lather dwell) + mild Hydrocortisone 1% or Tacrolimus/Ketoconazole facial cream.',
    'Greasy yellowish-white flaking scalp dandruff + itchy red scaly skin in eyebrows, nasal crease folds, behind ears & central sternum',
    [
      rx('Lotion', 'Nizral 2% Solution / Ketomac Shampoo (Scalp & Beard)', 'KETOCONAZOLE 2% SHAMPOO', '100ml', 'Leave shampoo lather on wet scalp/eyebrows for 5 MINUTES twice weekly x 4 wks -> weekly maintenance!', 'Quick rinse fails — 5-minute contact time essential!', '28 days', 'Facial creases: apply mild Ketoconazole 2% cream OD + Hydrocortisone 1% BD max 5d (OR Pimecrolimus/Tacrolimus safe long-term!) — NEVER strong steroids on face!'),
    ],
    'Gentle beard/scalp washing every 2-3 days cleanly; avoid oiling thick dandruff scalp overnight (Malassezia yeast feeds on vegetable oils/olive oil!).',
    'Clinical characteristic distribution (Severe sudden refractory adult SD warrants HIV Screening!)'),

  proto('ind-spc-molluscum', 'Molluscum Contagiosum ("Dome-Shaped Pearly Dimpled Childhood Bumps")', 'INDIA_COMMON', 'Dermatology', 'B08.1', 'AAD / IADVL Molluscum Management Guideline',
    'Benign observation (self-resolves cleanly within 6-18m without scars!) OR gentle topical KOH/curettage ONLY if eyelid rim / eczema spread / parental distress.',
    'Child with painless smooth waxy skin-colored dome papules showing central umbilication dimple on trunk/axillae',
    [
      rx('Cream', 'Observe + Treat Underlying Eczema (Emollient / Short Hydrocortisone AROUND lesions!)', 'GENTLE OBSERVATION + AVOID PICKING', 'Self-Limiting', 'DO NOT scratch/pop white core with needles (autoinoculates dozens nearby!); treat surrounding itchy eczema cleanly so child stops scratching!', 'Cover lesions with clothing/bandage for swimming/judo; harmlessly clears spontaneously', 'Counseling', 'Multiple giant facial lesions (>1-2cm) in immunocompromised adult mandates HIV Screening!'),
    ],
    'Avoid shared bath sponges/loofahs/towels between siblings; take showers instead of shared bathtub water.',
    'Clinical Central Umbilication Dermoscopy'),

  proto('ind-spc-corneal-hsv', 'Suspected Herpes Simplex Viral Dendritic Keratitis ("Red Painful Eye — STEROID POISON!")', 'USA_GUIDELINE', 'Ophthalmology & ENT', 'B00.52', 'AAO HSV Keratitis Guideline',
    'TOPICAL GANCICLOVIR 0.15% GEL / ORAL VALACYCLOVIR + SAME-DAY OPHTHALMOLOGY — STRICTLY BAN STEROID EYE DROPS (Triggers Geographic Perforation!).',
    'Unilateral gritty painful tearing red eye, photophobia, feathery branching Fluorescein-staining Dendritic Ulcer on cornea',
    [
      rx('Tab.', 'Valcivir 500 TDS (Oral Antiviral + Topical Acyclovir 3% / Ganciclovir Eye Ointment QID)', 'VALACYCLOVIR + ACYCLOVIR OPHTHALMIC OINT', '500mg', 'Oral Valacyclovir 500mg TDS x 10d + Urgent Same-Day Ophthalmology Slit-Lamp!', 'FATAL EYE RULE: NEVER give Dexamethasone / Prednisolone / TobraDM / Cipro-D antibiotic-steroid drops in red painful eye!!', '10 days Eye Follow-up', 'Steroids replicate HSV into blinding amoeboid Geographic Corneal Ulcers & Perforation!'),
    ],
    'Same-day Ophthalmology slit-lamp assessment mandatory cleanly; avoid contact lenses completely.',
    'Fluorescein Corneal Stain Cobalt Light (Branching Dendrites with Terminal Bulbs!) & Corneal Sensation Testing'),

  proto('ind-spc-neonatal-omphalitis', 'Suspected Neonatal Omphalitis ("Red Swollen Foul Belly-Button" — NICU SEPSIS EMERGENCY!)', 'INDIA_COMMON', 'Pediatrics', 'P38.9', 'WHO / NNF Neonatal Sepsis Guideline',
    'DO NOT treat red periumbilical spreading cellulitis with topical powder alone — IMMEDIATE NICU IV AMPICILLIN/CLAVULANATE + GENTAMICIN SEPSIS WORKUP!',
    'Newborn baby < 28 days with spreading warm red ring >= 0.5-1 cm around umbilical stump, foul purulent ooze, lethargy/poor suck',
    [
      rx('Inj.', 'IMMEDIATE NICU TRANSFER FOR IV ANTI-STAPH + AMINOGLYCOSIDE SEPSIS COVERAGE!', 'URGENT NEONATAL SEPSIS ADMISSION', 'Stat NICU', 'Obtain Blood/Umbilical Pus Cultures & administer IV Cloxacillin/Vancomycin + Gentamicin/Cefotaxime STAT in Hospital NICU!', 'Even mild-looking spreading umbilical redness rapidly progresses to portal vein thrombosis, necrotizing fasciitis & neonatal death!', 'Emergency NICU', 'Clean dry cord care prevents future babies cleanly — never apply ghee/turmeric/ash onto newborn stump!'),
    ],
    'Immediate neonatal transport warming baby skin-to-skin gently.',
    'STAT Blood Culture, Umbilical Pus Culture, CBC, CRP, Blood Sugar, CSF Lumbar Puncture if sick/lethargic'),

  proto('ind-spc-viral-croup-mod', 'Post-Croup Recovery / Recurrent Spasmodic Night Bark Care (Home Air Safety)', 'INDIA_COMMON', 'Pediatrics', 'J05.0', 'IAP Pediatric Airway Education',
    'Educate prompt early recognition of seal-like barking cough requiring prompt 0.15-0.6mg/kg Dexamethasone without overusing sedating cough syrups.',
    'Child history of nocturnal barking laryngotracheitis attacks recovering cleanly following single Dexamethasone dose',
    [
      rx('Syr.', 'Saline Nasal Sprays & Warm Oral Hydration (AVOID Sedating Codeine/Dextromethorphan Syrups!)', 'HYDRATION & HUMIDITY HOME CARE', 'PRN Comfort', 'Keep upright calm during mild cough; NO cough suppressants/antihistamines in toddlers!', 'Return ER STAT if audible high-pitched whistling breathing WHILE RESTING SILENTLY, pale lips, or chest rib sucking-in!', '3 days', 'True viral croup resolves cleanly in 3-5 days after single Decdan steroid dose'),
    ],
    'Avoid smoking/incense odors inside bedroom; ensure vaccination (Hib & DTP protect completely against deadly Epiglottitis & Diphtheria croup!).',
    'Clinical Follow-Up Stridor Check (Recurrent croup in infants < 6 months needs Pediatric ENT airway rule-out for Subglottic Stenosis/Hemangioma!)'),

  proto('ind-spc-hyperemesis-ref', 'Refractory Antenatal Severe Anemia / Late-Pregnancy IV Iron Indication', 'INDIA_COMMON', 'Obstetrics & Gynecology', 'O99.013', 'FOGSI / RCOG Antenatal Parenteral Iron Guideline',
    'Single/two-session Intravenous Ferric Carboxymaltose (FCM) OR multiple-dose IV Iron Sucrose in 2nd-3rd trimester when Hb 7.0-9.0 g/dL or oral intolerance!',
    'Pregnant woman 28-36 wks with moderate anemia Hb 7.8 g/dL vomiting oral iron pills or late to clinic prior to delivery',
    [
      rx('Inj.', 'Ferinject / Orofer FCM 500-1000mg IV (2nd & 3rd Trimester ONLY — NEVER 1st Tri!)', 'FERRIC CARBOXYMALTOSE / IRON SUCROSE IV', '500mg/10ml IV', 'Hospital Supervised 15-30 min IV Infusion in 100-250ml NS (Stop oral iron for 5 days post IV infusion!)', 'Check Ganzoni/Weight Formula; emergency resuscitation cart ready', '1-2 Clinic IV Sessions', 'Hb < 7.0 g/dL in late >=34-36w pregnancy OR hemodynamic shock requires crossmatched Packed RBC transfusion instead!'),
    ],
    'Recheck Hb cleanly 3-4 weeks post IV FCM infusion; monitor hypophosphatemia if repeated high-dose infusions given.',
    'CBC with Indices & Retic Count, Peripheral Smear (Dimorphic B12+Iron check!), Serum Ferritin, Hb HPLC Electrophoresis (ALWAYS rule out Thalassemia before IV Iron!)'),
];
