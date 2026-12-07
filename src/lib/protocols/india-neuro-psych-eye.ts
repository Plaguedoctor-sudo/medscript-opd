/**
 * Comprehensive Neurology, Psychiatry, Addiction Medicine & Ophthalmology Protocols
 * Tailored for USA Guidelines & Indian Outpatient Care
 */

import { ClinicalDiseaseProtocol, proto, rx } from './types';

export const INDIA_NEURO_PSYCH_EYE_PROTOCOLS: ClinicalDiseaseProtocol[] = [
  // --- NEUROLOGY ---
  proto('ind-neur-tension-ha', 'Tension-Type Headache (Acute & Frequent Episodic)', 'INDIA_COMMON', 'Neurology & Psychiatry', 'G44.209', 'AAN / IHS Headache Guideline',
    'Simple Paracetamol/Naproxen <= 2d/wk + Amitriptyline low bedtime dose if chronic > 15 days/month.',
    'Bilateral band-like tightening scalp/neck ache without nausea or photophobia',
    [
      rx('Tab.', 'Dolo 650 (or Naprosyn 500 SOS)', 'PARACETAMOL', '650mg', '1 Tab SOS (<= 2 days/wk)', 'After food', '5 days PRN', 'Limit simple analgesics strictly avoiding medication-overuse headache'),
      rx('Tab.', 'Tryptomer 10 (If frequent chronic TTH)', 'AMITRIPTYLINE', '10mg', '0-0-1', 'At bedtime', '30 days', 'First-line TTH preventive agent'),
    ],
    'Neck posture stretches (chin tucks), screen breaks every 30 mins, regular sleep/hydration, jaw-clenching awareness.',
    'Clinical IHS criteria diagnosis (Fundoscopy + BP check; Neuroimaging ONLY if red flags)'),

  proto('ind-neur-cluster-ha', 'Cluster Headache ("Alarm-Clock Trigeminal Autonomic Attack")', 'USA_GUIDELINE', 'Neurology & Psychiatry', 'G44.009', 'AHS Cluster Headache Guideline',
    'High-flow 100% Oxygen / injectable-nasal Sumatriptan abortive + Verapamil transitional/maintenance prophylaxis.',
    'Excruciating strict unilateral orbital/temporal pain 15-180 min with ipsilateral lacrimation, ptosis, nasal congestion',
    [
      rx('Tab.', 'Calaptin 80 (Verapamil Prophylaxis)', 'VERAPAMIL HYDROCHLORIDE', '80mg', '1-1-1 (titrate under ECG PR interval watch!)', 'After meals', '30 days', 'First-line preventive; baseline ECG + PR watch every dose step'),
      rx('Tab.', 'Wysolone 40mg (Transitional 10d bridge) + Suminat', 'PREDNISOLONE + SUMATRIPTAN', '40mg + 50mg', 'Morning 5d -> taper 5d', 'After breakfast', '10 days', 'Rapidly suppresses attacks while Verapamil reaches therapeutic level; arrange High-Flow Non-Rebreather O2 12-15 L/min!'),
    ],
    'ZERO alcohol during active cluster bouts (triggers attacks within minutes!), avoid daytime naps & nitroglycerin.',
    'Contrast MRI Brain/Pituitary & Cavernous Sinus (Mandatory at initial presentation to rule out secondary structural lesions!), Baseline ECG before Verapamil'),

  proto('ind-neur-moh', 'Medication-Overuse Headache (MOH — Daily Analgesic Rebound)', 'INDIA_COMMON', 'Neurology & Psychiatry', 'G44.41', 'IHS / AAN Medication Overuse Guideline',
    'Structured bridge discontinuation of daily combo painkillers (Saridon/Sumo/Dart/Ergot/Triptans) + Preventive Topiramate/Amitriptyline.',
    'Daily morning-to-night dull headache taking painkillers >= 10-15 days/month for > 3 months',
    [
      rx('Tab.', 'Tryptomer 10 / Topamac 25 (Start preventive BEFORE washout)', 'AMITRIPTYLINE / TOPIRAMATE', '10mg', '0-0-1', 'At bedtime', '60 days', 'Coupled with abrupt stop of culprit daily OTC combination tablets!'),
      rx('Tab.', 'Naproxen 500 (Short 5d withdrawal bridge if needed)', 'NAPROXEN', '500mg', '1-0-1 x 5d MAX', 'After meals', '5 days', 'Counsel temporary worsening Days 3-10 before lasting headache clearance'),
    ],
    'STOP all caffeine-paracetamol-ergotamine/opioid combo pills cold turkey; maintain headache + pill diary; stay well hydrated.',
    'Headache Calendar, ESR/CRP if > 50y (exclude Giant Cell Arteritis!), BP & Fundoscopy'),

  proto('ind-neur-bells-palsy', "Bell's Palsy (Acute Idiopathic Lower Motor Neuron Facial Palsy < 72h)", 'INDIA_COMMON', 'Neurology & Psychiatry', 'G51.0', 'AAO-HNS / AAN Bell Palsy Clinical Guideline',
    'Early 10-day Prednisolone within 72h maximizing full facial recovery + strict nocturnal eye moisture protection!',
    'Sudden unilateral inability to wrinkle forehead, close eye, smile, or hold food in cheek < 72h (sparing limb strength)',
    [
      rx('Tab.', 'Wysolone 60mg (Within 72h onset)', 'PREDNISOLONE', '60mg (20mg TDS / 60mg OD)', '60mg Morning x 5d -> 40mg x2d -> 30mg x1d -> 20mg x1d -> 10mg x1d', 'After breakfast', '10 days', 'Single highest-impact evidence intervention; add Valacyclovir 1g TDS x7d ONLY if severe Ramsay Hunt vesicles or complete House-Brackmann V-VI'),
      rx('Drops', 'Refresh Tears 0.5% + Lacrigel Night Ointment', 'CARBOXYMETHYLCELLULOSE OPHTHALMIC', '10ml', '1 drop every 2 hours daytime + Ointment & TAPE EYE SHUT nightly', 'Protect exposed cornea!', '21 days', 'Corneal ulcer from incomplete eyelid closure (Bell phenomenon) is chief preventable complication!'),
    ],
    'Tape eyelid closed gently at night with paper tape + wear wraparound sunglasses outdoors + facial mirror gentle mime exercises.',
    'Clinical exam confirming BOTH upper forehead AND lower face LMN weakness; Check Blood Sugar/BP (DM hypertension common), Otoscopy (rule out Ramsay Hunt vesicles / CSOM!), MRI ONLY if atypical progression >3 wks or other CN deficits',
    'Forehead SPARED with contralateral hemiparesis = Central UMN Stroke (CALL EMERGENCY STROKE CODE!).'),

  proto('ind-neur-sciatica', 'Lumbosacral Radiculopathy / Acute Sciatica (Herniated Disc L4-L5/S1)', 'INDIA_COMMON', 'Neurology & Psychiatry', 'M54.40', 'NASS / ACP Lumbar Radiculopathy Guideline',
    'Short neuropathic-plus-inflammatory relief + early gentle mobilization (AVOID prolonged >2d strict bedrest!).',
    'Sharp shooting low-back pain radiating below knee to foot with paresthesia & Positive Straight Leg Raise',
    [
      rx('Cap.', 'Pregalin-M 75 (or Gabapin-NT)', 'PREGABALIN + METHYLCOBALAMIN', '75mg/1500mcg', '0-0-1', 'At bedtime', '21 days', 'Treats radiating nerve-root neuropathic pain'),
      rx('Tab.', 'Nucoxia-MR (Short 5-7d acute spasm)', 'ETORICOXIB + THIOCOLCHICOSIDE', '60/4mg', '1-0-1', 'After meals', '5 days', 'Reassess early'),
    ],
    'Stay gently mobile with short walks; avoid prolonged forward bending, two-wheeler bumpy rides, and heavy weights > 5kg. ~85% resolve conservatively in 6-8 wks.',
    'MRI Lumbosacral Spine (ONLY if neurological weakness, Cauda Equina red flags, or failure after 6 weeks conservative therapy)',
    'CAUDA EQUINA SURGICAL EMERGENCY (Immediate Spine MRI + Neurosurgery): Saddle numbness, new urinary retention/overflow incontinence, fecal incontinence, or bilateral leg weakness/foot drop!'),

  proto('ind-neur-cervical-radic', 'Cervical Radiculopathy / Myelopathy Triage (Neck-to-Arm Pain)', 'INDIA_COMMON', 'Neurology & Psychiatry', 'M54.12', 'NASS Cervical Radiculopathy Guideline',
    'Short cervical anti-inflammatory + Pregabalin + ergonomic screen height correction (+/- short soft collar 2-3h daytime).',
    'Neck pain radiating down shoulder/arm into fingers with tingling, worsened by neck extension (Spurling +)',
    [
      rx('Tab.', 'Gabapin-NT 100/10 (or Pregalin 75)', 'GABAPENTIN + NORTRIPTYLINE', '100/10mg', '0-0-1', 'At bedtime', '21 days', 'Relieves C5-C8 root brachialgia'),
      rx('Tab.', 'Zerodol-P', 'ACECLOFENAC + PARACETAMOL', '100/325mg', '1-0-1', 'After food', '5 days', 'Short acute inflammatory relief'),
    ],
    'Raise laptop/monitor to eye level, thin single contour cervical pillow, avoid neck massage by unqualified bonesetters ("spinal manipulation fracture risk!").',
    'MRI Cervical Spine if progressive weakness, brisk leg hyperreflexia/Babinski + clumsy hands (Cervical Myelopathy!), or unimproved > 6 wks'),

  proto('ind-neur-cts', 'Carpal Tunnel Syndrome (Median Nerve Compression Mild-Mod)', 'INDIA_COMMON', 'Neurology & Psychiatry', 'G56.00', 'AAOS Carpal Tunnel Guideline',
    'Neutral-angle nocturnal wrist cock-up splint + ergonomic break + underlying Hypothyroidism/Diabetes/RA check.',
    'Nocturnal tingling/numbness in thumb, index, middle & lateral ring fingers relieved by shaking wrist ("Flick sign")',
    [
      rx('Tab.', 'Neurobion Forte / Methycobal 1500', 'METHYLCOBALAMIN + B-COMPLEX', '1500mcg', '1-0-0', 'After breakfast', '30 days', 'Pair with NIGHTTIME Neutral Wrist Splint (single best evidence non-surgical measure!)'),
    ],
    'Wear neutral wrist splint every night x 6 weeks; avoid prolonged flexed-wrist bike throttle/keyboard grip; evaluate ultrasound-guided steroid injection or mini-open release if thenar atrophy.',
    'NCS / EMG Median Nerve Conduction Study, TSH, FBS/HbA1c, Rheumatoid Screen if polyarthralgia',
    'Visible Thenar muscle wasting or constant sensory loss warrants timely Orthopedic/Hand surgical decompression.'),

  proto('ind-neur-rls', 'Restless Legs Syndrome (RLS / Willis-Ekbom Disease)', 'INDIA_COMMON', 'Neurology & Psychiatry', 'G25.81', 'AASM 2024 RLS Clinical Practice Guideline',
    'MANDATORY Serum Ferritin optimization FIRST (Iron supplementation if <= 75 ng/mL!) + Gabapentinoid preferred over dopamine agonists (avoiding augmentation!).',
    'Irresistible evening/bedtime urge to move legs with crawling ache relieved immediately by walking/stretching',
    [
      rx('Cap.', 'Gabapin 300 (First-line Alpha-2-Delta Ligand per 2024 AASM)', 'GABAPENTIN', '300mg', '0-0-1 (1-2 hours prior to sleep)', 'Evening', '30 days', 'Preferred over Pramipexole/Ropinirole due to long-term dopamine augmentation risk'),
      rx('Tab.', 'Orofer-XT (If Ferritin <= 75-100 mcg/L)', 'FERROUS ASCORBATE + VITAMIN C', '100mg', '1-0-0', 'Alternate morning with vitamin C', '60 days', 'Corrects CNS brain iron deficiency driving majority of Indian RLS!'),
    ],
    'Stop antihistamines (Cetzine/Avil/Benadryl!), Metoclopramide, caffeine, and SSRIs late if triggering legs; warm bath/leg stretch pre-bed.',
    'Serum Ferritin & Transferrin Saturation (Target Ferritin > 75-100 ng/mL!), CBC, Serum Creatinine/eGFR, TSH'),

  proto('ind-neur-essential-tremor', 'Essential Tremor (Action / Postural Kinetic Tremor)', 'INDIA_COMMON', 'Neurology & Psychiatry', 'G25.0', 'AAN Essential Tremor Guideline',
    'Propranolol beta-blockade (first-line) reducing disabling cup-holding/writing tremor clearly.',
    'Bilateral symmetrical hand/voice shaking worse when holding teacup, pouring water, or writing (absent at full rest)',
    [
      rx('Tab.', 'Ciplar LA 40 (or Inderal 20 BD)', 'PROPRANOLOL EXTENDED RELEASE', '40mg', '1-0-0 (titrate carefully 40-160mg)', 'Morning after food', '30 days', 'CONTRAINDICATED in bronchial asthma, COPD bronchospasm, bradycardia; use Primidone if pulmonary disease'),
    ],
    'Use weighted/spill-proof mugs, two hands for soups, reduce excess tea/coffee stress, avoid Valproate/Lithium tremor exacerbators.',
    'TSH + Free T4 (ALWAYS rule out Thyrotoxicosis!), Serum Ceruloplasmin if < 40y (Rule out Wilson Disease!), Fasting Glucose, Medication Audit'),

  proto('ind-neur-acute-dystonia', 'Acute Drug-Induced Dystonia / Oculogyric Crisis (Metoclopramide / Antipsychotic)', 'INDIA_COMMON', 'Neurology & Psychiatry', 'G24.02', 'APA Acute EPS Emergency Protocol',
    'Immediate anticholinergic Trihexyphenidyl/Promethazine/Diphenhydramine reversing painful neck torticollis/jaw lock within mins.',
    'Sudden frightening neck twisting (torticollis), upward eye rolling, tongue protrusion hours after Perinorm/Maxeron/Stemetil/Haloperidol',
    [
      rx('Tab.', 'Pacitane 2mg (Oral follow-up; give Inj. Phenergan/Atropine IM STAT in clinic)', 'TRIHEXYPHENIDYL', '2mg', '1-0-1', 'After meals (after stat IM anticholinergic relief)', '5 days', 'STOP culprit Perinorm / Domperidone / Stemetil / Haloperidol immediately and document intolerance!'),
    ],
    'Reassure terrified patient/family condition is completely reversible quickly; replace anti-emetic with Ondansetron.',
    'Medication Exposure Review (Metoclopramide / Levosulpiride / Prochlorperazine / Flupenthixol / Antipsychotics)'),

  proto('ind-neur-stroke-sec', 'Ischemic Stroke Secondary Prevention & Rehab (Post-Discharge OPD)', 'INDIA_COMMON', 'Neurology & Psychiatry', 'I63.9', 'AHA / ASA Secondary Stroke Prevention Guideline',
    'Antiplatelet + High-intensity Statin + careful slow BP target < 130/80 + dysphagia/physio rehabilitation.',
    'Post-acute ischemic stroke / hemiparesis follow-up post thrombolysis/hospitalization',
    [
      rx('Tab.', 'Ecosprin 75 (or Clopilet 75; DAPT x 21d ONLY if minor NIHSS <=3 or high-risk TIA)', 'ASPIRIN / CLOPIDOGREL', '75mg', '0-1-0', 'After lunch', 'Ongoing lifelong', 'If Cardioembolic AFib confirmed -> use Apixaban/DOAC INSTEAD of antiplatelets!'),
      rx('Tab.', 'Atorva 40 / Rosuvas 20', 'ATORVASTATIN / ROSUVASTATIN', '40mg', '0-0-1', 'At bedtime', 'Ongoing', 'Target LDL < 70 mg/dL (SPARCL benefit)'),
      rx('Tab.', 'Telma 40 (Maintain stable BP < 130/80 once acute week passes)', 'TELMISARTAN', '40mg', '1-0-0', 'Morning', 'Ongoing', 'Single greatest stroke-recurrence reducer'),
    ],
    'Supervised neuro-physiotherapy + speech/swallow therapy, fall prevention, BP monitoring, stop smoking/tobacco completely.',
    'Brain MRI/CT & Carotid/CT Angiography (if >50-70% ICA stenosis -> Urgent Carotid Endarterectomy!), ECG/Holter (occult AF!), 2D Echo, HbA1c, Fasting Lipid Profile'),

  proto('ind-neur-tia', 'Transient Ischemic Attack (TIA) — High-Risk ABCD2 Rapid Loading', 'INDIA_COMMON', 'Neurology & Psychiatry', 'G45.9', 'AHA / ASA TIA / CHANCE-POINT Dual Antiplatelet Protocol',
    'Urgent 21-day Dual Antiplatelet Therapy (Aspirin + Clopidogrel loading) + High-dose Statin + immediate Brain/Vessel imaging within 24h.',
    'Transient unilateral arm weakness, facial droop, slurred speech, or amaurosis fugax resolved completely < 1-24h',
    [
      rx('Tab.', 'Ecosprin 300mg Load + 75mg + Clopilet 300mg Load + 75mg (21 Days DAPT)', 'ASPIRIN + CLOPIDOGREL LOADING (CHANCE/POINT)', '75/75mg post load', '300+300mg STAT (Day 1) then 1 Tab each OD Days 2-21', 'After non-contrast Head CT rules out hemorrhage!', '21 days DAPT then single agent', 'Switch to single Clopidogrel or Aspirin on Day 22 to avoid GI hemorrhage!'),
      rx('Tab.', 'Atorva 80 -> 40', 'ATORVASTATIN', '40mg', '0-0-1', 'At bedtime', 'Ongoing', 'Early plaque stabilization'),
    ],
    'TREATED AS TIME-CRITICAL BRAIN ATTACK even though symptoms disappeared! Refer Urgent Stroke Center TODAY for MRI DWI + Carotid/Intracranial Angio + Telemetry.',
    'URGENT Non-Contrast Head CT / MRI DWI + Carotid Doppler/CTA TODAY, 12-Lead ECG (AFib check!), Blood Glucose, Lipid Profile, HbA1c, CBC',
    'NEVER prescribe DAPT without first imaging brain to exclude acute intracerebral hemorrhage!'),

  proto('ind-neur-parkinsons', "Parkinson's Disease — Motor Initiation & Gastroparesis Hygiene", 'USA_GUIDELINE', 'Neurology & Psychiatry', 'G20.A1', 'AAN / NICE Parkinson Disease Guideline',
    'Levodopa-Carbidopa gold-standard motor restoration spaced away from heavy protein meals.',
    'Asymmetric resting pill-rolling tremor, cogwheel rigidity, bradykinesia, shuffling small-step gait, micrographia',
    [
      rx('Tab.', 'Syndopa 110 (or Syndopa Plus 125)', 'LEVODOPA (100MG) + CARBIDOPA (10-25MG)', '110mg', '0.5 Tab TDS x 5d -> 1-1-1 gradual titration', '30 mins BEFORE meals (avoid simultaneous heavy meat/paneer protein!)', '30 days', 'NEVER take Metoclopramide, Flunarizine, Cinnarizine, Levosulpiride, or Haloperidol (blocks dopamine & paralyzes PD!)'),
    ],
    'High-fiber fluid intake preventing constipation, physiotherapy stride/balance cueing ("BIG & LOUD"), stand slowly (orthostatic check), screen REM sleep behavior disorder.',
    'Clinical UK Brain Bank Criteria Diagnosis (Serum Ceruloplasmin/Copper strictly if onset < 50y to exclude Wilson Disease!; MRI Brain to rule out vascular/NPH/MSA)'),

  proto('ind-neur-alzheimers', "Alzheimer's / Major Neurocognitive Dementia Caregiver Protocol", 'USA_GUIDELINE', 'Neurology & Psychiatry', 'G30.9', 'AAN Dementia Care Guideline',
    'Cholinesterase inhibitor Donepezil (bedtime -> morning if insomnia/nightmares) + caregiver safety & vascular risk control.',
    'Gradual progressive short-term memory loss > 6m, repeating questions, getting lost, difficulty managing finances',
    [
      rx('Tab.', 'Donep 5 (Aricept)', 'DONEPEZIL HYDROCHLORIDE', '5mg', '0-0-1 (increase to 10mg after 4-6 wks if tolerated)', 'After dinner (move to morning if vivid dreams/insomnia)', '30 days', 'Check ECG if baseline bradycardia/sick sinus/syncope risk; combine Memantine 10mg BD when moderate-severe'),
    ],
    'Written caregiver ID bracelet/tracker, remove tripping carpets/loose wires, turn off unattended gas/stove alarms, stop sedating bladder/allergy anticholinergics ("diphenhydramine/oxybutynin confuse brain!").',
    'Reversible Dementia Rule-Out Panel: CBC, TSH, Vitamin B12, Electrolytes, Creatinine/LFT, VDRL/HIV if risk, MRI Brain, MMSE / MoCA Cognitive Score'),

  proto('ind-neur-febrile-seizure', 'Simple Febrile Seizure — Parent Reassurance & Intermittent Diazepam/Clobazam Plan', 'INDIA_COMMON', 'Neurology & Psychiatry', 'R56.00', 'IAP / AAP Simple Febrile Seizure Guideline',
    'Strict non-indication for daily antiepileptics; educate recovery position & intermittent 3-day Clobazam during future fever spikes if recurrent.',
    'Child aged 6m-5yrs with single brief (<15 min) generalized seizure during fever without post-ictal deficit or CNS infection',
    [
      rx('Syr.', 'Calpol 250 (15mg/kg)', 'PARACETAMOL PAEDIATRIC', '15mg/kg/dose', 'q6h SOS fever', 'After feed', '3 days', 'Antipyretics improve comfort even though they do not always block seizure recurrence'),
      rx('Tab.', 'Frisium 5mg (Pediatric Intermittent ONLY if recurrent febrile fits)', 'CLOBAZAM', '5mg (~0.75-1mg/kg/day BD)', '1/2-1 Tab BD x ONLY first 48-72h of febrile episodes', 'From start of fever (NOT daily!)', '3 days PRN fever', 'Do NOT put on years of Phenobarbitone/Valproate for benign simple febrile fits!'),
    ],
    'Train parents calmly on Seizure First Aid: Lay child on side (recovery position), loosen tight clothes, time the seizure, NEVER put spoon/key/onion/water in mouth! Call ambulance if > 5 minutes.',
    'Rule out Meningitis / Electrolyte imbalance clinically (Lumbar Puncture mandatory ONLY if < 12m unimmunized or neck stiffness/bulging fontanelle/prolonged post-ictal drowsiness)'),

  proto('ind-neur-jme', 'Juvenile Myoclonic Epilepsy (JME — Adolescent Morning Jerks)', 'USA_GUIDELINE', 'Neurology & Psychiatry', 'G40.309', 'ILAE / AAN Generalized Epilepsy Guideline',
    'Levetiracetam broad-spectrum therapy (safe in young women!) — strictly avoiding Carbamazepine/Phenytoin/Oxcarbazepine which worsen myoclonus!',
    'Morning dropping teacup/toothbrush brief arm jerks after waking in teenager +/- generalized tonic-clonic fit',
    [
      rx('Tab.', 'Levera 500 (Keppra — Safe alternative to Valproate in females!)', 'LEVETIRACETAM', '500mg', '1-0-1', 'Fixed 12h schedule daily', '60 days', 'WARNING: NEVER give Carbamazepine/Phenytoin/Oxcarbazepine in JME (triggers myoclonic status!). Avoid Valproate in females of childbearing age!'),
    ],
    'STRICT NON-NEGOTIABLE SLEEP SCHEDULE (>= 8 hours uninterrupted sleep; no all-night exam cramming!) + ZERO alcohol + avoid flickering disco lights.',
    'Awake + Sleep-Deprived EEG (4-6 Hz Generalized Polyspike-Wave), MRI Brain (Normal in JME), Folic Acid 5mg if female'),

  proto('ind-neur-bppv', 'Benign Paroxysmal Positional Vertigo (BPPV — Epley Maneuver + Short Rescue)', 'INDIA_COMMON', 'Neurology & Psychiatry', 'H81.10', 'AAO-HNS BPPV Clinical Guideline',
    'In-clinic Canalith Repositioning (Epley Maneuver) = Primary Curative Treatment (90%); vestibular suppressants restricted ONLY to severe 48h vomiting!',
    'Brief < 60-second room-spinning vertigo triggered specifically by rolling over in bed or looking up at shelf',
    [
      rx('Tab.', 'Stugeron 25 / Vertin 16 (Strictly <= 3-5 days severe nausea)', 'CINNARIZINE / BETAHISTINE', '25mg', '1-1-1 SOS severe spin (STOP early!)', 'After meals', '3 days MAX', 'Prolonged suppressants delay brain vestibular compensation — physical Epley maneuver cures BPPV!'),
    ],
    'Perform Epley Maneuver clinically (Dix-Hallpike test first!). Rise gradually, sleep with 2 pillows slightly propped 48h, check Vitamin D (deficiency worsens recurrent BPPV in India!).',
    'Dix-Hallpike Positional Test, HINTS Exam if acute persistent >24h vertigo (rule out cerebellar stroke!), Serum 25-OH Vitamin D, Audiometry if hearing loss'),

  // --- PSYCHIATRY & ADDICTION MEDICINE ---
  proto('ind-psy-panic-ocd', 'Panic Disorder & Obsessive-Compulsive Disorder (APA Sertraline Protocol)', 'USA_GUIDELINE', 'Neurology & Psychiatry', 'F41.0 / F42.9', 'APA Panic Disorder & OCD Practice Guideline',
    'Slow low-start Sertraline titration (avoiding initial jitteriness) paired with CBT exposure & response prevention.',
    'Sudden terrifying palpitations/chest tightness/fear of dying peaking in 10 mins OR intrusive obsessive doubts & checking rituals',
    [
      rx('Tab.', 'Serlift 50 / Daxid 50 (Start 25mg x 7d first!)', 'SERTRALINE HYDROCHLORIDE', '25mg -> 50mg -> titrate up', '0.5 Tab OD x7d -> 1 Tab Morning (OCD often needs 100-200mg/d over wks)', 'After breakfast', '30 days', 'Start low (25mg) in Panic Disorder so jitteriness does not mimic panic attack! Short Clonazepam 0.25mg PRN <2 wks only if severe'),
    ],
    'Practice 4-7-8 diaphragmatic breathing during panic spikes (remind patient "panic peaks and fades safely, it is not a heart attack"); cut coffee/energy drinks; structured CBT therapy.',
    'Baseline ECG + TSH + FBS (Rule out Arrhythmia, Hyperthyroidism & Hypoglycemia on first panic presentation!)'),

  proto('ind-psy-bipolar', 'Bipolar I / II Disorder — Mood Stabilization Maintenance (CANMAT / APA)', 'USA_GUIDELINE', 'Neurology & Psychiatry', 'F31.9', 'CANMAT / APA Bipolar Disorder Guideline',
    'Lithium Carbonate SR (or Quetiapine/Lamotrigine for Bipolar II depression) — NEVER unopposed antidepressant monotherapy (mania switch risk!).',
    'History of distinct manic/hypomanic sleepless grandiosity/spending episodes alternating with depressive crashes',
    [
      rx('Tab.', 'Licab 400 SR (or Qutipin 100-300 / Valparin)', 'LITHIUM CARBONATE SR', '400mg', '0-0-1 (titrate to serum trough 0.6-1.0 mEq/L)', 'At bedtime with fluids', '30 days', 'STRICT hydration + avoid NSAIDs/Thiazides/ACEi spikes causing toxic Lithium accumulation!'),
    ],
    'PROTECT SLEEP SACREDLY (even 1 sleepless night can trigger manic relapse!). Never start Escitalopram/Fluoxetine alone without a mood stabilizer.',
    'Serum Lithium Trough (12h post-dose, Day 5-7 & every 3-6m!), Serum Creatinine/eGFR, TSH & Serum Calcium q6m, Pregnancy Test (teratogen guard!)'),

  proto('ind-psy-schizophrenia', 'Schizophrenia / Chronic Psychotic Spectrum Maintenance (APA)', 'USA_GUIDELINE', 'Neurology & Psychiatry', 'F20.9', 'APA Schizophrenia Guideline',
    'Risperidone/Aripiprazole atypical antipsychotic maintenance at lowest effective dose + strict metabolic & EPS monitoring.',
    'Auditory hallucinations, persecutory delusions, social withdrawal > 6 months responding to antipsychotics',
    [
      rx('Tab.', 'Sizodon 2 / Arip MT 10', 'RISPERIDONE / ARIPIPRAZOLE', '2mg', '0-0-1', 'At bedtime', '30 days', 'Consider long-acting injectable depot (LAI) every 4 weeks if non-adherence relapses occur'),
    ],
    'Family psychoeducation supporting warm low-expressed-emotion home environment, supervised medication schedule, strict avoidance of cannabis/alcohol.',
    'Baseline & 3-6 Monthly Metabolic Screen: Body Weight/BMI, Waist, BP, FBS/HbA1c, Fasting Lipid Profile, ECG (QTc!), Prolactin if galactorrhea/amenorrhea, AIMS Tardive Dyskinesia Scale'),

  proto('ind-psy-alcohol-withdrawal', 'Alcohol Use Disorder & Outpatient Mild Withdrawal Prevention (CIWA < 8)', 'INDIA_COMMON', 'Neurology & Psychiatry', 'F10.239', 'ASAM / NIMHANS Alcohol De-Addiction Guideline India',
    'MANDATORY high-dose Thiamine (Vitamin B1) FIRST before glucose + short fixed Lorazepam/Diazepam taper + Naltrexone relapse prevention.',
    'Long-standing daily heavy alcohol intake wishing to quit; mild morning hand tremors, anxiety, insomnia < 48h last drink',
    [
      rx('Tab.', 'Benalgis / Optineuron (Thiamine 100mg High-Dose B1)', 'THIAMINE HYDROCHLORIDE (VITAMIN B1)', '100mg', '1-1-1 (or Inj. B1 100-200mg IM if poor PO)', 'BEFORE any glucose/sugar load!', '30 days', 'Critical Wernicke encephalopathy prophylaxis — NEVER infuse Dextrose before Thiamine!'),
      rx('Tab.', 'Ativan 1mg / Valium 5mg (Fixed 5-7d Detox Taper ONLY)', 'LORAZEPAM / DIAZEPAM', '1mg', 'Day 1: 1-1-2 -> taper daily off by Day 6', 'Short supervised home taper ONLY if CIWA-Ar mild < 8 & supportive family', '6 days detox ONLY', 'Follow with anti-craving Naltrexone 50mg OD or Acamprosate (Naltrexone avoids LFT cirrhosis!)'),
    ],
    'Daily family check-in; refer immediate hospital ER if severe shaking, visual/tactile hallucinations (insects), fever, HR > 110, or withdrawal seizure (Delirium Tremens risk!). Alcoholics Anonymous / NIMHANS counseling.',
    'LFT (GGT, SGOT > 2x SGPT), CBC (Macrocytic MCV), Serum Mg2+/K+/PO4, Random Blood Sugar, Ultrasound Liver, ECG',
    'PRIOR HOSPITALIZATION REQUIRED if prior withdrawal seizure/DTs, CIWA >= 10-15, unstable liver cirrhosis, or no sober caregiver at home.'),

  proto('ind-psy-tobacco-cessation', 'Tobacco / Smoking / Gutkha-Khaini Dependence Cessation', 'INDIA_COMMON', 'Neurology & Psychiatry', 'F17.210', 'NTCP India / USPSTF Tobacco Cessation Guideline',
    'Sustained-release Bupropion 150mg + Nicotine Replacement Gum (2mg/4mg) doubling quit success cleanly.',
    'Patient smoking cigarettes/bidis or chewing pan-masala/khaini/gutkha wanting lasting cessation',
    [
      rx('Tab.', 'Bupron SR 150 (Quit-date +7d ahead)', 'BUPROPION HYDROCHLORIDE SR', '150mg', '1-0-0 x 3d then 1-0-1 (morning & afternoon >=8h apart; not at bedtime)', 'Set target QUIT DATE for Day 7-10!', '84 days (12 weeks)', 'CONTRAINDICATED in seizure history or bulimia/head trauma — pair with 2mg/4mg Nicotine Chewing Gum ("Chew-and-Park technique!")'),
    ],
    'Follow the "4 Ds" for craving waves (last only 3-5 mins!): Delay, Deep breathe, Drink cold water, Distract! Throw away ashtrays/pouches night before Quit Date. Call National Tobacco Quitline 1800-11-2356.',
    'Oral Cavity Leukoplakia/OSMF Screening Exam (Crucial for smokeless gutkha users!), BP, Spirometry if cough'),

  proto('ind-psy-insomnia', 'Chronic Primary Insomnia (CBT-I First + Short Non-Habit Bridge)', 'USA_GUIDELINE', 'Neurology & Psychiatry', 'G47.00', 'AASM / ACP Chronic Insomnia Guideline',
    'Cognitive Behavioral Therapy for Insomnia (Stimulus Control + Fixed Wake Time) as primary cure; lowest-dose short bridge ONLY PRN.',
    'Difficulty initiating or maintaining sleep >= 3 nights/wk impairing daytime energy despite adequate sleep opportunity',
    [
      rx('Tab.', 'Zolfresh 5mg (Or Melatonin 3mg PRN ONLY; STRICTLY <= 10-14 days)', 'ZOLPIDEM TARTRATE / MELATONIN', '5mg', '0-0-1 HS PRN only when >= 7-8h in bed remains', 'Immediately at bedtime', '7 days intermittent ONLY', 'Start non-habit Melatonin 3mg + strict Sleep Hygiene first; avoid chronic benzodiazepine/Z-drug dependence!'),
    ],
    'STIMULUS CONTROL RULE: Get OUT of bed if awake > 20 mins and read dim print book until sleepy; wake at SAME time every morning (even weekends!), zero screens 1h pre-bed, zero caffeine post-2 PM.',
    'Screen Sleep Apnea (STOP-BANG), RLS (Ferritin!), Depression/Anxiety (PHQ-9/GAD-7), Hyperthyroidism (TSH)'),

  // --- OPHTHALMOLOGY ---
  proto('ind-eye-poag', 'Primary Open-Angle Glaucoma (IOP Lowering First-Line)', 'USA_GUIDELINE', 'Ophthalmology & ENT', 'H40.11', 'AAO / AIOS Primary Open-Angle Glaucoma Guideline',
    'Once-nightly Prostaglandin Analogue (Latanoprost 0.005%) achieving peak 25-33% IOP drop with systemic safety.',
    'Asymptomatic elevated IOP > 21 mmHg, asymmetric optic cup-to-disc enlargement >= 0.6, arcuate VF defect',
    [
      rx('Drops', 'Xalatan / Latoprost 0.005% HS', 'LATANOPROST OPHTHALMIC SOLUTION', '0.005%', '1 drop at bedtime STRICTLY', 'Perform 2-minute Punctal Occlusion pressing inner corner of eye gently!', 'Ongoing', 'Store unopened bottle cool; warn harmless gradual iris darkening & longer eyelashes; use Timolol 0.5% BD ONLY if no asthma/bradycardia'),
    ],
    'NEVER skip nightly drops (glaucoma painless silently steals peripheral vision first!). Screen siblings/children > 35 yrs.',
    'Goldmann Applanation Tonometry (IOP), Automated Humphrey Perimetry (Visual Fields), RNFL OCT Optic Disc, Gonioscopy, Central Corneal Thickness'),

  proto('ind-eye-acute-acg', 'Acute Angle-Closure Glaucoma ("Stony-Hard Red Painful Eye" — EMERGENCY!)', 'USA_GUIDELINE', 'Ophthalmology & ENT', 'H40.21', 'AAO Emergency Angle-Closure Protocol',
    'IMMEDIATE IOP decompression (Oral Acetazolamide + Timolol + Pilocarpine once IOP <40) & EMERGENCY SAME-DAY Laser Peripheral Iridotomy referral!',
    'Sudden excruciating unilateral eye ache, blurred rainbow halos around lights, nausea/vomiting, mid-dilated fixed pupil, rock-hard globe',
    [
      rx('Tab.', 'Diamox 250mg (Oral Carbonic Anhydrase Inhibitor STAT — Rule out Sulfa Anaphylaxis)', 'ACETAZOLAMIDE', '250mg', '2 Tabs (500mg) STAT ORALLY immediately during emergency transfer', 'Do NOT delay Ophthalmology transfer', 'STAT Transfer', 'Add Timolol 0.5% 1 drop STAT + Pilocarpine 2% (after IOP lowers) — IV Mannitol 20% 1-2g/kg at ER while arranging urgent LPI laser!'),
    ],
    'TRUE OPHTHALMOLOGIC BLINDING EMERGENCY — patient loses irreversible vision within hours without immediate Laser Peripheral Iridotomy (LPI)! Do NOT give Atropine/Tropicamide!',
    'Slit-lamp Shallow Anterior Chamber + Corneal Edema + Stony-Hard Palpation / IOP > 45-60 mmHg + Immediate Same-Day Laser Iridotomy (Both Eyes)'),

  proto('ind-eye-bacterial-conj', 'Acute Bacterial Conjunctivitis ("Mucopurulent Pink Eye")', 'INDIA_COMMON', 'Ophthalmology & ENT', 'H10.029', 'AAO Conjunctivitis Preferred Practice Pattern',
    'Broad-spectrum 4th-gen Fluoroquinolone eye drops (Moxifloxacin 0.5%) clearing sticky lid discharge swiftly without steroids.',
    'Acute red eye, yellow-green mucopurulent discharge gluing eyelashes shut on waking, gritty feeling, NORMAL vision',
    [
      rx('Drops', 'Vigamox / Moxicip 0.5% (No Steroids!)', 'MOXIFLOXACIN 0.5% OPHTHALMIC', '5ml', '1 drop QID in affected eye(s)', 'Avoid touching tip to lashes', '7 days', 'STOP contact lens wear until completely resolved; NEVER use steroid-combination eye drops unexamined!'),
    ],
    'Separate towel, pillowcase & soap; wash hands thoroughly after wiping eye with clean tissue; dispose old mascara/contact lenses.',
    'Check Visual Acuity & Pupillary Reactivity First (Severe eye pain, photophobia, or vision drop = Corneal Ulcer/Uveitis/Glaucoma -> URGENT Eye Exam!)',
    'Copious hyperacute pus reaccumulating within minutes = Gonococcal Keratoconjunctivitis (Immediate IV/IM Ceftriaxone 1g + saline wash -> corneal perforation risk in 24h!).'),

  proto('ind-eye-vkc-allergic', 'Allergic & Vernal Keratoconjunctivitis (VKC — Summer Eye Itch Children/Teens)', 'INDIA_COMMON', 'Ophthalmology & ENT', 'H10.45', 'AIOS / AAO Allergic Conjunctivitis Protocol',
    'Dual mast-cell stabilizer + antihistamine Olopatadine 0.1%/0.2% + preservative-free Tears (avoid unsupervised chronic steroid drops causing steroid glaucoma!).',
    'Child/boy with intense itching both eyes, ropy white stringy discharge, upper lid cobblestones worsening spring/summer',
    [
      rx('Drops', 'Winolap / Patanol (Olopatadine 0.2%)', 'OLOPATADINE HYDROCHLORIDE', '0.2%', '1 drop OD (or 0.1% BD)', 'Long-term steroid-free itch prevention', '30 days', 'Blocks immediate itching AND prevents mast-cell mediator degranulation'),
      rx('Drops', 'Refresh Tears 0.5%', 'CARBOXYMETHYLCELLULOSE', '10ml', '1 drop QID (Chill bottle lightly for extra cooling relief)', 'Washes pollen/dust allergens cleanly off ocular surface', '30 days', 'Encourage COLD eye compresses instead of rubbing eyes!'),
    ],
    'STRICTLY DISCOURAGE EYE RUBBING (aggressive eye rubbing triggers Keratoconus corneal ectasia in VKC children!). NEVER self-buy steroid eye drops OTC.',
    'Everting Upper Eyelid Exam (Giant Cobblestone Papillae & Trantas Dots) — Refer Ophthalmologist if severe corneal shield ulcer or steroid need'),

  proto('ind-eye-dry-eye', 'Dry Eye Syndrome / Computer Vision Syndrome', 'INDIA_COMMON', 'Ophthalmology & ENT', 'H04.129', 'TFOS DEWS II / AIOS Dry Eye Guideline',
    'Preservative-free Carboxymethylcellulose 0.5-1% lubricating drops + warm lid hygiene + 20-20-20 screen breaks.',
    'Burning gritty sand-in-eye sensation worsening late evening or with AC/laptop glare, reflex watering',
    [
      rx('Drops', 'Refresh Liquigel / Tears 0.5%', 'CARBOXYMETHYLCELLULOSE SODIUM', '10ml', '1 drop 4-6 times daily', 'Space 5 mins from any other eye drop', '30 days', 'Gel drop at bedtime helps nocturnal lagophthalmos/AC dryness'),
    ],
    'Follow the 20-20-20 Rule (Every 20 minutes look 20 feet away for 20 seconds + consciously blink completely!). Turn AC/car vents away from face; Omega-3 flaxseed/fish diet.',
    'Tear Break-Up Time (TBUT), Schirmer Test (Screen Sjogren Syndrome ANA/SS-A/SS-B if severe dry eye + dry mouth/arthralgia!)'),

  proto('ind-eye-stye-blepharitis', 'Hordeolum (Stye) / Chalazion & Seborrheic Blepharitis', 'INDIA_COMMON', 'Ophthalmology & ENT', 'H00.019', 'AAO Eyelid Margin Inflammation Protocol',
    'Aggressive 10-minute warm moist lid compresses QID + gentle lid scrub + short Moxifloxacin/Azithromycin ointment.',
    'Painful localized tender erythematous bump on eyelid margin (stye) or crusted itchy lashes',
    [
      rx('Oint.', 'Moxicip / Ocucin Eye Ointment', 'MOXIFLOXACIN / CIPROFLOXACIN EYE OINT', '5g', 'Apply thin ribbon to eyelid margin BD after warm soak', 'Do NOT squeeze/pop stye!', '7 days', 'Oral Augmentin/Doxycycline ONLY if spreading preseptal lid cellulitis or chronic rosacea meibomianitis'),
    ],
    'CORNERSTONE TREATMENT: Warm wet clean compress 10 mins 4x/day followed by dilute baby-shampoo cotton-bud lash margin scrub. Unresolved painless Chalazion > 6 wks -> Ophthalmic I&C.',
    'Blood Sugar (Recurrent multiple styes suggest undiagnosed Diabetes!) & Refraction Check (Astigmatism check in kids with recurrent chalazia!)'),

  proto('ind-eye-corneal-abrasion', 'Superficial Corneal Abrasion (Traumatic Scratch — Non-Contact Lens)', 'INDIA_COMMON', 'Ophthalmology & ENT', 'S05.00', 'AAO Corneal Trauma Standard',
    'Topical Moxifloxacin prophylaxis + strict prohibition of topical anesthetic drops (Tetracaine/Proparacaine) to take home!',
    'Acute sharp foreign-body pain, watering & photophobia after fingernail/leaf/dust scratch on eye',
    [
      rx('Oint.', 'Moxicip / Vigamox 0.5% Eye Drops + Oint', 'MOXIFLOXACIN OPHTHALMIC', '5ml', '1 drop QID', 'Lubricates & prevents secondary ulcer', '5 days', 'NEVER dispense Proparacaine/anesthetic drops home (destroys corneal epithelium!). Use Ciprofloxacin/Tobramycin if contact-lens wearer (Pseudomonas risk!)'),
    ],
    'Urgent 24-48h Ophthalmology recheck confirming epithelial closure; vegetative/paddy/sugar-cane leaf trauma MUST watch closely for Fungal Keratitis!',
    'Fluorescein Dye Cobalt-Blue Slit-Lamp Exam, Evert Upper Lid (remove retained foreign body!), Urgent Ophthalmology referral if central infiltrate or hypopyon'),

  proto('ind-ent-ssnhl', 'Sudden Sensorineural Hearing Loss (SSNHL — < 14 Day Corticosteroid Window!)', 'USA_GUIDELINE', 'Ophthalmology & ENT', 'H91.20', 'AAO-HNS Sudden Hearing Loss Guideline',
    'IMMEDIATE high-dose oral Prednisolone 1 mg/kg/day (up to 60mg/d x 7-14d) initiated within 2 weeks maximizing hearing salvage!',
    'Sudden painless hearing drop in one ear awakening morning (< 72h - 2 wks), fullness, tinnitus (Normal eardrum & Weber lateralizes to GOOD ear)',
    [
      rx('Tab.', 'Wysolone 60mg (1mg/kg/day Max 60mg)', 'PREDNISOLONE', '60mg/day', '60mg Morning x 7-10 days -> taper over 7 days', 'After breakfast (+ Pantoprazole 40mg OD)', '17 days', 'Urgent Audiogram + ENT referral for Intratympanic Dexamethasone salvage if incomplete recovery!'),
    ],
    'URGENT OTOLOGIC TIME-SENSITIVE CONDITION — early steroids within 14 days give best shot at permanent hearing recovery.',
    'URGENT Pure Tone Audiometry (>= 30 dB loss over 3 contiguous frequencies!), Tuning Fork Rinne/Weber Test, MRI IAC/Brain with Contrast (rule out Vestibular Schwannoma!)'),

  // --- ADDITIONAL NEURO / PSYCH PRESETS FOR FULL COVERAGE ---
  proto('ind-neur-peripheral-neuro', 'Nutritional / Alcoholic Peripheral Polyneuropathy', 'INDIA_COMMON', 'Neurology & Psychiatry', 'G62.9', 'ICMR / AAN Peripheral Neuropathy Workup',
    'Vitamin B12 + Thiamine + Folic Acid replenishment + Pregabalin/Amitriptyline paresthesia comfort + alcohol cessation.',
    'Symmetric glove-and-stocking burning feet, loss of ankle jerks & vibration sense in vegetarian or chronic alcohol patient',
    [
      rx('Tab.', 'Optineuron / Methycobal 1500', 'METHYLCOBALAMIN + THIAMINE + B6', '1500mcg', '1-0-0', 'After breakfast', '60 days', 'Initial Inj. Methylcobalamin 1000mcg IM if severe malabsorption/ataxia'),
      rx('Cap.', 'Pregabalin 75mg (If painful burning paresthesia)', 'PREGABALIN', '75mg', '0-0-1', 'At bedtime', '30 days', 'Symptomatic nerve pain stabilization'),
    ],
    'Daily gentle foot care with comfortable cushioned footwear; strictly stop alcohol; include dairy/fortified/sprouted protein.',
    'Serum Vitamin B12, Folate, HbA1c, TSH, CBC (MCV), Renal/LFT, NCS if motor weakness / rapid CIDP suspicion'),

  proto('ind-neur-meralgia', 'Meralgia Paresthetica (Lateral Femoral Cutaneous Nerve Entrapment)', 'INDIA_COMMON', 'Neurology & Psychiatry', 'G57.10', 'AAN Mononeuropathy Guideline',
    'Mechanical belt/tight trouser decompression + weight optimization (+/- Gabapentin if bothersome night burning).',
    'Burning tingling numbness restricted strictly to outer anterolateral thigh without any motor weakness or backache',
    [
      rx('Cap.', 'Gabapin 100/300 (ONLY if burning disturbs sleep)', 'GABAPENTIN', '300mg', '0-0-1', 'At bedtime', '14 days', 'Over 85% resolve purely by loosening tight saree petticoat drawstrings/belts/jeans!'),
    ],
    'Avoid tight waistbands, heavy utility belts, prolonged tight standing; lose excess abdominal weight.',
    'Clinical exam confirming intact knee reflex & quadriceps power (differentiate L2-L3 lumbar radiculopathy!), FBS'),

  proto('ind-psy-ppd', 'Postpartum Depression (Screen Positive Edinburgh EPDS >= 13)', 'INDIA_COMMON', 'Neurology & Psychiatry', 'F53.0', 'ACOG / APA Perinatal Mental Health Guideline',
    'Lactation-compatible Sertraline (negligible breastmilk transfer!) paired with supportive family sleep relief & psychotherapy.',
    'New mother > 2 wks postpartum feeling tearful, overwhelmed, detached, hopeless, intrusive fears, insomnia despite baby sleeping',
    [
      rx('Tab.', 'Serlift 50 / Daxid 50 (First-line Lactation SSRI)', 'SERTRALINE HYDROCHLORIDE', '25mg -> 50mg', '0.5 Tab OD x 5d -> 1-0-0', 'After breakfast', '30 days', 'Sertraline & Paroxetine have lowest infant milk levels; DO NOT tell mother to stop breastfeeding unnecessarily!'),
    ],
    'CRITICAL FAMILY SUPPORT: Partner/relatives must take 1 uninterrupted 5-hour nighttime sleep shift using expressed milk/help. Urgent psychiatric review if thoughts of self-harm or harming infant!',
    'Edinburgh Postnatal Depression Scale (EPDS), CBC (Postpartum Anemia!), TSH/Anti-TPO (Postpartum Thyroiditis mimics depression!), Vitamin D3/B12',
    'Delusions, hallucinations, bizarre behavior, or thoughts of infanticide = Postpartum Psychosis PSYCHIATRIC EMERGENCY!'),

  proto('ind-psy-ptsd', 'Post-Traumatic Stress Disorder (PTSD) & Trauma Nightmares', 'USA_GUIDELINE', 'Neurology & Psychiatry', 'F43.10', 'VA/DoD & APA PTSD Guideline',
    'Trauma-focused CBT/EMDR first-line + Sertraline SSRI (+/- Prazosin bedtime specifically if severe trauma nightmares).',
    'Intrusive trauma flashbacks, distressing nightmares, hypervigilance, emotional numbness > 1 month post RTA/assault/disaster',
    [
      rx('Tab.', 'Serlift 50 (First-line PTSD SSRI)', 'SERTRALINE HYDROCHLORIDE', '50mg', '1-0-0 (titrate to 100-150mg)', 'After breakfast', '30 days', 'Avoid chronic benzodiazepines (Alprazolam worsens long-term PTSD extinction learning!)'),
      rx('Tab.', 'Prazopress 1mg -> 2mg (Bedtime ONLY if refractory nightmares)', 'PRAZOSIN HYDROCHLORIDE', '1mg', '0-0-1', 'Immediately at bedtime (orthostatic check)', '30 days', 'Alpha-1 CNS blocker easing hyperarousal nightmares'),
    ],
    'Trauma-focused psychotherapy referral, grounding sensory techniques, alcohol avoidance.',
    'TSH, Baseline Standing BP if adding Prazosin'),

  proto('ind-psy-social-anxiety', 'Social Anxiety Disorder / Performance Palpitations', 'USA_GUIDELINE', 'Neurology & Psychiatry', 'F40.10', 'APA Social Anxiety Guideline',
    'Daily Escitalopram for pervasive social fear OR single-dose Propranolol 10-20mg 1h prior strictly for isolated public-speaking performance tremors.',
    'Intense fear of scrutiny during meetings, vivas, stage speaking, shaking voice/hands, blushing',
    [
      rx('Tab.', 'Nexito 10 (If daily pervasive social avoidance)', 'ESCITALOPRAM', '10mg', '1-0-0', 'After food', '30 days', 'For discrete exams/presentations ONLY: Propranolol 10-20mg 60 mins prior (avoid if asthma!)'),
    ],
    'CBT gradual social exposure hierarchy, caffeine moderation before presentations.',
    'TSH, Resting HR & BP check before beta-blocker'),
];
