/**
 * High-Volume Primary Care, Nutritional Deficiencies, Seasonal India,
 * Preventive Immunization & Common Eye / ENT Outpatient Presets
 */

import { ClinicalDiseaseProtocol, proto, rx } from './types';

export const INDIA_CLINICAL_SPECTRUM_PRIMARY_PROTOCOLS: ClinicalDiseaseProtocol[] = [
  // --- PRIMARY CARE, SEASONAL & NUTRITIONAL DEFICIENCIES ---
  proto('ind-pri-influenza-highrisk', 'Seasonal Influenza / H1N1-ILI in High-Risk Adults (< 48h Oseltamivir)', 'INDIA_COMMON', 'General Medicine', 'J11.1', 'IDSA / NCDC India Seasonal Influenza Protocol',
    'Early Oseltamivir 75mg BD x 5d within 48h in pregnancy, >65y, asthma/COPD, diabetes, cardiac or CKD patients.',
    'Abrupt fever > 101°F, severe body aches, dry cough, headache < 48h during seasonal influenza surge',
    [
      rx('Cap.', 'Tamiflu 75 / Fluvir 75 (Category C high-risk initiation <48h)', 'OSELTAMIVIR PHOSPHATE', '75mg', '1-0-1', 'With light food', '5 days', 'Safe & strongly recommended in pregnancy & high-risk comorbidities regardless of flu shot status!'),
      rx('Tab.', 'Dolo 650', 'PARACETAMOL', '650mg', '1-1-1 SOS', 'After food', '5 days', 'Fever & myalgia relief'),
    ],
    'Home droplet isolation, high fluid intake, annual Quadrivalent Influenza vaccination once recovered; urgent ER if SpO2 < 93% or rapid breathing.',
    'Throat/Nasal Swab H1N1/Flu RT-PCR (Cat B2/C), Pulse Oximetry, CXR if tachypnea'),

  proto('ind-pri-viral-pyrexia', 'Acute Undifferentiated Short Viral Fever (< 72h Home Safety Watch)', 'INDIA_COMMON', 'General Medicine', 'R50.9', 'API Acute Febrile Illness Triage Care',
    'Strict Paracetamol-ONLY pyretic support (avoiding empirical antibiotics & blind NSAIDs before dengue/malaria excluded) + 72h reassessment trigger.',
    'Acute fever < 3 days, malaise, mild body ache, normal alertness and hydration, zero localized sepsis focus',
    [
      rx('Tab.', 'Dolo 650 (Use Paracetamol ONLY until Dengue excluded!)', 'PARACETAMOL', '650mg', '1-1-1 SOS (> 100°F)', 'After meals + tepid sponge bath', '3 days', 'Avoid blind antibiotics, steroids, or Ibuprofen/Diclofenac in first 72h of nonspecific Indian fever'),
      rx('Sachet', 'Electral ORS', 'WHO ORAL REHYDRATION SALTS', '21.8g', '1 sachet in 1L water daily', 'Frequent sips', '3 days', 'Fever increases insensible fluid losses sharply'),
    ],
    'Monitor temperature & urine output daily; return promptly at 72h for CBC, Malaria MP, Dengue NS1 & Blood Culture if fever fails to break!',
    'Reassess at Day 3-4 if persistent: CBC (WBC/Platelets), Peripheral Smear MP, Dengue NS1, Typhoid Blood Culture, Urinalysis'),

  proto('ind-pri-vit-a-xerophthalmia', 'Vitamin A Deficiency (Night Blindness & Conjunctival Bitot Spots)', 'INDIA_COMMON', 'General Medicine', 'E50.9', 'WHO / MoHFW National Vitamin A Prophylaxis',
    'Three-dose high-potency Oral Retinol therapeutic schedule Days 1, 2, and 14 preventing irreversible keratomalacia blindness.',
    'Child unable to see in dim twilight dusk, foamy dry triangular white Bitot spots on temporal conjunctiva',
    [
      rx('Cap.', 'Aquasol A / Vitamin A Solution', 'RETINOL PALMITATE', '200,000 IU (>=12m) / 100,000 IU (6-11m)', 'Dose Day 1 + Day 2 + REPEAT Day 14', 'With fatty milk feed (Avoid excess > prescribed in pregnancy!)', 'Days 1, 2 & 14', 'Use 50,000 IU ONLY if infant < 6 months'),
    ],
    'Rich yellow/dark-green foods daily (mango, papaya, carrot, spinach/palak, pumpkin, egg yolk, butter/milk) + deworming.',
    'Ophthalmology Corneal Integrity Check (Screen acute corneal xerosis/ulceration -> Emergency!), CBC, Nutritional Assessment'),

  proto('ind-pri-beriberi-b1', 'Thiamine Deficiency / Wet or Dry Beriberi (Milled Rice / Alcohol Diet)', 'INDIA_COMMON', 'General Medicine', 'E51.11', 'WHO Thiamine Deficiency Protocol',
    'Immediate parenteral or high-dose oral Thiamine reversing high-output edema ("wet") or symmetric ascending foot-drop neuropathy ("dry").',
    'Polished-rice-heavy/alcohol diet presenting with symmetric burning foot numbness, calf tenderness, edema, cardiomegaly',
    [
      rx('Tab.', 'Benalgis / Thiamine 100mg (Start Inj. B1 100mg IV/IM x3d if heart failure/Wernicke!)', 'THIAMINE HYDROCHLORIDE', '100mg', '1-1-1', 'BEFORE carbohydrates!', '30 days', 'Never infuse Dextrose before giving Thiamine!'),
    ],
    'Switch from heavily polished white rice to parboiled/hand-pounded brown rice, whole wheat, pulses, groundnuts, and sprouts; zero alcohol.',
    'Clinical Rapid Response Check (Wet Beriberi diureses within 24-48h of B1!), Echocardiogram, Electrolytes, Hb'),

  proto('ind-pri-ariboflavinosis-b2', 'Riboflavin / B-Complex Deficiency (Angular Cheilitis & Magenta Glossitis)', 'INDIA_COMMON', 'General Medicine', 'E53.0', 'ICMR Nutrition Guidelines',
    'Daily Therapeutic B-Complex + zinc + excluding secondary Candida fungal fissures at mouth corners.',
    'Painful fissured cracked bleeding corners of mouth (perlèche), magenta smooth sore tongue, scrotal/nasolabial scaling',
    [
      rx('Cap.', 'Becosules / Cobadex CZS', 'VITAMIN B-COMPLEX + VITAMIN C + ZINC', '1 Cap', '1-0-0', 'After breakfast', '30 days', 'Apply Candid-B or plain petroleum/Clotrimazole ointment thinly at mouth corners if yeast superinfection present'),
    ],
    'Add milk, curd/paneer, almonds, green leafy vegetables, eggs; check denture vertical height in elderly.',
    'CBC (rule out co-existing Iron / B12 deficiency causing cheilitis!)'),

  proto('ind-pri-pellagra-b3', 'Pellagra — Niacin (Vitamin B3) Deficiency ("Diarrhea, Dermatitis, Dementia")', 'INDIA_COMMON', 'General Medicine', 'E52', 'WHO Pellagra Protocol',
    'Nicotinamide (Niacinamide — Zero flushing!) 100mg TDS rapidly clearing symmetric Casal-necklace sun-exposed scaly collar dermatitis.',
    'Dark hyperpigmented cracked thick symmetrical dermatitis over sun-exposed V-neck (Casal necklace), back of hands & feet + chronic diarrhea',
    [
      rx('Tab.', 'Nicotinamide 100mg + Becosules (Avoid flushing Nicotinic acid)', 'NIACINAMIDE (VITAMIN B3) + B-COMPLEX', '100mg + B-Complex', '1-1-1 (300-500mg/day)', 'After food', '21 days', 'Notice dramatic healing within 1 week; common in chronic alcoholism, maize/jowar subsistence, carcinoid, or Isoniazid/AKT therapy!'),
    ],
    'Protein/tryptophan-rich foods (groundnuts/peanuts, milk, eggs, meat, legumes), zero alcohol, broad sunscreen over neck/hands.',
    'Medication & Alcohol History (INH blocks B6 needed for Tryptophan -> Niacin conversion!)'),

  proto('ind-pri-scurvy-c', 'Vitamin C Deficiency / Scurvy ("Corkscrew Hairs & Bleeding Swollen Gums")', 'INDIA_COMMON', 'General Medicine', 'E54', 'AAP / WHO Micronutrient Protocol',
    'Ascorbic Acid 500mg-1000mg daily resolving perifollicular hemorrhage & gingival bleeding swiftly within days.',
    'Spongy bleeding gums, coiled corkscrew leg hairs with perifollicular pin-bleeds, extreme fatigue/leg pseudoparalysis in elderly/restricted child',
    [
      rx('Tab.', 'Limcee 500mg / Celin 500mg', 'ASCORBIC ACID (VITAMIN C)', '500mg', '1-0-1 x 7d then 1-0-0 x 21d', 'After meals', '28 days', 'Clinical pain/bleeding reverses dramatically within 48-72 hours!'),
    ],
    'Fresh amla (Indian gooseberry — highest natural Vit C!), lemon, guava, oranges, capsicum, sprouted moong; avoid prolonged boiling vegetables.',
    'Clinical Diagnosis (X-Ray Knee in child shows Frankel white line & Wimberger ring; CBC normocytic/microcytic anemia)'),

  proto('ind-pri-hypomagnesemia', 'Chronic PPI / Diuretic-Induced Hypomagnesemia', 'INDIA_COMMON', 'General Medicine', 'E83.42', 'FDA Safety / Renal Electrolyte Care',
    'Deprescribe chronic unneeded Pantoprazole/Omeprazole (switch H2 Famotidine if gentle acid relief needed) + oral Magnesium + check K+/Ca2+!',
    'Refractory muscle twitches, leg spasms, low serum potassium/calcium failing potassium pills while taking daily PPI for years or alcohol',
    [
      rx('Tab.', 'Magnesium Oxide / Citrate + Famotidine 20 (Stop chronic PPI!)', 'MAGNESIUM SUPPLEMENT + FAMOTIDINE', '400mg', '1-0-1', 'After meals (watch mild osmotic loose stools)', '14 days', 'Hypokalemia & Hypocalcemia CANNOT correct until low Magnesium fixed FIRST!'),
    ],
    'Audit and step down chronic unnecessary Pantoprazole/Esomeprazole; add pumpkin seeds, spinach, almonds, banana, legumes.',
    'Serum Magnesium (< 1.7 mg/dL), Serum Potassium & Calcium, Renal Cr'),

  proto('ind-pri-hypokalemia-mild', 'Mild Outpatient Hypokalemia (K+ 3.0-3.4 mEq/L, Asymptomatic Diuretic)', 'INDIA_COMMON', 'General Medicine', 'E87.6', 'Electrolyte Safety Outpatient Guideline',
    'Oral Potassium Chloride solution + verify Serum Magnesium + switch/add Spironolactone if thiazide/loop diuretic potassium wasting!',
    'Mild leg weakness/fatigue with incidental Serum K+ 3.1 mEq/L while on Chlorthalidone/Furosemide (Normal ECG)',
    [
      rx('Syr.', 'Potklor / Kesol Solution (Diluted strictly in 1 glass water/juice!)', 'POTASSIUM CHLORIDE ORAL SOLUTION', '1.5g (20 mEq)/15ml', '15ml (20 mEq) BD x 5 days', 'STRICTLY DILUTE & TAKE AFTER MEALS (GI mucosal irritation guard!)', '5 days (Recheck K+!)', 'Check Serum Magnesium alongside — K+ wastes in urine if Mg2+ low!'),
    ],
    'Eat potassium-rich coconut water, banana, boiled potato skin, spinach, citrus, tomato soup (ONLY if renal eGFR normal!).',
    'STAT 12-Lead ECG (U waves / flattened T waves -> IV KCl Hospital!), Repeat Serum K+ & Mg2+ in 3-5 days, Creatinine'),

  proto('ind-pri-chilblains-pernio', 'Winter Chilblains / Pernio ("North Indian Frostbite-Like Toes & Fingers")', 'INDIA_COMMON', 'General Medicine', 'T69.1', 'BAD / IHS Winter Pernio Guideline',
    'Strict gradual lukewarm rewarming (zero direct heater flame!) + Nifedipine Retard 10-20mg peripheral vasodilator if severe painful lesions!',
    'North Indian Jan-Feb winter itchy painful dusky purplish-red swollen nodules on toes & fingers after wet cold exposure',
    [
      rx('Tab.', 'Nicardia Retard 10 / Nifedipine SR 20 (If severe recurrent pain/ulcer)', 'NIFEDIPINE SUSTAINED RELEASE', '10mg-20mg', '1-0-1 (check BP tolerance)', 'After meals', '21 days (during frost peak)', 'Proven RCT vasodilator cutting healing time cleanly; combine Mometasone 0.1% cream BD x7d + thick wool socks!'),
    ],
    'KEEP ENTIRE BODY CORE & EXTREMITIES WARM (wear insulated wool socks, gloves, cap indoors!). Warm cold numb toes gradually in tepid water — NEVER place frozen feet directly against hot fireplace/heater/hot bottle!',
    'Clinical exam (Check ANA/Cryoglobulins ONLY if asymmetric, ulcerating into summer, or Raynaud systemic lupus suspected!)'),

  proto('ind-pri-travelers-diarrhea', 'Traveler\'s Acute Diarrhea Self-Treatment Rescue Kit', 'INDIA_COMMON', 'General Medicine', 'A09', 'ISTM / CDC Yellow Book Traveler Guideline',
    'Hydration ORS core + single-dose Azithromycin 1g rescue reserved strictly for fever/bloody dysentery or severe trip-halting cramps.',
    'Acute watery travelers gastroenteritis +/- urgency during domestic/international travel',
    [
      rx('Tab.', 'Azithral 500 + Electral ORS Sachets', 'AZITHROMYCIN + WHO ORS', '500mg', '2 Tabs (1000mg) SINGLE STAT DOSE ONLY if severe dysentery/fever', 'Hydrate ORS after every stool first', '1-3 days', 'Avoid routine prophylactic antibiotics for healthy travelers; Loperamide 4mg -> 2mg OK ONLY if strictly afebrile & ZERO blood in stool!'),
    ],
    '"Boil it, cook it, peel it, or forget it!" Bottled sealed water, no raw ice/chutney salads.',
    'Stool Test ONLY if symptoms persist > 7-14 days post-travel (Giardia/Cryptosporidium)'),

  proto('ind-pri-travel-motion-sick', 'Motion / Sea / Ghat-Road Car Sickness Prevention', 'INDIA_COMMON', 'General Medicine', 'T75.3', 'CDC Travel Health Motion Sickness Care',
    'Cinnarizine 25mg (or Promethazine/Meclizine) taken 1-2 hours BEFORE hill/bus travel preventing vestibular nausea cleanly.',
    'Severe nausea, cold sweating & vomiting reliably triggered during mountain ghat bus/car/boat journeys',
    [
      rx('Tab.', 'Stugeron 25 (or Avomine 25mg)', 'CINNARIZINE / PROMETHAZINE', '25mg', '1 Tab 1-2 hours BEFORE travel, repeat 0.5-1 Tab after 8h if long journey', 'Causes mild drowsiness (passenger only — DO NOT DRIVE!)', 'Journey PRN', 'Sit in front passenger seat looking straight ahead at distant stable horizon — NEVER read phone/book!'),
    ],
    'Light dry meal pre-trip avoiding greasy/dairy overload, crack window slightly for cool fresh airflow, ginger lozenges.',
    'Clinical self-limiting history'),

  proto('ind-pri-heat-exhaustion', 'Summer Heat Exhaustion / Heat Cramps Recovery', 'INDIA_COMMON', 'General Medicine', 'T67.5', 'NDMA India Summer Health Protocol',
    'Shade removal + cool wet sponging + aggressive oral electrolyte ORS recovery (distinguishing clear alertness from delirium Heat Stroke!).',
    'Heavy sweating, headache, dizziness, painful calf cramps, fatigue after summer sun/factory heat with NORMAL mental alertness & Temp < 40°C',
    [
      rx('Sachet', 'Electral ORS WHO (1-2 Liters over 2-4h)', 'WHO ORAL REHYDRATION SALTS', '21.8g', 'Frequent cooled sips in air-conditioned/fan shade', 'Loosen clothes + elevate legs slightly', '24-48h rest', 'Do NOT take salt tablets straight without lots of water (hypernatremia vomiting risk!)'),
    ],
    'Cease outdoor work immediately, rest 24h in cool shade, monitor urine turns clear pale straw color.',
    'Core Temp + Alertness Check (ANY confusion/slurred speech/Temp >= 40°C = HEAT STROKE -> Rapid Ice/Cold Mist Resuscitation!)'),

  proto('ind-pri-hiccups-pers', 'Persistent / Intractable Hiccups (> 48 Hours — Singultus)', 'INDIA_COMMON', 'General Medicine', 'R06.6', 'ACP / Neurology Hiccup Protocol',
    'Evaluate underlying GERD/uremia/CNS/subdiaphragmatic trigger first + Baclofen 10mg TDS (or Chlorpromazine / Metoclopramide) breaking reflex arc.',
    'Continuous exhausting diaphragmatic hiccups > 48 hours disrupting sleep and meals',
    [
      rx('Tab.', 'Lioresal 10 (Baclofen) + Pan-40 PPI', 'BACLOFEN + PANTOPRAZOLE', '10mg + 40mg', 'Baclofen 1-1-1 + Pantoprazole 1-0-0', 'After meals (Baclofen safer in elderly than Chlorpromazine!)', '7 days', 'Chlorpromazine 25mg BD-TDS alternative if refractory; rule out Uremia/Hyponatremia/Mediastinal/Brainstem pathology!'),
    ],
    'Gentle breath-holding vagal maneuvers or sipping ice water slowly; investigate any weight loss, dysphagia, or neuro deficit.',
    'Serum Electrolytes (Na+/K+/Ca2+), Renal Creatinine/BUN (Uremia!), Chest X-Ray PA, LFT, MRI Brain / Endoscopy if persistent neurological or esophageal clue'),

  proto('ind-pri-adult-vaccines', 'Adult Immunization Catch-Up & Preventive Health Visit', 'INDIA_COMMON', 'General Medicine', 'Z23', 'API Adult Immunization Guideline India',
    'Structured age/comorbidity schedule: Annual Flu + PCV13/PPSV23 + Td booster q10y + Hep B 3-dose + HPV + Herpes Zoster (Shingrix >= 50y).',
    'Adult requesting preventive immunization checkup (Diabetes, COPD, Asthma, Renal, Elderly > 50-60y)',
    [
      rx('Vacc.', 'Vaxigrip Tetra + Prevnar 13/Pneumosil + Genevac-B', 'QUADRIVALENT FLU + PNEUMOCOCCAL + HEP B VACCINES', '0.5ml each', 'Intramuscular separate deltoid arms; observe 15 mins post-shot', 'Annual Flu + Single PCV13/20 (>=65y or Chronic Disease) + Td q10y', 'Schedule Plan', 'Avoid live vaccines (MMR/Varicella) in pregnancy or severe immunosuppression!'),
    ],
    'Record vaccination dates cleanly in digital health card; discuss age-appropriate cervical Pap, mammography, colon/lipid/HbA1c screening.',
    'Anti-HBs Titer if prior Hep B uncertain, HbA1c, Fasting Lipid Profile, Serum Creatinine'),

  proto('ind-pri-preop-med-opt', 'Pre-Operative Medical Optimization (Hypertension / Diabetes / Antiplatelet)', 'INDIA_COMMON', 'General Medicine', 'Z01.818', 'ACC / AHA Perioperative Cardiovascular Guideline',
    'Continue chronic Beta-blockers, Statins & CCBs morning of surgery; HOLD SGLT2i 3-4 days & Metformin day of surgery + ARB/ACEi morning hold guide!',
    'Patient cleared for elective Surgery asking which BP/Diabetes/Blood-Thinner pills to pause before anesthesia',
    [
      rx('Tab.', 'Telma / Forxiga / Glycomet Pre-Op Hold Check Card', 'PERIOPERATIVE MEDICATION SAFETY CHECKLIST', 'Surgical Prep', 'HOLD SGLT2i (Dapa/Empa) 3 DAYS PRE-OP (Euglycemic DKA guard!) & Hold Metformin morning-of; Continue Beta-blockers & Statins!', 'Take permitted morning meds with tiny sip plain water 2h pre-anesthesia', 'Perioperative Window', 'Bridge high-risk Warfarin/DOAC ONLY per surgical bleeding vs CHA2DS2-VASc thrombotic risk (Avoid unnecessary bridging in low-risk!)'),
    ],
    'Verify empty-stomach NPO clear instructions cleanly with Anesthetist; control BP < 160/100 and HbA1c < 8.0-8.5% before purely elective surgery.',
    'Pre-Op CBC, HbA1c/FBS, Serum Creatinine/Na+/K+, PT/INR/aPTT (ONLY if liver/bleed risk/anticoagulated), 12-Lead ECG, Chest X-Ray per surgical risk'),

  // --- ADDITIONAL EYE & ENT PRESENTATIONS ---
  proto('ind-ent-vasomotor-rhinitis', 'Non-Allergic Vasomotor Rhinitis (Perfume/Cold Air/Temperature Trigger)', 'INDIA_COMMON', 'Ophthalmology & ENT', 'J30.0', 'ARIA / AAAAI Non-Allergic Rhinitis Guideline',
    'Topical Intranasal Azelastine antihistamine spray (+/- Fluticasone) blocking neurogenic rhinorrhea without systemic dry-mouth pills.',
    'Watery nose dripping immediately entering AC cold rooms, eating spicy food ("gustatory rhinitis"), or strong incense/perfume smells',
    [
      rx('Spray', 'Arzep / Azep Nasal Spray (or Furamist-AZ)', 'AZELASTINE + FLUTICASONE NASAL SPRAY', '137/50mcg', '1 spray each nostril BD', 'Rinse bottle tip cleanly after spray', '30 days', 'Avoid bitter throat drip by keeping chin tucked slightly forward while spraying!'),
    ],
    'Saline nasal sprays daily, avoid perfume/room-fresheners/smoke triggers, zero OTC Otrivin chronic use.',
    'Clinical symptom trigger history (Negative allergy/IgE profile)'),

  proto('ind-ent-menieres', "Meniere's Disease (Triad: Episodic Vertigo + Tinnitus + Fluctuating Hearing Loss)", 'INDIA_COMMON', 'Ophthalmology & ENT', 'H81.09', 'AAO-HNS Meniere Clinical Guideline',
    'Strict < 1500-2000 mg/day Low-Salt Endolymphatic Fluid Restriction + Betahistine 16mg TDS (+/- Hydrochlorothiazide 25mg/Chlorthalidone).',
    'Unpredictable 20-min to hours-long spinning vertigo attacks accompanied by ear roaring tinnitus, aural fullness & fluctuating low-tone hearing loss',
    [
      rx('Tab.', 'Vertin 16mg (Plus Hydrochlorothiazide 12.5-25mg if refractory)', 'BETAHISTINE DIHYDROCHLORIDE', '16mg', '1-1-1', 'After meals', '60 days', 'Reduces endolymphatic hydrops vertigo attack frequency safely'),
    ],
    'STRICT EVEN-DISTRIBUTION LOW-SALT DIET + cut caffeine, chocolate & alcohol completely (sodium binge triggers acute attack within hours!). Keep emergency Stemetil/Meclizine rescue at home.',
    'Pure Tone Audiometry (Classic Low-Frequency Sensorineural Drop!), MRI IAC with Contrast (Exclude Vestibular Schwannoma once!)'),

  proto('ind-ent-vestibular-neuritis', 'Acute Vestibular Neuritis / Labyrinthitis ("3-Day Continuous Spin + Nausea")', 'INDIA_COMMON', 'Ophthalmology & ENT', 'H81.20', 'AAO-HNS Acute Vestibular Syndrome Care',
    'FIRST perform HINTS Bedside Exam excluding cerebellar stroke! Short < 72h vestibular rescue + early Vestibular Rehabilitation balance exercises.',
    'Sudden continuous severe vertigo + vomiting lasting > 24-72h without focal limb numbness/dysarthria/diplopia after viral URI',
    [
      rx('Tab.', 'Stugeron 25 + Emeset 4 (Strictly <= 3 days acute vomiting!) + Short Prednisolone taper <72h', 'CINNARIZINE + ONDANSETRON + PREDNISOLONE', '25 / 4 / 60mg', 'Suppressants MAX 72h then STOP so brain compensates cleanly!', 'With sips fluids', '5 days', 'Long use of Vertin/Stemetil > 1 week permanently stalls central vestibular recovery! Start Cawthorne-Cooksey gaze exercises Day 3!'),
    ],
    'CRITICAL HINTS SCREEN: Head-Impulse + Nystagmus + Test of Skew (ANY skew deviation, direction-changing nystagmus, OR inability to sit/stand unassisted = POSTERIOR CIRCULATION STROKE -> Urgent MRI DWI!).',
    'Mandatory Bedside HINTS Plus + Truncal Gait Check + Audiometry (Hearing intact = Vestibular Neuritis; Sudden Hearing Loss = Labyrinthitis -> Urgent Steroids!)'),

  proto('ind-ent-nasal-furuncle', 'Nasal Vestibulitis / Nose-Tip Furuncle ("Danger Area of Face — DO NOT SQUEEZE!")', 'INDIA_COMMON', 'Ophthalmology & ENT', 'J34.0', 'ENT Face Infection Guard Protocol',
    'Systemic Augmentin/Cloxacillin + warm moist compresses + STRICT BAN ON SQUEEZING (avoids fatal Cavernous Sinus Venous Thrombosis!).',
    'Painful red tense tender swollen boil inside nasal vestibule tip or upper lip',
    [
      rx('Tab.', 'Augmentin 625 Duo + T-Bact 2% Inside Nostril', 'AMOXICILLIN + CLAVULANATE + MUPIROCIN', '625mg', '1-1-1', 'With meals', '7 days', 'STRICT INSTRUCTION: ZERO SQUEEZING OR PIN-PRICKING BOILS ON NOSE OR UPPER LIP!'),
    ],
    'Facial/valveless veins drain backward directly into brain Cavernous Sinus! Emergency ER immediately if double vision, ptosis, severe headache, high chills, or chemosis.',
    'Check Blood Sugar/HbA1c (Recurrent nasal staph boils common in DM); Urgent Contrast MRV Brain if any orbital/neuro warning sign!'),

  proto('ind-ent-laryngitis', 'Acute Viral Laryngitis & Singers Vocal Strain Recovery', 'INDIA_COMMON', 'Ophthalmology & ENT', 'J04.0', 'AAO-HNS Hoarseness / Dysphonia Guideline',
    'Strict relative Voice Rest (NO WHISPERING — whispering strains cords harder than soft voice!) + warm steam hydration (ZERO steroids/antibiotics!).',
    'Sudden hoarse raspy voice or aphonia for < 2 weeks post viral cough/shouting',
    [
      rx('Tab.', 'Dolo 650 (Discomfort only; ZERO routine antibiotics or oral steroids!)', 'PARACETAMOL', '650mg', '1-0-1 SOS', 'After meals', '3 days', 'Avoid routine Prednisolone in viral laryngitis/professionals without ENT laryngoscopy (risk vocal fold hemorrhage!)'),
    ],
    'Warm plain steam inhalation 3x/day, hydrate 2.5L water, soft gentle speaking ONLY when necessary (never whisper, shout, or clear throat!), avoid cold dairy/menthol lozenges drying mucosa.',
    'MANDATORY ENT Indirect / Video-Laryngoscopy if hoarseness persists > 4 WEEKS (or > 2 wks in ANY Smoker/Tobacco User -> Rule out Vocal Cord Carcinoma!)'),

  proto('ind-eye-chemical-splash', 'Ocular Chemical Burn (Acid / Alkali Lime-Chuna Splash — IRRIGATE FIRST!)', 'INDIA_COMMON', 'Ophthalmology & ENT', 'T26.60', 'AAO Chemical Ocular Trauma Emergency',
    'IRRIGATE CONTINUOUSLY FOR 30 MINUTES WITH 1-2 LITERS NORMAL SALINE / CLEAN TAP WATER BEFORE ANY DROP OR REFERRAL — Alkali lime/chuna burns blind fast!',
    'Sudden severe eye burning/blepharospasm immediately after battery acid, toilet Harpic, or whitewash chuna-lime lime powder splash in eye',
    [
      rx('IVF.', 'Normal Saline 0.9% (1-2 Liters Continuous Flushing Tubing + Evert Both Eyelids Cleaning Hidden Lime Chunks!)', 'ISOTONIC SALINE IMMEDIATE OCULAR IRRIGATION', '1000ml x 2', 'Flush continuously >= 30 mins until pH 7.0 litmus paper neutral -> STAT Eye Hospital!', 'Sweep fornices carefully with moist cotton swab removing solid chuna-lime paste!', 'STAT Emergency', 'Alkali (Chuna/Ammonia/Drain cleaner) penetrates cornea 10x deeper than acid — SECONDS COUNT!'),
    ],
    'DO NOT WAIT TO TEST VISUAL ACUITY BEFORE WASHING! After 30-min irrigation & checking pH ~7.0, transfer STAT to Ophthalmology for topical Cycloplegic + Antibiotic + Ascorbate/Citrate care.',
    'Post-Irrigation Conjunctival Sac pH Strip (~7.0), Slit-Lamp Fluorescein Epithelial Defect & Limbal Ischemia Grading (Roper-Hall / Dua)'),

  proto('ind-eye-retinal-detach', 'Flashes & Sudden Floaters / Retinal Tear & Detachment Emergency', 'USA_GUIDELINE', 'Ophthalmology & ENT', 'H33.00', 'AAO Posterior Vitreous / Retinal Detachment Protocol',
    'SAME-DAY Dilated Indirect Ophthalmoscopy Retina Referral (Laser retinopexy seals fresh tears preventing blinding macular detachment!).',
    'Sudden burst of new cobweb floaters, peripheral lightning flashes (photopsia), or dark falling curtain shadow over visual field',
    [
      rx('Tab.', 'URGENT SAME-DAY OPHTHALMOLOGIST / VITREORETINAL REFERRAL', 'SAME-DAY DILATED RETINAL EVALUATION', 'Urgent <24h', 'Avoid strenuous jarring jumping/heavy lifting while en route to Eye Specialist TODAY', 'Do NOT reassure away new flashes + dark curtain blindly!', 'Same-Day Referral', 'High myopes (-6D+), diabetics, eye trauma, and post-cataract patients at highest tear risk!'),
    ],
    'Macula-ON retinal detachment operated urgently within 24-48h preserves 20/20 vision; delay loses central reading vision permanently!',
    'STAT Same-Day Dilated Fundus + Scleral Depression Exam (Vitreoretinal Surgeon) +/- Ocular B-Scan Ultrasound'),

  proto('ind-eye-subconj-hem', 'Subconjunctival Hemorrhage ("Painless Bright Red Patch on Eye White")', 'INDIA_COMMON', 'Ophthalmology & ENT', 'H11.30', 'AAO Benign Red Eye Evaluation',
    'Check Blood Pressure + medication audit + gentle Artificial Tears only (reassure dramatic blood spot resorbs harmlessly like a skin bruise in 10-14 days!).',
    'Sudden bright solid red blood patch on white sclera noticed in mirror after cough/sneezing/constipation straining; ZERO pain, ZERO vision change',
    [
      rx('Drops', 'Refresh Tears 0.5%', 'CARBOXYMETHYLCELLULOSE', '10ml', '1 drop QID (mild scratchiness comfort only)', 'Blood fades green-yellow-clear naturally over 10-14 days', '7 days', 'NEVER give antibiotics or steroids for pure harmless subconjunctival blood!'),
    ],
    'Check clinic BP calmly, verify Warfarin/Apixaban/Aspirin INR if recurrent bilateral bleeds without coughing.',
    'Check Blood Pressure, Visual Acuity Check (Normal!), Slit-Lamp if blunt globe trauma (Rule out occult hyphema/rupture!), PT/INR if on Warfarin'),

  proto('ind-eye-contact-lens', 'Contact Lens Acute Red Painful Eye (Pseudomonas Keratitis Guard!)', 'USA_GUIDELINE', 'Ophthalmology & ENT', 'H16.9', 'AAO Contact Lens Keratitis Emergency',
    'REMOVE LENSES IMMEDIATELY & BRING LENS CASE FOR CULTURE + Topical Moxifloxacin/Tobramycin hourly + SAME-DAY Eye Exam (ZERO STEROIDS!).',
    'Contact lens wearer (especially overnight sleeping or tap-water rinsing!) with acute painful red eye, photophobia, white corneal spot',
    [
      rx('Drops', 'Vigamox / Moxicip 0.5% (+ Fortified Tobramycin Specialist Evaluation TODAY!)', 'MOXIFLOXACIN OPHTHALMIC', '5ml', 'STOP WEARING ALL CONTACT LENSES IMMEDIATELY -> 1 drop q1-2h while getting Same-Day Ophthalmology Slit-Lamp!', 'STRICTLY NEVER use Steroid-Antibiotic eye drops or patch contact-lens eye!', 'Same-Day Eye Specialist', 'Patching or steroid drops accelerate Pseudomonas corneal melting perforation within 24 hours!'),
    ],
    'NEVER rinse lenses in tap water, sleep in soft lenses, or swim with lenses.',
    'Same-Day Slit-Lamp Fluorescein Exam + Corneal Scraping Gram/Culture (Pseudomonas / Acanthamoeba Check!)'),

  proto('ind-eye-viral-conj', 'Adenoviral Follicular Conjunctivitis ("Seasonal Red Watery Eye Epidemic")', 'INDIA_COMMON', 'Ophthalmology & ENT', 'B30.9', 'AAO Viral Conjunctivitis Guideline',
    'Cold compresses + preservative-free Artificial Tears + strict 10-14 day contact contagion hygiene (NO unnecessary antibiotics/steroids!).',
    'Watery serous discharge starting one eye spreading to second within 48h, tender preauricular lymph node, recent URI',
    [
      rx('Drops', 'Refresh Tears 0.5% (Chill gently in fridge for comfort)', 'CARBOXYMETHYLCELLULOSE', '10ml', '1 drop 4-6 times daily', 'Cool clean wet compress 10m TDS', '10 days', 'Avoid blind Chloramphenicol/Steroid combos worsening corneal adenoviral infiltrates unless Ophthalmologist directs!'),
    ],
    'Highly contagious x 10-14 days! Separate soap/towels/pillowcases, frequent hand-sanitizer, stay home from work/school while heavy watering persists, wear dark glasses for light comfort.',
    'Examine Cornea if hazy blurred vision / severe photophobia (Subepithelial Adenoviral Infiltrates -> Ophthalmologist!)'),

  proto('ind-eye-episcleritis', 'Simple Idiopathic Episcleritis (Sectoral Painless/Mild-Ache Eye Redness)', 'INDIA_COMMON', 'Ophthalmology & ENT', 'H15.10', 'AAO Anterior Scleral Inflammation Care',
    'Chilled Artificial Tears +/- brief oral Flurbiprofen/Ibuprofen avoiding unnecessary topical steroid rebound.',
    'Young adult with bright salmon-pink sectoral wedge injection on temporal sclera, mild gritty ache (normal vision, blanches with phenylephrine)',
    [
      rx('Drops', 'Refresh Tears + Brufen 400 PRN (Mild discomfort ONLY)', 'CARBOXYMETHYLCELLULOSE + IBUPROFEN', '10ml', '1 drop QID (+/- Ibuprofen 400 BD x5d if tender)', 'Self-resolves cleanly within 1-2 weeks', '7 days', 'Differentiate carefully from DEEP BORING NIGHT-WAKING SCLERITIS (violaceous globe pain waking from sleep = Rheumatoid/ANCA Urgent Immunology Workup!)'),
    ],
    'Monitor if persistent/deep night eye pain or vision change warrants Slit-Lamp + RA/SLE vasculitis screen.',
    'Check Phenylephrine Blanching + Visual Acuity + Screen SLE/RA/Gout ONLY if recurrent frequent episodes or deep pain'),

  proto('ind-pri-bee-wasp', 'Honeybee / Wasp Sting — Localized Swelling & Stinger Scrape', 'INDIA_COMMON', 'Emergency & Toxicology', 'T63.44', 'AAAAI Hymenoptera Sting Care',
    'Scrape stinger sideways cleanly with flat credit card/blade (do NOT pinch venom sac!) + cold ice pack + Cetirizine + Hydrocortisone 1% cream.',
    'Painful red itchy swollen localized skin wheal immediately after bee or wasp sting WITHOUT systemic wheeze/lip swelling/dizziness',
    [
      rx('Tab.', 'Cetzine 10 + Ice Pack + Calamine/Hydrocortisone 1%', 'CETIRIZINE + TOPICAL COOLING', '10mg', '1 Tab Stat & HS x 3d + Ice 15m', 'Scrape honeybee barbed stinger out sideways cleanly FIRST!', '3 days', 'Large localized limb swelling (>10cm) is benign IgE late-phase inflammation (NOT cellulitis infection -> avoid blind antibiotics in first 48h!)'),
    ],
    'Return IMMEDIATELY / Emergency Ambulance if throat tightness, hoarse voice, generalized hives away from sting, wheeze, or faintness (Anaphylaxis -> IM Adrenaline STAT!).',
    'Vital signs BP/SpO2 Watch for 30-60 mins if sting near mouth/neck/multiple stings'),

  proto('ind-pri-dry-skin-winter', 'Senile Asteatotic Eczema ("Winter Dry Cracked Crazy-Paving Legs")', 'INDIA_COMMON', 'Dermatology', 'L85.3', 'AAD / IADVL Geriatric Xerosis Care',
    'Switch to fragrance-free cream cleanser + 5-min lukewarm bath + thick white petrolatum/urea moisturizer applying IMMEDIATELY onto damp skin.',
    'Elderly patient in North Indian dry winter with intensely itchy polygonal porcelain-cracked shins ("eczema craquelé")',
    [
      rx('Cream', 'Cetaphil Moisturizing / Moisturex (Urea 10% + Lactic 10%)', 'UREA + LACTIC ACID + PARAFFIN EMOLLIENT', '100g', 'Apply generously within 3 minutes after bath + bedtime nightly', 'Use Mometasone 0.1% OD x 5-7d ONLY if angry fissured redness first!', '30 days', 'Stop hot boiling baths, harsh antibacterial soaps, wool directly touching legs, & room heaters without humidifier bowl!'),
    ],
    'Replace dry-air room blower excess gently with water dish moisture; bathe alternate days with plain lukewarm water + soft syndet.',
    'Screen TSH & Blood Sugar if severe generalized pruritus out of proportion to leg dryness'),
];
