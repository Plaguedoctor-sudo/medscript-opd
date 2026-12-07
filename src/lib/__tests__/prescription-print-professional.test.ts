import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  formatDosageMeaning,
  parseInvestigationList,
  buildPrescriptionQrPayload,
  getPrescriptionPrintMarginCss,
} from '@/lib/prescription-print-helpers';

describe('Professional Prescription Printing & Calmed Clinical UI', () => {
  it('decodes standard and custom clinical dosage regimens into clear patient-friendly labels', () => {
    expect(formatDosageMeaning('1-0-1')).toBe('Morning • Night');
    expect(formatDosageMeaning('1-1-1')).toBe('Morning • Afternoon • Night');
    expect(formatDosageMeaning('0-0-1')).toBe('Night only');
    expect(formatDosageMeaning('SOS')).toBe('When required');
    expect(formatDosageMeaning('2-0-1')).toBe('Morning • Night');
    expect(formatDosageMeaning('')).toBeNull();
  });

  it('parses and deduplicates investigation lists across commas, semicolons, and newlines', () => {
    const parsed = parseInvestigationList('CBC with Platelets, HbA1c\nSerum Creatinine; cbc with platelets');
    expect(parsed).toEqual(['CBC with Platelets', 'HbA1c', 'Serum Creatinine']);
    expect(parseInvestigationList('')).toEqual([]);
  });

  it('builds a zero-PHI verification QR payload for prescription authenticity', () => {
    const payload = buildPrescriptionQrPayload({
      prescriptionId: 42,
      sealCode: 'MS-AB12-CD34-EF56',
      doctorRegNo: 'MMC-2026-991',
      issuedDate: '2026-11-28',
    });
    expect(payload).toBe('MEDSCRIPT-RX:42|SEAL:MS-AB12-CD34-EF56|REG:MMC-2026-991|DATE:2026-11-28');
  });

  it('computes A4, A5, and pre-printed stationery pad print margins cleanly', () => {
    expect(getPrescriptionPrintMarginCss('A4', false)).toBe('10mm 12mm 12mm 12mm');
    expect(getPrescriptionPrintMarginCss('A5', false)).toBe('9mm 9mm 10mm 9mm');
    expect(getPrescriptionPrintMarginCss('A4', true, 40)).toBe('40mm 12mm 12mm 12mm');
    expect(getPrescriptionPrintMarginCss('A5', true, 35)).toBe('35mm 9mm 10mm 9mm');
  });

  it('globals.css defines the pleasant clinical palette and domain color tokens', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/app/globals.css'), 'utf8');
    expect(css).toContain('--background: oklch(0.985 0.014 210)');
    expect(css).toContain('--primary: oklch(0.55 0.185 196)');
    expect(css).toContain('--color-slate-500: oklch(57.0% 0.068 242)');
    expect(css).toContain('--color-blue-600: oklch(50.0% 0.175 240)');
    expect(css).toContain('--color-purple-600: oklch(50.0% 0.168 295)');
  });
});
