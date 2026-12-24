import { describe, it, expect } from 'vitest';
import { isValidDicomUid, buildViewerUrl } from '@/lib/dicom/viewer-config';

describe('M8 DICOM viewer URL safety', () => {
  it('validates DICOM StudyInstanceUID format', () => {
    expect(isValidDicomUid('1.2.840.10008.1.2.1')).toBe(true);
    expect(isValidDicomUid('1.2.3')).toBe(true);
    expect(isValidDicomUid('javascript:alert(1)')).toBe(false);
    expect(isValidDicomUid('1.2.3/../../etc')).toBe(false);
    expect(isValidDicomUid('1.'.repeat(40) + '1')).toBe(false);
  });

  it('builds a scoped viewer URL or fails closed', () => {
    expect(buildViewerUrl('1.2.3.4', 'http://127.0.0.1:8080/')).toBe('http://127.0.0.1:8080/?StudyInstanceUIDs=1.2.3.4');
    expect(buildViewerUrl('1.2.3.4', '')).toBeNull();
    expect(buildViewerUrl('bad', 'http://127.0.0.1:8080')).toBeNull();
    expect(buildViewerUrl('1.2.3', 'javascript:alert(1)')).toBeNull();
  });
});
