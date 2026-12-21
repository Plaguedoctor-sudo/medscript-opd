import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { patientToMinimalFhir } from '@/lib/fhir/fhir-converter';

describe('minimum-necessary FHIR patient view', () => {
  it('omits demographics and secondary identifiers', () => {
    const patient = patientToMinimalFhir({ id: 9, regNo: 'REG-9' });
    expect(patient.identifier).toHaveLength(1);
    expect(patient.name).toEqual([]);
    expect(JSON.stringify(patient)).not.toContain('telecom');
    expect(JSON.stringify(patient)).not.toContain('ABHA');
    expect(JSON.stringify(patient)).not.toContain('birthDate');
  });

  it('uses the minimal converter for default searches', () => {
    const route = fs.readFileSync(
      path.join(process.cwd(), 'src/app/api/fhir/R4/Patient/route.ts'),
      'utf8'
    );
    expect(route).toContain('patientToMinimalFhir(p)');
    expect(route).toContain('includeFullDemographics = Boolean(idParam)');
    expect(route).not.toContain('eq(patients.phone, identifierParam)');
  });
});
