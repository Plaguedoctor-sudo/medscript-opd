import { describe, it, expect } from 'vitest';
import {
  findParamDefinition,
  parseNumericValue,
  parseReferenceRangeBounds,
  extractPatientParameterTrends,
} from '@/lib/clinical/parameter-trends';
import { LabReport, Prescription } from '@/types';

describe('Longitudinal Patient Parameter Trends Engine', () => {
  describe('Parameter Definition & Alias Matching', () => {
    it('matches Hemoglobin across various alias conventions', () => {
      expect(findParamDefinition('Hemoglobin (Hb)')?.key).toBe('hb');
      expect(findParamDefinition('hb')?.key).toBe('hb');
      expect(findParamDefinition('Haemoglobin')?.key).toBe('hb');
      expect(findParamDefinition('HGB')?.key).toBe('hb');
      expect(findParamDefinition('HB (Hemoglobin)')?.key).toBe('hb');
    });

    it('matches other common diagnostic laboratory parameters', () => {
      expect(findParamDefinition('Total Leukocyte Count (TLC / WBC)')?.key).toBe('wbc');
      expect(findParamDefinition('TLC')?.key).toBe('wbc');
      expect(findParamDefinition('Platelet Count')?.key).toBe('platelets');
      expect(findParamDefinition('Serum Creatinine')?.key).toBe('creatinine');
      expect(findParamDefinition('Blood Urea')?.key).toBe('urea');
      expect(findParamDefinition('SGPT (ALT)')?.key).toBe('sgpt');
      expect(findParamDefinition('SGOT (AST)')?.key).toBe('sgot');
      expect(findParamDefinition('Fasting Blood Sugar (FBS)')?.key).toBe('fbs');
      expect(findParamDefinition('HbA1c (Glycated Hemoglobin)')?.key).toBe('hba1c');
      expect(findParamDefinition('Thyroid Stimulating Hormone (TSH)')?.key).toBe('tsh');
    });

    it('returns null for unknown arbitrary parameters', () => {
      expect(findParamDefinition('ArbitraryUnknownBiomarker123')).toBeNull();
    });
  });

  describe('Numeric & Reference Range Parsers', () => {
    it('parses numeric values from clean and formatted strings', () => {
      expect(parseNumericValue('13.5')).toBe(13.5);
      expect(parseNumericValue('13.5 g/dL')).toBe(13.5);
      expect(parseNumericValue('11,000 /cumm')).toBe(11000);
      expect(parseNumericValue('0.85 mg/dL')).toBe(0.85);
      expect(parseNumericValue('< 0.04')).toBe(0.04);
      expect(parseNumericValue(14.2)).toBe(14.2);
      expect(parseNumericValue(null)).toBeNull();
      expect(parseNumericValue('Negative')).toBeNull();
    });

    it('parses reference range bounds for two-sided and one-sided intervals', () => {
      // Standard dash interval: "13.0 - 17.0"
      const dash = parseReferenceRangeBounds('13.0 - 17.0');
      expect(dash.min).toBe(13.0);
      expect(dash.max).toBe(17.0);

      // Comma formatted interval: "4,000 - 11,000"
      const comma = parseReferenceRangeBounds('4,000 - 11,000');
      expect(comma.min).toBe(4000);
      expect(comma.max).toBe(11000);

      // Upper bound only: "< 150"
      const upper = parseReferenceRangeBounds('< 150');
      expect(upper.min).toBe(0);
      expect(upper.max).toBe(150);

      // Lower bound only: "> 40"
      const lower = parseReferenceRangeBounds('> 40');
      expect(lower.min).toBe(40);
      expect(lower.max).toBeNull();
    });
  });

  describe('Longitudinal Trend Extraction & Analysis', () => {
    it('accurately trends Hemoglobin (Hb) across sequential lab reports', () => {
      const mockLabReports: LabReport[] = [
        {
          id: 1,
          reportNo: 'LAB-2026-001',
          patientId: 101,
          testName: 'Complete Blood Count (CBC)',
          category: 'Hematology',
          status: 'COMPLETED',
          results: JSON.stringify([
            { parameter: 'Hemoglobin (Hb)', value: '14.2', unit: 'g/dL', referenceRange: '13.0 - 17.0', flag: 'NORMAL' },
            { parameter: 'Platelet Count', value: '2.8', unit: 'lakhs/cumm', referenceRange: '1.5 - 4.5', flag: 'NORMAL' },
          ]),
          reportedAt: new Date('2026-01-10T10:00:00Z'),
          createdAt: new Date('2026-01-10T09:00:00Z'),
        },
        {
          id: 2,
          reportNo: 'LAB-2026-002',
          patientId: 101,
          testName: 'Complete Blood Count (CBC)',
          category: 'Hematology',
          status: 'COMPLETED',
          results: JSON.stringify([
            { parameter: 'Hemoglobin (Hb)', value: '12.0', unit: 'g/dL', referenceRange: '13.0 - 17.0', flag: 'LOW' },
            { parameter: 'Platelet Count', value: '2.4', unit: 'lakhs/cumm', referenceRange: '1.5 - 4.5', flag: 'NORMAL' },
          ]),
          reportedAt: new Date('2026-03-15T10:00:00Z'),
          createdAt: new Date('2026-03-15T09:00:00Z'),
        },
        {
          id: 3,
          reportNo: 'LAB-2026-003',
          patientId: 101,
          testName: 'Complete Blood Count (CBC)',
          category: 'Hematology',
          status: 'COMPLETED',
          results: JSON.stringify([
            { parameter: 'Hemoglobin (Hb)', value: '9.8', unit: 'g/dL', referenceRange: '13.0 - 17.0', flag: 'LOW' },
            { parameter: 'Platelet Count', value: '2.1', unit: 'lakhs/cumm', referenceRange: '1.5 - 4.5', flag: 'NORMAL' },
          ]),
          reportedAt: new Date('2026-06-20T10:00:00Z'),
          createdAt: new Date('2026-06-20T09:00:00Z'),
        },
      ];

      const { parameters } = extractPatientParameterTrends({
        labReports: mockLabReports,
        prescriptions: [],
      });

      const hbParam = parameters.find((p) => p.key === 'hb');
      expect(hbParam).toBeDefined();
      expect(hbParam?.points.length).toBe(3);

      // Chronological points
      expect(hbParam?.points[0].value).toBe(14.2);
      expect(hbParam?.points[1].value).toBe(12.0);
      expect(hbParam?.points[2].value).toBe(9.8);

      // Latest & Previous
      expect(hbParam?.latestPoint?.value).toBe(9.8);
      expect(hbParam?.previousPoint?.value).toBe(12.0);

      // Delta: 9.8 - 12.0 = -2.2 g/dL (Falling)
      expect(hbParam?.delta?.absolute).toBe(-2.2);
      expect(hbParam?.delta?.direction).toBe('FALLING');

      // Statistics: min 9.8, max 14.2, avg (14.2 + 12.0 + 9.8) / 3 = 12.0
      expect(hbParam?.stats.min).toBe(9.8);
      expect(hbParam?.stats.max).toBe(14.2);
      expect(hbParam?.stats.avg).toBe(12);
    });

    it('merges vitals from prescriptions into longitudinal parameters', () => {
      const mockPrescriptions = [
        {
          id: 1,
          patientId: 101,
          bp: '130/85',
          pulse: '76',
          weight: '72.5',
          spo2: '98',
          temp: '37.0',
          rbs: '110',
          medications: '[]',
          createdAt: new Date('2026-02-01T10:00:00Z'),
        },
        {
          id: 2,
          patientId: 101,
          bp: '145/92',
          pulse: '84',
          weight: '74.0',
          spo2: '97',
          temp: '37.2',
          rbs: '138',
          medications: '[]',
          createdAt: new Date('2026-04-01T10:00:00Z'),
        },
      ] as unknown as Prescription[];

      const { parameters } = extractPatientParameterTrends({
        labReports: [],
        prescriptions: mockPrescriptions,
      });

      const sysBp = parameters.find((p) => p.key === 'bp_systolic');
      expect(sysBp).toBeDefined();
      expect(sysBp?.points.length).toBe(2);
      expect(sysBp?.points[0].value).toBe(130);
      expect(sysBp?.points[1].value).toBe(145);
      expect(sysBp?.delta?.absolute).toBe(15);
      expect(sysBp?.delta?.direction).toBe('RISING');

      const weightParam = parameters.find((p) => p.key === 'weight');
      expect(weightParam).toBeDefined();
      expect(weightParam?.points[0].value).toBe(72.5);
      expect(weightParam?.points[1].value).toBe(74.0);
    });
  });

  describe('Clinical Anomaly & Delta Detection Rules', () => {
    it('flags an acute drop in Hemoglobin (>= 2.0 g/dL)', () => {
      const mockReports: LabReport[] = [
        {
          id: 10,
          reportNo: 'LAB-10',
          patientId: 101,
          testName: 'CBC',
          category: 'Hematology',
          status: 'COMPLETED',
          results: JSON.stringify([
            { parameter: 'Hemoglobin (Hb)', value: '13.5', unit: 'g/dL', referenceRange: '13.0 - 17.0', flag: 'NORMAL' },
          ]),
          reportedAt: new Date('2026-01-01'),
          createdAt: new Date('2026-01-01'),
        },
        {
          id: 11,
          reportNo: 'LAB-11',
          patientId: 101,
          testName: 'CBC',
          category: 'Hematology',
          status: 'COMPLETED',
          results: JSON.stringify([
            { parameter: 'Hemoglobin (Hb)', value: '11.0', unit: 'g/dL', referenceRange: '13.0 - 17.0', flag: 'LOW' },
          ]),
          reportedAt: new Date('2026-01-05'),
          createdAt: new Date('2026-01-05'),
        },
      ];

      const { anomalies } = extractPatientParameterTrends({
        labReports: mockReports,
        prescriptions: [],
      });

      const hbAlert = anomalies.find((a) => a.parameterKey === 'hb');
      expect(hbAlert).toBeDefined();
      expect(hbAlert?.severity).toBe('CRITICAL');
      expect(hbAlert?.title).toContain('Critical Hemoglobin Drop');
      expect(hbAlert?.message).toContain('dropped acutely by 2.5 g/dL');
    });

    it('flags Acute Kidney Injury (KDIGO criteria) on rapid Creatinine elevation', () => {
      const mockReports: LabReport[] = [
        {
          id: 20,
          reportNo: 'LAB-20',
          patientId: 101,
          testName: 'KFT',
          category: 'Biochemistry',
          status: 'COMPLETED',
          results: JSON.stringify([
            { parameter: 'Serum Creatinine', value: '1.0', unit: 'mg/dL', referenceRange: '0.6 - 1.2', flag: 'NORMAL' },
          ]),
          reportedAt: new Date('2026-02-01'),
          createdAt: new Date('2026-02-01'),
        },
        {
          id: 21,
          reportNo: 'LAB-21',
          patientId: 101,
          testName: 'KFT',
          category: 'Biochemistry',
          status: 'COMPLETED',
          results: JSON.stringify([
            { parameter: 'Serum Creatinine', value: '1.7', unit: 'mg/dL', referenceRange: '0.6 - 1.2', flag: 'HIGH' },
          ]),
          reportedAt: new Date('2026-02-03'),
          createdAt: new Date('2026-02-03'),
        },
      ];

      const { anomalies } = extractPatientParameterTrends({
        labReports: mockReports,
        prescriptions: [],
      });

      const akiAlert = anomalies.find((a) => a.parameterKey === 'creatinine');
      expect(akiAlert).toBeDefined();
      expect(akiAlert?.severity).toBe('CRITICAL');
      expect(akiAlert?.title).toContain('Acute Kidney Injury');
      expect(akiAlert?.message).toContain('rose by +0.7 mg/dL');
    });

    it('flags severe thrombocytopenia when platelets fall below 50,000 / 0.5 lakh', () => {
      const mockReports: LabReport[] = [
        {
          id: 30,
          reportNo: 'LAB-30',
          patientId: 101,
          testName: 'CBC',
          category: 'Hematology',
          status: 'COMPLETED',
          results: JSON.stringify([
            { parameter: 'Platelet Count', value: '0.35', unit: 'lakhs/cumm', referenceRange: '1.5 - 4.5', flag: 'CRITICAL' },
          ]),
          reportedAt: new Date('2026-03-01'),
          createdAt: new Date('2026-03-01'),
        },
        {
          id: 31,
          reportNo: 'LAB-31',
          patientId: 101,
          testName: 'CBC',
          category: 'Hematology',
          status: 'COMPLETED',
          results: JSON.stringify([
            { parameter: 'Platelet Count', value: '0.28', unit: 'lakhs/cumm', referenceRange: '1.5 - 4.5', flag: 'CRITICAL' },
          ]),
          reportedAt: new Date('2026-03-02'),
          createdAt: new Date('2026-03-02'),
        },
      ];

      const { anomalies } = extractPatientParameterTrends({
        labReports: mockReports,
        prescriptions: [],
      });

      const pltAlert = anomalies.find((a) => a.parameterKey === 'platelets');
      expect(pltAlert).toBeDefined();
      expect(pltAlert?.severity).toBe('CRITICAL');
      expect(pltAlert?.title).toContain('Critical Thrombocytopenia');
    });
  });
});
