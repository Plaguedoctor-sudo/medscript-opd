import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  createExportWatermark,
  stripCsvWatermark,
  verifyExportWatermark,
  watermarkCsv,
} from '@/lib/export-watermark';

const key = 'watermark-key-0123456789abcdef0123456789abcdef';

describe('forensic export watermarks', () => {
  it('embeds and verifies user, IP, timestamp and case ID', () => {
    const watermark = createExportWatermark(
      { userId: 'doctor-7', ipAddress: '10.0.0.4', caseId: 'CASE-42' },
      key
    );
    expect(watermark.userId).toBe('doctor-7');
    expect(watermark.ipAddress).toBe('10.0.0.4');
    expect(watermark.caseId).toBe('CASE-42');
    expect(verifyExportWatermark(watermark, key)).toBe(true);
    expect(verifyExportWatermark({ ...watermark, caseId: 'CASE-43' }, key)).toBe(false);

    const csv = watermarkCsv('name,phone\nPatient,123\n', watermark);
    const parsed = stripCsvWatermark(csv);
    expect(parsed.csv).toBe('name,phone\nPatient,123\n');
    expect(parsed.watermark && verifyExportWatermark(parsed.watermark, key)).toBe(true);
  });

  it('is available to report exports', () => {
    const reports = fs.readFileSync(path.join(process.cwd(), 'src/app/reports/actions.ts'), 'utf8');
    expect(reports).toContain('createReportWatermark');
    const csv = fs.readFileSync(path.join(process.cwd(), 'src/lib/csv-export.ts'), 'utf8');
    expect(csv).toContain('watermarkCsv');
  });
});
