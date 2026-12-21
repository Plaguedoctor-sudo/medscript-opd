/**
 * Comprehensive Obstetrics, Gynecology, Pediatrics, Neonatology & Dermatology Protocols
 * Tailored to Indian Outpatient, Maternal-Child Health (FOGSI / IAP) & IADVL Practice
 */

import { ClinicalDiseaseProtocol, proto, rx } from './types';

export const INDIA_OBGYN_PEDS_DERM_PROTOCOLS: ClinicalDiseaseProtocol[] = [
  // --- OBSTETRICS, GYNECOLOGY & FERTILITY ---
  proto('ind-obg-anc-routine', 'Routine Antenatal Care (2nd & 3rd Trimester Supplementation)', 'INDIA_COMMON', 'Obstetrics & Gynecology', 'Z34.90', 'MoHFW / FOGSI Antenatal Care India',
    'Standard daily Iron + Folic Acid + Elemental Calcium separated strictly by >= 2 hours + Td immunization & warning counseling.',
    'Uncomplicated pregnant woman >= 14 weeks gestation for routine ANC nutrition & monitoring visit',
    [
      rx('Tab.', 'Orofer-XT (Separate by >=2h from Calcium!)', 'FERROUS ASCORBATE + FOLIC ACID', '100mg/1.5mg', '0-1-0 (Afternoon after lunch)', 'Take with lemon water (avoid tea/milk)', '30 days', 'Start after 1st trimester (14 wks+); continue 6 months postpartum!'),
      rx('Tab.', 'Shelcal-500 (NEVER co-swallow with Iron pill!)', 'ELEMENTAL CALCIUM (500MG) + VITAMIN D3', '500mg', '0-0-1 (or 1-0-1 Total 1000mg Calcium/day)', 'After dinner', '30 days', 'Pre-eclampsia reduction + fetal bone mineralization'),
    ],
    '2 doses Td vaccine (1st visit & 4 wks later if unimmunized), sleep on left lateral side in 3rd trimester, extra 350 kcal/day healthy home food, daily fetal kick awareness from 28 wks.',
    'Hemoglobin every trimester, 75g DIPSI OGTT (Booking & 24-28 wks), Urine R/M, Blood Group/Rh + ICT, HIV/VDRL/HBsAg, TSH, Anomaly Scan (18-20 wks) & Growth Scan',
    'IMMEDIATE LABOUR ROOM TRANSFER if vaginal bleeding, leaking amniotic fluid, severe headache/blurry vision, epigastric pain, high fever, or reduced fetal movements < 10 kicks/12h!'),

  proto('ind-obg-hyperemesis', 'Hyperemesis Gravidarum / Refractory Pregnancy Vomiting', 'USA_GUIDELINE', 'Obstetrics & Gynecology', 'O21.0', 'ACOG Nausea & Vomiting of Pregnancy Guideline',
    'Doxylamine-Pyridoxine foundation + Metoclopramide/Ondansetron rescue + mandatory Thiamine B1 BEFORE IV dextrose preventing Wernicke encephalopathy!',
    'Severe persistent 1st-trimester vomiting unable to retain fluids, dry tongue, > 5% weight loss, urine ketones ++',
    [
      rx('Tab.', 'Doxinate (Continue regularly, not just PRN)', 'DOXYLAMINE (10MG) + PYRIDOXINE (10MG)', '10/10mg', '1-1-2', 'Before meals & 2 HS', '14 days', 'First-line ACOG Category A foundation'),
      rx('Tab.', 'Emeset 4 (or Perinorm 10 if <5d severe acute rescue)', 'ONDANSETRON', '4mg', '1-0-1 SOS', 'Dissolve/take 30m before tiny sips', '7 days', 'Note: Give IV Thiamine 100mg + Normal Saline FIRST if dehydrated ketonuria requiring IV drip (NEVER IV Dextrose without B1!)'),
    ],
    'Dry crackers/toast BEFORE getting out of bed, tiny frequent sips ORS/ice chips, ginger tea, separate liquids from dry solid bites by 30 mins, avoid cooking oil fumes.',
    'Urine Ketones & Culture (UTI mimics/worsens NVP!), Serum Electrolytes (Na+/K+), TSH & FT4 (rule out hCG-mediated gestational thyrotoxicosis!), Pelvic Ultrasound (check Molar / Twins!)'),

  proto('ind-obg-icp', 'Intrahepatic Cholestasis of Pregnancy (ICP — Nocturnal Palm/Sole Itch)', 'INDIA_COMMON', 'Obstetrics & Gynecology', 'O26.613', 'RCOG / ACOG / FOGSI ICP Guideline',
    'Ursodeoxycholic Acid (UDCA) 300mg BD-TDS easing pruritus & lowering fetal bile-acid distress + weekly non-stress testing.',
    '3rd trimester intense nocturnal itching over palms and soles WITHOUT any skin rash, elevated Serum Bile Acids > 10-19 umol/L / ALT',
    [
      rx('Tab.', 'Udiliv 300 / Ursocol 300', 'URSODEOXYCHOLIC ACID (UDCA)', '300mg', '1-0-1 (or 1-1-1 / 15mg/kg/day)', 'After meals', 'Until delivery', 'Safe in 2nd-3rd trimester; lowers maternal pruritus & serum bile acids'),
    ],
    'Check Vitamin K/PT before delivery (cholestasis impairs fat-soluble Vitamin K!). Strict daily fetal kick counting + planned 37-39 week delivery discussion per bile acid peak.',
    'Serum Total Bile Acids (Fasting/Non-fasting!), Serial LFT (ALT/AST/Bilirubin Weekly!), PT / INR, Viral Hepatitis A/E/B/C Rule-Out, Fetal NST & Biophysical Profile Weekly',
    'Serum Bile Acids >= 40-100 umol/L carries elevated late-stillbirth risk — close obstetric fetal monitoring & timely 36-37 wk delivery planning!'),

  proto('ind-obg-threatened-abortion', 'Threatened Miscarriage / Recurrent Pregnancy Loss Progesterone Support', 'INDIA_COMMON', 'Obstetrics & Gynecology', 'O20.0', 'NICE / FOGSI Threatened Miscarriage Guideline',
    'Natural Micronized Progesterone 400mg vaginal/oral or Dydrogesterone once viable intrauterine pregnancy confirmed on USG.',
    'First-trimester mild vaginal spotting with closed cervical os and confirmed fetal cardiac activity on transvaginal ultrasound',
    [
      rx('Cap.', 'Susten 200 / Naturogest 200 (Intravaginal preferred)', 'MICRONIZED PROGESTERONE', '200mg', '1-0-1 Vaginally (400mg/d) OR Dydrogesterone 10mg BD', 'Check live intrauterine sac FIRST!', 'Up to 16 wks gestation', 'NEVER omit Anti-D Immunoglobulin 300mcg IM within 72h if mother is Rh-NEGATIVE!'),
    ],
    'Pelvic rest (avoid coitus & heavy lifting while bleeding active), report heavy clots soaking pads or unilateral cramping immediately.',
    'URGENT Pelvic/TVS Ultrasound (Rule out Ectopic Pregnancy!), Mother Blood Group & Rh Typing (Anti-D Check!), CBC, TSH (< 2.5 target in 1st Tri!)'),

  proto('ind-obg-mastitis', 'Acute Lactational Mastitis / Engorgement (Continue Breastfeeding Safe)', 'INDIA_COMMON', 'Obstetrics & Gynecology', 'O91.22', 'ABM Mastitis Spectrum Clinical Protocol 2022',
    'Continued gentle physiological breast emptying (WITHOUT aggressive deep-tissue trauma!) + Amox-Clav/Cephalexin + Ibuprofen anti-inflammatory.',
    'Lactating mother with painful red wedge-shaped swollen breast quadrant, fever > 101°F, chills',
    [
      rx('Tab.', 'Augmentin 625 Duo (Covers S. aureus & Streptococci)', 'AMOXICILLIN + CLAVULANATE', '625mg', '1-1-1', 'With meals (Safe while nursing!)', '10 days', 'Use Clindamycin 300mg QID if Penicillin allergy / MRSA'),
      rx('Tab.', 'Brufen 400 + Dolo 650', 'IBUPROFEN + PARACETAMOL', '400mg', '1-0-1 (Ibuprofen)', 'After food (Safe in breastfeeding!)', '5 days', 'Reduces ductal stromal edema aiding milk flow'),
    ],
    'KEEP BREASTFEEDING / gentle lymphatic drainage cleanly (stopping milk abruptly risks abscess!). Apply COOL packs between feeds (avoid excessive heat & aggressive deep pumping!). Correct baby latch.',
    'Breast Ultrasound immediately if fluctuant mass persists > 48h on antibiotics (Rule out Breast Abscess needing Ultrasound Needle Aspiration!)',
    'Recurrent localized refractory breast erythema/peau d orange not clearing in 2 wks demands Inflammatory Breast Carcinoma biopsy exclusion!'),

  proto('ind-obg-primary-dysmenorrhea', 'Primary Dysmenorrhea (Menstrual Cramping — Optimal PG-Inhibition)', 'INDIA_COMMON', 'Obstetrics & Gynecology', 'N94.4', 'ACOG Dysmenorrhea Committee Opinion',
    'Mefenamic Acid / Naproxen started AT FIRST CRAMP / flow onset blocking uterine prostaglandin PGF2alpha storm cleanly.',
    'Adolescent/young woman with predictable crampy suprapubic pain Days 1-2 of menses radiating to back/thighs',
    [
      rx('Tab.', 'Meftal-Spas / Naprosyn 500', 'MEFENAMIC ACID (250-500MG) / NAPROXEN', '500mg', '1-1-1 ONLY Days 1-3', 'Take AT FIRST ONSET of bleeding/pain after food', '3 days monthly PRN', 'Add Pantoprazole if gastric intolerance; Combined Oral Contraceptive Pill if contraception also desired'),
    ],
    'Lower abdominal heating pad, gentle walking/yoga stretching, rule out secondary Endometriosis if pain progressively worsens or fails 3 cycles of NSAIDs.',
    'Pelvic Ultrasound (ONLY if severe refractory pain or dyspareunia/adnexal tenderness -> Endometriosis / Adenomyosis screen)'),

  proto('ind-obg-endometriosis', 'Endometriosis Pain & Progression Suppression (Dienogest / OCP)', 'USA_GUIDELINE', 'Obstetrics & Gynecology', 'N80.9', 'ESHRE / ACOG Endometriosis Guideline',
    'Targeted progestin Dienogest 2mg OD (or continuous Combined Pill) suppressing ectopic endometrial implants & endometrioma pain.',
    'Progressive severe dysmenorrhea before menses, deep dyspareunia, cyclical dyschezia/pelvic pain, chocolate cyst on USG',
    [
      rx('Tab.', 'Endocept / Visanne (Dienogest 2mg)', 'DIENOGEST', '2mg', '1-0-0', 'Same time daily (avoid missed days)', '90 days continuous', 'Check DEXA if prolonged >1y without estrogen add-back; irregular initial light spotting settles cleanly'),
    ],
    'Exclude active desire for immediate conception prior to hormonal suppression; non-hormonal analgesia adjunct; pelvic floor physiotherapy.',
    'Transvaginal Ultrasound / MRI Pelvis (Ovarian Endometrioma, Deep Infiltrating Endometriosis, Adenomyosis), CBC, CA-125 (supportive follow-up only, nonspecific)'),

  proto('ind-obg-aub', 'Abnormal Uterine Bleeding (AUB / Heavy Menorrhagia — PALM-COEIN Workup)', 'INDIA_COMMON', 'Obstetrics & Gynecology', 'N93.9', 'FIGO / ACOG AUB Guideline',
    'Non-hormonal cycle Tranexamic + Mefenamic Days 1-5 reducing menstrual blood loss by ~50% while completing PALM-COEIN workup.',
    'Heavy prolonged periods changing soaked pads < 2 hours, passing large clots, fatigue/anemia',
    [
      rx('Tab.', 'Pause-MF / Trapic-MF (ONLY Days 1-5 of flow)', 'TRANEXAMIC ACID + MEFENAMIC ACID', '500/250mg', '1-1-1', 'After meals during heavy bleeding days only', '5 days per cycle', 'NEVER use Tranexamic in active/history DVT, stroke, or pregnancy!'),
      rx('Tab.', 'Orofer-XT (Correct heavy bleed iron loss)', 'FERROUS ASCORBATE + FOLIC ACID', '100mg', '1-0-0', 'After lunch', '60 days', 'Restores Hb depleted by menorrhagia'),
    ],
    'Track Pictorial Blood Loss Assessment Chart (PBAC) pad counts. Discuss Mirena LNG-IUS (single best medical therapy reducing bleeding >85-90%!) once structural pathology screened.',
    'Urine Pregnancy Test FIRST!, CBC + Ferritin, TSH, Coagulation PT/aPTT (if adolescent onset -> vWD!), Pelvic Ultrasound (Fibroid/Polyp/Adenomyosis), Endometrial Biopsy MANDATORY if >= 45 yrs or obese/PCOS/Lynch risk!'),

  proto('ind-obg-menopause', 'Menopause Vasomotor Hot Flashes & Genitourinary Syndrome (GSM)', 'USA_GUIDELINE', 'Obstetrics & Gynecology', 'N95.1', 'NAMS (North American Menopause Society) 2022 Guideline',
    'Low-dose vaginal Estrogen/lubricant for local dryness OR non-hormonal SSRI/Paroxetine-Escitalopram / MHT (<60y within 10y menopause, intact uterus needs Progestogen!).',
    'Perimenopausal woman 45-55y with sudden upper-body hot flushes, night sweats, vaginal dryness, sleep disturbance',
    [
      rx('Tab.', 'Pexep 12.5 CR / Nexito 10 (Non-hormonal hot-flash relief OR MHT Estradiol + Progesterone if severe <60y)', 'PAROXETINE / ESCITALOPRAM / MHT', '10mg', '1-0-0', 'After food (if non-hormonal option chosen)', '30 days', 'NOTE: If prescribing systemic MHT Estradiol with intact uterus, Progesterone MUST accompany preventing endometrial cancer!'),
      rx('Tab.', 'Shelcal-500 + Uprise-D3 Weekly', 'CALCIUM + CHOLECALCIFEROL', '500mg', '0-1-0', 'After lunch', '90 days', 'Rapid postmenopausal bone loss starts immediately — protect peak density'),
    ],
    'Layered cotton clothing, cool room/fan at night, cut spicy dinner/hot chai before bed/alcohol, pelvic Kegel exercises, weight-bearing strength training.',
    'TSH (rules out thyroid hot-flash mimic!), Mammography + Cervical Pap/HPV Co-test Screening, Fasting Lipid/HbA1c, DEXA Bone Scan, Transvaginal Ultrasound if ANY postmenopausal bleed!'),

  proto('ind-obg-hyperprolactinemia', 'Hyperprolactinemia (Galactorrhea / Secondary Amenorrhea)', 'USA_GUIDELINE', 'Obstetrics & Gynecology', 'E22.1', 'Endocrine Society Hyperprolactinemia Guideline',
    'Long-acting Cabergoline weekly normalizing serum prolactin cleanly and restoring spontaneous ovulation.',
    'Milky breast discharge in non-pregnant woman, secondary amenorrhea/oligomenorrhea, infertility',
    [
      rx('Tab.', 'Cabgolin 0.25 - 0.5mg', 'CABERGOLINE', '0.5mg', '0.5mg ONCE or TWICE weekly (Start 0.25mg BD/wk)', 'With evening dinner (reduces dizziness/nausea)', '30 days (recheck Prolactin at 4 wks)', 'ALWAYS check Urine Beta-hCG, TSH & offending drugs (Domperidone/Levosulpiride/Risperidone/Metoclopramide!) BEFORE MRI/Cabergoline!'),
    ],
    'Avoid repeated nipple squeezing/stimulation (physiologically boosts prolactin!). Discontinue Cabergoline promptly once pregnancy test becomes positive (microprolactinoma).',
    'Morning Non-Stressed Fasting Serum Prolactin (avoid breast exam/coitus 24h prior!), Pregnancy Test, TSH, Creatinine, MRI Pituitary Sella (Micro vs Macroadenoma > 10mm) +/- Visual Fields'),

  proto('ind-obg-ecp', 'Emergency Contraception (Unprotected Intercourse <= 72 Hours)', 'INDIA_COMMON', 'Obstetrics & Gynecology', 'Z30.012', 'WHO / FOGSI Emergency Contraception Protocol',
    'Single-dose Levonorgestrel 1.5mg immediately (does NOT disrupt an already implanted pregnancy; less effective if BMI > 30 -> Cu-IUD!).',
    'Requesting post-coital protection < 72-120h after unprotected intercourse or condom tear',
    [
      rx('Tab.', 'i-Pill / Unwanted-72 (Levonorgestrel 1.5mg)', 'LEVONORGESTREL', '1.5mg', '1 Tab Stat ORALLY IMMEDIATELY', 'Take right away (repeat if vomited within 2 hours!)', 'Single Dose', 'Copper-T IUD insertion within 5 days is >99% effective regardless of body weight if clinically appropriate!'),
    ],
    'Use barrier condoms until next menstrual bleed arrives; perform Urine Pregnancy Test if period delayed > 7 days; initiate regular ongoing contraception plan.',
    'Urine Pregnancy Test ONLY if current menses already overdue or delayed > 7 days post-pill'),

  // --- PEDIATRICS & NEONATOLOGY ---
  proto('ind-peds-age-who', 'Paediatric Acute Gastroenteritis (IAP/WHO ORS + 14-Day Zinc Protocol)', 'INDIA_COMMON', 'Pediatrics', 'A09', 'IAP / WHO Acute Diarrhoea National Protocol',
    'Low-osmolarity WHO ORS after every loose stool + mandatory 14-day Zinc syrup cutting severity and 3-month recurrence!',
    'Child presenting with acute watery stools, mild thirst, playful/irritable, normal tear/urine output (Some/No Dehydration)',
    [
      rx('Sachet', 'Electral ORS WHO (245 mOsm/L)', 'WHO ORAL REHYDRATION SALTS', '21.8g/1L or 4.4g/200ml', 'Plan A: 50-100ml (<2y) or 100-200ml (2-10y) after EACH stool | Plan B: 75ml/kg over 4h', 'Small frequent spoonfuls every 1-2 mins (prevents vomiting)', '5 days', 'NEVER force bottle rapidly if vomiting (wait 10m post-emesis then spoon-sip)'),
      rx('Syr.', 'Zinconia / Z&D Syrup', 'ELEMENTAL ZINC GLUCONATE', '20mg/5ml', '2.5ml OD (2-6m) OR 5ml OD (>= 6m)', 'Between feeds', '14 FULL DAYS', 'Continue Zinc for complete 14 days even after diarrhea stops! DO NOT prescribe Loperamide or routine antibiotics!'),
    ],
    'Continue breastfeeding & easily digestible home soft solids (khichdi, mashed banana, curd-rice, dal) — NEVER starve the child!',
    'Clinical Dehydration Assessment (Sensorium, Tears, Skin Pinch, Thirst), Stool Microscopy ONLY if visible blood (Dysentery -> Cefixime/Azithromycin)',
    'IMMEDIATE ADMISSION Plan C IV Ringer Lactate 100ml/kg if lethargic/unconscious, sunken eyes unable to drink, or very slow skin pinch >= 2 seconds!'),

  proto('ind-peds-croup', 'Acute Viral Croup (Laryngotracheobronchitis — Single Oral Dexamethasone)', 'INDIA_COMMON', 'Pediatrics', 'J05.0', 'AAP / IAP Croup Management Guideline',
    'Single-dose oral/IM Dexamethasone 0.15-0.6 mg/kg dramatically cutting airway subglottic edema within 2 hours (+ Nebulized Adrenaline ONLY if stridor at rest!).',
    'Toddler 6m-3yrs waking at night with harsh seal-like barking cough, hoarse cry, inspiratory stridor',
    [
      rx('Tab.', 'Decdan / Dexona Dispersible (0.15 - 0.6 mg/kg Single Dose)', 'DEXAMETHASONE', '0.6mg/kg Max 12-16mg STAT', 'Single Oral Dose Dissolvable STAT', 'Keep child calm on parent lap (crying worsens stridor!)', 'Single Dose', 'Single oral dose covers full 72h half-life! Reserve Budesonide 2mg neb if vomiting steroid'),
    ],
    'Keep toddler completely calm and upright in parent arms (agitation worsens turbulent stridor!). Cool night mist air. Seek emergency immediately if stridor present WHILE QUIETLY RESTING.',
    'Clinical Westley Croup Score + Quiet Observation (AVOID distressing tongue depressor throat exam & unnecessary X-rays in severe stridor!)',
    'Stridor at REST, suprasternal retractions, hypoxia SpO2 < 92%, or drooling/toxic appearance (Epiglottitis rule-out!) = Emergency Nebulized Adrenaline 1:1000 + ICU standby!'),

  proto('ind-peds-aom', 'Paediatric Acute Otitis Media (Severe / < 2 yrs Bilateral Earache)', 'INDIA_COMMON', 'Pediatrics', 'H66.90', 'AAP / IAP Acute Otitis Media Guideline',
    'High-dose Amoxicillin / Amox-Clav (80-90 mg/kg/day Amox component) penetrating middle ear drug-resistant S. pneumoniae cleanly.',
    'Infant/child with fever, night crying/ear tugging after URI, bulging erythematous immobile tympanic membrane on otoscopy',
    [
      rx('Syr.', 'Augmentin Duo / Clavam Dry Syrup (High-dose 90mg/kg/d Amox)', 'AMOXICILLIN + CLAVULANATE', '228.5 or 457mg/5ml', 'Weight-divided 12-hourly', 'At start of feed (shake well, keep fridge)', '7-10 days (<2y or severe) / 5-7d (>=2y)', 'Reconstituted syrup expires after 7 days'),
      rx('Syr.', 'Calpol 250 / Drops', 'PARACETAMOL PAEDIATRIC', '15mg/kg/dose', 'q6h-q8h SOS', 'After feed', '3 days', 'Crucial earache comfort over first 48h'),
    ],
    'Complete full course cleanly; keep child bottle-feeding semi-upright (lying completely flat refluxes formula into Eustachian tube!).',
    'Pneumatic Otoscopy Visualization (Bulging TM +/- Purulent Otorrhea)',
    'Post-auricular tenderness lifting pinna forward/downward = Acute Mastoiditis (Urgent ENT IV Ceftriaxone admission!).'),

  proto('ind-peds-ida-rickets', 'Childhood Iron Deficiency Anemia & Nutritional Rickets', 'INDIA_COMMON', 'Pediatrics', 'E55.0 / D50.9', 'IAP / ICMR Paediatric Nutrition Guideline',
    'Elemental Iron drops/syrup (3-6 mg/kg/day) + Stoss/Weekly Cholecalciferol + Calcium healing rachitic metaphyseal flaring cleanly.',
    'Pale irritable infant fed predominantly unfortified cow milk without iron solids, frontal bossing, widened wrists/bow legs',
    [
      rx('Drops', 'Tonoferon Drops / Haem Up Syrup', 'ELEMENTAL IRON + FOLIC ACID', '3-5 mg/kg/day Iron', 'Divided BD between feeds', 'Pair with citrus juice/vitamin C (Avoid cow milk at same time!)', '90 days', 'Continue for 2 full months AFTER hemoglobin normalizes to refill marrow ferritin!'),
      rx('Syr.', 'Uprise-D3 / Arachitol Oral (Rickets 2000-6000 IU/d or 60K/wk x 6w)', 'CHOLECALCIFEROL + CALCIUM', '60,000 IU Weekly x 6w', 'Once weekly x 6 wks (age >1yr) + Calcium 500mg/d', 'With feed', '6 weeks loading', 'Repeat Alkaline Phosphatase & Wrist X-ray in 4-6 wks verifying line of healing!'),
    ],
    'Limit whole cow/buffalo milk to <= 400ml/day after age 1 yr ("excess cow milk displaces iron & causes occult gut micro-bleed!"). Start iron-rich mashed dal, green veg, egg yolk, meat/ragi.',
    'CBC with Reticulocytes & Peripheral Smear, Ferritin, Serum Calcium, Phosphorus, Alkaline Phosphatase (Markedly raised!), 25-OH Vitamin D, AP Wrist X-Ray (Cupping/Fraying metaphysis)'),

  proto('ind-peds-constipation', 'Paediatric Functional Constipation / Encopresis Impaction', 'INDIA_COMMON', 'Pediatrics', 'K59.00', 'ESPGHAN / NASPGHAN Paediatric Constipation Guideline',
    'Polyethylene Glycol (PEG 3350) gentle disimpaction + prolonged smooth-stool maintenance breaking painful withholding cycle.',
    'Child passing giant hard painful stools <= 2/week, crossing legs holding stool in, accidental fecal soiling overflow',
    [
      rx('Syr.', 'Duphalac / PEGLEC (PEG 3350 Pediatric)', 'LACTULOSE / POLYETHYLENE GLYCOL 3350', '1-2 ml/kg Lactulose or 0.4-0.8 g/kg PEG', 'Once daily dissolved in water/juice', 'Consistent daily soft Type-4 stool target', '60-90 days minimum', 'DO NOT stop laxative early once 1st good week happens (requires >= 2 months smooth stooling to shrink stretched rectum!)'),
    ],
    '2x5 min relaxed feet-supported potty sits 20 mins AFTER breakfast and dinner ("zero scolding or punishment!"). Generous fruits/prunes/pappaya/water; reduce excess cheese/bakery snacks.',
    'Clinical exam (Check spine dimple/hair tuft + anal tone! TSH / Celiac tTG-IgA ONLY if growth failure or failure on PEG)',
    'Delayed meconium > 48h after birth or failure to thrive from infancy = Rule out Hirschsprung Disease!'),

  proto('ind-peds-impetigo', 'Impetigo Contagiosa & Ecthyma ("Honey-Crusted School Sores")', 'INDIA_COMMON', 'Pediatrics', 'L01.00', 'IDSA / IAP Childhood Pyoderma Protocol',
    'Topical Mupirocin 2% TDS for localized lesions (<5 sores); oral Cephalexin/Amox-Clav if widespread facial/scalp clusters.',
    'Golden honey-colored crusted weeping erosions around child nostrils, mouth, or minor mosquito scratches',
    [
      rx('Oint.', 'T-Bact 2% Ointment', 'MUPIROCIN OINTMENT 2%', '5g Tube', 'Gently soak off crusts with warm water, apply T-Bact TDS', 'Strictly wash hands before/after', '7 days', 'Add Oral Augmentin Duo Dry Syrup (weight-based) x 7d if extensive lesions or fever'),
    ],
    'Keep fingernails clipped very short, cover weeping sores gently for school/daycare clearance (safe 24h after starting therapy!), separate towels & bedsheets.',
    'Clinical visual diagnosis; Check post-streptococcal hematuria risk if pervasive nephritogenic Strep ecthyma'),

  proto('ind-peds-neonatal-jaundice', 'Neonatal Physiological vs Pathological Jaundice Discharge Triage Guard', 'INDIA_COMMON', 'Pediatrics', 'P59.9', 'AAP 2022 / NNF India Hyperbilirubinemia Guideline',
    'Structured Kramer visual zone + Hour-Specific Bilirubin Bhutani Nomogram Risk check + feeding frequency optimization (ZERO sunlight myths!).',
    'Newborn baby Days 2-10 with yellow face/chest skin, assessing exclusive breastfeeding intake & bilirubin trajectory',
    [
      rx('Drops', 'Vitamin D3 400 IU Drops (Universal Newborn Preventative)', 'CHOLECALCIFEROL INFANT DROPS', '400 IU/ml', '1ml ONCE daily from Day 1 through 12m', 'Direct dropper feed', '365 days', 'NOTE: Jaundice itself needs Frequent Breastfeeding 8-12x/day (NEVER give plain water/glucose water/sunlight stripping!)'),
    ],
    'Ensure >= 6-8 pale wet diapers & transition from black meconium to seedy yellow stools cleanly (hydration clears gut enterohepatic bilirubin!). NEVER apply kajal/oil or expose naked newborn to harsh afternoon sun.',
    'URGENT Total & Direct Serum Bilirubin (Plot against Age-in-Hours Phototherapy/Exchange Curves!), Mother & Baby ABO/Rh Blood Groups + Direct Coombs (DAT), G6PD Assay, Retic Count, TSH',
    'NEUROTOXIC EMERGENCY (Immediate NICU Intensive Phototherapy / Exchange Transfusion!): ANY jaundice < 24 HOURS OF LIFE, jaundice below palms/soles, pale chalky stools (Biliary Atresia if >14d!), lethargy/poor suck, or high-pitched cry!'),

  // --- DERMATOLOGY ---
  proto('ind-derm-urticaria', 'Acute & Chronic Spontaneous Urticaria ("Hives / Sheetpitti")', 'INDIA_COMMON', 'Dermatology', 'L50.1', 'EAACI / GA2LEN / EDF / IADVL Urticaria Guideline',
    'Non-sedating 2nd-generation Antihistamine (Bilastine/Cetirizine/Fexofenadine -> up-dose up to 4x daily if refractory!) avoiding chronic steroids.',
    'Sudden transient itchy raised red-white wheals disappearing within 24h & reappearing elsewhere (+/- lip angioedema)',
    [
      rx('Tab.', 'Allegra 180 / Cetzine 10 / Bilastine 20', 'FEXOFENADINE / LEVOCETIRIZINE / BILASTINE', '180mg', '1-0-0 (May safely escalate BD-QID up to 4x standard dose under review before steroids!)', 'Water only (avoid citrus juice with Fexofenadine/Bilastine!)', '21 days', 'Only add brief 3-5d Prednisolone rescue if disabling acute angioedema flare'),
    ],
    'Avoid aspirin/NSAIDs (exacerbate urticaria in 30%!), avoid tight waistbands/hot baths, identify cold/pressure/NSAID physical triggers.',
    'Acute Urticaria < 6 wks: Usually clinical (NO food allergy panels needed!); Chronic > 6 wks: CBC, ESR/CRP, TSH, Anti-TPO (Autoimmune thyroid link), Stool check if eosinophilia',
    'Wheals lasting FIXED > 24h in same spot leaving bruised discoloration = Suspect Urticarial Vasculitis (Biopsy + Complement needed!).'),

  proto('ind-derm-papular-urticaria', 'Papular Urticaria (Insect / Mosquito Bite Hypersensitivity in Kids)', 'INDIA_COMMON', 'Dermatology', 'L28.2', 'IADVL Paediatric Dermatology Guideline',
    'Evening non-sedating Antihistamine + mid-potency Mometasone short spot cream + full evening sleeve protection.',
    'Child with crops of fiercely itchy firm excoriated papules over exposed forearms, lower legs & waist (sparing diaper area)',
    [
      rx('Cream', 'Momate / Elocon 0.1% (Short 5-7d spots only)', 'MOMETASONE FUROATE', '0.1%', 'Apply tiny amount ONLY onto red papules OD-BD', 'Avoid over face/thin skin > 7d', '7 days', 'Quickly breaks inflammatory scratch-nodule cycle'),
      rx('Syr.', 'Cetzine / Atarax Syrup', 'CETIRIZINE / HYDROXYZINE PAEDIATRIC', '5mg/5ml', 'Night dose per weight', 'At bedtime', '10 days', 'Stops nocturnal scratching causing impetigo scars'),
    ],
    'Explain to parents condition stems from exaggerated allergy to harmless mosquito/flea/sandfly bites (NOT "bad blood"!). Full cotton sleeves/pyjamas evening, bed nets, de-flea pets.',
    'Clinical diagnosis (check secondary Impetigo if pus crusting -> add Mupirocin!)'),

  proto('ind-derm-eczema', 'Atopic Dermatitis / Chronic Eczema Flare & Barrier Repair', 'USA_GUIDELINE', 'Dermatology', 'L20.9', 'AAD 2023-2024 Atopic Dermatitis Guideline',
    'Aggressive fragrance-free ceramide/petrolatum emollient barrier soaking + short topical steroid flare induction -> steroid-sparing Tacrolimus maintenance.',
    'Dry pruritic eczematous flexural creases (antecubital/popliteal/cheeks) scratching at night',
    [
      rx('Cream', 'Momate / Elocon 0.1% (Trunk/Limbs Flare)', 'MOMETASONE FUROATE', '0.1%', 'Apply thin FTU film BD x 7-10d to red active plaques ONLY', 'Do NOT use on face/groin', '10 days', 'Apply generous moisturizing ointment (Venusia Max / Vaseline / Cetaphil) IMMEDIATELY within 3 minutes after lukewarm bath!'),
      rx('Oint.', 'Tacroz 0.03% / 0.1% (Face / Eyelid / Maintenance)', 'TACROLIMUS TOPICAL', '0.03% (kids) / 0.1%', 'Apply thin film BD (then 2x/wk proactive)', 'Mild transient warmth first 3 days is normal', '21 days', 'Safe steroid-sparing therapy without skin thinning or glaucoma risk near eyes'),
    ],
    'Lukewarm short 5-min bath using mild syndet bar (Dove/Cetaphil — zero harsh dettol/perfumed soap!), "Soak and Seal" moisturizer 2-3x/day even when clear!',
    'Clinical Hanifin & Rajka Criteria (Exclude Tinea Incognito / Scabies before labeling atypical eczema!)',
    'Sudden painful punched-out clustered vesicles/erosions with fever = Eczema Herpeticum EMERGENCY (Start Oral/IV Acyclovir immediately!).'),

  proto('ind-derm-melasma', 'Melasma / Facial Chloasma Hyperpigmentation Protocol (IADVL)', 'INDIA_COMMON', 'Dermatology', 'L81.1', 'IADVL / AAD Pigmentary Disorder Guideline',
    'Strict broad-spectrum iron-oxide-tinted SPF50 sunscreen (blocking UV + Visible Blue Light!) + nightly modified Kligman-style depigmenting cream for <= 8-12 weeks.',
    'Symmetrical blotchy brown-grey patches across cheeks, forehead bridge & upper lip worsening with sun/pregnancy/OCPs',
    [
      rx('Cream', 'Melacare / Triluma (Strict Nocturnal Short Course ONLY!)', 'HYDROQUINONE 2% + TRETINOIN 0.025% + MOMETASONE 0.1%', '15g Tube', 'Pea-sized thin dot AT NIGHT on dark spots ONLY', 'STOP at 8-12 weeks (switch to Azelaic Acid / Kojic-Arbutin maintenance!)', '56 days max', 'WARNING: Prolonged daily unsupervised triple-cream use > 3 months causes permanent exogenous ochronosis & telangiectasia thinning!'),
    ],
    'SUNSCREEN IS 70% OF CURE: Apply broad-spectrum SPF 50+ PA++++ (ideally Zinc/Titanium + Iron Oxide tinted) EVERY morning indoors/outdoors and reapply q3-4h! Review if OCPs/cosmetics contributing.',
    'Wood Lamp Exam (Epidermal vs Dermal depth prediction), TSH (rule out thyroid pigment link in chronic refractory cases)'),

  proto('ind-derm-vitiligo', 'Localized Vitiligo / Non-Segmental Repigmentation Starter', 'INDIA_COMMON', 'Dermatology', 'L80', 'IADVL / BAD Vitiligo Guideline',
    'Topical Tacrolimus 0.1% on face/eyelids + potent topical corticosteroid Mometasone/Fluticasone on trunk/limbs + Thyroid autoimmune screen.',
    'Chalky depigmented sharply demarcated macules over hands, lips, eyelids, elbows, or shins',
    [
      rx('Oint.', 'Tacroz Forte 0.1% (Face, Neck, Eyelids, Fold Areas)', 'TACROLIMUS OINTMENT', '0.1%', 'Apply thin film BD cleanly', 'Safe long-term facial repigmentation', '90 days', 'Combine with Narrowband UVB (NB-UVB) phototherapy 2-3x/week when spreading or >= 5% BSA!'),
      rx('Cream', 'Momate 0.1% (Trunk / Limbs early lesions)', 'MOMETASONE FUROATE', '0.1%', 'Apply thin film OD (5 days ON / 2 days OFF weekly or monthly review)', 'Check skin atrophy', '60 days', 'Short oral mini-pulse steroid (Betamethasone 5mg 2 consecutive days/wk) ONLY if rapidly spreading unstable disease!'),
    ],
    'Reassure patient & family Vitiligo is strictly non-contagious, benign, and unrelated to diet ("sour/white fish-milk food myths are completely false!"). Protect numb-white patches from sunburn.',
    'TSH + Anti-TPO Antibodies (High Thyroid Association!), CBC, FBS, Vitamin B12/D3, Wood Lamp Exam'),

  proto('ind-derm-alopecia-androg', 'Androgenetic Alopecia (Male / Female Pattern Hair Loss)', 'INDIA_COMMON', 'Dermatology', 'L64.9', 'IADVL / JAAD AGA Consensus Guideline',
    'Daily Topical Minoxidil 5% (Men) / 2-5% Foam (Women) + Oral Finasteride 1mg (Males ONLY — strict teratogen in pregnancy!).',
    'Progressive patterned bitemporal recession/vertex thinning in men OR widening central part with preserved hairline in women',
    [
      rx('Lotion', 'Mintop Forte 5% / Tugain 5%', 'MINOXIDIL TOPICAL SOLUTION', '5% w/v (60ml)', '1ml spread onto DRY scalp BD (Women: 5% foam OD or 2% BD)', 'Wash hands cleanly after; avoid dripping onto pillow/face', '120+ days', 'Warn mild temporary shedding Weeks 2-6 marks resting follicles entering growth phase; visible results take 4-6 months!'),
      rx('Tab.', 'Finpecia 1mg (MEN ONLY — Strict Pregnancy Category X!)', 'FINASTERIDE 1MG', '1mg', '1-0-0 (Males >= 18y only)', 'Daily consistent dosing', '120 days', 'Counsel rare <2% reversible sexual side effects; NEVER allow pregnant woman to handle crushed tablets!'),
    ],
    'Avoid tight traction braids/heat styling; address protein/ferritin/vitamin D nutrition; explain continuous maintenance required to retain gained density.',
    'Trichoscopy (Hair Diameter Diversity > 20%), Serum Ferritin, Vitamin D3, TSH, Female Hyperandrogenism panel (Testosterone/DHEA-S/USG) if irregular menses/hirsutism'),

  proto('ind-derm-alopecia-areata', 'Alopecia Areata ("Smooth Coin-Shaped Sudden Bald Patches")', 'INDIA_COMMON', 'Dermatology', 'L63.9', 'IADVL / BAD Alopecia Areata Guideline',
    'High-potency topical Clobetasol/Mometasone (+/- Intralesional Triamcinolone by Dermatologist) stimulating rapid hair regrowth.',
    'Sudden well-circumscribed completely smooth hairless patches on scalp or beard with broken exclamation-mark hairs',
    [
      rx('Cream', 'Tenovate / Momate Cream (Under occlusion or BD)', 'CLOBETASOL PROPIONATE / MOMETASONE', '0.05%', 'Apply thin film onto bald patch BD x 6 weeks', 'Refer Dermatologist for monthly Intralesional Triamcinolone 5mg/ml if >1 patch!', '42 days', 'Combine Minoxidil 5% lotion BD to accelerate terminal shaft regrowth'),
    ],
    'Reassure stress/autoimmune non-scarring follicle preservation (~50-80% regrow cleanly within months — NOT ringworm fungal unless scaly!).',
    'Trichoscopy (Yellow dots / Exclamation mark hairs), KOH Mount if any scale (rule out Tinea Capitis in children!), TSH / CBC'),

  proto('ind-derm-telogen', 'Telogen Effluvium (Acute Post-Dengue / Post-COVID / Postpartum Hair Shedding)', 'INDIA_COMMON', 'Dermatology', 'L65.0', 'IADVL Telogen Effluvium Protocol',
    'Strong reassurance + correcting low Serum Ferritin/Vitamin D/Protein/Thyroid without expensive unverified hair serums.',
    'Dramatic diffuse handfuls of hair shedding on brushing/washing starting exactly 2-3 months after dengue/typhoid/crash diet/delivery',
    [
      rx('Tab.', 'Orofer-XT + Biotin/Protein Nutrition (Only if Ferritin < 40-50)', 'FERROUS ASCORBATE + MULTIVITAMIN', '100mg', '1-0-0', 'After lunch', '60 days', 'Hair follicles reset spontaneously in 3-6 months once trigger resolved!'),
    ],
    'Gentle wide-tooth combing, mild shampooing, prioritize 60-75g dietary protein daily (dal, paneer, soya, eggs/fish), sleep hygiene.',
    'Hair Pull Test, CBC, Serum Ferritin (Target > 40-70 ng/mL for hair!), TSH, Vitamin D3, Vitamin B12'),

  proto('ind-derm-psoriasis', 'Chronic Plaque Psoriasis (Mild-to-Moderate Trunk & Scalp Care)', 'USA_GUIDELINE', 'Dermatology', 'L40.0', 'AAD / NPF Psoriasis Care Guideline',
    'Targeted potent topical corticosteroid + Calcipotriol (Vitamin D analogue) synergy + liberal urea/salicylic emollient.',
    'Well-demarcated raised salmon-erythematous plaques covered with thick silvery scales on elbows, knees, scalp, lower back',
    [
      rx('Oint.', 'Daivobet / Topisal 3% (Clobetasol + Calcipotriol / Salicylic)', 'CALCIPOTRIOL + BETAMETHASONE / CLOBETASOL', '15g Tube', 'Apply ONCE daily onto plaques ONLY (avoid flexures/face!)', 'Max 50-100g/wk; wear gloves or wash hands', '28 days', 'NEVER give systemic oral Prednisolone pills for Plaque Psoriasis (causes fatal Pustular Psoriasis rebound on taper!)'),
    ],
    'NEVER pick scales (Koebner trauma spawns new plaques!), warm soaking + thick petroleum moisturizer daily, screen psoriatic joint stiffness, smoking/alcohol cessation & metabolic check.',
    'PASI Assessment, Screen Joints (Psoriatic Arthritis!), FBS / HbA1c, Fasting Lipids, BP (Psoriasis carries elevated cardiovascular/metabolic syndrome risk!)'),

  proto('ind-derm-pmle', 'Polymorphous Light Eruption (PMLE — Indian Summer Sun-Exposed Neck/Forearm Allergy)', 'INDIA_COMMON', 'Dermatology', 'L56.4', 'IADVL Photodermatoses Protocol',
    'Rigorous physical sun protection + broad-spectrum sunscreen + short mild topical steroid flare suppression.',
    'Itchy grouped erythematous or slightly hypopigmented tiny papules strictly on sun-exposed outer forearms, V-of-neck & cheeks',
    [
      rx('Cream', 'Momate 0.1% (Short 7-10d flare)', 'MOMETASONE FUROATE', '0.1%', 'Apply thin layer BD on active sun bumps', 'Combine strict broad-spectrum SPF 50+ sunscreen q3h indoors/out!', '10 days', 'Add Hydroxychloroquine 200mg daily ONLY in severe seasonal UV-refractory cases'),
    ],
    'Tightly woven cotton long-sleeve clothing, wide-brimmed umbrella/hat during peak 10 AM - 4 PM sun; UVA passes through window glass so wear sunscreen indoors too!',
    'Clinical sun-distribution exam (Check ANA ONLY if systemic fever/malars/arthralgia -> rule out Subacute Cutaneous Lupus!)'),

  proto('ind-derm-lichen-planus', 'Lichen Planus (Cutaneous "5 Ps" & Oral Reticular Lacework)', 'INDIA_COMMON', 'Dermatology', 'L43.9', 'IADVL / BAD Lichen Planus Guideline',
    'Ultrapotent Clobetasol topical on skin OR Triamcinolone 0.1% oral mucosal paste (+ Hepatitis C check & drug trigger audit).',
    'Fiercely itchy violaceous flat-topped polygonal papules with Wickham white striae on wrists/ankles OR lacy white/erosive mouth sores',
    [
      rx('Cream', 'Tenovate 0.05% (Cutaneous Wrist/Ankle Plaques)', 'CLOBETASOL PROPIONATE', '0.05%', 'Apply thin film BD onto violaceous papules ONLY', 'Monitor post-inflammatory dark marks calmly', '21 days', 'For painful Oral Erosive LP: Kenacort (Triamcinolone Acetonide 0.1% Orabase) after meals!'),
      rx('Tab.', 'Atarax 10 / Cetzine 10', 'HYDROXYZINE', '10mg', '0-0-1', 'At bedtime', '14 days', 'Controls intense scratching'),
    ],
    'Avoid spicy/chilli food in oral LP; rule out culprit drugs (NSAIDs, Beta-blockers, ACEi, Thiazides, Metal tooth amalgam!) & follow chronic erosive oral LP closely.',
    'Anti-HCV ELISA (Significant association with oral/erosive Lichen Planus!), Biopsy if hyperkeratotic/ulcerated > 4 wks (rule out SCC)'),

  proto('ind-derm-pediculosis', 'Pediculosis Capitis (Head Lice Infestation in Schoolchildren)', 'INDIA_COMMON', 'Dermatology', 'B85.0', 'AAP / CDC / IADVL Pediculosis Protocol',
    'Permethrin 1% Cream Rinse (or Ivermectin 0.5% scalp lotion) Day 0 + mandatory Day 9 re-application with wet nit-combing.',
    'Intense occipital/retroauricular scalp itching, visible live nits glued firmly < 1cm from scalp hair shaft',
    [
      rx('Lotion', 'Perlice 1% Rinse (Permethrin 1% Scalp)', 'PERMETHRIN 1% W/V', '60ml', 'Apply onto damp shampooed hair (no conditioner!), wait 10 mins, rinse & WET-COMB with fine nit comb; REPEAT DAY 9', 'Avoid eyes', 'Day 0 & Day 9', 'Use oral Ivermectin 200mcg/kg (>15kg child) Day 0 & Day 9 if Permethrin resistance'),
    ],
    'Never spray toxic household insecticides/kerosene onto child hair! Wash combs/hairbrushes in hot water (55°C for 10 min); check siblings & seatmates; children return to school cleanly next morning.',
    'Visual Wet-Combing Inspection'),

  proto('ind-derm-miliaria', 'Miliaria Rubra (Severe Indian Summer Heat Rash / Prickly Heat)', 'INDIA_COMMON', 'Dermatology', 'L74.0', 'Indian Tropical Dermatology Care',
    'Cool fan/ventilated skin drying + soothing Calamine lotion + short mild Hydrocortisone ONLY if severe inflammation (no thick greasy powders blocking sweat ducts!).',
    'Stinging/prickling clusters of tiny red papulovesicles over occluded sweating back, neck, chest & skin folds',
    [
      rx('Lotion', 'Calamine Lotion (Apply lightly after cool water shower)', 'CALAMINE + MENTHOL', '100ml', 'Apply thin cooling coat TDS', 'Wear single-layer airy 100% loose cotton clothes ONLY', '7 days', 'Avoid heavy talc paste or greasy petroleum ointments occluding eccrine sweat glands further!'),
    ],
    'Cool water baths twice daily, maximize air circulation, treat secondary Staph "miliaria pustulosa" if pus heads form with topical Mupirocin.',
    'Clinical exam (Check secondary fungal/bacterial superinfection in infants)'),

  proto('ind-derm-intertrigo', 'Submammary / Inguinal Candidal Intertrigo ("Skin Fold Chafing & Yeast")', 'INDIA_COMMON', 'Dermatology', 'B37.2', 'AAD / IADVL Fold Dermatitis Protocol',
    'Dual moisture-wicking barrier drying + topical Clotrimazole/Miconazole (+ short Hydrocortisone 1% ONLY Days 1-3 if fiery painful).',
    'Beefy bright red macerated tender fold rash under breasts, abdominal pannus, or groin with classic satellite pustules',
    [
      rx('Cream', 'Candid 1% Cream + Clotrimazole Dusting Powder', 'CLOTRIMAZOLE TOPICAL', '30g Cream', 'Apply thin layer BD after patting fold DRY + gently sprinkle dusting powder daytime', 'Keep soft cotton folded handkerchief drying skin-on-skin contact!', '14 days', 'Avoid greasy occlusive creams; ALWAYS screen Blood Sugar/HbA1c in recurrent fold Candida!'),
    ],
    'Dry folds thoroughly after shower (cool hairdryer setting helpful!), breathable cotton bras/innerwear, weight management.',
    'FBS & HbA1c (Candidal intertrigo strongly flags Diabetes!), 10% KOH Pseudohyphae check'),

  proto('ind-derm-pityriasis-alba', 'Pityriasis Alba (Benign Paediatric Dry Cheeks / Vitamin-Myth Reassurance)', 'INDIA_COMMON', 'Dermatology', 'L30.5', 'IADVL Paediatric Dermatology Consensus',
    'Thick ceramide moisturizer + broad sunscreen (reassuring parents it is harmless eczema-spectrum dryness — NOT worms, vitiligo, or calcium lack!).',
    'Child presenting with 1-3 faint poorly demarcated oval pale scaly patches on cheeks/chin',
    [
      rx('Cream', 'Cetaphil / Venusia Moisturizing Cream + Soft Sunscreen', 'CERAMIDE / EMOLLIENT BARRIER', '100g', 'Apply gently over cheeks TDS + after bath', 'Use Tacrolimus 0.03% BD x 2 wks ONLY if noticeable redness/itching', '30 days', 'Reassure parents DEWORMING / CALCIUM TABS do not cure this — it heals spontaneously with moisturizing + sun protection!'),
    ],
    'Gentle soap-free face wash ONLY, sunscreen daily (makes contrast with tanned surrounding cheek fade smoothly!).',
    'Clinical exam (Rule out sharp-bordered chalky Vitiligo & anaesthetic Hansen patch if hypopigmented)'),

  proto('ind-derm-pityriasis-rosea', 'Pityriasis Rosea ("Herald Patch & Christmas-Tree Trunk Rash")', 'INDIA_COMMON', 'Dermatology', 'L42', 'IADVL / AAD Pityriasis Rosea Guideline',
    'Self-limiting 6-to-8 week spontaneous resolution; Calamine/Cetirizine ONLY for itch (AVOID steroids & screen Secondary Syphilis RPR!).',
    'Single large oval salmon-pink scaly Herald Patch followed days later by smaller collarette-scale ovals in fir-tree pattern over back/chest',
    [
      rx('Tab.', 'Cetzine 10 + Calamine Lotion (If itchy)', 'CETIRIZINE + CALAMINE', '10mg', '0-0-1 HS SOS itch', 'After dinner', '14 days PRN', 'Completely self-resolving harmless viral reactivation (HHV-6/7) — reassure patient rash clears completely in 6-8 weeks!'),
    ],
    'Lukewarm baths, loose cotton garments, reassure patient it is NOT contagious or dangerous.',
    'RPR / VDRL Serology (MUST rule out Secondary Syphilis whenever atypical trunk/palm/sole rash mimics PR!)'),

  proto('ind-derm-herpes-labialis', 'Herpes Labialis (Recurrent Lip Cold Sore / Fever Blister)', 'INDIA_COMMON', 'Dermatology', 'B00.1', 'AAD / IDSA Oral HSV Protocol',
    'Episodic 1-day high-dose Valacyclovir taken AT FIRST TINGLING PRODROME cutting healing duration cleanly.',
    'Painful burning/tingling on vermilion lip border progressing quickly to small grouped blister cluster after fever or UV sun',
    [
      rx('Tab.', 'Valcivir 1000 (Or Acivir 400 TDS x 5d)', 'VALACYCLOVIR', '2g (2x1000mg)', '2g STAT AT FIRST TINGLE + 2g 12h LATER (Single-Day 2-dose Protocol)', 'With water', '1 day (2 doses)', 'Most effective BEFORE vesicle erupts! Apply zinc lip balm SPF30+'),
    ],
    'Wash hands after touching lip; avoid kissing infants/newborns (neonatal HSV meningitis hazard!) and avoid oral sex during active blisters.',
    'Clinical characteristic lip prodrome diagnosis'),

  proto('ind-derm-aphthous', 'Recurrent Aphthous Stomatitis (Painful Mouth Canker Sores)', 'INDIA_COMMON', 'Dental & Oral Medicine', 'K12.0', 'AAOM Oral Ulcer Guideline',
    'Topical Triamcinolone 0.1% dental paste + analgesic Choline Salicylate/Lignocaine gel + screening Iron/B12/Folate/Celiac!',
    'Small round painful shallow yellowish mouth ulcers with red halo inside cheek/lip/tongue recurring frequently',
    [
      rx('Oint.', 'Kenacort 0.1% Orabase / Tess Oral Paste', 'TRIAMCINOLONE ACETONIDE 0.1% IN ORABASE', '5g', 'Pat dry & DAB lightly onto ulcer BD + AT BEDTIME (No water/food 30m!)', 'Do NOT rub — press gentle protective film!', '7 days', 'Combine Becosules-Z B-complex + Zytee/Dologel pain gel 15m before spicy/warm meals'),
    ],
    'Switch to SLS-free (Sodium Lauryl Sulfate-free) toothpaste, soft bristle brush, avoid sharp crispy chips/acidic chillies while healing.',
    'IF MAJOR/FREQUENT/COMPLEX APHTHAE: Check CBC, Serum Ferritin, Vitamin B12, Folate, Celiac tTG-IgA, HIV Screen + Biopsy any solitary ulcer non-healing > 2-3 weeks (Rule out Oral Cancer!)'),

  proto('ind-derm-warts', 'Verruca Vulgaris / Plantar Warts (Keratolytic Salicylic Protocol)', 'INDIA_COMMON', 'Dermatology', 'B07.8', 'BAD / IADVL Cutaneous Warts Guideline',
    'Nightly targeted 17% Salicylic Acid collodion paint after warm soak & gentle pumice paring avoiding surrounding normal skin.',
    'Hyperkeratotic rough cauliflower-like papule on fingers/knuckles or painful deep callus-like lesion with pinpoint black dots on sole',
    [
      rx('Lotion', 'Salactin / Duofilm Paint', 'SALICYLIC ACID (16.7%) + LACTIC ACID (16.7%)', '10ml', 'Soak wart 5m -> coat outer normal skin Vaseline -> dab 1 drop paint STRICTLY ON WART nightly', 'NEVER apply to face/genitals/diabetic neuropathic feet!', '42-84 days', 'Cryotherapy (Liquid Nitrogen) every 2-3 wks at Dermatology clinic speeds clearance'),
    ],
    'NEVER pick or trim with unsterile blade at home (autoinoculation spreads warts!), wear shower flip-flops on wet pool/temple tiles.',
    'Clinical exam confirming disrupted skin lines + thrombosed black capillary dots on gentle paring'),

  proto('ind-derm-rosacea', 'Rosacea (Central Facial Flushing, Erythema & Papulopustules)', 'USA_GUIDELINE', 'Dermatology', 'L71.9', 'NRS / AAD Rosacea Consensus Guideline',
    'Topical Azelaic Acid 10-20% or Metronidazole Gel + low-dose anti-inflammatory Doxycycline + trigger diary & SPF.',
    'Central cheek/nose persistent redness, flushing after hot tea/spicy curry/sunlight, fine telangiectasia, NO blackhead comedones',
    [
      rx('Gel', 'Aziderm 10% / 15% Gel (or Metrogyl Gel)', 'AZELAIC ACID TOPICAL', '10-15%', 'Apply thin film BD over central cheeks/nose', 'Follow with bland ceramide moisturizer & mineral SPF 50', '60 days', 'Add Doxycycline 100mg OD or Ivermectin 1% cream if inflammatory papulopustules severe; examine eyes for ocular rosacea grittiness!'),
    ],
    'Avoid hot drinks cooling slightly first, spicy chillies, alcohol, steam/sauna heat, harsh scrubs, and ALWAYS avoid OTC steroid creams (steroid-induced rosacea disaster!).',
    'Clinical absence of comedones distinguishes clearly from Acne Vulgaris'),
];
