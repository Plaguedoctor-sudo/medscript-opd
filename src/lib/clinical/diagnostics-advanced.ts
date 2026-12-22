/**
 * MedScript OPD - Advanced Cardiology & Radiology Clinical Diagnostic Protocols
 *
 * Implements high-assurance diagnostic criteria:
 * 1. ECG Emergency & Ischemia Patterns:
 *    - Wellens' Syndrome (Critical proximal LAD stenosis)
 *    - Brugada Pattern Type 1 & Type 2
 *    - De Winter T-waves (LAD occlusion without classic STEMI)
 *    - Modified Sgarbossa Criteria (STEMI in presence of LBBB or Ventricular Pacing)
 *    - S1Q3T3 McGinn-White Pattern (Acute Right Heart Strain / Pulmonary Embolism)
 *    - Low Voltage QRS Criteria (Pericardial effusion, amyloidosis, myxedema)
 *
 * 2. Radiology Diagnostic Protocols:
 *    - ABCDEF Chest Systematic Radiographic Analysis
 *    - 3/6/9 cm Rule for Bowel Dilatation & Obstruction
 *    - Cobb Angle Calculation for Scoliosis Evaluation
 *    - Boehler's Angle for Calcaneal Fractures
 */

// ==========================================
// 1. ADVANCED ECG PATTERN ALGORITHMS
// ==========================================

export interface WellensEvaluation {
  pattern: 'NONE' | 'TYPE_A' | 'TYPE_B';
  isCritical: boolean;
  message: string;
}

/**
 * Wellens' Syndrome Criterion:
 * Critical stenosis of proximal Left Anterior Descending (LAD) coronary artery.
 * - Type A: Biphasic T-waves in V2-V3 (approx 25% of cases).
 * - Type B: Deeply and symmetrically inverted T-waves in V2-V3 (approx 75% of cases).
 * Requires pain-free state with normal/minimally elevated cardiac biomarkers.
 */
export function evaluateWellensPattern(
  tWaveV2V3: 'BIPHASIC' | 'DEEP_SYMMETRIC_INVERSION' | 'NORMAL' | 'OTHER',
  _hasChestPainHistory: boolean
): WellensEvaluation {
  void _hasChestPainHistory;
  if (tWaveV2V3 === 'BIPHASIC') {
    return {
      pattern: 'TYPE_A',
      isCritical: true,
      message:
        "CRITICAL WELLENS' SYNDROME (Type A): Biphasic T-waves in V2-V3. Strongly predictive of impending massive anterior wall MI from critical proximal LAD stenosis. Avoid stress testing; urgent coronary angiography indicated.",
    };
  }
  if (tWaveV2V3 === 'DEEP_SYMMETRIC_INVERSION') {
    return {
      pattern: 'TYPE_B',
      isCritical: true,
      message:
        "CRITICAL WELLENS' SYNDROME (Type B): Deeply and symmetrically inverted T-waves in V2-V3. High risk of proximal LAD occlusion. Urgent interventional cardiology consult required.",
    };
  }
  return {
    pattern: 'NONE',
    isCritical: false,
    message: "No Wellens' pattern detected.",
  };
}

/**
 * Modified Sgarbossa Criteria for STEMI in presence of Left Bundle Branch Block (LBBB) or Ventricular Paced Rhythm:
 * 1. Concordant ST elevation >= 1 mm in any lead with positive QRS (5 points)
 * 2. Concordant ST depression >= 1 mm in leads V1, V2, or V3 (3 points)
 * 3. Discordant ST elevation >= 1 mm with ST/S ratio <= -0.25 (Modified Smith-Sgarbossa rule) (2 points)
 * Score >= 3 is 98% specific for acute myocardial infarction.
 */
export function evaluateModifiedSgarbossa(params: {
  concordantElevationGte1mm: boolean;
  concordantDepressionV1V3Gte1mm: boolean;
  excessiveDiscordantStRatio: boolean; // ST/S ratio <= -0.25 in leads with negative QRS
}): {
  score: number;
  isStemiPositive: boolean;
  confidence: 'HIGH' | 'MODERATE' | 'LOW';
  message: string;
} {
  let score = 0;
  if (params.concordantElevationGte1mm) score += 5;
  if (params.concordantDepressionV1V3Gte1mm) score += 3;
  if (params.excessiveDiscordantStRatio) score += 2;

  const isStemiPositive = score >= 3 || params.excessiveDiscordantStRatio;

  return {
    score,
    isStemiPositive,
    confidence: score >= 5 ? 'HIGH' : isStemiPositive ? 'MODERATE' : 'LOW',
    message: isStemiPositive
      ? `Modified Sgarbossa Criteria Positive (Score ${score}). Acute transmural coronary occlusion in presence of LBBB/Paced rhythm. Immediate catheterization lab activation recommended.`
      : `Modified Sgarbossa Score ${score} (< 3). Does not meet strict Sgarbossa criteria, but continue serial monitoring if clinically symptomatic.`,
  };
}

/**
 * Brugada Syndrome Pattern Recognition:
 * - Type 1: Coved ST segment elevation >= 2 mm (0.2 mV) followed by negative T-wave in V1-V2.
 * - Type 2: Saddleback ST elevation >= 2 mm with positive or biphasic T-wave.
 */
export function evaluateBrugadaPattern(
  v1v2Pattern: 'COVED_ELEVATION_GTE_2MM' | 'SADDLEBACK_GTE_2MM' | 'NORMAL'
): {
  pattern: 'TYPE_1' | 'TYPE_2' | 'NONE';
  isDiagnostic: boolean;
  riskOfScd: boolean; // Sudden Cardiac Death
  message: string;
} {
  if (v1v2Pattern === 'COVED_ELEVATION_GTE_2MM') {
    return {
      pattern: 'TYPE_1',
      isDiagnostic: true,
      riskOfScd: true,
      message:
        'CRITICAL ALERT: Brugada Pattern Type 1 (Coved ST elevation >= 2 mm in V1-V2 with inverted T-wave). Diagnostic for Brugada Syndrome. High risk of polymorphic VT / ventricular fibrillation and Sudden Cardiac Death. Electrophysiology (EP) consult and ICD evaluation required.',
    };
  }
  if (v1v2Pattern === 'SADDLEBACK_GTE_2MM') {
    return {
      pattern: 'TYPE_2',
      isDiagnostic: false,
      riskOfScd: false,
      message:
        'Brugada Pattern Type 2 (Saddleback ST elevation >= 2 mm). Suggestive; provocative testing (ajmaline/flecainide) or drug challenge may be considered by cardiologist.',
    };
  }
  return {
    pattern: 'NONE',
    isDiagnostic: false,
    riskOfScd: false,
    message: 'No Brugada repolarization pattern identified.',
  };
}

/**
 * De Winter T-waves (STEMI Equivalent):
 * Upward-sloping ST depression > 1 mm at J-point in precordial leads (V1-V6)
 * followed by tall, prominent, symmetrical T-waves and 0.5 - 1 mm ST elevation in aVR.
 */
export function evaluateDeWinterSign(params: {
  upwardSlopingStDepressionV1V6: boolean;
  tallSymmetricalTWaves: boolean;
  stElevationInAvr: boolean;
}): {
  isDeWinterPresent: boolean;
  message: string;
} {
  const isDeWinterPresent =
    params.upwardSlopingStDepressionV1V6 &&
    params.tallSymmetricalTWaves &&
    params.stElevationInAvr;

  return {
    isDeWinterPresent,
    message: isDeWinterPresent
      ? 'CRITICAL ALERT: De Winter T-Wave Pattern Detected (STEMI Equivalent). Indicates acute proximal LAD occlusion without classic ST elevation. Requires emergency reperfusion therapy (Cath lab activation).'
      : 'De Winter pattern criteria not met.',
  };
}

/**
 * S1Q3T3 Pattern (McGinn-White Sign):
 * Deep S-wave in Lead I, Pathological Q-wave in Lead III, Inverted T-wave in Lead III.
 * Associated with acute cor pulmonale / acute right ventricular strain (e.g. massive pulmonary embolism).
 */
export function evaluateS1Q3T3(params: {
  deepSWaveInLeadI: boolean;
  qWaveInLeadIII: boolean;
  tWaveInversionInLeadIII: boolean;
}): {
  hasS1Q3T3: boolean;
  message: string;
} {
  const hasS1Q3T3 =
    params.deepSWaveInLeadI &&
    params.qWaveInLeadIII &&
    params.tWaveInversionInLeadIII;

  return {
    hasS1Q3T3,
    message: hasS1Q3T3
      ? 'S1Q3T3 Sign (McGinn-White Pattern) Present: Indicates acute right ventricular pressure overload / cor pulmonale. Strongly consider Pulmonary Embolism (CT Pulmonary Angiogram / D-Dimer / Bedside Echo).'
      : 'S1Q3T3 pattern negative.',
  };
}

/**
 * Low Voltage QRS Criteria:
 * - Peak-to-peak QRS amplitude < 5 mm in all limb leads (I, II, III, aVR, aVL, aVF)
 * OR
 * - Peak-to-peak QRS amplitude < 10 mm in all precordial leads (V1 - V6)
 */
export function evaluateLowVoltageQrs(
  maxLimbAmplitudeMm: number,
  maxPrecordialAmplitudeMm: number
): {
  isLowVoltage: boolean;
  type: 'LIMB' | 'PRECORDIAL' | 'BOTH' | 'NONE';
  message: string;
} {
  const limbLow = maxLimbAmplitudeMm > 0 && maxLimbAmplitudeMm < 5;
  const precordialLow = maxPrecordialAmplitudeMm > 0 && maxPrecordialAmplitudeMm < 10;

  if (limbLow && precordialLow) {
    return {
      isLowVoltage: true,
      type: 'BOTH',
      message:
        'Generalized Low Voltage QRS complexes (< 5 mm limb leads, < 10 mm chest leads). Differential includes Pericardial Effusion (check for electrical alternans), Cardiac Amyloidosis, Severe Hypothyroidism (Myxedema), or COPD.',
    };
  }
  if (limbLow) {
    return {
      isLowVoltage: true,
      type: 'LIMB',
      message:
        'Isolated Limb Lead Low Voltage (< 5 mm). Correlate with pericardial effusion, obesity, or emphysema.',
    };
  }
  if (precordialLow) {
    return {
      isLowVoltage: true,
      type: 'PRECORDIAL',
      message: 'Isolated Precordial Lead Low Voltage (< 10 mm).',
    };
  }
  return {
    isLowVoltage: false,
    type: 'NONE',
    message: 'Normal QRS voltage amplitudes.',
  };
}

// ==========================================
// 2. ADVANCED RADIOLOGY PROTOCOLS
// ==========================================

export interface ChestAbcdefFindings {
  airway: string;
  breathingLungs: string;
  circulationHeart: string;
  diaphragm: string;
  extrathoracicSoftTissues: string;
  fracturesBones: string;
}

/**
 * Builds structured ABCDEF systematic chest radiograph report text.
 */
export function generateStructuredAbcdefReport(data: Partial<ChestAbcdefFindings>): string {
  const lines: string[] = [];

  lines.push(`• AIRWAY: ${data.airway || 'Trachea is midline. Carina and mainstem bronchi are normal without displacement or extrinsic compression.'}`);
  lines.push(`• BREATHING & LUNGS: ${data.breathingLungs || 'Bilateral lung fields show clear aeration with normal bronchovascular markings. No focal consolidation, cavitation, or pleural mass.'}`);
  lines.push(`• CIRCULATION & HEART: ${data.circulationHeart || 'Normal cardiac size and silhouette. Cardiothoracic ratio is normal (<= 50%). Mediastinum and aortic knuckle are normal.'}`);
  lines.push(`• DIAPHRAGM & PLEURA: ${data.diaphragm || 'Bilateral diaphragmatic domes are smooth and well-defined. Both costophrenic and cardiophrenic sulci are sharp and clear. No free air under diaphragm.'}`);
  lines.push(`• EXTRATHORACIC SOFT TISSUES: ${data.extrathoracicSoftTissues || 'Visualized neck and thoracic wall soft tissues are unremarkable without subcutaneous emphysema.'}`);
  lines.push(`• FRACTURES & BONY THORAX: ${data.fracturesBones || 'Thoracic cage, clavicles, ribs, scapulae, and dorsal spine show intact cortical outlines with no fracture or lytic/sclerotic lesion.'}`);

  return lines.join('\n\n');
}

/**
 * 3/6/9 cm Rule for Abdominal X-Ray Obstruction:
 * Normal upper limit of bowel lumen caliber:
 * - Small Bowel: < 3 cm
 * - Large Bowel (Colon): < 6 cm
 * - Cecum: < 9 cm
 */
export function evaluateBowelDilatation(params: {
  smallBowelDiameterCm?: number;
  largeBowelDiameterCm?: number;
  cecumDiameterCm?: number;
}): {
  hasSmallBowelObstruction: boolean;
  hasLargeBowelObstruction: boolean;
  hasCecalImpendingPerforation: boolean;
  message: string;
} {
  const sbo = Boolean(params.smallBowelDiameterCm && params.smallBowelDiameterCm >= 3.0);
  const lbo = Boolean(params.largeBowelDiameterCm && params.largeBowelDiameterCm >= 6.0);
  const cecalRisk = Boolean(params.cecumDiameterCm && params.cecumDiameterCm >= 9.0);

  const alerts: string[] = [];
  if (sbo) alerts.push(`Small bowel dilatation (>= 3 cm: ${params.smallBowelDiameterCm} cm). Suggestive of Mechanical Small Bowel Obstruction.`);
  if (lbo) alerts.push(`Colonic dilatation (>= 6 cm: ${params.largeBowelDiameterCm} cm). Large Bowel Obstruction.`);
  if (cecalRisk) alerts.push(`CRITICAL ALERT: Cecal dilatation >= 9 cm (${params.cecumDiameterCm} cm). High risk of impending ischemic cecal perforation!`);

  return {
    hasSmallBowelObstruction: sbo,
    hasLargeBowelObstruction: lbo,
    hasCecalImpendingPerforation: cecalRisk,
    message: alerts.length > 0 ? alerts.join(' ') : 'Normal bowel caliber within 3/6/9 cm limits.',
  };
}

/**
 * Cobb Angle Calculation for Scoliosis Evaluation:
 * Computed from angle between perpendicular lines drawn from upper endplate
 * of superior tilted vertebra and lower endplate of inferior tilted vertebra.
 * - < 10 degrees: Spinal asymmetry / normal variation.
 * - 10 - 24 degrees: Mild scoliosis.
 * - 25 - 39 degrees: Moderate scoliosis (bracing indicated in growing adolescents).
 * - >= 40 degrees: Severe scoliosis (surgical consultation indicated).
 */
export function calculateCobbAngle(angleDegrees: number): {
  angleDegrees: number;
  severity: 'NORMAL_ASYMMETRY' | 'MILD' | 'MODERATE' | 'SEVERE';
  recommendation: string;
} {
  const angle = Math.round(Math.abs(angleDegrees) * 10) / 10;
  if (angle < 10) {
    return {
      angleDegrees: angle,
      severity: 'NORMAL_ASYMMETRY',
      recommendation: 'Physiological asymmetry (< 10°). No formal scoliosis diagnosis.',
    };
  }
  if (angle <= 24) {
    return {
      angleDegrees: angle,
      severity: 'MILD',
      recommendation: 'Mild scoliosis (10° - 24°). Serial clinical monitoring and core posture physiotherapy.',
    };
  }
  if (angle <= 39) {
    return {
      angleDegrees: angle,
      severity: 'MODERATE',
      recommendation: 'Moderate scoliosis (25° - 39°). Orthopedic referral; consider corrective spinal bracing.',
    };
  }
  return {
    angleDegrees: angle,
    severity: 'SEVERE',
    recommendation: 'Severe scoliosis (>= 40°). Specialized spine surgical consultation recommended.',
  };
}

/**
 * Boehler's Angle for Calcaneal Fracture Evaluation:
 * Angle formed by intersection of line from highest point of anterior process to highest point of posterior articular facet,
 * and line from posterior articular facet to superior tuberosity.
 * - Normal: 20 to 40 degrees.
 * - < 20 degrees: Suggests compressed / depressed intra-articular calcaneus fracture.
 */
export function evaluateBoehlersAngle(angleDegrees: number): {
  angleDegrees: number;
  isFractureSuspected: boolean;
  message: string;
} {
  const angle = Math.round(Math.abs(angleDegrees) * 10) / 10;
  const isFractureSuspected = angle < 20;

  return {
    angleDegrees: angle,
    isFractureSuspected,
    message: isFractureSuspected
      ? `Decreased Boehler's Angle (${angle}° < 20°). Highly suspicious for compressed intra-articular calcaneal fracture. CT hindfoot recommended.`
      : `Normal Boehler's Angle (${angle}° within 20° - 40° range). Calcaneal arch height preserved.`,
  };
}
