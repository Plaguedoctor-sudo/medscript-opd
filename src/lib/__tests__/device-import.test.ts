import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sqlite } from '@/db';
import {
  parseHl7Oru,
  parseAstm,
  parseAecgXml,
  parseEcgCsv,
  parseDicom,
  resolveDevicePatient,
  linkDevicePatientId,
} from '@/lib/device-import';

const testPatientId = 987651;
const testRegNo = `DEV-IMP-${Date.now()}`;

function makeDicomElement(group: number, element: number, vr: string, value: string): Buffer {
  const tag = Buffer.alloc(4);
  tag.writeUInt16LE(group, 0);
  tag.writeUInt16LE(element, 2);
  const longVr = ['OB', 'OD', 'OF', 'OL', 'OW', 'SQ', 'UC', 'UN', 'UR', 'UT'].includes(vr);
  let val = Buffer.from(value, 'utf8');
  if (val.length % 2 === 1) val = Buffer.concat([val, Buffer.from([0])]);
  const header = longVr
    ? Buffer.concat([tag, Buffer.from(vr, 'ascii'), Buffer.alloc(2), (() => { const b = Buffer.alloc(4); b.writeUInt32LE(val.length, 0); return b; })()])
    : Buffer.concat([tag, Buffer.from(vr, 'ascii'), (() => { const b = Buffer.alloc(2); b.writeUInt16LE(val.length, 0); return b; })()]);
  return Buffer.concat([header, val]);
}

function makeDicomFile(transferSyntax = '1.2.840.10008.1.2.1'): Buffer {
  return Buffer.concat([
    Buffer.alloc(128),
    Buffer.from('DICM', 'ascii'),
    makeDicomElement(0x0002, 0x0010, 'UI', transferSyntax),
    makeDicomElement(0x0008, 0x0060, 'CS', 'CR'),
    makeDicomElement(0x0008, 0x1030, 'LO', 'CHEST XRAY'),
    makeDicomElement(0x0010, 0x0020, 'LO', testRegNo),
    makeDicomElement(0x0020, 0x000d, 'UI', '1.2.3.4.5'),
    makeDicomElement(0x7fe0, 0x0010, 'OW', '\x00\x01'),
  ]);
}

describe('Device import parsers and patient identity', () => {
  beforeAll(() => {
    sqlite.prepare('INSERT OR IGNORE INTO patients (id, reg_no, name, age, gender) VALUES (?, ?, ?, 34, ?)')
      .run(testPatientId, testRegNo, 'Device Import Test Patient', 'Female');
  });

  afterAll(() => {
    sqlite.prepare('DELETE FROM patient_external_ids WHERE patient_id = ?').run(testPatientId);
    sqlite.prepare('DELETE FROM patients WHERE id = ?').run(testPatientId);
  });

  it('resolves patients by reg_no, patient_id, external ID and fails closed otherwise', () => {
    expect(resolveDevicePatient({ regNo: testRegNo.toLowerCase() })).toEqual({
      status: 'MATCHED', patientId: testPatientId, matchType: 'reg_no',
    });
    expect(resolveDevicePatient({ patientId: testPatientId })).toEqual({
      status: 'MATCHED', patientId: testPatientId, matchType: 'patient_id',
    });
    expect(resolveDevicePatient({ regNo: 'DOES-NOT-EXIST-999' }).status).toBe('UNMATCHED');

    linkDevicePatientId(testPatientId, 'LAB_ANALYZER_A', 'EXT-77');
    expect(resolveDevicePatient({ externalSystem: 'lab_analyzer_a', externalId: 'ext-77' })).toEqual({
      status: 'MATCHED', patientId: testPatientId, matchType: 'external_id',
    });
  });

  it('parses HL7 v2 ORU^R01 lab results with patient identity', () => {
    const hl7 = [
      'MSH|^~\\&|ANALYZER_A|CLINIC|MEDSCRIPT|CLINIC|202612240800||ORU^R01|MSG-1|P|2.5',
      `PID|1||${testRegNo}^^MRN||TEST^PATIENT||19800101|F`,
      'OBR|1||ORD-1|CBC^Complete Blood Count|||202612240800',
      'OBX|1|NM|718-7^Hemoglobin||12.5|g/dL|12.0-15.0|N|||F|||202612240800',
      'OBX|2|NM|777-3^Platelets||210|10^3/uL|150-400|N|||F|||202612240800',
    ].join('\r');
    const doc = parseHl7Oru(hl7);
    expect(doc.format).toBe('HL7_ORU');
    expect(doc.modality).toBe('LAB');
    expect(doc.identity.regNo).toBe(testRegNo);
    expect(doc.observations).toHaveLength(2);
    expect(doc.observations[0]).toMatchObject({ name: 'Hemoglobin', value: '12.5', unit: 'g/dL' });
  });

  it('parses ASTM E1394 framed instrument results', () => {
    const astm = [
      '\x021H|\\^&|||ANALYZER_B|||||P|1|202612240800',
      `P|1|${testRegNo}||TEST^PATIENT`,
      'O|1|ORD-2||^^^BMP',
      'R|1|^^^GLU|98|mg/dL|70-110|N',
      'L|1|N\x03',
    ].join('\r');
    const doc = parseAstm(astm);
    expect(doc.format).toBe('ASTM_E1394');
    expect(doc.identity.regNo).toBe(testRegNo);
    expect(doc.observations[0]).toMatchObject({ name: 'GLU', value: '98', unit: 'mg/dL' });
  });

  it('parses HL7 aECG XML and CSV waveforms', () => {
    const xml = `<AnnotatedECG>
      <recordTarget><patient><id root="ECG_MACHINE" extension="${testRegNo}"/><name><given>Test</given><family>Patient</family></name></patient></recordTarget>
      <component><sequenceSet><component><sequence>
        <code code="II" displayName="Lead II"/>
        <value sampleRate="250"><samples value="0.1"/><samples value="0.2"/><samples value="0.9"/><samples value="0.1"/></value>
      </sequence></component></sequenceSet></component>
    </AnnotatedECG>`;
    const doc = parseAecgXml(xml);
    expect(doc.format).toBe('HL7_AECG_XML');
    expect(doc.identity.regNo).toBe(testRegNo);
    expect(doc.waveforms?.[0]).toMatchObject({ lead: 'Lead II', sampleRateHz: 250 });
    expect(doc.waveforms?.[0].samples).toEqual([0.1, 0.2, 0.9, 0.1]);

    const csv = 'time,I,II\n0,0.1,0.2\n40,0.3,0.9\n80,0.1,0.2';
    const csvDoc = parseEcgCsv(csv);
    expect(csvDoc.waveforms?.map((w) => w.lead)).toEqual(['I', 'II']);
  });

  it('parses uncompressed DICOM Part 10 and rejects compressed transfer syntax', () => {
    const doc = parseDicom(new Uint8Array(makeDicomFile()));
    expect(doc.format).toBe('DICOM');
    expect(doc.identity.regNo).toBe(testRegNo);
    expect(doc.studyDescription).toBe('CHEST XRAY');
    expect(doc.transferSyntax).toBe('1.2.840.10008.1.2.1');

    expect(() => parseDicom(new Uint8Array(makeDicomFile('1.2.840.10008.1.2.4.50'))))
      .toThrow(/Unsupported DICOM transfer syntax/);
  });
});
