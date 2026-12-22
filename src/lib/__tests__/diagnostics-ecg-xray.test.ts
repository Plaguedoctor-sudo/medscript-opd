import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { sqlite } from '@/db';
import { canDo } from '@/lib/role-scope';
import {
  calculateBazettQtc,
  calculateFridericiaQtc,
  evaluateQtc,
  evaluatePrInterval,
  evaluateQrsDuration,
  evaluateSokolowLyonLvh,
  evaluateCornellLvh,
  calculateCtr,
  calculateHrFromLargeBoxes,
} from '@/lib/clinical/diagnostics-calculator';
import {
  computeEcgSeal,
  verifyEcgSeal,
  computeXraySeal,
  verifyXraySeal,
} from '@/lib/clinical/diagnostics-crypto';
import {
  evaluateWellensPattern,
  evaluateModifiedSgarbossa,
  evaluateBrugadaPattern,
  evaluateDeWinterSign,
  evaluateS1Q3T3,
  evaluateLowVoltageQrs,
  generateStructuredAbcdefReport,
  evaluateBowelDilatation,
  calculateCobbAngle,
  evaluateBoehlersAngle,
} from '@/lib/clinical/diagnostics-advanced';
import { EcgRecord, XrayRecord } from '@/types';

describe('Diagnostics Module - ECG & X-Ray Clinical Engine', () => {
  let testPatientId: number;

  beforeEach(() => {
    sqlite.prepare("DELETE FROM patients WHERE phone = '8888888888'").run();
    sqlite.prepare("DELETE FROM ecg_records WHERE record_no LIKE 'ECG-TEST-%'").run();
    sqlite.prepare("DELETE FROM xray_records WHERE study_no LIKE 'XRAY-TEST-%'").run();

    const info = sqlite.prepare(`
      INSERT INTO patients (name, age, gender, phone, created_at)
      VALUES ('Cardio Radiology Test Patient', 54, 'Male', '8888888888', ?)
    `).run(Date.now());
    testPatientId = Number(info.lastInsertRowid);
  });

  afterEach(() => {
    sqlite.prepare("DELETE FROM ecg_records WHERE record_no LIKE 'ECG-TEST-%'").run();
    sqlite.prepare("DELETE FROM xray_records WHERE study_no LIKE 'XRAY-TEST-%'").run();
    sqlite.prepare("DELETE FROM patients WHERE phone = '8888888888'").run();
  });

  describe('ECG Interval & Heart Rate Calculators', () => {
    it('calculates corrected QT (QTc) via Bazett formula', () => {
      // HR = 60 bpm => RR = 1.0s => QTc = QT / sqrt(1.0) = QT
      expect(calculateBazettQtc(400, 60)).toBe(400);

      // HR = 100 bpm => RR = 0.6s, QT = 360ms => QTc = 360 / sqrt(0.6) = 464.76 => 465
      expect(calculateBazettQtc(360, 100)).toBe(465);

      // Zero or negative values return 0
      expect(calculateBazettQtc(0, 72)).toBe(0);
      expect(calculateBazettQtc(400, 0)).toBe(0);
    });

    it('calculates corrected QT (QTc) via Fridericia formula', () => {
      // HR = 60 bpm => RR = 1.0s => QTc = QT / cbrt(1.0) = QT
      expect(calculateFridericiaQtc(400, 60)).toBe(400);

      // HR = 125 bpm => RR = 0.48s, QT = 300ms => QTc = 300 / cbrt(0.48) = 383
      expect(calculateFridericiaQtc(300, 125)).toBe(383);
    });

    it('evaluates QTc interval risk categories for males and females', () => {
      // Male normal: <= 450ms
      const normalMale = evaluateQtc(430, 'Male');
      expect(normalMale.status).toBe('NORMAL');
      expect(normalMale.riskLevel).toBe('LOW');

      // Male borderline: 451 - 470ms
      const borderMale = evaluateQtc(460, 'Male');
      expect(borderMale.status).toBe('BORDERLINE');
      expect(borderMale.riskLevel).toBe('MODERATE');

      // Female normal: <= 460ms
      const normalFemale = evaluateQtc(455, 'Female');
      expect(normalFemale.status).toBe('NORMAL');

      // Female borderline: 461 - 480ms
      const borderFemale = evaluateQtc(475, 'Female');
      expect(borderFemale.status).toBe('BORDERLINE');

      // Critical risk: > 500ms (Torsades de Pointes risk)
      const critical = evaluateQtc(525, 'Male');
      expect(critical.status).toBe('PROLONGED');
      expect(critical.riskLevel).toBe('CRITICAL');

      // Short QT syndrome: < 340ms
      const shortQt = evaluateQtc(320, 'Male');
      expect(shortQt.status).toBe('SHORT');
    });

    it('calculates heart rate from large grid boxes', () => {
      expect(calculateHrFromLargeBoxes(4)).toBe(75); // 300 / 4 = 75 BPM
      expect(calculateHrFromLargeBoxes(5)).toBe(60); // 300 / 5 = 60 BPM
      expect(calculateHrFromLargeBoxes(3)).toBe(100); // 300 / 3 = 100 BPM
      expect(calculateHrFromLargeBoxes(0)).toBe(0);
    });

    it('evaluates PR interval and identifies 1st degree AV block', () => {
      expect(evaluatePrInterval(160).status).toBe('NORMAL');
      expect(evaluatePrInterval(100).status).toBe('SHORT');
      expect(evaluatePrInterval(240).status).toBe('PROLONGED');
      expect(evaluatePrInterval(240).message).toContain('First-degree');
    });

    it('evaluates QRS duration and flags wide complexes', () => {
      expect(evaluateQrsDuration(84).status).toBe('NORMAL');
      expect(evaluateQrsDuration(110).status).toBe('BORDERLINE');
      expect(evaluateQrsDuration(136).status).toBe('WIDE');
      expect(evaluateQrsDuration(136).message).toContain('Bundle Branch Block');
    });

    it('evaluates Sokolow-Lyon criteria for Left Ventricular Hypertrophy (LVH)', () => {
      // SV1 = 18mm, RV5 = 20mm => Sum = 38mm (>= 35mm -> LVH)
      const lvhPositive = evaluateSokolowLyonLvh(18, 20);
      expect(lvhPositive.hasLvh).toBe(true);
      expect(lvhPositive.sumMm).toBe(38);

      // SV1 = 12mm, RV5 = 14mm => Sum = 26mm (< 35mm -> Negative)
      const lvhNegative = evaluateSokolowLyonLvh(12, 14);
      expect(lvhNegative.hasLvh).toBe(false);
      expect(lvhNegative.sumMm).toBe(26);
    });

    it('evaluates Cornell criteria for LVH across genders', () => {
      // Male threshold: > 28mm
      expect(evaluateCornellLvh(16, 15, 'Male').hasLvh).toBe(true); // 31mm > 28mm
      expect(evaluateCornellLvh(12, 14, 'Male').hasLvh).toBe(false); // 26mm <= 28mm

      // Female threshold: > 20mm
      expect(evaluateCornellLvh(12, 11, 'Female').hasLvh).toBe(true); // 23mm > 20mm
      expect(evaluateCornellLvh(9, 10, 'Female').hasLvh).toBe(false); // 19mm <= 20mm
    });
  });

  describe('X-Ray & Radiology Calculations', () => {
    it('calculates Cardiothoracic Ratio (CTR) and flags cardiomegaly correctly', () => {
      // Cardiac diameter = 130mm, Thoracic diameter = 280mm => CTR = 46.4% (Normal <= 50%)
      const normalCtr = calculateCtr(130, 280);
      expect(normalCtr.ratioPercent).toBe(46.4);
      expect(normalCtr.isCardiomegaly).toBe(false);

      // Cardiac diameter = 160mm, Thoracic diameter = 270mm => CTR = 59.3% (> 50% -> Cardiomegaly)
      const enlargedCtr = calculateCtr(160, 270);
      expect(enlargedCtr.ratioPercent).toBe(59.3);
      expect(enlargedCtr.isCardiomegaly).toBe(true);
      expect(enlargedCtr.label).toContain('Cardiomegaly');
    });
  });

  describe('Tamper-Evident HMAC-SHA256 Digital Seals', () => {
    it('computes and verifies authentic digital seal for 12-lead ECG records', () => {
      const recordNo = 'ECG-TEST-20261021-01';
      const testDate = new Date();
      const reportingDoctor = 'Dr. Cardiologist Officer';

      const seal = computeEcgSeal({
        recordNo,
        patientId: testPatientId,
        testDate,
        heartRate: 74,
        rhythm: 'Normal Sinus Rhythm',
        prInterval: 160,
        qrsDuration: 88,
        qtInterval: 390,
        qtcInterval: 418,
        interpretation: 'Normal 12-Lead Electrocardiogram',
        urgentFinding: false,
        reportingDoctor,
      });

      expect(seal).toHaveLength(64);

      const ecgRecord: EcgRecord = {
        id: 1,
        recordNo,
        patientId: testPatientId,
        testDate,
        clinicalIndication: 'Pre-operative evaluation',
        heartRate: 74,
        rhythm: 'Normal Sinus Rhythm',
        rhythmRegularity: 'REGULAR',
        prInterval: 160,
        qrsDuration: 88,
        qtInterval: 390,
        qtcInterval: 418,
        interpretation: 'Normal 12-Lead Electrocardiogram',
        urgentFinding: false,
        reportingDoctor,
        status: 'COMPLETED',
        digitalSeal: seal,
        createdAt: new Date(),
      };

      expect(verifyEcgSeal(ecgRecord)).toBe(true);

      // Tamper detection: modifying heart rate or interpretation breaks seal
      const tamperedRecord = { ...ecgRecord, heartRate: 110 };
      expect(verifyEcgSeal(tamperedRecord)).toBe(false);

      const tamperedInterp = { ...ecgRecord, interpretation: 'Acute STEMI Elevation' };
      expect(verifyEcgSeal(tamperedInterp)).toBe(false);
    });

    it('computes and verifies authentic digital seal for X-Ray examination records', () => {
      const studyNo = 'XRAY-TEST-20261021-01';
      const studyDate = new Date();
      const reportingDoctor = 'Dr. Radiologist Specialist';

      const seal = computeXraySeal({
        studyNo,
        patientId: testPatientId,
        studyDate,
        anatomicalRegion: 'Chest',
        viewPosition: 'PA',
        findings: 'Bilateral clear lung fields, normal cardiothoracic ratio.',
        impression: 'Normal Chest Radiograph.',
        urgentFinding: false,
        reportingDoctor,
      });

      expect(seal).toHaveLength(64);

      const xrayRecord: XrayRecord = {
        id: 1,
        studyNo,
        patientId: testPatientId,
        studyDate,
        anatomicalRegion: 'Chest',
        viewPosition: 'PA',
        clinicalIndication: 'Chronic cough evaluation',
        findings: 'Bilateral clear lung fields, normal cardiothoracic ratio.',
        ctrRatio: '46%',
        impression: 'Normal Chest Radiograph.',
        urgentFinding: false,
        reportingDoctor,
        status: 'COMPLETED',
        digitalSeal: seal,
        createdAt: new Date(),
      };

      expect(verifyXraySeal(xrayRecord)).toBe(true);

      // Tamper detection: modifying findings or impression breaks seal
      const tamperedFindings = {
        ...xrayRecord,
        findings: 'Right tension pneumothorax with collapsed lung.',
      };
      expect(verifyXraySeal(tamperedFindings)).toBe(false);
    });
  });

  describe('Diagnostics RBAC Permissions (diagnostic:view and diagnostic:manage)', () => {
    it('allows doctor and admin_doctor full viewing and management of ECG/X-Ray', () => {
      expect(canDo('admin_doctor', 'diagnostic:view')).toBe(true);
      expect(canDo('admin_doctor', 'diagnostic:manage')).toBe(true);
      expect(canDo('doctor', 'diagnostic:view')).toBe(true);
      expect(canDo('doctor', 'diagnostic:manage')).toBe(true);
    });

    it('allows lab_technician to view and manage/enter diagnostic test results', () => {
      expect(canDo('lab_technician', 'diagnostic:view')).toBe(true);
      expect(canDo('lab_technician', 'diagnostic:manage')).toBe(true);
    });

    it('allows nurse and receptionist to view diagnostic records but restricts management', () => {
      expect(canDo('nurse', 'diagnostic:view')).toBe(true);
      expect(canDo('nurse', 'diagnostic:manage')).toBe(false);
      expect(canDo('receptionist', 'diagnostic:view')).toBe(true);
      expect(canDo('receptionist', 'diagnostic:manage')).toBe(false);
    });
  });

  describe('Database Persistence & Record Storage', () => {
    it('successfully persists and retrieves an ECG record from SQLite', () => {
      const recordNo = 'ECG-TEST-PERSIST-01';
      const seal = computeEcgSeal({
        recordNo,
        patientId: testPatientId,
        testDate: Date.now(),
        heartRate: 80,
        rhythm: 'Sinus Rhythm',
        interpretation: 'Normal Test ECG',
        urgentFinding: false,
        reportingDoctor: 'Dr. Test Attending',
      });

      sqlite.prepare(`
        INSERT INTO ecg_records (
          record_no, patient_id, test_date, clinical_indication, heart_rate,
          rhythm, interpretation, urgent_finding, reporting_doctor,
          digital_seal, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        recordNo,
        testPatientId,
        Date.now(),
        'Routine Checkup',
        80,
        'Sinus Rhythm',
        'Normal Test ECG',
        0,
        'Dr. Test Attending',
        seal,
        Date.now()
      );

      const row = sqlite
        .prepare('SELECT * FROM ecg_records WHERE record_no = ?')
        .get(recordNo) as { record_no: string; patient_id: number; heart_rate: number; digital_seal: string };

      expect(row).toBeDefined();
      expect(row.record_no).toBe(recordNo);
      expect(row.patient_id).toBe(testPatientId);
      expect(row.heart_rate).toBe(80);
      expect(row.digital_seal).toBe(seal);
    });

    it('successfully persists and retrieves an X-Ray record from SQLite', () => {
      const studyNo = 'XRAY-TEST-PERSIST-01';
      const seal = computeXraySeal({
        studyNo,
        patientId: testPatientId,
        studyDate: Date.now(),
        anatomicalRegion: 'Chest',
        viewPosition: 'PA',
        findings: 'Clear bilateral fields',
        impression: 'Normal CXR',
        urgentFinding: false,
        reportingDoctor: 'Dr. Test Radiologist',
      });

      sqlite.prepare(`
        INSERT INTO xray_records (
          study_no, patient_id, study_date, anatomical_region, view_position,
          clinical_indication, findings, impression, urgent_finding,
          reporting_doctor, digital_seal, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        studyNo,
        testPatientId,
        Date.now(),
        'Chest',
        'PA',
        'Screening',
        'Clear bilateral fields',
        'Normal CXR',
        0,
        'Dr. Test Radiologist',
        seal,
        Date.now()
      );

      const row = sqlite
        .prepare('SELECT * FROM xray_records WHERE study_no = ?')
        .get(studyNo) as { study_no: string; anatomical_region: string; digital_seal: string };

      expect(row).toBeDefined();
      expect(row.study_no).toBe(studyNo);
      expect(row.anatomical_region).toBe('Chest');
      expect(row.digital_seal).toBe(seal);
    });
  });

  describe('Advanced Emergency Cardiology & Radiology Criteria', () => {
    it('accurately identifies Wellens Syndrome Type A and Type B', () => {
      const wellensA = evaluateWellensPattern('BIPHASIC', true);
      expect(wellensA.pattern).toBe('TYPE_A');
      expect(wellensA.isCritical).toBe(true);
      expect(wellensA.message).toContain('Type A');

      const wellensB = evaluateWellensPattern('DEEP_SYMMETRIC_INVERSION', true);
      expect(wellensB.pattern).toBe('TYPE_B');
      expect(wellensB.isCritical).toBe(true);
      expect(wellensB.message).toContain('Type B');

      const normal = evaluateWellensPattern('NORMAL', false);
      expect(normal.pattern).toBe('NONE');
      expect(normal.isCritical).toBe(false);
    });

    it('evaluates Modified Sgarbossa Criteria for STEMI in LBBB / Paced rhythm', () => {
      // Concordant ST elevation >= 1mm gives 5 points
      const resConcordant = evaluateModifiedSgarbossa({
        concordantElevationGte1mm: true,
        concordantDepressionV1V3Gte1mm: false,
        excessiveDiscordantStRatio: false,
      });
      expect(resConcordant.score).toBe(5);
      expect(resConcordant.isStemiPositive).toBe(true);
      expect(resConcordant.confidence).toBe('HIGH');

      // Concordant ST depression in V1-V3 gives 3 points
      const resDepression = evaluateModifiedSgarbossa({
        concordantElevationGte1mm: false,
        concordantDepressionV1V3Gte1mm: true,
        excessiveDiscordantStRatio: false,
      });
      expect(resDepression.score).toBe(3);
      expect(resDepression.isStemiPositive).toBe(true);

      // Modified Smith-Sgarbossa rule: ST/S ratio <= -0.25 (excessive discordance)
      const resDiscordantRatio = evaluateModifiedSgarbossa({
        concordantElevationGte1mm: false,
        concordantDepressionV1V3Gte1mm: false,
        excessiveDiscordantStRatio: true,
      });
      expect(resDiscordantRatio.isStemiPositive).toBe(true);

      // Negative Sgarbossa
      const resNeg = evaluateModifiedSgarbossa({
        concordantElevationGte1mm: false,
        concordantDepressionV1V3Gte1mm: false,
        excessiveDiscordantStRatio: false,
      });
      expect(resNeg.score).toBe(0);
      expect(resNeg.isStemiPositive).toBe(false);
      expect(resNeg.confidence).toBe('LOW');
    });

    it('identifies Brugada Type 1 and Type 2 ECG patterns', () => {
      const type1 = evaluateBrugadaPattern('COVED_ELEVATION_GTE_2MM');
      expect(type1.pattern).toBe('TYPE_1');
      expect(type1.isDiagnostic).toBe(true);
      expect(type1.riskOfScd).toBe(true);

      const type2 = evaluateBrugadaPattern('SADDLEBACK_GTE_2MM');
      expect(type2.pattern).toBe('TYPE_2');
      expect(type2.isDiagnostic).toBe(false);
      expect(type2.riskOfScd).toBe(false);

      const none = evaluateBrugadaPattern('NORMAL');
      expect(none.pattern).toBe('NONE');
      expect(none.isDiagnostic).toBe(false);
    });

    it('evaluates De Winter sign for proximal LAD occlusion', () => {
      const positive = evaluateDeWinterSign({
        upwardSlopingStDepressionV1V6: true,
        tallSymmetricalTWaves: true,
        stElevationInAvr: true,
      });
      expect(positive.isDeWinterPresent).toBe(true);
      expect(positive.message).toContain('CRITICAL ALERT');

      const negative = evaluateDeWinterSign({
        upwardSlopingStDepressionV1V6: true,
        tallSymmetricalTWaves: false,
        stElevationInAvr: false,
      });
      expect(negative.isDeWinterPresent).toBe(false);
    });

    it('detects S1Q3T3 McGinn-White sign for acute right heart strain', () => {
      const pePattern = evaluateS1Q3T3({
        deepSWaveInLeadI: true,
        qWaveInLeadIII: true,
        tWaveInversionInLeadIII: true,
      });
      expect(pePattern.hasS1Q3T3).toBe(true);
      expect(pePattern.message).toContain('McGinn-White');

      const noPe = evaluateS1Q3T3({
        deepSWaveInLeadI: true,
        qWaveInLeadIII: false,
        tWaveInversionInLeadIII: false,
      });
      expect(noPe.hasS1Q3T3).toBe(false);
    });

    it('evaluates low voltage QRS criteria in limb and precordial leads', () => {
      const both = evaluateLowVoltageQrs(4, 8);
      expect(both.isLowVoltage).toBe(true);
      expect(both.type).toBe('BOTH');

      const limbOnly = evaluateLowVoltageQrs(4, 14);
      expect(limbOnly.isLowVoltage).toBe(true);
      expect(limbOnly.type).toBe('LIMB');

      const precordialOnly = evaluateLowVoltageQrs(8, 7);
      expect(precordialOnly.isLowVoltage).toBe(true);
      expect(precordialOnly.type).toBe('PRECORDIAL');

      const normal = evaluateLowVoltageQrs(8, 16);
      expect(normal.isLowVoltage).toBe(false);
      expect(normal.type).toBe('NONE');
    });

    it('constructs structured ABCDEF chest radiograph reports with defaults and custom findings', () => {
      const defaultReport = generateStructuredAbcdefReport({});
      expect(defaultReport).toContain('• AIRWAY: Trachea is midline.');
      expect(defaultReport).toContain('• BREATHING & LUNGS: Bilateral lung fields');
      expect(defaultReport).toContain('• CIRCULATION & HEART: Normal cardiac size');
      expect(defaultReport).toContain('• DIAPHRAGM & PLEURA: Bilateral diaphragmatic domes');
      expect(defaultReport).toContain('• EXTRATHORACIC SOFT TISSUES: Visualized neck');
      expect(defaultReport).toContain('• FRACTURES & BONY THORAX: Thoracic cage');

      const customReport = generateStructuredAbcdefReport({
        airway: 'Endotracheal tube tip 4cm above carina.',
        breathingLungs: 'Right lower lobe consolidation consistent with lobar pneumonia.',
        circulationHeart: 'Cardiomegaly with CTR 58%.',
      });
      expect(customReport).toContain('Endotracheal tube tip');
      expect(customReport).toContain('lobar pneumonia');
      expect(customReport).toContain('Cardiomegaly with CTR 58%');
    });

    it('applies the 3/6/9 cm rule for bowel caliber dilatation', () => {
      // Normal bowel calibers
      const normal = evaluateBowelDilatation({
        smallBowelDiameterCm: 2.4,
        largeBowelDiameterCm: 4.5,
        cecumDiameterCm: 6.2,
      });
      expect(normal.hasSmallBowelObstruction).toBe(false);
      expect(normal.hasLargeBowelObstruction).toBe(false);
      expect(normal.hasCecalImpendingPerforation).toBe(false);

      // Small Bowel Obstruction (>= 3 cm)
      const sbo = evaluateBowelDilatation({ smallBowelDiameterCm: 3.8 });
      expect(sbo.hasSmallBowelObstruction).toBe(true);
      expect(sbo.message).toContain('Small bowel dilatation');

      // Large Bowel Obstruction (>= 6 cm)
      const lbo = evaluateBowelDilatation({ largeBowelDiameterCm: 7.2 });
      expect(lbo.hasLargeBowelObstruction).toBe(true);

      // Impending cecal perforation (>= 9 cm)
      const cecal = evaluateBowelDilatation({ cecumDiameterCm: 9.8 });
      expect(cecal.hasCecalImpendingPerforation).toBe(true);
      expect(cecal.message).toContain('impending ischemic cecal perforation');
    });

    it('grades scoliosis severity via Cobb Angle calculation', () => {
      expect(calculateCobbAngle(6).severity).toBe('NORMAL_ASYMMETRY');
      expect(calculateCobbAngle(18).severity).toBe('MILD');
      expect(calculateCobbAngle(32).severity).toBe('MODERATE');
      expect(calculateCobbAngle(46).severity).toBe('SEVERE');
      expect(calculateCobbAngle(46).recommendation).toContain('spine surgical consultation');
    });

    it('evaluates Boehlers angle for calcaneal fractures', () => {
      // Normal angle: 20 to 40 degrees
      const normal = evaluateBoehlersAngle(32);
      expect(normal.isFractureSuspected).toBe(false);
      expect(normal.message).toContain('Normal');

      // Calcaneal depression: < 20 degrees
      const fracture = evaluateBoehlersAngle(14.5);
      expect(fracture.isFractureSuspected).toBe(true);
      expect(fracture.message).toContain('Highly suspicious for compressed intra-articular calcaneal fracture');
    });
  });
});
