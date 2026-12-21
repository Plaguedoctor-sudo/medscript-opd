/**
 * Pulmonology, ENT, Allergy, Gastroenterology, Hepatology, Pancreatic & Proctology Presets
 * Relevant to Indian Outpatient & Specialty Clinics
 */

import { ClinicalDiseaseProtocol, proto, rx } from './types';

export const INDIA_RESP_GI_HEPATO_PROTOCOLS: ClinicalDiseaseProtocol[] = [
  // --- PULMONOLOGY & AIRWAY ---
  proto('ind-resp-acute-bronchitis', 'Acute Viral Bronchitis / Post-Viral Lingering Cough', 'INDIA_COMMON', 'Pulmonology & Respiratory', 'J20.9', 'ATS / ACP Antibiotic Stewardship Bronchitis Guideline',
    'Symptomatic bronchodilator + dextromethorphan/lozenge relief WITHOUT unnecessary antibiotics in purulent sputum without pneumonia.',
    'Acute productive/dry cough < 3 wks post URI, substernal soreness, clear lung fields, afebrile',
    [
      rx('Syr.', 'Grilinctus / Ascoril-D (Dry cough)', 'DEXTROMETHORPHAN + CPM', '10ml', '10ml TDS', 'After food', '5 days', 'Avoid routine antibiotics unless Pertussis or COPD exacerbation/Pneumonia!'),
      rx('Tab.', 'AB Phylline 100 / Mucomix 600', 'ACEBROPHYLLINE', '100mg', '1-0-1', 'After meals', '7 days', 'Airway mucoregulator easing chest tightness'),
    ],
    'Warm fluids, ginger-honey hydration (>1 yr age), steam inhalation, explain normal viral bronchitis cough lasts 10-21 days.',
    'Pulse Oximetry (SpO2), Chest X-Ray PA ONLY if HR > 100, RR > 24, Temp > 100.4°F or abnormal focal rales'),

  proto('ind-resp-tpe', 'Tropical Pulmonary Eosinophilia (TPE — Filarial Lung Reaction)', 'INDIA_COMMON', 'Pulmonology & Respiratory', 'J82.89', 'WHO / ICMR Respiratory Helminth Guideline',
    '21-day Diethylcarbamazine (DEC) course resolving severe nocturnal cough and peripheral eosinophilia > 3000/cumm.',
    'Nocturnal paroxysmal wheezing cough, low fever, weight loss, Absolute Eosinophil Count > 3000 cells/mm3',
    [
      rx('Tab.', 'Banocide Forte (DEC)', 'DIETHYLCARBAMAZINE CITRATE', '100mg', '1-1-1 (6mg/kg/day)', 'After food', '21 days', 'Dramatic fall in AEC and wheezing within 7-14 days; repeat CBC post-Rx'),
      rx('Inh.', 'Budecort 200 (Short adjunctive relief)', 'BUDESONIDE', '200mcg', '2 puffs BD', 'Rinse mouth after', '14 days', 'ONLY alongside DEC; steroids alone mask without eradicating filaria'),
    ],
    'Rule out ABPA and Churg-Strauss EGPA if poor DEC response; repeat Absolute Eosinophil Count after 3 weeks.',
    'CBC with Absolute Eosinophil Count (AEC > 3000), Total Serum IgE (> 1000 U/mL), Chest X-Ray PA, Stool for Strongyloides',
    'Always exclude Strongyloides hyperinfection before adding corticosteroids.'),

  proto('ind-resp-abpa', 'Allergic Bronchopulmonary Aspergillosis (ABPA — Asthma Flare)', 'INDIA_COMMON', 'Pulmonology & Respiratory', 'B44.81', 'ISHAM / PGIMER Indian ABPA Protocol',
    'Oral Prednisolone 4-month taper + oral Itraconazole antigen reduction preventing central bronchiectasis.',
    'Poorly controlled asthma coughing thick brownish mucus plugs, Aspergillus skin/IgE positivity, total IgE > 1000',
    [
      rx('Tab.', 'Wysolone (0.5mg/kg/d taper per PGIMER ABPA)', 'PREDNISOLONE', '30mg starting', 'After breakfast morning taper', 'Gradual 4-month taper', '16 weeks', 'Low-dose steroid + Itraconazole cuts relapses & preserves FEV1'),
      rx('Cap.', 'Canditral 100 / Itaspor 200', 'ITRACONAZOLE', '200mg', '1-0-1', 'Immediately AFTER full meals', '16 weeks', 'Monitor LFT monthly; check budesonide systemic steroid buildup interaction!'),
    ],
    'Avoid damp moldy grain dust/compost piles; continue baseline Formoterol+Budesonide inhaler cleanly.',
    'Serum Total IgE (follow 25-50% drop every 6-8 wks!), Aspergillus fumigatus Specific IgE & IgG, HRCT Chest (Central Bronchiectasis / High-Attenuation Mucus), CBC (AEC > 500), LFT'),

  proto('ind-resp-bronchiectasis', 'Non-CF Bronchiectasis (Post-TB / Recurrent Infective Exacerbation)', 'INDIA_COMMON', 'Pulmonology & Respiratory', 'J47.9', 'ERS / BTS Adult Bronchiectasis Guideline',
    'Daily airway clearance physiotherapy + sputum culture-guided 14-day antibiotic + hypertonic saline nebulization.',
    'Daily copious mucopurulent morning sputum, prior healed pulmonary TB, coarse basilar crackles, occasional blood streaking',
    [
      rx('Tab.', 'Augmentin 625 Duo (14d course for acute exacerbation)', 'AMOXICILLIN + CLAVULANATE', '625mg', '1-1-1', 'With meals', '14 days', 'Switch to Ciprofloxacin 750mg BD x14d ONLY if Pseudomonas isolated in sputum'),
      rx('Tab.', 'Mucinac 600 + Flu Shots Yearly', 'N-ACETYLCYSTEINE', '600mg', '1-0-1', 'Dissolved in water', '14 days', 'Pair with Acapella/Flutter device or Active Cycle Breathing Technique (ACBT)'),
    ],
    'MANDATORY TWICE-DAILY CHEST PHYSIOTHERAPY & postural drainage! Annual Influenza + PCV13/PPSV23 vaccination. Avoid ICS inhalers unless co-existing Asthma/ABPA.',
    'HRCT Chest (Signet-ring airway dilation), Sputum Bacterial Culture + AFB + Fungal (rule out NTM / TB reactivation!), CBC, Spirometry',
    'Massive hemoptysis (> 100-200ml fresh blood) requires urgent lateral decubitus bleeding-side-down positioning & bronchial artery embolization transfer.'),

  proto('ind-resp-silicosis', 'Occupational Silicosis / Pneumoconiosis Supportive Care', 'INDIA_COMMON', 'Pulmonology & Respiratory', 'J62.8', 'ICMR / NIOH Occupational Lung Care',
    'Bronchodilator symptom ease + mandatory annual TB/Silicotuberculosis surveillance & respirator workplace shift.',
    'Quarry/stone-crusher/agate/foundry worker with exertional breathlessness and upper-lobe nodular chest X-ray',
    [
      rx('Inh.', 'Tiova 18mcg + Asthalin PRN', 'TIOTROPIUM + SALBUTAMOL', '18mcg', '1 Rotacap OD', 'Morning', '30 days', 'Relieves co-existing airflow obstruction'),
    ],
    'IMMEDIATE removal from silica dust exposure + occupational compensation certification + strict smoking cessation + Pneumococcal/Influenza vaccines.',
    'Chest X-Ray PA (ILO Classification), Spirometry, Sputum AFB & CBNAAT (High risk of Silico-TB!), SpO2 / ABG'),

  proto('ind-resp-cough-asthma', 'Cough-Variant Asthma (Chronic Dry Night Cough > 8 Wks)', 'INDIA_COMMON', 'Pulmonology & Respiratory', 'J45.991', 'GINA / ACCP Chronic Cough Protocol',
    '4-week trial of low-dose ICS-Formoterol confirming reversible eosinophilic airway inflammation.',
    'Isolated persistent nocturnal/cold-air dry cough > 8 wks with normal CXR and no overt wheeze',
    [
      rx('Inh.', 'Foracort 200 (Symbicort)', 'BUDESONIDE + FORMOTEROL', '200/6mcg', '1 puff BD + PRN', 'Rinse mouth cleanly after', '30 days', 'Therapeutic trial resolving cough within 2-4 weeks'),
    ],
    'Avoid incense/agarbatti smoke, cold sprays, and dust allergens; assess GERD & UACS co-contributors.',
    'Spirometry + Bronchodilator Reversibility, CBC (Eosinophils), Chest X-Ray PA (exclude TB!)'),

  proto('ind-resp-pleural-effusion-tb', 'Synpneumonic / Parapneumonic Uncomplicated Pleural Effusion Step-Down', 'INDIA_COMMON', 'Pulmonology & Respiratory', 'J90', 'BTS Pleural Disease Guideline',
    'Oral Amoxicillin-Clavulanate / Levofloxacin 2-week step-down after diagnostic thoracentesis excludes empyema/TB.',
    'Post-pneumonia pleuritic ache & blunted costophrenic angle with non-purulent pH > 7.2 exudate',
    [
      rx('Tab.', 'Augmentin 625 Duo', 'AMOXICILLIN + CLAVULANATE', '625mg', '1-1-1', 'With meals', '14 days', 'Ensure diagnostic thoracentesis ruled out TB (ADA < 40) and Empyema'),
    ],
    'Deep breathing Incentive Spirometry exercises daily, repeat CXR in 2-4 weeks confirming full re-expansion.',
    'Diagnostic Thoracentesis (Protein, LDH, Glucose, Cell Count, Gram/Culture, ADA, CBNAAT, Cytology), Ultrasound Chest',
    'Frank pus, positive Gram stain, or pleural pH < 7.20 = Empyema Thoracis (Immediate ICD Chest Tube drainage!).'),

  proto('ind-resp-osa', 'Obstructive Sleep Apnea (OSA) Cardiometabolic Risk & Weight Protocol', 'INDIA_COMMON', 'Pulmonology & Respiratory', 'G47.33', 'AASM Adult OSA Clinical Guideline',
    'Sleep hygiene + nasal steroid if rhinitis blocks CPAP + strict evening sedative/alcohol ban.',
    'Loud habitual snoring, witnessed apneas, non-refreshing sleep, morning headache, daytime drowsiness, resistant HTN',
    [
      rx('Spray', 'Nasonex / Metaspray (If nasal obstruction hampers breathing)', 'MOMETASONE FUROATE NASAL', '50mcg', '2 sprays each nostril OD', 'Evening', '30 days', 'Improves nasal patency for Positional Therapy / CPAP adherence'),
    ],
    'STRICTLY AVOID sleeping pills (Zolpidem/Alprazolam worsen airway collapse!), zero evening alcohol, sleep on side (avoid supine), 10% weight loss, refer Polysomnography for Auto-CPAP titration.',
    'Polysomnography (Level 1-3 Sleep Study — AHI Score), Neck Circumference, BP/HbA1c/TSH, Epworth Sleepiness Scale'),

  // --- ENT & UPPER AIRWAY ---
  proto('ind-ent-allergic-rhinitis', 'Moderate-Severe Allergic Rhinitis ("Morning Sneezing & Rhinorrhea")', 'INDIA_COMMON', 'Ophthalmology & ENT', 'J30.9', 'ARIA / AAAAI Allergic Rhinitis Guideline',
    'Daily Intranasal Mometasone/Fluticasone (most effective anti-inflammatory monotherapy) + non-sedating Fexofenadine.',
    'Paroxysmal sneezing bursts on waking, watery rhinorrhea, itchy palate/eyes, nasal blockage',
    [
      rx('Spray', 'Flomist / Metaspray', 'FLUTICASONE FUROATE / MOMETASONE', '50mcg', '2 sprays/nostril ONCE daily', 'Aim nozzle slightly laterally away from septum', '30 days', 'Takes 5-14 days for peak anti-inflammatory effect — use consistently!'),
      rx('Tab.', 'Allegra 120 / Montair-LC', 'FEXOFENADINE', '120mg', '1-0-0', 'Morning with water (avoid fruit juice)', '14 days', 'Non-drowsy daytime histamine relief'),
    ],
    'Daily isotonic saline nasal rinse, encase pillows against dust mites, avoid decongestant drops > 3-5 days (rhinitis medicamentosa!).',
    'Clinical diagnosis (CBC / Total IgE / Allergy Skin Prick Test if refractory immunotherapy considered)'),

  proto('ind-ent-acute-sinusitis', 'Acute Bacterial Rhinosinusitis (> 10 Days or "Double Sickening")', 'INDIA_COMMON', 'Ophthalmology & ENT', 'J01.90', 'IDSA Acute Bacterial Rhinosinusitis Guideline',
    'Amoxicillin-Clavulanate 5-7 days reserved ONLY for persistent >=10d, severe high-fever/facial pain, or double-worsening URI.',
    'Purulent nasal discharge, maxillary/frontal pressure worse bending forward > 10 days or worsening after initial improvement',
    [
      rx('Tab.', 'Augmentin 625 Duo', 'AMOXICILLIN + CLAVULANATE', '625mg', '1-0-1 (or TDS)', 'With food', '7 days', 'Use Doxycycline 100mg BD if true Beta-lactam allergy (avoid Azithromycin due to >40% Strep resistance!)'),
      rx('Drops', 'Otrivin 0.1% (Strict <= 3-4 Days Max!)', 'XYLOMETAZOLINE NASAL', '0.1%', '2 drops BD', 'MAX 4 DAYS ONLY', '4 days', 'Longer use triggers rebound rhinitis medicamentosa congestion'),
    ],
    'High-volume warm saline Jal-Neti / nasal irrigation + steam inhalation clears sinus ostia drainage cleanly.',
    'Clinical criteria diagnosis (CT Paranasal Sinuses reserved for orbital/intracranial warning signs or chronic sinusitis > 12 wks)',
    'URGENT ENT/OPHTHALMIC TRANSFER if periorbital swelling, diplopia, proptosis, severe frontal headache, or high toxicity (Orbital Cellulitis / Mucormycosis watch in uncontrolled DM!).'),

  proto('ind-ent-strep-pharyngitis', 'Acute Group A Streptococcal Pharyngotonsillitis (Centor >= 3)', 'INDIA_COMMON', 'Ophthalmology & ENT', 'J03.00', 'IDSA / IAP Rheumatic Fever Prevention Guideline',
    '10-day oral Amoxicillin (Zero GAS resistance globally!) eradicating throat Strep and preventing Rheumatic Fever.',
    'Sudden sore throat, high fever, tender anterior cervical nodes, tonsillar exudates, ABSENCE of cough/coryza',
    [
      rx('Cap.', 'Mox 500 (or Augmentin / Azithro 5d if Pen allergy)', 'AMOXICILLIN', '500mg', '1-0-1', 'After meals', '10 full days', 'Critical full 10-day eradication preventing Acute Rheumatic Fever'),
      rx('Tab.', 'Dolo 650', 'PARACETAMOL', '650mg', '1-1-1 SOS', 'After food', '4 days', 'Throat odynophagia relief'),
    ],
    'Warm salt water gargles QID, replace toothbrush after 48h antibiotic therapy, soft warm fluids.',
    'Rapid Strep Antigen / Throat Culture (when viral vs bacterial uncertain)',
    'Unilateral severe trismus, muffled "hot-potato" voice & uvular deviation = Peritonsillar Abscess Quinsy (Urgent ENT drainage!).'),

  proto('ind-ent-csom', 'Chronic Suppurative Otitis Media (CSOM Tubotympanic Safe Discharge)', 'INDIA_COMMON', 'Ophthalmology & ENT', 'H66.10', 'WHO / ENT India CSOM Guideline',
    'Dry aural toileting wicking + ototoxicity-safe Ciprofloxacin 0.3% ear drops healing chronic Pseudomonas/Staph otorrhea.',
    'Painless chronic foul mucopurulent ear discharge > 2-6 wks through central tympanic perforation, reduced hearing',
    [
      rx('Drops', 'Ciplox Ear Drops 0.3%', 'CIPROFLOXACIN EAR DROPS', '0.3%', '4 drops in affected ear TDS (after gentle dry wick mop)', 'Warm bottle in palm; tragal pump x5; remain side-lying 5 min', '10 days', 'Safe in perforated tympanic membrane — AVOID aminoglycoside gentamicin/neomycin ear drops (ototoxic!)'),
    ],
    'STRICT WATER PRECAUTIONS: Plug ear with cotton coated in Vaseline before bath; NO swimming, NO oil/earbuds inside ear canal; ENT tympanoplasty follow-up once ear dry x 3 months.',
    'Otoscopy / Oto-microscopy, Ear Discharge Culture if refractory, Pure Tone Audiometry (Conductive loss), Mastoid X-Ray / HRCT if unsafe atticoantral disease',
    'URGENT ENT/NEURO REFERRAL if foul cholesteatoma attic discharge, vertigo, post-auricular mastoid swelling, facial palsy, or severe headache (Unsafe CSOM intracranial complications!).'),

  proto('ind-ent-otomycosis', 'Otomycosis (Fungal Ear Canal Infection — Monsoon/Swimmer Humidity)', 'INDIA_COMMON', 'Ophthalmology & ENT', 'B36.9', 'ENT India Fungal Otitis Guideline',
    'Microsuction/dry cleaning + topical Clotrimazole 1% ear drops (strictly avoiding topical steroid/antibiotic overgrowth drops!).',
    'Intense deep ear canal itching, wet newspaper / black or white cottony fungal debris (Aspergillus/Candida), mild blockage',
    [
      rx('Drops', 'Candid Ear Drops 1%', 'CLOTRIMAZOLE 1% EAR DROPS', '10ml', '4-5 drops TDS', 'After gentle cotton-wick cleaning by ENT', '14 days', 'Continue full 2 weeks to eradicate fungal spores; keep ear completely dry'),
    ],
    'Stop all antibiotic-steroid ear drops immediately (they feed fungal growth!). Keep bath water out using vaseline-cotton plug.',
    'Otoscopy (wet blotting-paper hyphae / black Aspergillus niger conidiophores), KOH mount if atypical, Check Diabetes in refractory fungal otitis'),

  proto('ind-ent-otitis-externa', 'Acute Otitis Externa ("Swimmer\'s Ear")', 'INDIA_COMMON', 'Ophthalmology & ENT', 'H60.33', 'AAO-HNS Acute Otitis Externa Guideline',
    'Topical Ciprofloxacin + Dexamethasone eardrops treating Pseudomonas aeruginosa/Staph inflammation without oral antibiotics unless spreading.',
    'Acute severe ear pain dramatically worsened by pulling pinna or pushing tragus, edematous wet canal',
    [
      rx('Drops', 'Ciplox-D / Otek-AC Ear Drops', 'CIPROFLOXACIN + DEXAMETHASONE EAR', '10ml', '4 drops TDS (after wick if tight canal)', 'Lie side up 5 mins', '7 days', 'Reserve systemic oral Cipro ONLY if cellulitis spreads outside canal or uncontrolled Diabetes (Malignant OE!)'),
      rx('Tab.', 'Zerodol-P', 'ACECLOFENAC + PARACETAMOL', '100/325mg', '1-0-1', 'After food', '4 days', 'Relieves throbbing periosteal ear canal ache'),
    ],
    'Keep canal completely dry; discontinue cotton-bud Q-tip trauma.',
    'FBS / HbA1c strictly if elderly/diabetic with severe unremitting nocturnal deep ear pain (Rule out Skull Base Osteomyelitis / Malignant Otitis Externa!)'),

  proto('ind-ent-cerumen', 'Impacted Earwax (Cerumen Impaction) Pre-Syringing Protocol', 'INDIA_COMMON', 'Ophthalmology & ENT', 'H61.20', 'AAO-HNS Cerumen Impaction Guideline',
    'Cerumenolytic Paradichlorobenzene + Benzocaine wax-softening drops prior to atraumatic irrigation/suction.',
    'Sudden ear fullness/muffled hearing after bathing, occluded canal with dark impacted wax',
    [
      rx('Drops', 'Solwax / Clearwax Ear Drops', 'PARADICHLOROBENZENE + BENZOCAINE', '10ml', '5 drops BD-TDS x 5 days', 'Wait 10 mins side-lying; place dry cotton plug outside', '5 days', 'CONTRAINDICATED if tympanic perforation or tympanostomy grommet known!'),
    ],
    'Return to clinic on Day 5 for gentle warm water syringing/suction; NEVER dig canal with hairpins, matchsticks, or cotton buds.',
    'Otoscopy post-clearance to visualize intact tympanic membrane'),

  proto('ind-ent-epistaxis', 'Anterior Epistaxis (Acute Nosebleed — Kiesselbach Plexus Control)', 'INDIA_COMMON', 'Ophthalmology & ENT', 'R04.0', 'AAO-HNS Nosebleed Clinical Guideline',
    'Trotter pinch compression + short Xylometazoline vasoconstriction + nasal moisture barrier (Petroleum/Mupirocin gel) + BP/Clotting check.',
    'Recurrent spontaneous anterior nostril bleeding in dry summer heat, hypertension, or nose picking',
    [
      rx('Drops', 'Otrivin 0.1% (Acute Stat Contraction)', 'XYLOMETAZOLINE HYDROCHLORIDE', '0.1%', 'Soak sterile cotton pledget in drops & pinch soft lower nose 15 mins LEANING FORWARD', 'DO NOT tilt head backward!', 'Stat + max 3d PRN', 'Lean forward spitting blood out; apply cold compress over nasal bridge'),
      rx('Oint.', 'T-Bact 2% (Apply gently inside anterior septum BD)', 'MUPIROCIN OINTMENT', '5g', 'Apply gently BD with fingertip inside nostril rim', 'Keeps fragile Little area moist & heals crusting', '7 days', 'Humidify room; avoid nose blowing/picking/straining'),
    ],
    'Check BP immediately (control hypertension smoothly), review Aspirin/Clopidogrel/Warfarin use, avoid hot steam baths/spicy meals x 48h.',
    'Vital Signs BP Check, CBC Platelets, PT/INR & aPTT (if on anticoagulants or persistent bleed), ENT Anterior Rhinoscopy / Cautery if visible vessel',
    'Posterior unremitting bleed / hemodynamic hypotension / active bleeding despite 20-min direct pinch = Urgent ENT Nasal Packing (Merocel/Foley)!'),

  // --- GASTROENTEROLOGY, HEPATOLOGY & PROCTOLOGY ---
  proto('ind-gi-functional-dysp', 'Functional / Non-Ulcer Dyspepsia (ACG Epigastric Pain / Postprandial)', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K30', 'ACG / CAG Dyspepsia Guideline',
    '4-to-8 week PPI (+/- prokinetic Itopride/Levosulpiride for early satiety) after H. pylori test-and-treat check.',
    'Post-meal epigastric fullness, early satiety, burning with normal endoscopy/ultrasound',
    [
      rx('Cap.', 'Razo-L / Cyra-L (or Pan-D)', 'RABEPRAZOLE + LEVOSULPIRIDE SR', '20mg/75mg', '1-0-0', 'Empty stomach 30 mins before breakfast', '14-28 days', 'Watch rare extrapyramidal symptoms with Levosulpiride if prolonged'),
    ],
    'Eat 5 small unhurried meals avoiding excess tea/coffee, deep-fried food, skipping meals, and NSAIDs; manage gut-brain stress.',
    'H. pylori Stool Antigen, CBC, Ultrasound Abdomen, Upper GI Endoscopy if >=55-60 yrs or dysphagia/anemia/weight loss'),

  proto('ind-gi-nsaid-gastritis', 'Acute NSAID-Induced Erosive Gastritis / Gastroprotection', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K29.70', 'ACG Peptic Ulcer Prevention Guideline',
    'Stopping culprit painkiller + 8-week healing Pantoprazole/Esomeprazole + Mucoprotective Sucralfate.',
    'Severe epigastric burning, nausea after taking Diclofenac/Ibuprofen/Aceclofenac for backache or dental pain',
    [
      rx('Cap.', 'Nexpro 40 / Pan 40', 'ESOMEPRAZOLE / PANTOPRAZOLE', '40mg', '1-0-0', 'Empty stomach 30m before breakfast', '28 days', 'Discontinue culprit NSAIDs cleanly (use Paracetamol instead)'),
      rx('Susp.', 'Sucrafil-O Gel', 'SUCRALFATE + OXETACAINE', '10ml', '10ml TDS', '1 hour before meals + at bedtime (space 2h from PPI!)', '14 days', 'Coats gastric erosions rapidly'),
    ],
    'Strictly stop NSAIDs, steroids if unindicated, alcohol, smoking, and spicy/acidic foods.',
    'CBC (rule out occult anemia), Stool Occult Blood / UGIE Endoscopy if black tarry stools (Melena!) or hematemesis',
    'Coffee-ground vomiting, black tarry stools (Melena), or sudden board-like rigidity = GI Bleed / Ulcer Perforation Emergency!'),

  proto('ind-gi-ulcerative-colitis', 'Ulcerative Colitis Mild-to-Moderate Induction & Maintenance (AGA)', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K51.90', 'AGA Mild-to-Moderate Ulcerative Colitis Guideline',
    'High-dose oral Mesalamine (>= 2.4-4.8 g/day) + rectal Mesalamine suppository/enema inducing mucosal remission.',
    'Chronic bloody mucoid diarrhea > 4 wks, tenesmus, urgency, biopsy-confirmed continuous mucosal colitis',
    [
      rx('Tab.', 'Mesacol 1.2 OD (Pentasa / Asacol)', 'MESALAMINE 5-ASA', '1.2g', '2-0-0 (2.4g/day; 4.8g/day if active flare)', 'After breakfast with full glass water (swallow whole)', '60 days', 'Add Mesalamine 1g rectal suppository HS if proctosigmoiditis predominance!'),
    ],
    'Monitor stool frequency & visible blood daily; maintain hydration & screen anemia/ferritin; NEVER skip maintenance 5-ASA once remission achieved (cuts colorectal cancer risk!).',
    'Fecal Calprotectin, Colonoscopy + Biopsy, Stool C. diff & O&P (rule out superinfection at flare!), CBC, Ferritin, CRP/ESR, Renal Cr + Urinalysis q6m',
    '> 6 bloody stools/day + fever/tachycardia/Hb < 10.5/CRP > 30 = Acute Severe Ulcerative Colitis (Admit IMMEDIATELY for IV Hydrocortisone + VTE prophylaxis!).'),

  proto('ind-gi-ibs-d', 'Irritable Bowel Syndrome — Diarrhea Predominant (IBS-D)', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K58.0', 'ACG Clinical Guideline on IBS 2021',
    'Short 14-day Rifaximin gut-targeted eubiotic course + antispasmodic relief + structured low-FODMAP trial.',
    'Recurrent crampy abdominal pain relieved by defecation + frequent morning loose stools triggered by stress/meals, normal CRP/weight',
    [
      rx('Tab.', 'Rifagut 550 / Sibofix 400', 'RIFAXIMIN', '400mg-550mg', '1-1-1', 'With meals', '14 days', 'FDA/ACG approved non-absorbed eubiotic reducing post-prandial bloating & loose stools'),
      rx('Tab.', 'Meftal-Spas / Drotin (Antispasmodic PRN only)', 'DICYCLOMINE / MEBEVERINE', '10-20mg', '1 Tab 20 mins before trigger meal SOS', 'Antispasmodic PRN', '14 days PRN', 'Alternative low-dose Amitriptyline 10mg HS if persistent visceral pain hypersensitivity'),
    ],
    '4-week Low-FODMAP elimination trial (limit onion/garlic excess, raw apples/mangoes, excess dairy milk, beans temporarily), curd/buttermilk probiotics OK.',
    'CBC, ESR/CRP, Tissue Transglutaminase IgA (tTG-IgA — ALWAYS rule out Celiac Disease in North India IBS-D!), Stool Microscopy, TSH',
    'Nocturnal diarrhea waking from sleep, GI blood, weight loss, or age >50 onset is NOT IBS -> Order Colonoscopy!'),

  proto('ind-gi-chronic-constipation', 'Chronic Functional Constipation (ACG Stepwise Osmotic Protocol)', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K59.00', 'AGA / ACG Pharmacologic Constipation Guideline',
    'High-fiber diet hydration + non-habit-forming PEG/Lactulose osmotic laxative avoiding stimulant senna dependency.',
    'Hard lumpy stools < 3/week, excessive straining, incomplete evacuation > 3 months',
    [
      rx('Syr.', 'Duphalac / Looz / Cremaffin Plus (Liquid)', 'LACTULOSE SOLUTION', '10g/15ml', '15-30ml AT BEDTIME with water', 'Nightly (adjust to 1 soft stool/day)', '14-30 days', 'Alternatively Polyethylene Glycol PEG 3350 sachet (17g/day); avoid prolonged Senna/Bisacodyl dependency'),
    ],
    '25-30g dietary fiber gradually (soaked Isabgol psyllium husk ONLY WITH >= 2 glasses water!), morning warm water + gastrocolic reflex walk, elevated knees footstool ("squat posture") on western toilet.',
    'TSH (Hypothyroidism!), Serum Calcium, FBS/HbA1c, CBC (Anemia check!), Colonoscopy if >= 45-50 yrs or blood/weight loss'),

  proto('ind-gi-hemorrhoids', 'Acute Internal Hemorrhoids (Piles Grade I-II) & Bleed Relief', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K64.9', 'ASCRS Hemorrhoid Guideline',
    'Stool-softening Lactulose + venoactive Diosmin-Hesperidin (Daflon) + short topical soothing cream + warm Sitz bath.',
    'Bright red painless blood streaks dripping after stool, soft prolapsing anal cushion, pruritus',
    [
      rx('Tab.', 'Daflon 500mg (Acute Bleed Protocol)', 'MICRONIZED PURIFIED FLAVONOID (DIOSMIN 450 + HESPERIDIN 50)', '500mg', 'Acute bleed: 3-0-3 x 4d -> 2-0-2 x 3d -> 1-0-1 Maintenance', 'After meals', '14 days', 'Strengthens hemorrhoidal venous tone & stops bleeding promptly'),
      rx('Syr.', 'Duphalac / Isabgol Husk', 'LACTULOSE SOLUTION', '15-20ml', '0-0-1 AT BEDTIME', 'With full glass water', '21 days', 'Prevents straining tearing engorged cushions'),
      rx('Oint.', 'Anovate / Smuth Cream', 'BECLOMETHASONE + PHENYLEPHRINE + LIGNOCAINE', '20g Tube', 'Apply externally/per-rectally BD + post-stool', 'Strictly MAX 7 days steroid cream', '7 days', 'Soothing local comfort; avoid >10d steroid atrophy'),
    ],
    'Warm Sitz Bath (sit in tub of plain warm water 15 mins twice daily — NO hot water or harsh soap!). NEVER strain or sit with phone > 5 mins on toilet!',
    'Digital Rectal Exam & Proctoscopy, CBC (rule out iron-deficiency anemia from chronic occult bleeding), Colonoscopy if age >= 45 or dark altered blood'),

  proto('ind-gi-anal-fissure', 'Acute / Chronic Anal Fissure ("Glass-Cutting Post-Stool Pain")', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K60.2', 'ASCRS Anal Fissure Guideline',
    'Topical Calcium-Channel Blocker relaxation (Diltiazem 2% / Nifedipine 0.3% Gel) + stool softener breaking sphincter spasm.',
    'Sharp tearing pain during & lingering hours after defecation, bright red streak on paper/stool, sentinel pile tag',
    [
      rx('Gel', 'Dilz / Ano-Gel (Diltiazem 2% Topical)', 'DILTIAZEM HYDROCHLORIDE 2% GEL', '30g Tube', 'Pea-sized peri-anal verge application BD-TDS', 'Wash gently, warm sitz bath first, apply cleanly', '42 days (6 full weeks for healing)', 'Relaxes hypertonic internal anal sphincter boosting mucosal blood flow (>80% healing avoiding surgery!)'),
      rx('Syr.', 'Cremaffin / Lactulose 15-20ml HS', 'LACTULOSE / MILK OF MAGNESIA', '20ml', 'At bedtime daily', 'Produce soft pudding-consistency stool', '42 days', 'Crucial — even 1 hard constipated stool can re-tear healing fissure'),
      rx('Gel', 'Lox 2% Jelly (Pre-defecation comfort)', 'LIGNOCAINE 2% JELLY', '30g', 'Apply 5 mins BEFORE passing stool', 'Anesthetizes tear gently', '10 days', 'Breaks pain-spasm fear cycle'),
    ],
    'Twice daily 15-minute Warm Sitz Bath (relaxes sphincter!), generous fiber + 3L fluids.',
    'Gentle External Perianal Inspection (Avoid painful rigid proctoscopy in acute tender fissure!), Examine for Lateral/Multiple atypical fissures (Crohn/TB/HIV rule-out)'),

  proto('ind-gi-chronic-pancreatitis', 'Chronic / Tropical Calcific Pancreatitis — Exocrine & Pain Management', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K86.1', 'ACG / Indian Pancreas Club Guideline',
    'With-meal Enteric Pancreatin (Creon) enzyme replacement + antioxidant nutrition + Pregabalin central pancreatic pain modulation.',
    'Post-prandial epigastric pain radiating to back, bulky greasy foul floating stools (steatorrhea), weight loss, diabetes',
    [
      rx('Cap.', 'Creon 25000 / Panlipase', 'PANCREATIN MINIMICROSPHERES', '25,000 USP Lipase', '1-2 Caps WITH EVERY MEAL + 1 with snacks', 'Swallow with first bite of food (non-acidic juice/water)', '30 days', 'Restores fat-soluble vitamin A/D/E/K uptake & resolves steatorrhea'),
      rx('Cap.', 'Pregabalin 75mg + Tramadol/PCM PRN (Avoid NSAID/NSAID-ulcer!)', 'PREGABALIN', '75mg', '0-0-1', 'At bedtime', '30 days', 'Reduces visceral central pancreatic pain sensitization (avoid chronic strong opioids!)'),
    ],
    'STRICT PERMANENT ZERO ALCOHOL AND ZERO TOBACCO/SMOKING (smoking independently accelerates pancreatic calcification & pancreatic cancer!).',
    'MRCP / Contrast CT Pancreas (ductal strictures/calculi/mass rule-out), Fecal Elastase-1, HbA1c, Serum Amylase/Lipase, Fat-Soluble Vitamin D/B12/Calcium'),

  proto('ind-gi-celiac', 'Celiac Disease (North Indian Wheat-Sensitive Enteropathy)', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K90.0', 'ACG / ISG Celiac Disease Guideline',
    'Strict lifelong Gluten-Free Diet (Eliminate Wheat/Barley/Rye — Rice/Jowar/Bajra/Ragi SAFE!) + Iron/Vit D/Folate repletion.',
    'Chronic watery diarrhea, iron-deficiency anemia refractory to oral iron, bloating, weight loss, short stature in children',
    [
      rx('Tab.', 'Orofer-XT + Shelcal-500 + Folvite', 'FERROUS ASCORBATE + CALCIUM + FOLIC ACID', 'Routine repletion', 'Once daily after meals', 'While duodenal villi heal', '90 days', 'Oral iron absorption recovers sharply once gluten completely stopped!'),
    ],
    'STRICT ZERO GLUTEN FOR LIFE: No wheat roti/maida/suji/dalia/biscuits/malt/barley! Freely enjoy Rice, Makka (corn), Bajra, Jowar, Ragi, Pulses, Fruits, Veg, Dairy.',
    'Serum IgA Tissue Transglutaminase (tTG-IgA) + Total Serum IgA (BEFORE starting Gluten-Free Diet!), Duodenal D2 Biopsy, CBC, Ferritin, Vitamin D, B12, DEXA Bone Scan'),

  proto('ind-gi-tropical-sprue', 'Tropical Sprue (Chronic Post-Infectious Malabsorption in India)', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K90.1', 'ISG Tropical Enteropathy Guideline',
    '3-to-6 month Folic Acid + Doxycycline/Tetracycline restoring jejunal/ileal villi dramatically.',
    'Chronic greasy diarrhea > 4 wks, glossy beefy tongue, megaloblastic anemia, severe fatigue, weight loss (tTG-IgA Negative)',
    [
      rx('Tab.', 'Doxy-100 (or Tetracycline 250mg QID)', 'DOXYCYCLINE HYCLATE', '100mg', '1-0-1', 'After meals with full glass water', '28 days (then review; often 1-3m)', 'Clears small bowel mucosal bacterial overgrowth flattening villi'),
      rx('Tab.', 'Folvite 5mg + Methylcobalamin 1500mcg', 'FOLIC ACID + VITAMIN B12', '5mg + 1500mcg', '1-0-0', 'Morning after food', '90 days', 'Rapid resolution of anorexia, glossitis, and weight loss within 1-2 weeks!'),
    ],
    'Clean boiled drinking water, high-protein easily digestible meals, exclude Celiac disease (tTG-IgA) & Giardiasis first.',
    'Celiac tTG-IgA (Negative), Stool O&P & Fat Stain, CBC (High MCV!), Serum Vitamin B12 & Folate, Upper GI Endoscopy D2 Biopsy'),

  proto('ind-gi-sibo', 'Small Intestinal Bacterial Overgrowth (SIBO — Bloating & Gas)', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K63.89', 'ACG SIBO Clinical Guideline',
    'Non-systemic Rifaximin 550mg TDS x 14 days normalizing bacterial fermentation and refractory post-meal distention.',
    'Marked visible abdominal distention within 30-90 mins after eating, belching, foul flatulence, loose stools',
    [
      rx('Tab.', 'Rifagut 550 / Sibofix 550', 'RIFAXIMIN', '550mg', '1-1-1', 'With meals', '14 days', 'If Methane-predominant constipation SIBO, combine Neomycin/Metronidazole per GI'),
    ],
    'Space meals 4 hours apart (allows Migrating Motor Complex house-keeper wave!), avoid grazing/snacking all day and carbonated sugar-alcohol drinks.',
    'Lactulose / Glucose Hydrogen-Methane Breath Test, TSH, HbA1c (rule out diabetic motility delay), Celiac screen'),

  proto('ind-gi-ascites-cirrhosis', 'Cirrhotic Ascites & Spontaneous Bacterial Peritonitis (SBP) Watch', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'R18.8', 'AASLD / INASL Portal Hypertension & Ascites Guideline',
    'Optimal 100mg Spironolactone : 40mg Furosemide diuretic ratio + strict < 2g/day sodium + urgent diagnostic tap if fever/pain.',
    'Shifting dullness abdominal distention, early satiety, ankle swelling in known chronic liver disease',
    [
      rx('Tab.', 'Lasilactone 50 (or Aldactone 100 + Lasix 40 morning)', 'SPIRONOLACTONE (50-100MG) + FUROSEMIDE (20-40MG)', '50/20mg', '1-0-0 -> 2-0-0', 'Morning after breakfast (maintain 100:40 ratio)', '14 days', 'Maintain weight loss <= 0.5 kg/day (1kg if peripheral edema); monitor Na+, K+, Cr weekly!'),
    ],
    'STRICT NO-ADDED-SALT DIET (< 2g Na+/day), ZERO alcohol, HIGH protein ~1.2-1.5 g/kg/day (NEVER restrict protein in cirrhosis!), avoid ALL NSAIDs (precipitate hepatorenal failure!).',
    'Diagnostic Ascitic Paracentesis (Cell Count > 250 PMNs = SBP!, Albumin for SAAG >= 1.1, Culture in blood bottle!), LFT, Serum Na+/K+/Cr, PT/INR',
    'STOP diuretics immediately & refer urgent hepatology if Serum Na+ < 120-125, Cr rises, GI bleed, asterixis/confusion, or PMN >= 250/mm3 (SBP -> IV Cefotaxime + IV Albumin!).'),

  proto('ind-gi-hepatic-enceph', 'Hepatic Encephalopathy (Covert/Overt Grade 1-2 — Ammonia Clearance)', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K72.91', 'AASLD / EASL / INASL Hepatic Encephalopathy Guideline',
    'Lactulose (titrate to 2-3 soft stools/day) + Rifaximin 550mg BD + LOLA + immediate search for precipitants (bleed/constipation/infection/diuretics).',
    'Inverted sleep-wake cycle, flapping tremor (asterixis), mild confusion, constipation in cirrhotic patient',
    [
      rx('Syr.', 'Duphalac / Looz', 'LACTULOSE SOLUTION', '10g/15ml', '20-30ml BD-TDS (adjust strictly for 2-3 soft stools/day)', 'Avoid excessive >5 watery stools (dehydration worsens HE!)', '30 days', 'Traps colonic NH3 as NH4+'),
      rx('Tab.', 'Rifagut 550', 'RIFAXIMIN', '550mg', '1-0-1', 'With/without food', '30 days', 'Secondary prophylaxis cutting recurrent HE admissions by 58%'),
      rx('Sachet', 'Hepa-Merz (LOLA) / Thiamine 100mg if Alcoholic', 'L-ORNITHINE L-ASPARTATE', '3g Sachet', '1-1-1', 'After meals', '14 days', 'Facilitates urea-cycle ammonia detoxification'),
    ],
    'ALWAYS hunt & treat trigger: check Stool/GI bleed, constipation, dehydration/diuretics, hypokalemia, infection (SBP tap!), sedatives/benzodiazepines! Normal high-protein veg/casein diet.',
    'Serum Electrolytes (K+/Na+), Renal Creatinine, CBC, LFT, PT/INR, Diagnostic Ascitic Tap (rule out SBP!), Blood Ammonia (trend only — clinical grading primary)',
    'Grade 3-4 Coma / Unable to protect airway = Emergency ICU intubation & NG Lactulose + IV Ceftriaxone.'),

  proto('ind-gi-variceal-prop', 'Portal Hypertension & Esophageal Varices Primary Bleeding Prophylaxis', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'I85.00', 'Baveno VII / INASL Portal Hypertension Consensus',
    'Carvedilol non-selective beta-blocker (superior HVPG reduction) + endoscopic variceal ligation follow-up.',
    'Endoscopy showing medium/large esophageal varices in compensated cirrhosis without prior bleeding',
    [
      rx('Tab.', 'Carloc 3.125 -> 6.25mg (Carvedilol)', 'CARVEDILOL', '6.25mg', '1-0-1 (or 6.25mg OD -> 12.5mg OD)', 'With food (Check SBP >= 95-100 & HR >= 55)', '30 days', 'Stop temporarily if refractory ascites + SBP < 90 or acute AKI'),
    ],
    'Immediate ER Ambulance if any vomiting of blood (hematemesis) or black tarry stools (melena). Zero alcohol & avoid NSAIDs.',
    'Upper GI Endoscopy (Variceal Grading / EVL), LFT, Platelets, Ultrasound Portal Vein Doppler, FibroScan'),

  proto('ind-gi-diverticulitis', 'Acute Uncomplicated Colonic Diverticulitis (Select Immunocompetent Outpatient)', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K57.32', 'AGA / ACP Acute Diverticulitis Guideline',
    'Selective Augmentin/Metronidazole+Cipro (only if immunocompromised/persistent fever/CRP high) + clear liquid bowel rest.',
    'Left lower quadrant localized tenderness, low fever, altered bowel habits, CT showing uncomplicated diverticulitis',
    [
      rx('Tab.', 'Augmentin 625 Duo (if febrile/high CRP or comorbid)', 'AMOXICILLIN + CLAVULANATE', '625mg', '1-1-1', 'After light broth', '5-7 days', 'AGA notes immunocompetent mild CT cases can manage conservatively if afebrile'),
      rx('Tab.', 'Dolo 650 (Avoid NSAIDs/Steroids -> Perforation risk!)', 'PARACETAMOL', '650mg', '1-0-1 SOS', 'After food', '4 days', 'Never give NSAIDs in acute diverticulitis'),
    ],
    'Clear fluids x 48-72 hours then low-residue soft diet during recovery; transition back to high-fiber diet ONLY after inflammation completely resolves. Follow-up Colonoscopy at 6-8 weeks (exclude hidden neoplasm!).',
    'Contrast CT Abdomen/Pelvis, CBC, CRP, Urinalysis, Schedule Colonoscopy 6-8 wks post-resolution',
    'Rigid abdomen, free air under diaphragm, abscess > 4cm, or rising fever = Emergency IV Antibiotics + Surgical Drainage.'),

  proto('ind-gi-cholelithiasis', 'Symptomatic Biliary Colic (Gallstone Pain Management & Elective Cholecystectomy Bridge)', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'K80.20', 'ACG / EASL Gallstone Disease Guideline',
    'Antispasmodic + analgesic attack control + strict low-fat diet while scheduling elective Laparoscopic Cholecystectomy.',
    'Post-fatty-meal right upper quadrant/epigastric steady pain radiating to right scapula resolving in 1-4 hours, USG stones',
    [
      rx('Tab.', 'Drotin-M (Acute Colic Episode)', 'DROTAVERINE + MEFENAMIC ACID', '80mg/250mg', '1 Tab SOS acute attack', 'Avoid heavy fatty triggers', '5 days PRN', 'Refer General Surgery for definitive Laparoscopic Cholecystectomy once acute colic settles'),
      rx('Tab.', 'Ursocol 300 (ONLY if small <5mm cholesterol stone & surgery declined/unfit)', 'URSODEOXYCHOLIC ACID', '300mg', '1-0-1', 'With food', '30 days trial', 'Does not dissolve calcified/pigment stones'),
    ],
    'Strict zero-ghee, zero-cream/butter/fried snacks diet until gallbladder removed; avoid overnight fasting crashes.',
    'Ultrasound Abdomen (gallbladder wall thickness <3mm, pericholecystic fluid, CBD diameter <=6mm), LFT (ALP/Bilirubin), Amylase/Lipase',
    'CHOLANGITIS / ACUTE CHOLECYSTITIS RED FLAGS: Persistent pain > 6 hrs, Murphy sign +, Fever/Rigors, Jaundice = Urgent Surgical Admission (Charcot triad -> ERCP!).'),

  proto('ind-gi-achalasia-dysphagia', 'Dysphagia / Suspected Esophageal Motility or Stricture Workup Protocol', 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'R13.10', 'ACG Dysphagia Evaluation Guideline',
    'Mandatory prompt Upper GI Endoscopy excluding malignancy/corrosive/peptic stricture before empirical acid suppression.',
    'Progressive sensation of food sticking behind sternum (solids -> solids+liquids), weight loss, regurgitation',
    [
      rx('Susp.', 'Sucrafil-O (Temporary symptomatic barrier ONLY while awaiting Endoscopy within 1-2 wks)', 'SUCRALFATE + OXETACAINE', '10ml', '10ml before semi-solid meals', 'Thoroughly chew small bites upright', '14 days bridge', 'NEVER delay endoscopy >= 2 weeks with empirical PPI mask in adult dysphagia!'),
    ],
    'Mandatory prompt Gastroenterology referral for UGIE Endoscopy + High-Resolution Manometry; eat slow upright pureed meals with warm sips.',
    'URGENT Upper GI Endoscopy + Biopsy, Barium Swallow, High-Resolution Esophageal Manometry, CBC, Albumin',
    'Progressive solid dysphagia + weight loss in older/tobacco/alcohol Indian patient demands urgent malignancy exclusion.'),

  proto('ind-gi-gilbert', "Gilbert's Syndrome (Benign Unconjugated Hyperbilirubinemia Reassurance)", 'INDIA_COMMON', 'Gastroenterology & Hepatology', 'E80.4', 'AGA Benign Bilirubin Disorder Consensus',
    'Zero pharmacotherapy required; clear patient counseling avoiding unnecessary invasive hepatology biopsies or toxic tonics.',
    'Mild incidental yellow eyes during exam stress, fasting, dehydration, or fever (Total Bil 1.8-3.5, Indirect > 85%, normal SGOT/SGPT/Hb)',
    [
      rx('Tab.', 'Multivitamin (Optional reassurance nutrition only)', 'MULTIVITAMIN GENERAL', '1 Tab', '1-0-0 (No hepatoprotective drugs needed!)', 'Do not skip meals / avoid prolonged fasting', '14 days', '100% benign genetic UGT1A1 variant (~5% population); normal lifespan & normal liver!'),
    ],
    'Avoid prolonged fasting/skipping breakfast, stay hydrated during fevers/exams, stop unnecessary herbal liver syrups.',
    'Fractionated LFT (Indirect >80% with NORMAL ALT/AST/ALP/GGT), CBC + Reticulocyte Count & Peripheral Smear (rule out hemolysis!), HBsAg/Anti-HCV, Normal USG'),

  proto('ind-gi-oral-mucocutaneous-reflux', 'Laryngopharyngeal Reflux (LPR — Throat Clearing & Globus)', 'INDIA_COMMON', 'Ophthalmology & ENT', 'K21.9', 'AAO-HNS LPR Guideline',
    'Twice-daily pre-meal PPI for 8-12 weeks + alginate raft after meals + vocal hygiene.',
    'Chronic throat clearing, sensation of lump in throat (globus), morning hoarseness without severe heartburn',
    [
      rx('Cap.', 'Pantocid 40 / Razo 20', 'PANTOPRAZOLE / RABEPRAZOLE', '40mg', '1-0-1', '30 mins before breakfast and dinner', '42 days', 'LPR requires BD PPI for minimum 8-12 weeks'),
    ],
    'Avoid late dinners (wait 3h before bedtime), cut midnight milk/tea/paan masala/tobacco, elevate head of bed 6 inches.',
    'ENT Video-Laryngoscopy (Arytenoid erythema/pachydermia + exclude vocal cord growth in smokers!)'),

  proto('ind-gi-halitosis', 'Chronic Halitosis & Coated Tongue Management', 'INDIA_COMMON', 'Dental & Oral Medicine', 'R19.6', 'ADA / ENT Halitosis Protocol',
    'Tongue scraping hygiene + short Chlorhexidine/Cetylpyridinium rinse + nasal/tonsil/dental/GI source check.',
    'Persistent bad breath despite brushing teeth',
    [
      rx('Lotion', 'Hexidine Mouthwash 0.2%', 'CHLORHEXIDINE GLUCONATE', '150ml', '10ml swish & gentle gargle 30s at bedtime', 'After tongue scraping', '14 days', 'Rule out periodontitis, tonsilloliths, chronic sinusitis, or dry mouth medications'),
    ],
    'Gentle posterior tongue scraper every morning, dental scaling check, floss daily, sugarless hydration.',
    'Dental Periodontal & ENT Tonsil/Nasal Exam, Fasting Sugar'),
];
