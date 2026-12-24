export * from './types';
export * from './patient-identity';
export { parseHl7Oru } from './hl7-oru';
export { parseAstm } from './astm';
export { parseAecgXml, parseEcgCsv } from './aecg';
export { parseDicom } from './dicom';

import type { ParsedDeviceDocument } from './types';
import { parseHl7Oru } from './hl7-oru';
import { parseAstm } from './astm';
import { parseAecgXml, parseEcgCsv } from './aecg';
import { parseDicom } from './dicom';

export type ImportFormat = 'HL7_ORU' | 'ASTM_E1394' | 'HL7_AECG_XML' | 'ECG_CSV' | 'DICOM';

export function parseDeviceDocument(format: ImportFormat, payload: string): ParsedDeviceDocument {
  switch (format) {
    case 'HL7_ORU': return parseHl7Oru(payload);
    case 'ASTM_E1394': return parseAstm(payload);
    case 'HL7_AECG_XML': return parseAecgXml(payload);
    case 'ECG_CSV': return parseEcgCsv(payload);
    case 'DICOM': {
      const buf = Buffer.from(payload, 'base64');
      return parseDicom(new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength));
    }
    default: throw new Error(`Unsupported import format: ${format}`);
  }
}
