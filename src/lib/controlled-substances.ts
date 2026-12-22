/**
 * Copyright (c) 2026 Plaguedoctor-sudo <veidmne9@anonaddy.me>. All Rights Reserved.
 * MedScript OPD - Controlled Substances & Anti-Diversion Registry.
 *
 * Client-safe and server-safe registry of official Schedule H1, Schedule X,
 * and NDPS hospital narcotics for real-time validation and bedside safety.
 */

// The 46 official Schedule H1 drugs under Drugs and Cosmetics Rules (3rd Amendment, 2013)
export const SCHEDULE_H1_DRUG_NAMES = [
  'Alprazolam', 'Balofloxacin', 'Buprenorphine', 'Capreomycin', 'Cefdinir',
  'Cefditoren', 'Cefixime', 'Cefoperazone', 'Cefotaxime', 'Cefpirome',
  'Cefpodoxime', 'Ceftazidime', 'Ceftriaxone', 'Cefuroxime', 'Chlordiazepoxide',
  'Clofazimine', 'Clonazepam', 'Clorazepate', 'Cycloserine', 'Diazepam',
  'Diphenoxylate', 'Doripenem', 'Ertapenem', 'Ethambutol', 'Ethionamide',
  'Feropenem', 'Flurazepam', 'Gatifloxacin', 'Gemifloxacin', 'Imipenem',
  'Isoniazid', 'Levofloxacin', 'Meropenem', 'Midazolam', 'Moxifloxacin',
  'Nitrazepam', 'Oxazepam', 'Paromomycin', 'Pentazocine', 'Pyrazinamide',
  'Rifabutin', 'Rifampicin', 'Sodium Oxybate', 'Sparfloxacin', 'Thiacetazone',
  'Tramadol', 'Zolpidem'
];

// Official Schedule X, NDPS, and high-potency hospital narcotics requiring dual-witness verification
export const NARCOTIC_AND_SCHEDULE_X_DRUGS = [
  'Morphine', 'Fentanyl', 'Ketamine', 'Pethidine', 'Methadone', 'Oxycodone',
  'Hydromorphone', 'Remifentanil', 'Sufentanil', 'Codeine', 'Secobarbital',
  'Amobarbital', 'Pentobarbital', 'Glutethimide', 'Amphetamine', 'Methylphenidate',
  'Sufentanil', 'Alfentanil', 'Midazolam', 'Lorazepam', 'Buprenorphine', 'Pentazocine'
];

/**
 * Checks if a drug name matches any Schedule H1 controlled substance.
 */
export function isScheduleH1Drug(drugName: string): boolean {
  if (!drugName) return false;
  const clean = drugName.toLowerCase().trim();
  return SCHEDULE_H1_DRUG_NAMES.some((h1) => clean.includes(h1.toLowerCase()));
}

/**
 * Checks if a medication is a controlled substance (Schedule H1, Schedule X, or NDPS narcotic).
 */
export function isControlledSubstance(drugName: string | null | undefined): boolean {
  if (!drugName) return false;
  const clean = drugName.toLowerCase().trim();
  if (isScheduleH1Drug(clean)) return true;
  return NARCOTIC_AND_SCHEDULE_X_DRUGS.some((n) => clean.includes(n.toLowerCase()));
}
