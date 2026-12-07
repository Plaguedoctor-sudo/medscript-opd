/**
 * Comprehensive Orthopedics, Spine, Rheumatology, General Surgery, Wound Care,
 * Dental / Oral Medicine, Emergency / Toxicology / Bites & Geriatrics Protocols
 */

import { ClinicalDiseaseProtocol, proto, rx } from './types';

export const INDIA_ORTHO_SURG_DENTAL_EMERG_PROTOCOLS: ClinicalDiseaseProtocol[] = [
  // --- ORTHOPEDICS, SPINE & RHEUMATOLOGY ---
  proto('ind-orth-oa-knee', 'Osteoarthritis Knee / Hip (Symptomatic Non-Surgical Core Care)', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M17.9', 'ACR / OARSI Knee Osteoarthritis Guideline',
    'Topical Diclofenac gel + weight offloading + quadriceps strengthening + SYSADOA Diacerein/Glucosamine avoiding chronic oral NSAID kidney injury.',
    'Elderly patient with medial knee pain worse climbing stairs/squatting, morning stiffness < 30 mins, bony crepitus',
    [
      rx('Gel', 'Volini / Omnigel 1% (First-line Topical NSAID!)', 'DICLOFENAC DIETHYLAMINE GEL', '30g', 'Apply gently around knee joint TDS-QID', 'Topical beats pills safely in age >65y!', '21 days', 'Add short oral Nucoxia 60 / Paracetamol 650mg ONLY for short painful flares'),
      rx('Tab.', 'Cartigen DN / Orbon', 'DIACEREIN + GLUCOSAMINE + MSM', '50/750/250mg', '1-0-1', 'After meals', '60 days', 'May darken urine harmlessly'),
    ],
    'MANDATORY LIFESTYLE: Daily isometric straight-leg raises & quadriceps strengthening! Avoid deep Indian-style floor squatting/cross-legged sitting (use western commode seat!); cushioned sports shoes; even 5 kg weight loss cuts knee force by 20 kg!',
    'Standing Weight-Bearing AP & Lateral Knee X-Rays (Joint space narrowing, osteophytes, subchondral sclerosis)',
    'Avoid unmonitored long-term oral Diclofenac/Ibuprofen in diabetics, hypertension, or age >60 (GI bleed & CKD risk).'),

  proto('ind-orth-cervical-spond', 'Cervical Spondylosis (Mechanical Neck Strain & Stiffness)', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M47.812', 'AAOS / IOA Spine Care Guideline',
    'Ergonomic screen alignment + isometric neck strengthening + short NSAID-muscle relaxant relief.',
    'Chronic stiff painful neck radiating to trapezius worse driving/laptop use, no arm numbness',
    [
      rx('Tab.', 'Zerodol-MR / Nucoxia-MR', 'ACECLOFENAC + THIOCOLCHICOSIDE / TIZANIDINE', '100/4mg', '1-0-1', 'After food', '5 days', 'Pair with topical Diclofenac heat rub'),
    ],
    'Monitor strictly at eye level, zero sustained looking-down at smartphone ("text neck!"), single thin firm pillow supporting cervical curve, avoid unqualified roadside cracking neck manipulation!',
    'AP & Lateral Cervical Spine X-Ray (MRI strictly ONLY if arm tingling/weakness or spastic leg gait!)',
    'Losing hand dexterity / dropping objects / stumbling balance = Cervical Myelopathy (Urgent Neurosurgical decompression!).'),

  proto('ind-orth-frozen-shoulder', 'Frozen Shoulder (Adhesive Capsulitis — Diabetic High Prevalence)', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M75.00', 'AAOS Adhesive Capsulitis Guideline',
    'Gentle supervised pendulum & wall-crawl physiotherapy + tight HbA1c glycemic optimization + short analgesia allowing stretching.',
    'Insidious painful loss of active AND passive shoulder abduction & external rotation ("unable to comb back hair / fasten bra / reach back pocket"), diabetic',
    [
      rx('Tab.', 'Nucoxia 60 / Ultracet (30m before physiotherapy)', 'ETORICOXIB / TRAMADOL+PCM', '60mg', '1-0-0 (Before PT stretch)', 'After breakfast', '10 days', 'Refer Orthopedist for intra-articular Triamcinolone injection if freezing night pain refractory'),
    ],
    'Physiotherapy is MAIN CURE: Pendulum Codman swings, finger wall-climbing, towel internal rotation stretches 3x daily + moist heat before stretch. Tight Diabetes control prevents contralateral shoulder freezing.',
    'Shoulder X-Ray (Rule out glenohumeral OA/calcific tendinitis/posterior dislocation!), HbA1c & TSH (strongly linked to Diabetes & Hypothyroidism!)'),

  proto('ind-orth-plantar-fasciitis', 'Plantar Fasciitis ("First-Step Morning Heel Pain")', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M72.2', 'APMA / ACFAS Plantar Heel Pain Guideline',
    'Intrinsic calf/plantar stretching BEFORE standing + silicone heel cups/soft footwear + frozen-bottle roll massage.',
    'Sharp stabbing inferior medial heel pain on the very first morning step out of bed, easing after walking a few mins',
    [
      rx('Gel', 'Volini / Omnigel + Silicone Medial Heel Insole', 'DICLOFENAC TOPICAL GEL', '30g', 'Apply over plantar heel after frozen water-bottle roll 10 mins BD', 'Strictly wear soft-cushioned slippers EVEN INDOORS!', '21 days', 'Oral NSAID x 5d ONLY during severe flare; avoid repeated blind heel steroid injections (fat pad atrophy risk!)'),
    ],
    'STRETCH BEFORE GETTING OUT OF BED: Pull toes upward toward shin x 30 sec x 5 before touching floor; roll frozen water bottle under arch 10 min evening; NEVER walk barefoot on marble/tile floors!',
    'Clinical focal tenderness over medial calcaneal tubercle (X-ray heel spur is secondary traction, not primary cause of pain!)'),

  proto('ind-orth-tennis-elbow', 'Lateral Epicondylitis ("Tennis Elbow" Extensor Tendinopathy)', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M77.10', 'AAOS / NICE Tendinopathy Protocol',
    'Counterforce forearm strap + eccentric wrist-extensor Tyler twist exercises + topical NSAID gel avoiding steroid tendon weakening.',
    'Point pain over outer lateral elbow elbow bump worsening twisting doorknobs, wringing clothes, or lifting tea kettle',
    [
      rx('Gel', 'Volini / Diclofenac Gel + Counterforce Elbow Brace', 'DICLOFENAC DIETHYLAMINE', '30g', 'Apply cleanly QID + wear strap 2cm below lateral epicondyle during activity', 'Ice massage post-activity 10 mins', '21 days', 'ECCENTRIC wrist-extensor rehabilitation outperforms corticosteroid injections at 6-12 months!'),
    ],
    'Modify repetitive palm-down wringing/lifting posture (lift objects with palm facing UP!); avoid deep aggressive elbow friction massage.',
    'Clinical Cozen & Mill resistance pain provocation test'),

  proto('ind-orth-golfers-elbow', 'Medial Epicondylitis ("Golfer\'s Elbow" Flexor-Pronator Tendinopathy)', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M77.00', 'AAOS Forearm Tendinopathy Protocol',
    'Topical NSAID + wrist-flexor eccentric stretch + ulnar nerve screen if medial 4th/5th finger tingling.',
    'Point tenderness over inner bony elbow prominence aggravated by gripping, hammering, or wrist flexion',
    [
      rx('Gel', 'Volini Gel 1% + Wrist-Flexor Brace', 'DICLOFENAC GEL', '30g', 'Apply BD-TDS over medial epicondyle', 'Avoid aggravating grip force', '21 days', 'Check Tinel sign at cubital tunnel for co-existing ulnar neuritis'),
    ],
    'Gentle wrist-flexor stretching (palm up pulling fingers back) + ice massage after work.',
    'Elbow X-Ray if prior trauma/locking; NCS if 4th-5th finger ulnar paresthesia'),

  proto('ind-orth-dequervain', "De Quervain's Tenosynovitis (\"New Mother's Thumb & Smartphone Tendinitis\")", 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M65.4', 'ASSH Hand Tenosynovitis Guideline',
    'Thumb Spica splint resting 1st extensor compartment + topical NSAID gel (+/- Ortho tendon sheath steroid if stubborn).',
    'Radial styloid thumb-base wrist pain worse lifting baby/pan or texting (Finkelstein positive!)',
    [
      rx('Gel', 'Diclofenac Gel + Thumb Spica Wrist Splint', 'DICLOFENAC GEL 1%', '30g', 'Apply gel BD + wear Thumb Spica splint daytime 3-4 wks', 'Scoop lift infant with palms/forearms rather than thumb pinch!', '21 days', 'If lactation mother, avoid high systemic NSAIDs — splint + single sheath steroid cured >80% cleanly'),
    ],
    'Avoid repetitive smartphone thumb scrolling & thumb-up baby lifting mechanics.',
    'Finkelstein Test Clinical Confirmation (Rule out 1st CMC thumb-base OA arthritis in older adults via X-ray)'),

  proto('ind-orth-trigger-finger', 'Trigger Finger (Stenosing Flexor Tenosynovitis)', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M65.30', 'AAOS / ASSH Hand Society Guideline',
    'Nocturnal MCP extension splint + short NSAID / Orthopedist A1 pulley steroid injection curative >70-80%.',
    'Painful clicking, snapping, or temporary locked flexion of ring/thumb/middle finger morning waking, tender palm A1 nodule',
    [
      rx('Gel', 'Diclofenac Gel + Night Finger Splint', 'DICLOFENAC TOPICAL GEL', '30g', 'Splint finger straight overnight + warm morning soak', 'Schedule Orthopedist A1 pulley steroid injection if persistent snapping!', '21 days', 'Strong Diabetes association (Check HbA1c — diabetic trigger finger often prefers A1 pulley release if steroid fails!)'),
    ],
    'Warm hand soak on waking & gentle passive extension stretch (never force-snap finger violently!).',
    'HbA1c / Fasting Glucose (very high association with Indian DM!)'),

  proto('ind-orth-ankle-sprain', 'Acute Lateral Ankle Sprain Grade I-II (Ottawa Rules Cleared)', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'S93.409', 'NATA / BOA Acute Ankle Sprain Guideline',
    'POLICE protocol (Protect, Optimal Loading, Ice, Compression, Elevation) + proteolytic anti-edema + short NSAID + balance rehab.',
    'Twisted inversion ankle injury with lateral ATFL swelling & bruising, ABLE to bear weight >= 4 steps, zero bony malleolar tenderness',
    [
      rx('Tab.', 'Chymoral Forte', 'TRYPSIN + CHYMOTRYPSIN', '100K AU', '1-1-1', '30 mins BEFORE meals', '5 days', 'Clears hematoma/edema swiftly'),
      rx('Tab.', 'Zerodol-P + Volini Gel', 'ACECLOFENAC + PARACETAMOL', '100/325mg', '1-0-1', 'After food', '5 days', 'Short pain relief allowing early proprioceptive ankle alphabet exercises'),
    ],
    'Ottawa Ankle Rules CHECK FIRST! Crêpe bandage compression figure-of-8 (unwrapped tightly before sleep -> check warm toes!), ice 15m q3h x 48h, elevate leg, wobble-board proprioception starting week 2 preventing chronic ankle instability!',
    'X-Ray Ankle AP/Mortise/Lateral ONLY IF Ottawa Rules Positive (bony tenderness posterior 6cm medial/lateral malleolus, base 5th MT, navicular, or unable to walk 4 steps!)'),

  proto('ind-orth-rotator-cuff', 'Rotator Cuff Tendinitis / Subacromial Impingement Syndrome', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M75.10', 'AAOS Rotator Cuff Management Guideline',
    'Short oral NSAID/gel + scapular stabilizer + below-shoulder external-rotation PT exercises avoiding painful overhead arcs.',
    'Anterolateral deltoid pain reaching overhead or lying on affected shoulder at night, painful arc 60-120 degrees abduction',
    [
      rx('Tab.', 'Nucoxia 60 (or Aceclofenac 100 BD)', 'ETORICOXIB', '60mg', '1-0-0', 'After breakfast', '7 days', 'Controls acute subacromial bursitis pain allowing PT'),
    ],
    'Avoid repetitive overhead shelving/lifting for 3 weeks; scapular retraction & Theraband external rotation exercises; ice after exercise.',
    'Shoulder X-Ray (acromial spur) + Ultrasound/MRI Shoulder ONLY if trauma drop-arm tear or failure of 6-wk physical therapy'),

  proto('ind-orth-fibromyalgia', 'Fibromyalgia Syndrome (Widespread Chronic Pain & Fatigue)', 'USA_GUIDELINE', 'Orthopedics & Rheumatology', 'M79.7', 'EULAR / ACR Fibromyalgia Management Guideline',
    'Graded aerobic water/walking + CBT + SNRIs (Duloxetine/Milnacipran) or Pregabalin/Amitriptyline — AVOIDING opioids & steroids completely!',
    'Widespread upper/lower bilateral aching > 3 months, unrefreshing sleep, "brain fog", tender points, normal ESR/CRP',
    [
      rx('Cap.', 'Duzela 30 (or Tryptomer 10 HS)', 'DULOXETINE HYDROCHLORIDE', '30mg', '1-0-0', 'After breakfast (escalate 60mg after 2w if needed)', '30 days', 'Evidence-based central pain descending modulator; NEVER give steroids or strong opioids for fibromyalgia!'),
    ],
    'Validate real central-sensitization neurobiology calmly; start ultra-gentle graded walking (5 min -> 30 min slowly, never overdo on good days -> "pacing"!). Sleep consistency crucial.',
    'TSH, Vitamin D3, CBC, ESR/CRP (normal!), Serum Ferritin (rule out hypothyroidism/vitamin D myopathy/early RA!)'),

  proto('ind-orth-ankylosing', 'Ankylosing Spondylitis / Axial Spondyloarthritis (Young Male Low Back Stiffness)', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M45.9', 'ACR / ASAS Axial Spondyloarthritis Guideline',
    'Continuous therapeutic-dose NSAID first-line (Etoricoxib/Naproxen) + daily spinal extension exercise -> TNF/IL-17 biologic escalation if BASDAI >= 4.',
    'Young adult < 40y with insidious low back/buttock alternating pain > 3m IMPROVED WITH EXERCISE and WORSE AT NIGHT/REST + morning stiffness > 45m',
    [
      rx('Tab.', 'Nucoxia 90 / Naprosyn 500 (First-Line Disease-Modifying Spinal NSAID!)', 'ETORICOXIB / NAPROXEN', '90mg', '1-0-0 (+ Pantocid 40 OD)', 'After breakfast', '30 days (Review BASDAI at 4 wks)', 'Unlike mechanical backache, NSAIDs are primary first-line controller in axSpA — add TNF/Secukinumab biologic via Rheumatologist if >=2 NSAIDs fail!'),
    ],
    'DAILY PRONE-LYING 15 MIN & SPINAL EXTENSION SWIMMING/YOGA! Sleep flat on firm mattress with minimal thin pillow (prevent bamboo-spine kyphosis!). STRICT SMOKING CESSATION (smoking dramatically accelerates spinal fusion!).',
    'Pelvis X-Ray / MRI Sacroiliac Joints (STIR Bone Marrow Edema — Early non-radiographic axSpA!), HLA-B27 (Supportive), ESR/CRP, Ophthalmology check if acute red painful eye (Anterior Uveitis!)'),

  proto('ind-orth-psoriatic-arth', 'Psoriatic Arthritis (Asymmetric Oligoarthritis / Dactylitis)', 'USA_GUIDELINE', 'Orthopedics & Rheumatology', 'L40.50', 'ACR / GRAPPA Psoriatic Arthritis Guideline',
    'Weekly Methotrexate (skin + peripheral synovitis synergy) + short NSAID relief + screen spondylitis/enthesitis/nails.',
    'Swollen "sausage" digit (dactylitis), Achilles heel enthesitis, DIP joint pitting nails, psoriasis plaques',
    [
      rx('Tab.', 'Folitrax 10-15mg WEEKLY + Folvite 5mg', 'METHOTREXATE SODIUM', '15mg ONCE WEEKLY', '1 Day/Week (Folic acid other 6 days)', 'Strict weekly day ONLY!', '60 days', 'Never give oral Prednisolone pills abruptly (flare Pustular Psoriasis!); monitor LFT & CBC every 4 wks'),
    ],
    'Screen Cardiometabolic risk (lipids/sugar/BP), weight loss improves DMARD response cleanly.',
    'X-Ray Hands/Feet (Pencil-in-cup DIP changes), ESR/CRP, CBC, LFT, Cr, HBV/HCV/TB Latent screening pre-biologic'),

  proto('ind-orth-reactive-arth', 'Reactive Arthritis (Post-Dysentery / Post-Urethritis Triad)', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M02.9', 'BSR / API Reactive Arthritis Protocol',
    'NSAID full anti-inflammatory course + Sulfasalazine ONLY if persistent chronic synovitis > 3 months (do NOT use prolonged antibiotics once GI/STI cleared!).',
    'Acute asymmetric knee/ankle mono-oligoarthritis, heel enthesitis, red conjunctivitis, or painless balanitis 2-4 wks after diarrhea/STI',
    [
      rx('Tab.', 'Naprosyn 500 + Pan-40', 'NAPROXEN + PANTOPRAZOLE', '500mg', '1-0-1', 'After meals', '14-21 days', 'Treat preceding acute Chlamydia/Salmonella ONLY if active infection untreated; most resolve 3-6 months'),
    ],
    'Joint aspiration FIRST if hot single swollen knee (MUST rule out Septic Arthritis before assuming reactive!). Add Sulfasalazine 500mg -> 1g BD if persistent > 3m.',
    'Diagnostic Synovial Joint Aspiration (WBC/Gram/Culture — rule out Septic Arthritis!), Chlamydia/Gonorrhea NAAT, Stool Culture history, HIV Screen, HLA-B27'),

  proto('ind-orth-osteomalacia', 'Adult Osteomalacia ("Soft-Bone Proximal Weakness & Looser Zones")', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M83.9', 'ICMR / Endocrine Society Osteomalacia Guideline',
    'High-dose Cholecalciferol loading + high daily elemental Calcium normalizing severe hypophosphatemia/high ALP dramatic myopathy.',
    'Woman in veiled/indoor setting with proximal waddling difficulty rising from chair, diffuse rib/pelvis bone tenderness',
    [
      rx('Cap.', 'Uprise-D3 60,000 IU', 'CHOLECALCIFEROL', '60,000 IU', '1 Cap Weekly x 8-12 weeks -> Monthly', 'With fatty meal/milk', '8 weeks', 'Co-administer Calcium 1000mg/day (Shelcal 500 BD) — Calcium drops precipitously ("hungry bone") without simultaneous Ca!'),
    ],
    'Wait gently on heavy weight-bearing while soft bones remineralize; address malabsorption (Celiac/Renal RTA!) if refractory hypophosphatemia.',
    'Serum Calcium, Phosphorus (Low!), Alkaline Phosphatase (Markedly Elevated!), 25-OH Vitamin D, iPTH, Creatinine/Bicarbonate, X-Ray Pelvis (Looser Pseudofractures)'),

  proto('ind-orth-nocturnal-cramps', 'Idiopathic Nocturnal Leg / Calf Muscle Cramps', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'R25.2', 'AAN / Indian Primary Care Muscle Cramp Care',
    'Evening calf-wall stretches + magnesium/electrolyte & medication audit (NEVER use Quinine sulfate due to fatal thrombocytopenia/arrhythmia!).',
    'Sudden painful tight calf/foot spasm waking patient from sleep',
    [
      rx('Tab.', 'Shelcal-500 / Magnesium Bisglycinate Support', 'CALCIUM + VITAMIN D3 / ELECTROLYTES', '500mg', '0-0-1', 'Evening hydration + gentle calf stretch', '30 days', 'NEVER prescribe Quinine for benign leg cramps (FDA Boxed Hematologic/Cardiac Warning)! Audit diuretics/statins/LABA inhalers'),
    ],
    '3-minute gentle wall calf stretches strictly before bedtime; keep warm feet under loose blankets (avoid toes pointed down tightly); adequate daytime water.',
    'Serum Electrolytes (K+, Mg2+, Ca2+), Creatinine, HbA1c, TSH, Peripheral Pulse Check (exclude intermittent claudication PAD)'),

  proto('ind-orth-bursitis', 'Prepatellar ("Housemaid Knee") & Olecranon Bursitis Evaluation', 'INDIA_COMMON', 'Orthopedics & Rheumatology', 'M70.40', 'Orthopedic Soft Tissue Infection Rule-Out',
    'Distinguish non-septic friction swelling (NSAID + cushion pad) from warm tender Septic Bursitis needing aspiration & Augmentin.',
    'Fluctuant fluid swelling directly over kneecap or point of elbow (minimal pain on passive flexion)',
    [
      rx('Tab.', 'Zerodol-P (ONLY after excluding Septic Bursitis!)', 'ACECLOFENAC + PARACETAMOL', '100/325mg', '1-0-1', 'After meals', '5 days', 'If hot erythematous skin/fever -> Aseptically aspirate fluid & start Augmentin 625 TDS / Clindamycin!'),
    ],
    'Avoid kneeling directly on hard tile floors (use cushioned knee pad), avoid repeated elbow leaning on desk; avoid indiscriminate blind steroid injection if sepsis possible.',
    'Aspirated Bursal Fluid Cell Count (> 2000-5000 WBC / Gram Stain / Crystals for Gout!), Fever Check'),

  proto('ind-orth-septic-arthritis', 'Suspected Acute Septic Arthritis ("Hot Painful Single Joint" — EMERGENCY OT!)', 'USA_GUIDELINE', 'Orthopedics & Rheumatology', 'M00.9', 'BOA / IDSA Septic Arthritis Emergency',
    'IMMEDIATE arthrocentesis PRIOR to antibiotics + emergency orthopedic washout admission (delay destroys articular cartilage in 24-48h!).',
    'Acute monoarticular hot red excruciating swollen knee/hip/shoulder refusing ANY tiny passive movement + fever/chills',
    [
      rx('Tab.', 'Dolo 650 (Temporary Comfort WHILE Transferred STAT — DO NOT give Oral Antibiotic BEFORE Joint Aspiration!)', 'PARACETAMOL ANALGESIA ONLY', '650mg', '1 Tab STAT', 'Immediate Orthopedics ER Admission + Synovial Tap FIRST!', 'Urgent Admission', 'Starting blind oral antibiotics BEFORE arthrocentesis masks synovial culture making targeted ICU/OT therapy harder!'),
    ],
    'IMMOBILIZE LIMB gently and transport IMMEDIATELY to Orthopedic Emergency for Ultrasound-guided Joint Aspiration + Operative Washout + IV Vancomycin/Ceftriaxone!',
    'STAT Synovial Fluid Analysis (WBC > 50,000, >90% PMNs, Gram Stain, Culture in blood bottle, Polarized Crystals), Blood Cultures x2, CBC, ESR/CRP, X-Ray Joint'),

  // --- GENERAL SURGERY, WOUNDS & PROCTOLOGY ---
  proto('ind-surg-paronychia', 'Acute Paronychia / Infected Ingrown Toenail', 'INDIA_COMMON', 'Surgery & Wound Care', 'L60.0', 'IDSA / Primary Care Nail Fold Protocol',
    'Warm Epsom/saline soaks QID + topical Mupirocin (+ small cotton-wisp corner lift or partial wedge avulsion if nail spike burrowing).',
    'Red tender pus-swollen lateral nail fold beside great toenail or bitten fingernail',
    [
      rx('Oint.', 'T-Bact 2% (plus Augmentin 625 ONLY if spreading cellulitis/pus pocket drained)', 'MUPIROCIN 2% OINTMENT', '5g', 'Warm water soak 15m QID then gently apply T-Bact', 'Wear wide open-toe sandals!', '7 days', 'Drain fluctuant pus edge cleanly under sterile ring block/11-blade'),
    ],
    'ALWAYS trim toenails STRAIGHT ACROSS (NEVER round deep into side corners!). Wide toe-box footwear.',
    'Visual exam; Check Blood Sugar if recurrent chronic fungal Candida nail-fold paronychia!'),

  proto('ind-surg-varicose-ulcer', 'Chronic Venous Insufficiency & Varicose Stasis Ulcer Care', 'INDIA_COMMON', 'Surgery & Wound Care', 'I87.2', 'SVS / AVF Venous Ulcer Compression Guideline',
    'CHECK ARTERIAL PULSES (ABI >= 0.8) FIRST -> Graduated below-knee compression stockings (20-30 mmHg) + non-adherent moist dressing + leg elevation!',
    'Aching heavy evening calves, tortuous dilated leg veins, brownish hemosiderin hyperpigmentation & shallow gaiter ulcer above medial malleolus',
    [
      rx('Tab.', 'Daflon 500mg (Venoactive tone adjunct)', 'DIOSMIN + HESPERIDIN', '500mg', '1-0-1', 'After meals', '60 days', 'Improves microcirculatory lymphatic-venous ulcer healing alongside graduated compression!'),
    ],
    'CORNERSTONE TREATMENT: Put graduated compression stockings ON FIRST THING MORNING IN BED BEFORE LEG SWELLS (ONLY after Arterial ABI >= 0.8 confirmed!); elevate legs above heart 30m 3x/day; do NOT leave thick herbal pastes in ulcer!',
    'Venous & Arterial Color Doppler Lower Limbs (Saphenofemoral reflux + Check Arterial ABI >= 0.8 before tight bandaging!), HbA1c, Ulcer Wound Swab ONLY if spreading cellulitis'),

  proto('ind-surg-thrombophlebitis', 'Superficial Venous Thrombophlebitis (IV Cannula / Varicose Vein Cord)', 'INDIA_COMMON', 'Surgery & Wound Care', 'I80.00', 'CHEST Superficial Vein Thrombosis Guideline',
    'Topical Heparinoid gel (Thrombophob) + short NSAID/warm compress + Venous Doppler if lower limb proximal to knee (DVT extension check!).',
    'Tender palpable firm red cord along forearm IV site or superficial varicose saphenous vein',
    [
      rx('Gel', 'Thrombophob Gel / Ointment', 'HEPARIN SODIUM + BENZYL NICOTINATE', '20g Tube', 'Apply gently OVER red cord TDS (NEVER massage vigorously -> clot dislodge!)', 'Pair with Ibuprofen 400mg BD x5d + warm compress', '7 days', 'Add systemic anticoagulation (Fondaparinux 2.5mg / Rivaroxaban 10mg x45d) IF lower-limb SVT >= 5cm or < 3cm from SFJ!'),
    ],
    'Remove offending peripheral IV cannula promptly; monitor if purulent pus expresses from vein (Suppurative Thrombophlebitis -> Antibiotics!).',
    'Lower Extremity Venous Ultrasound Doppler if lower-limb varicose cord (excludes concurrent silent DVT in ~20%!)'),

  proto('ind-surg-burns', 'Minor Superficial Partial-Thickness Domestic Burn (Indian Home Scalds < 10% TBSA)', 'INDIA_COMMON', 'Surgery & Wound Care', 'T30.0', 'ISBI / ABA Outpatient Minor Burn Guideline',
    '20-minute COOL (never ice!) running tap water FIRST -> Sterile gentle saline wash -> Silver Sulfadiazine 1% sterile non-adherent dressing + TT.',
    'Small localized <5-10% TBSA blistered painful erythema from boiling milk/tea/pressure-cooker steam scald (NO face/hand/genital/airway burns!)',
    [
      rx('Cream', 'Silverex / Burnheal (Silver Sulfadiazine 1%)', 'SILVER SULFADIAZINE 1% W/W', '20g Tube', 'Clean gently -> apply 2mm layer sterile gauze non-adherent wrap daily/alternate day', 'Avoid Sulfa/G6PD sensitivity on huge surfaces (use Bacitracin/Mupirocin on small face!)', '10 days', 'Do NOT pop intact small blisters cleanly; NO oral prophylactic antibiotics needed in clean minor burns!'),
      rx('Tab.', 'Dolo 650 (plus Tetanus Toxoid 0.5ml IM Check!)', 'PARACETAMOL', '650mg', '1-1-1 SOS', 'After food', '5 days', 'Adequate pain control 30 mins prior to dressing change'),
    ],
    'STRICTLY NEVER APPLY toothpaste, ink, potato peel, cow dung, ghee, or ice to fresh burns! Refer BURNS CENTER IMMEDIATELY if >= 10% child / >= 15% adult, face/hands/feet/perineum/circumferential burns, or soot/singed nasal hairs!',
    'TBSA Lund-Browder / Rule-of-9% Estimation, Tetanus Immunization Status'),

  proto('ind-surg-balanoposthitis', 'Acute Balanoposthitis (Glans / Foreskin Erythema & Diabetes Screen)', 'INDIA_COMMON', 'Surgery & Wound Care', 'N48.1', 'BASHH / USI Genital Dermatology Protocol',
    'Gentle warm saline hygiene + topical Clotrimazole 1% (or low-potency Hydrocortisone+Clotrimazole BD x5-7d) + MANDATORY Diabetes/HbA1c test!',
    'Red itchy swollen painful glans penis and foreskin inner prepuce with curdy smegma discharge, fissured tight ring in uncircumcised man',
    [
      rx('Cream', 'Candid 1% Plain (or Candid-B max 5-7d if marked erythema)', 'CLOTRIMAZOLE TOPICAL', '15g', 'Retract gently (NEVER force if swollen tight!), wash warm water, pat dry & apply BD', 'Keep completely dry post-void!', '10 days', 'ALWAYS order Blood Sugar/HbA1c — candidal balanoposthitis is frequently the FIRST presenting clue of Indian Type 2 Diabetes!'),
    ],
    'Gentle retraction hygiene ONLY; DO NOT use harsh antiseptic soaps/Dettol on delicate mucosa; Urology circumcision assessment once acute flare settles if fibrotic phimosis persists.',
    'MANDATORY Fasting Blood Sugar & HbA1c, Subpreputial Swab / STI Screen (VDRL/HIV) if ulcerative/purulent discharge'),

  proto('ind-surg-pilonidal', 'Infected Pilonidal Sinus (Acute Post-Drainage Dressing & Hair Hygiene)', 'INDIA_COMMON', 'Surgery & Wound Care', 'L05.01', 'ASCRS Pilonidal Disease Guideline',
    'Prompt surgical Incision & Drainage off midline + meticulous sacrococcygeal gluteal-cleft hair clipping/shaving healing sinus cleanly.',
    'Painful fluctuant midline swelling at top of natal cleft above anus oozing foul pus/serosanguinous discharge',
    [
      rx('Tab.', 'Augmentin 625 Duo (Strictly if cellulitis/fever post-drainage)', 'AMOXICILLIN + CLAVULANATE', '625mg', '1-1-1', 'With meals', '5-7 days', 'Simple I&D drainage is primary cure; antibiotics reserved for surrounding erythema'),
    ],
    'Keep natal cleft completely hair-free via weekly gentle electric clipper trim/laser depilation, twice-daily clean shower flush + dry dressing, avoid prolonged tight hard sitting ("jeep-driver disease!").',
    'Surgical Evaluation for definitive excision/flap procedure once acute infection settles'),

  proto('ind-surg-rta-abrasion', 'Acute Road Traffic Accident (RTA) Asphalt Abrasion & Laceration Dressing', 'INDIA_COMMON', 'Surgery & Wound Care', 'T14.8', 'ATLS / WHO Primary Wound Management',
    'Copious pressurized Normal Saline grit-scrubbing (preventing permanent traumatic asphalt tattooing!) + Povidone-Iodine + TT booster check + non-adherent dressing.',
    'Dirty road-gravel scraped knee/elbow/forearm laceration within hours of bike/scooter skid',
    [
      rx('Inj.', 'Tetanus Toxoid (Td / TT 0.5ml IM)', 'TETANUS TOXOID', '0.5ml', '0.5ml IM Stat Deltoid (+ TIG Human Immunoglobulin 250 IU IM if dirty soil wound AND <3 prior lifelong doses!)', 'Verify past tetanus booster history carefully', 'Single dose', 'Add Augmentin 625mg TDS x 5d if deep devitalized soil contamination/crush injury'),
      rx('Tab.', 'Chymoral Forte + Dolo 650', 'TRYPSIN-CHYMOTRYPSIN + PARACETAMOL', '100K AU + 650mg', '1-1-1 (30m before meal) + PCM SOS', 'Soft gauze moist tulle dressing', '5 days', 'Keep non-adherent Paraffin gauze (Jelonet/Bactigras) preventing raw granulation tear at dressing change!'),
    ],
    'Keep dressed limb dry & elevated; return IMMEDIATELY if spreading warmth, increasing throb, fever, or foul pus at 48h.',
    'X-Ray Underlying Limb/Joint if bony tenderness/deformity, Check Neurovascular Distal Pulse/Sensation cleanly!'),

  // --- DENTAL & ORAL MEDICINE ---
  proto('ind-dent-pulpitis', 'Acute Irreversible Pulpitis & Periapical Dental Abscess Bridge', 'INDIA_COMMON', 'Dental & Oral Medicine', 'K04.7', 'ADA / AAE Dental Pain & Antibiotic Guideline',
    'Potent short-term Ketorolac/Ibuprofen analgesia + drainage/endodontic root-canal referral (Antibiotics ONLY if facial swelling/fever/spread!).',
    'Severe nocturnal throbbing toothache worse biting/hot tea, tender percussion +/- localized gingival/cheek swelling',
    [
      rx('Tab.', 'Ketorol-DT 10 (Short <= 3-5 days MAX!)', 'KETOROLAC TROMETHAMINE', '10mg', '1-0-1 (or TDS)', 'Dissolve in water AFTER food', '3-5 days max', 'Use Paracetamol+Ibuprofen alternating if CKD/ulcer prevents Ketorolac'),
      rx('Tab.', 'Augmentin 625 Duo (ONLY if systemic fever, cellulitis, or spreading swelling!)', 'AMOXICILLIN + CLAVULANATE', '625mg', '1-1-1', 'With meals', '5 days', 'Definitive Dentist RCT / Extraction cures source — pills alone only temporize!'),
    ],
    'Urgent Dentist visit within 24-48h for Pulpectomy / I&D / Extraction! Warm salt-water rinses after meals.',
    'Dental IOPA / OPG X-Ray (Urgent Maxillofacial Hospital Transfer if floor-of-mouth tongue elevation, trismus, fever, dysphagia -> Ludwig Angina airway threat!)'),

  proto('ind-dent-pericoronitis', 'Acute Pericoronitis (Impacted Lower Wisdom Tooth Operculum Inflammation)', 'INDIA_COMMON', 'Dental & Oral Medicine', 'K05.21', 'ADA / OMFS Pericoronitis Protocol',
    'Chlorhexidine mouthwash irrigation beneath gum flap + warm saline rinses + Amox-Clav + Metronidazole if trismus/lymphadenopathy.',
    'Painful swollen red gum flap overlying partially erupted lower 3rd molar, biting soreness, bad taste, mild jaw stiffness',
    [
      rx('Lotion', 'Hexidine 0.2% Mouthwash', 'CHLORHEXIDINE GLUCONATE', '150ml', '10ml warm rinse/flush BD after meals', 'Wait 30 mins post-toothbrushing; spit cleanly', '7 days', 'Add Augmentin 625 BD-TDS + Metronidazole 400mg BD ONLY if fever, cheek swelling, or trismus'),
      rx('Tab.', 'Zerodol-P', 'ACECLOFENAC + PARACETAMOL', '100/325mg', '1-0-1', 'After food', '5 days', 'Analgesic ease until dental operculectomy/3rd molar extraction assessment'),
    ],
    'Avoid chewing tough crispy food on affected side, warm isotonic salt rinses 4-6x daily, schedule Dentist extraction review once acute trismus subsides.',
    'Dental OPG X-Ray assessing 3rd molar impaction angle & nerve canal proximity'),

  proto('ind-dent-osmf', 'Oral Submucous Fibrosis (OSMF — Pre-Malignant Pan Masala / Gutkha Habit)', 'INDIA_COMMON', 'Dental & Oral Medicine', 'K13.5', 'ICMR / IDA Oral Potentially Malignant Disorder Protocol',
    'MANDATORY IMMEDIATE ZERO ARECA-NUT / GUTKHA CESSATION + Antioxidant/Lycopene + graduated jaw-opening exercises + biopsy watch!',
    'Progressive burning mouth intolerance to chillies, blanched marble-white stiff buccal bands, shrinking mouth opening (trismus) in betel-nut/gutkha chewer',
    [
      rx('Cap.', 'LycoRed / Antoxid (Supportive Antioxidant Micronutrient)', 'LYCOPENE + BETA-CAROTENE + ZINC + SELENIUM', '1 Cap', '1-0-1', 'After meals', '60 days', 'NOTE: Permanent Areca Nut / Supari / Gutkha / Paan Masala termination is ONLY true way to halt ~7-13% Malignant Oral Cancer transformation!'),
    ],
    'STRICT ZERO GUTKHA/SUPARI/PAN MASALA/TOBACCO FOR LIFE! Perform daily ice-cream-stick stacked mouth-opening stretches 5 mins TID; refer OMFS/ENT specialist for intralesional steroid-hyaluronidase or immediate punch biopsy of ANY non-healing ulcer/red erythroplakia patch!',
    'Measure Baseline Inter-Incisal Mouth Opening (mm), Toluidine Blue / Brush or Punch Biopsy of suspicious indurated/ulcerated patches'),

  proto('ind-dent-gingivitis', 'Chronic Gingivitis & Aggressive Periodontitis Care', 'INDIA_COMMON', 'Dental & Oral Medicine', 'K05.10', 'ADA Periodontal Care Guideline',
    'Dental ultrasonic scaling + 14-day Chlorhexidine 0.2% mouthwash + Metronidazole/Doxycycline ONLY if necrotizing ANUG ulcers.',
    'Bleeding gums on toothbrushing, swollen red interdental papillae, calculus tartar buildup, loose teeth',
    [
      rx('Lotion', 'Hexidine / Rexidin Mouthwash 0.2%', 'CHLORHEXIDINE GLUCONATE', '150ml', '10ml swish 30 seconds BD (Max 2 wks -> stain prevention)', 'Wait 30m after brushing; do NOT rinse water right after', '14 days', 'Schedule professional ultrasonic scaling + root planing!'),
    ],
    'Modified Bass gentle soft-bristle brushing technique twice daily, interdental flossing, tight Diabetes HbA1c control ("periodontitis & diabetes mutually worsen each other!"), stop smoking/paan.',
    'Fasting Blood Glucose / HbA1c (Bidirectional Diabetic Periodontitis Screen!), Dental Periodontal Charting & OPG'),

  // --- EMERGENCY, ENVENOMATION, TOXICOLOGY & GERIATRICS ---
  proto('ind-emg-snakebite', 'Snakebite Envenomation Stabilization & Polyvalent ASV Emergency Protocol', 'INDIA_COMMON', 'Emergency & Toxicology', 'T63.00', 'MoHFW Standard Treatment Guidelines Snakebite India',
    'Immobilize limb calmly + rapid hospital Polyvalent Anti-Snake Venom (10 Vials IV) if 20WBCT incoagulable OR neurotoxic ptosis (NEVER tourniquet/incise!).',
    'History of snakebite (Cobra/Krait neurotoxic ptosis/dyspnea OR Russell/Saw-scaled Viper fang marks/oozing)',
    [
      rx('Inj.', 'Polyvalent Anti-Snake Venom (ASV — 10 Vials STAT IV Over 1h in Hospital)', 'EQUINE POLYVALENT ANTIVENOM (BIG 4 INDIA)', '10 Vials (100ml reconstituted)', '10 Vials in 200-500ml NS IV over 60 mins (Hospital Standby Adrenaline 1:1000 for reactions!)', 'Same 10 vials dose for children too! Test dose NOT needed', 'Emergency Transfer', 'Add Neostigmine + Atropine ONLY if neurotoxic Cobra ptosis; DO NOT waste time cutting/sucking wound or tying tight arterial tourniquet!'),
    ],
    'IMMEDIATE EMERGENCY TRANSPORT! Immobilize bitten limb cleanly like a fracture on splint at heart level ("Right - Reassure, Immobilize, Get to Hospital, Tell Doctor!"). Remove tight rings/bangles before swelling!',
    'STAT 20-Minute Whole Blood Clotting Test (20WBCT — Clean new dry glass test tube!), Continuous Ptosis/Single Breath Count/SpO2 Watch q15m, CBC, PT/INR, Creatinine, Urine Myoglobin/Hb',
    'NEVER tie tight rope/tourniquets (causes ischemic limb gangrene & amputation!), NEVER give IM injections or NSAIDs/Aspirin in hemotoxic viper bites!'),

  proto('ind-emg-scorpion', 'Red Scorpion Sting Envenomation (Prazosin — Life-Saving Autonomic Storm Guard)', 'INDIA_COMMON', 'Emergency & Toxicology', 'T63.2', 'Dr. H.S. Bawaskar / ICMR Indian Red Scorpion Protocol',
    'Immediate oral non-sustained Prazosin 1mg STAT (repeatable q3-6h per BP/pulmonary edema) reversing fatal catecholamine alpha-storm!',
    'Excruciating local sting pain followed by cold sweats, priapism, vomiting, hypertension or pink frothy pulmonary edema in rural India',
    [
      rx('Tab.', 'Prazopress 1mg PLAIN Immediate-Release (NOT XL/SR!)', 'PRAZOSIN HYDROCHLORIDE PLAIN', '1mg (0.5mg pediatric)', '1mg Oral STAT IMMEDIATELY (Keep patient lying supine -> check BP/HR q30m!)', 'Repeat 1mg q3-6h until extremities warm up & pulse normalizes', 'Urgent Monitoring', 'Physiological antidote reversing alpha-mediated coronary spasm & pulmonary edema! Pair local ring block Lignocaine 2% plain (no adrenaline!) for severe sting pain'),
    ],
    'Keep patient resting flat supine (first-dose orthostatic drop watch!). Transport urgently to monitored bed; DO NOT give Atropine or Steroids blindly (Atropine exacerbates sympathetic storm & pulmonary edema!).',
    'Hourly Vitals BP/HR/SpO2/Chest Auscultation (Basal creps = Urgent ICU Pulmonary Edema!), 12-Lead ECG (Myocarditis / ST changes!), Troponin-I, Blood Glucose'),

  proto('ind-emg-op-poison', 'Organophosphate / Carbamate Pesticide Poisoning (Atropine + 2-PAM Emergency)', 'INDIA_COMMON', 'Emergency & Toxicology', 'T60.0', 'ICMR / WHO Pesticide Toxicology Guideline',
    'PROTECT AIRWAY & SUCTION FIRST + Doubling-dose IV Atropine every 5 mins until "SLUDGE/Chest Clear + HR > 80" + Pralidoxime IV infusion!',
    'Cholinergic "DUMBELS/SLUDGE" crisis (pinpoint miosis, bronchorrhea crackling lungs, sweating, bradycardia, fasciculations, pesticide odor)',
    [
      rx('Inj.', 'Atropine Sulphate (Doubling IV Bolus q5m) + Neopam (2-PAM)', 'ATROPINE + PRALIDOXIME CHLORIDE', '0.6mg/ml & 500mg/20ml', 'Atropine 1.8-3mg IV bolus -> DOUBLE q5m until lungs clear dry + Pralidoxime 2g IV over 30m -> 500mg/hr', 'Wash skin & remove soaked clothes safely wearing gloves FIRST!', 'Emergency ICU', 'Never wait for laboratory confirmation in classic SLUDGE syndrome — oxygen + atropinization saves lives!'),
    ],
    'Remove all contaminated clothes, triple-wash skin & hair with soap-water wearing protective gloves/apron so clinical staff stay safe; avoid milk/oils orally; urgent Poison ICU admission (Intermediate syndrome neck-weakness respiratory watch Days 2-4!).',
    'Pulse Oximetry, ABG, Chest Auscultation, Serum Pseudocholinesterase Level, Electrolytes, ECG, Creatinine'),

  proto('ind-emg-anaphylaxis', 'Acute Anaphylaxis Emergency Protocol (IM Adrenaline 1:1000 FIRST!)', 'USA_GUIDELINE', 'Emergency & Toxicology', 'T78.2', 'WAO / AAAAI / Resuscitation Council Anaphylaxis Guideline',
    'IM Adrenaline 0.5mg (1:1000) into ANTEROLATERAL THIGH IMMEDIATELY FIRST-LINE (NOT Antihistamine/Steroid first!)',
    'Rapid onset generalized urticaria/angioedema + wheeze/stridor/hoarseness OR hypotension/collapse mins after drug/vaccine/sting/food',
    [
      rx('Inj.', 'Adrenaline 1:1000 (1mg/ml Ampoule — NEVER 1:10,000 unless arrest!)', 'EPINEPHRINE 1:1000 INTRAMUSCULAR', '0.5mg Adult (0.01 mg/kg Child Max 0.5mg)', '0.5ml IM ANTEROLATERAL THIGH STAT (Repeat q5-15m if shock/stridor persists!)', 'Lie supine legs elevated (sitting/upright too early causes empty-ventricle arrest!)', 'STAT Emergency', 'High-flow O2 15L/min + rapid IV Normal Saline 500-1000ml bolus + Adjunctive Hydrocortisone 200mg IV & Avil 2ml IV ONLY AFTER Adrenaline!'),
    ],
    'OBSERVE IN MONITORED ER MINIMUM 6-12 HOURS for delayed Biphasic Anaphylaxis rebound! Prescribe medical alert card & allergist referral.',
    'Continuous BP, ECG, SpO2, Peak Flow, Serum Tryptase within 1-3h post-event if diagnostic confirmation needed'),

  proto('ind-emg-heatstroke', 'Exertional / Classic Heat Stroke Emergency (Indian Summer Heatwave)', 'INDIA_COMMON', 'Emergency & Toxicology', 'T67.0', 'NDMA Heatwave Guideline India / WMS',
    '"Cool First, Transport Second" (Evaporative Mist-Fan / Ice-Towel Axilla-Groin-Neck Cooling to < 39°C) — Paracetamol DOES NOT WORK!',
    'Hot dry/sweaty skin, core temperature > 40°C (104°F), delirium/confusion/seizures during May-June outdoor heat',
    [
      rx('IVF.', 'Cooled Normal Saline 0.9% IV Resuscitation', 'NORMAL SALINE 0.9% + EVAPORATIVE RAPID COOLING', '1000ml', 'Cold ice-packs in neck/axillae/groin + tepid water spray under high fan + IV NS bolus', 'STOP active icy cooling once Temp reaches 38.5-39°C avoiding hypothermia overshoot', 'Emergency ICU', 'NOTE: Antipyretics (Paracetamol/Ibuprofen) FAIL in heatstroke (hypothalamus unbroken!) & worsen liver/kidney injury!'),
    ],
    'Strip excess clothing completely in shaded cool space, monitor urine output carefully (rhabdomyolysis AKI common!).',
    'Core Rectal Temp, Electrolytes (Na+/K+), Creatinine, CPK (Rhabdomyolysis!), LFT, PT/INR (DIC!), Blood Glucose'),

  proto('ind-emg-acs-loading', 'Suspected Acute Coronary Syndrome (ACS / STEMI) Pre-Hospital Loading', 'USA_GUIDELINE', 'Emergency & Toxicology', 'I21.9', 'ACC / AHA STEMI / NSTEMI Emergency Loading Protocol',
    'STAT 12-Lead ECG < 10 mins + Chewable Non-Enteric Aspirin 300-325mg + P2Y12 Ticagrelor 180 / Clopidogrel 300 + Atorvastatin 80 + Urgent Cath-Lab / Thrombolysis!',
    'Crushing retrosternal chest heaviness > 20 mins radiating to left arm/jaw/epigastrium, cold diaphoresis, dyspnea',
    [
      rx('Tab.', 'Ecosprin 325mg CHEWED + Clopilet 300mg (4x75mg) + Atorva 80mg STAT', 'ASPIRIN + CLOPIDOGREL (OR TICAGRELOR 180) + ATORVASTATIN', '325/300/80mg', 'CHEW Aspirin + swallow Clopidogrel & Atorvastatin IMMEDIATELY while calling Cardiac Ambulance', 'Avoid thrombolytic contraindication & check inferior-RV MI BP before giving sublingual Sorbitrate!', 'STAT Pre-Transfer', 'DO NOT give sublingual NTG if SBP < 90, Bradycardia < 50, RV Infarction, or PDE5i Sildenafil/Tadalafil taken < 48h!'),
    ],
    'DO NOT let patient walk or drive themselves! Continuous defibrillator ambulance transfer directly to Primary PCI Cath Lab (Door-to-Balloon < 90m) or Thrombolysis center (< 30m). Give O2 ONLY if SpO2 < 90%!',
    'STAT 12-Lead ECG (Repeat q15m if initial normal & pain ongoing + V4R/V7-9!), STAT Troponin-I/T, Blood Sugar, Electrolytes/Cr, Chest X-Ray (Rule out Aortic Dissection before thrombolysis!)'),

  proto('ind-emg-dka-triage', 'Diabetic Ketoacidosis (DKA) / HHS Pre-Transfer ICU Resuscitation Check', 'USA_GUIDELINE', 'Emergency & Toxicology', 'E10.10', 'ADA Hyperglycemic Crises 2024 Consensus',
    'IMMEDIATE 1 Liter IV 0.9% Normal Saline FIRST HOUR + CHECK SERUM POTASSIUM BEFORE STARTING INSULIN DRIP!',
    'Polyuria/vomiting, Kussmaul rapid deep air-hunger, fruity acetone breath, abdominal pain, drowsiness, RBS > 250-300 + Ketones',
    [
      rx('IVF.', 'Normal Saline 0.9% (500-1000ml 1st Hour Stabilization)', 'ISOTONIC 0.9% NACL FLUID RESUSCITATION', '1000ml IV', '15-20 ml/kg (~1 L) IV over 1st hour WHILE awaiting Serum K+ result prior to IV Regular Insulin 0.1 U/kg/hr!', 'NEVER start IV Insulin if Serum K+ < 3.3 mEq/L (give KCl replacement FIRST or risk fatal cardiac arrest!)', 'Emergency ICU Transfer', 'Hunt & treat infection trigger (UTI, pneumonia, foot sepsis, missed insulin)!'),
    ],
    'Transport urgently to Monitored ICU for hourly glucose, q2-4h K+/venous pH/anion-gap electrolyte tracking, switch IV NS to 5% Dextrose-0.45% Saline once RBS <= 200 mg/dL!',
    'STAT Capillary Glucose & Blood/Urine Ketones, Venous Blood Gas (pH/HCO3-), Serum Electrolytes (K+, Na+, Anion Gap!), Renal Cr, CBC, ECG, Urine/Blood Cultures, Chest X-Ray'),

  proto('ind-emg-ams-ladakh', 'Acute Mountain Sickness (AMS) Prophylaxis & Rapid Ascent (Himalaya/Leh-Ladakh)', 'INDIA_COMMON', 'Emergency & Toxicology', 'T70.29', 'Wilderness Medical Society (WMS) Altitude Guideline',
    'Gradual staged acclimatization + prophylactic Acetazolamide 125mg BD starting 24h pre-ascent (Sulfa check!) + Immediate Descent for HAPE/HACE.',
    'Traveler ascending > 2500-3500m developing bifrontal throbbing headache, insomnia, anorexia, dizziness',
    [
      rx('Tab.', 'Diamox 250mg (Half Tab 125mg BD)', 'ACETAZOLAMIDE', '125mg', '0.5 Tab (125mg) Morning & Evening', 'Start 24h BEFORE ascending >3000m; continue first 48h at max sleeping elevation', '4-5 days', 'Causes harmless finger/lip tingling & carbonated drinks tasting flat! Pair Ibuprofen 400mg/Paracetamol for altitude headache'),
    ],
    'GOLDEN RULES OF ALTITUDE: Never ascend higher with active AMS symptoms! Sleep no > 300-500m higher/night above 3000m; hydrate >= 3-4L/day; ZERO alcohol/sleeping pills first 48h!',
    'Pulse Oximetry SpO2 Check (Watch extreme desaturation + pink frothy sputum/crackles = HAPE -> Immediate Nifedipine SR 30mg + DESCENT!; Ataxia/drunken staggering/confusion = HACE -> Dexamethasone 8mg STAT + IMMEDIATE DESCENT!)'),

  proto('ind-ger-frailty', 'Geriatric Frailty, Sarcopenia & Fall-Prevention Comprehensive Review', 'INDIA_COMMON', 'General Medicine', 'R54', 'ICFSR / AGS Geriatric Fall & Deprescribing Guideline',
    'High-protein leucine nutrition + Vitamin D3 sufficiency + STOPP/START deprescribing sedatives/anticholinergics/polypharmacy!',
    'Elderly > 70y with slow gait, unintentional weight/muscle loss, recurrent stumbles/falls, >= 6 daily pills',
    [
      rx('Tab.', 'Shelcal-500 + Uprise-D3 Weekly (Only if Vit D low — >=800-1000 IU/d)', 'CALCIUM + CHOLECALCIFEROL', '500mg', '0-1-0', 'With lunch', '90 days', 'Avoid giant intermittent megadoses >300K IU (associated with paradoxical falls!); review & stop unnecessary Benzos/Sulfonylureas/Alpha-blockers/Sedating Antihistamines!'),
    ],
    'Daily progressive resistance strength + sit-to-stand balance exercises, non-slip bathroom mats & nightlight hall, grab bars, 1.2 g/kg daily protein spread evenly across 3 meals!',
    'Medication Brown-Bag Deprescribing Audit, Orthostatic BP, Timed Up-and-Go (TUG) Fall Screen, Visual Acuity/Cataract & Hearing Screen, CBC/TSH/B12/Vit D/Renal Cr'),

  proto('ind-ger-bedsore', 'Pressure Injury / Bedsore Prevention & Stage I-II Moist Wound Care', 'INDIA_COMMON', 'Surgery & Wound Care', 'L89.90', 'EPUAP / NPIAP Pressure Ulcer Guideline',
    'Strict 2-hourly 30-degree lateral turning offload + pressure-redistributing air/foam mattress + clean moist Hydrocolloid/Mupirocin dressing.',
    'Bedbound stroke/hip-fracture elder with non-blanchable sacral/heel redness or shallow dermal abrasion',
    [
      rx('Oint.', 'T-Bact 2% (Infected superficial edge ONLY) + Clean Saline Moist Hydrocolloid/Paraffin Dressing', 'MUPIROCIN / MOIST WOUND BARRIER', '5g', 'Wash clean NS gently -> moisture barrier zinc cream around intact periwound skin', 'NEVER rub bony redness aggressively (tears fragile shear capillaries!)', 'Daily dressing', 'Offload heels completely by placing pillow under calves floating heels in air!'),
    ],
    'NEVER keep wet soiled diaper against skin (moisture-associated barrier cream mandatory!). High-protein egg/paneer/dal nutrition + Zinc/Vit C supports dermal granulation cleanly.',
    'Braden Scale Risk Score, Serum Albumin, Hemoglobin, Deep Swab Culture ONLY if purulent foul slough/undermining/fever (Stage 3-4 Surgical Debridement!)'),
];
