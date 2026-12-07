import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { isSealedPatientDocument, openPatientDocument, sealPatientDocument } from '@/lib/document-crypto';

const key = 'document-key-0123456789abcdef0123456789abcdef';
const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==';

describe('patient document encryption', () => {
  it('seals document bytes and opens them on read', () => {
    const sealed = sealPatientDocument(dataUrl, key, 'v3');
    expect(sealed).toMatch(/^enc:v4:v3:/);
    expect(sealed).not.toContain('iVBORw0KGgo');
    expect(isSealedPatientDocument(sealed)).toBe(true);
    expect(openPatientDocument(sealed, key)).toBe(dataUrl);
    expect(openPatientDocument(dataUrl, key)).toBe(dataUrl);
  });

  it('encrypts uploads and decrypts reads in document actions', () => {
    const upload = fs.readFileSync(path.join(process.cwd(), 'src/app/actions/document-actions.ts'), 'utf8');
    expect(upload).toContain('sealPatientDocument(params.fileData)');
    expect(upload).toContain('openPatientDocument(row.fileData)');
    const diagnostics = fs.readFileSync(path.join(process.cwd(), 'src/app/diagnostics/actions.ts'), 'utf8');
    expect(diagnostics).toContain('sealPatientDocument(params.tracingImage)');
    expect(diagnostics).toContain('sealPatientDocument(params.xrayImage)');
  });
});
