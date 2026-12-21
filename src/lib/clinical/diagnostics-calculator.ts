/**
 * MedScript OPD - Clinical Diagnostics Calculators & Presets (ECG & X-Ray)
 */

export interface QtcEvaluation {
  qtcMs: number;
  status: 'NORMAL' | 'BORDERLINE' | 'PROLONGED' | 'SHORT';
  riskLevel: 'LOW' | 'MODERATE' | 'CRITICAL';
  message: string;
}

/**
 * Calculates corrected QT interval (QTc) using Bazett's Formula:
 * QTc = QT / sqrt(RR in seconds) where RR = 60 / HR
 */
export function calculateBazettQtc(qtMs: number, hrBpm: number): number {
  if (qtMs <= 0 || hrBpm <= 0) return 0;
  const rrSeconds = 60 / hrBpm;
  const qtc = qtMs / Math.sqrt(rrSeconds);
  return Math.round(qtc);
}

/**
 * Calculates corrected QT interval (QTc) using Fridericia's Formula:
 * QTc = QT / cbrt(RR in seconds) where RR = 60 / HR
 * More accurate at extreme heart rates (bradycardia / tachycardia).
 */
export function calculateFridericiaQtc(qtMs: number, hrBpm: number): number {
  if (qtMs <= 0 || hrBpm <= 0) return 0;
  const rrSeconds = 60 / hrBpm;
  const qtc = qtMs / Math.cbrt(rrSeconds);
  return Math.round(qtc);
}

/**
 * Evaluates QTc value according to AHA/ACCF/HRS guidelines:
 * - Male: Normal <= 450ms, Borderline 451-470ms, Prolonged > 470ms
 * - Female: Normal <= 460ms, Borderline 461-480ms, Prolonged > 480ms
 * - Any QTc > 500ms carries high arrhythmogenic risk of Torsades de Pointes
 */
export function evaluateQtc(qtcMs: number, gender: 'Male' | 'Female' | 'Other' = 'Male'): QtcEvaluation {
  if (qtcMs <= 0) {
    return { qtcMs: 0, status: 'NORMAL', riskLevel: 'LOW', message: 'N/A' };
  }

  if (qtcMs < 340) {
    return {
      qtcMs,
      status: 'SHORT',
      riskLevel: 'MODERATE',
      message: 'Short QT Syndrome pattern (< 340 ms). Evaluate electrolytes and hypercalcemia.',
    };
  }

  if (qtcMs > 500) {
    return {
      qtcMs,
      status: 'PROLONGED',
      riskLevel: 'CRITICAL',
      message: 'Severe QTc Prolongation (> 500 ms): Critical risk of Torsades de Pointes and ventricular arrhythmias.',
    };
  }

  const isFemale = gender.toLowerCase() === 'female';
  const normalLimit = isFemale ? 460 : 450;
  const borderlineLimit = isFemale ? 480 : 470;

  if (qtcMs <= normalLimit) {
    return {
      qtcMs,
      status: 'NORMAL',
      riskLevel: 'LOW',
      message: `Normal QTc interval (<= ${normalLimit} ms for ${isFemale ? 'females' : 'males'}).`,
    };
  }

  if (qtcMs <= borderlineLimit) {
    return {
      qtcMs,
      status: 'BORDERLINE',
      riskLevel: 'MODERATE',
      message: `Borderline QTc interval (${normalLimit + 1}-${borderlineLimit} ms). Review drug interactions.`,
    };
  }

  return {
    qtcMs,
    status: 'PROLONGED',
    riskLevel: 'MODERATE',
    message: `Prolonged QTc interval (> ${borderlineLimit} ms). Monitor electrolytes and discontinue QT-prolonging drugs.`,
  };
}

/**
 * Calculates heart rate from ECG grid intervals:
 * HR = 300 / (number of large 5mm boxes between R-R waves)
 */
export function calculateHrFromLargeBoxes(largeBoxes: number): number {
  if (largeBoxes <= 0) return 0;
  return Math.round(300 / largeBoxes);
}

/**
 * Evaluates PR interval:
 * Normal: 120 - 200 ms
 * Short: < 120 ms (Pre-excitation / WPW, junctional rhythm)
 * Prolonged: > 200 ms (First-degree AV Block)
 */
export function evaluatePrInterval(prMs: number): {
  status: 'NORMAL' | 'SHORT' | 'PROLONGED';
  message: string;
} {
  if (prMs < 120) {
    return {
      status: 'SHORT',
      message: 'Short PR interval (< 120 ms). Consider WPW pattern or junctional rhythm.',
    };
  }
  if (prMs > 200) {
    return {
      status: 'PROLONGED',
      message: 'Prolonged PR interval (> 200 ms): First-degree Atrioventricular (AV) Block.',
    };
  }
  return {
    status: 'NORMAL',
    message: 'Normal PR interval (120 - 200 ms).',
  };
}

/**
 * Evaluates QRS duration:
 * Normal: 70 - 100 ms (narrow)
 * Incomplete block: 100 - 119 ms
 * Wide / Intraventricular conduction delay: >= 120 ms (LBBB, RBBB, Ventricular rhythm)
 */
export function evaluateQrsDuration(qrsMs: number): {
  status: 'NORMAL' | 'BORDERLINE' | 'WIDE';
  message: string;
} {
  if (qrsMs < 100) {
    return { status: 'NORMAL', message: 'Normal narrow QRS complex (< 100 ms).' };
  }
  if (qrsMs < 120) {
    return { status: 'BORDERLINE', message: 'Borderline QRS widening (100 - 119 ms).' };
  }
  return {
    status: 'WIDE',
    message: 'Wide QRS complex (>= 120 ms). Bundle Branch Block (LBBB/RBBB) or IVCD pattern.',
  };
}

/**
 * Evaluates Sokolow-Lyon Left Ventricular Hypertrophy (LVH) criteria:
 * S wave depth in V1 + R wave height in V5 or V6 >= 35 mm (3.5 mV)
 */
export function evaluateSokolowLyonLvh(sv1Mm: number, rv5or6Mm: number): {
  sumMm: number;
  hasLvh: boolean;
  message: string;
} {
  const sumMm = sv1Mm + rv5or6Mm;
  const hasLvh = sumMm >= 35;
  return {
    sumMm,
    hasLvh,
    message: hasLvh
      ? `Sokolow-Lyon LVH Criteria Met: S(V1) + R(V5/V6) = ${sumMm} mm (>= 35 mm). Suggestive of Left Ventricular Hypertrophy.`
      : `Sokolow-Lyon Criteria Negative: S(V1) + R(V5/V6) = ${sumMm} mm (< 35 mm).`,
  };
}

/**
 * Evaluates Cornell LVH criteria:
 * R wave in aVL + S wave in V3 > 28 mm (Men) or > 20 mm (Women)
 */
export function evaluateCornellLvh(
  rAvlMm: number,
  sV3Mm: number,
  gender: 'Male' | 'Female' | 'Other' = 'Male'
): {
  sumMm: number;
  threshold: number;
  hasLvh: boolean;
  message: string;
} {
  const sumMm = rAvlMm + sV3Mm;
  const isFemale = gender.toLowerCase() === 'female';
  const threshold = isFemale ? 20 : 28;
  const hasLvh = sumMm > threshold;
  return {
    sumMm,
    threshold,
    hasLvh,
    message: hasLvh
      ? `Cornell LVH Criteria Met: R(aVL) + S(V3) = ${sumMm} mm (> ${threshold} mm for ${isFemale ? 'women' : 'men'}).`
      : `Cornell Criteria Negative: R(aVL) + S(V3) = ${sumMm} mm (<= ${threshold} mm).`,
  };
}

/**
 * Calculates Cardiothoracic Ratio (CTR) from digital X-Ray measurements:
 * CTR = (Maximum Cardiac Transverse Diameter / Maximum Thoracic Internal Diameter) * 100%
 * Normal: <= 50% on PA View. > 50% indicates Cardiomegaly.
 */
export function calculateCtr(
  cardiacDiameterMm: number,
  thoracicDiameterMm: number
): {
  ratioPercent: number;
  isCardiomegaly: boolean;
  label: string;
} {
  if (thoracicDiameterMm <= 0 || cardiacDiameterMm <= 0) {
    return { ratioPercent: 0, isCardiomegaly: false, label: 'Invalid measurement' };
  }
  const ratio = Math.round((cardiacDiameterMm / thoracicDiameterMm) * 1000) / 10;
  const isCardiomegaly = ratio > 50;
  return {
    ratioPercent: ratio,
    isCardiomegaly,
    label: `${ratio}% (${isCardiomegaly ? 'Cardiomegaly > 50%' : 'Normal <= 50%'})`,
  };
}

// ==========================================
// Clinical Presets & Options
// ==========================================

export const ECG_RHYTHMS = [
  'Normal Sinus Rhythm',
  'Sinus Tachycardia',
  'Sinus Bradycardia',
  'Sinus Arrhythmia',
  'Atrial Fibrillation',
  'Atrial Flutter',
  'Supraventricular Tachycardia (SVT)',
  'Premature Ventricular Contractions (PVCs)',
  'Premature Atrial Contractions (PACs)',
  'Ventricular Tachycardia (VT)',
  'Paced Rhythm',
  'Junctional Rhythm',
] as const;

export const ECG_AXIS_OPTIONS = [
  'Normal (-30° to +90°)',
  'Left Axis Deviation (LAD, < -30°)',
  'Right Axis Deviation (RAD, > +90°)',
  'Extreme Axis Deviation (-90° to 180°)',
  'Indeterminate Axis',
] as const;

export const ECG_ST_SEGMENTS = [
  'Normal Isoelectric',
  'ST Elevation (STEMI / Injury Pattern)',
  'ST Depression (Ischemia / Strain Pattern)',
  'Non-specific ST-T wave changes',
  'Early Repolarization Pattern',
] as const;

export const ECG_TERRITORIES = [
  'None / Diffuse',
  'Anterior (V1 - V4)',
  'Inferior (II, III, aVF)',
  'Lateral (I, aVL, V5 - V6)',
  'Anterolateral (I, aVL, V1 - V6)',
  'Anteroseptal (V1 - V2)',
  'Inferolateral (II, III, aVF, V5 - V6)',
  'Posterior (Reciprocal V1 - V3 depression)',
] as const;

export const ECG_T_WAVES = [
  'Normal Upright',
  'T-Wave Inversion (Ischemia)',
  'Hyperacute / Peaked T-Waves (Hyperkalemia / Early MI)',
  'Biphasic T-Waves',
  'Flattened T-Waves (Hypokalemia)',
] as const;

export const ECG_CONDUCTION_OPTIONS = [
  'Normal Conduction',
  'First-degree AV Block (PR > 200 ms)',
  'Mobitz Type I (Wenckebach 2nd Degree AV Block)',
  'Mobitz Type II (2nd Degree AV Block)',
  'Third-degree (Complete) Heart Block',
  'Left Bundle Branch Block (LBBB)',
  'Right Bundle Branch Block (RBBB)',
  'Incomplete RBBB',
  'Left Anterior Fascicular Block (LAFB)',
  'Wolff-Parkinson-White (WPW) Pre-excitation',
  'Bifascicular Block',
] as const;

export const ECG_HYPERTROPHY_OPTIONS = [
  'None',
  'Left Ventricular Hypertrophy (LVH by Sokolow-Lyon)',
  'Left Ventricular Hypertrophy (LVH by Cornell)',
  'Right Ventricular Hypertrophy (RVH)',
  'Left Atrial Enlargement (P-mitrale)',
  'Right Atrial Enlargement (P-pulmonale)',
  'Biventricular Hypertrophy',
] as const;

export const ECG_INDICATIONS = [
  'Acute Chest Pain / Rule out ACS / STEMI',
  'Palpitations / Tachyarrhythmia evaluation',
  'Syncope / Pre-syncope workup',
  'Hypertension with LVH screening',
  'Shortness of breath / Dyspnea',
  'Pre-operative anesthesia clearance',
  'Routine OPD Clinical Health Checkup',
  'Post-MI / Post-PCI serial follow-up',
  'Electrolyte imbalance monitoring',
  'Drug-induced QTc monitoring',
] as const;

export const XRAY_REGIONS = [
  'Chest',
  'Abdomen (KUB / Supine)',
  'Abdomen (Erect / Air-Fluid)',
  'Cervical Spine',
  'Thoracic Spine',
  'Lumbar Spine',
  'Pelvis & Both Hips',
  'Knee Joint (Bilateral Standing)',
  'Shoulder Joint',
  'Foot & Ankle',
  'Hand & Wrist',
  'Skull & Paranasal Sinuses (PNS)',
] as const;

export const XRAY_VIEWS = [
  'PA (Postero-Anterior) View',
  'AP (Antero-Posterior) View',
  'Lateral View',
  'Oblique View',
  'Erect View',
  'Supine View',
  'Both AP & Lateral Views',
  'Decubitus View',
] as const;

export const XRAY_INDICATIONS = [
  'Persistent Cough, Hemoptysis & Fever (R/O Pneumonia / TB)',
  'Blunt Trauma / Fracture & Dislocation Screening',
  'Acute Shortness of Breath (R/O Pneumothorax / Pleural Effusion / Heart Failure)',
  'Cardiomegaly & Chronic Heart Failure monitoring',
  'Acute Abdominal Pain (R/O Bowel Perforation / Obstruction / Calculi)',
  'Chronic Knee Pain / Osteoarthritis Grade 1-4 assessment',
  'Low Back Pain / Lumbar Spondylosis / Disc space narrowing',
  'Pre-operative Cardiopulmonary Assessment',
  'Foreign Body Localization',
] as const;
