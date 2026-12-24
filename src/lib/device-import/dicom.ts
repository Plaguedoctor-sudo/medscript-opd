/** DICOM Part 10 metadata/imaging importer using dicom-parser (MIT). */
import dicomParser from 'dicom-parser';
import type { ParsedDeviceDocument } from './types';

const MAX_DICOM_BYTES = 25 * 1024 * 1024;
const SUPPORTED_TRANSFER_SYNTAXES = new Set([
  '1.2.840.10008.1.2',      // Implicit VR Little Endian
  '1.2.840.10008.1.2.1',    // Explicit VR Little Endian
  '1.2.840.10008.1.2.2',    // Explicit VR Big Endian
]);

export function parseDicom(bytes: Uint8Array): ParsedDeviceDocument {
  if (!bytes || bytes.length < 132) throw new Error('DICOM file is too small or empty');
  if (bytes.length > MAX_DICOM_BYTES) throw new Error('DICOM file exceeds 25 MB import limit');

  const dataSet = dicomParser.parseDicom(bytes);
  const read = (tag: string) => {
    try {
      return dataSet.string(tag)?.trim() || undefined;
    } catch {
      return undefined;
    }
  };

  const transferSyntax = read('x00020010') || '1.2.840.10008.1.2';
  if (!SUPPORTED_TRANSFER_SYNTAXES.has(transferSyntax)) {
    throw new Error(
      `Unsupported DICOM transfer syntax '${transferSyntax}'. Compressed pixel data codecs are not included in v1; ` +
      'export the study in uncompressed Explicit/Implicit VR Little Endian from the modality.'
    );
  }

  const patientId = read('x00100020');
  const patientName = read('x00100010')?.replace(/\^/g, ' ').trim();
  const modality = read('x00080060');
  const studyUid = read('x0020000d');
  const studyDescription = read('x00081030') || read('x0008103e');
  const rows = read('x00280010');
  const columns = read('x00280011');
  const bitsAllocated = read('x00280100');

  return {
    format: 'DICOM',
    sourceSystem: read('x00080070') || 'DICOM_MODALITY',
    sourceId: studyUid,
    identity: {
      patientId,
      regNo: patientId,
      externalSystem: read('x00080070') || 'DICOM_MODALITY',
      externalId: patientId,
      abhaId: undefined,
    },
    modality: /^(CT|MR|US|CR|DX|MG|OT|XA|RF|PT|NM)$/.test(modality || '') ? 'IMAGING' : 'XRAY',
    observations: [],
    patientName,
    studyUid,
    studyDescription,
    transferSyntax,
    rawBytes: bytes,
    summary: `${modality || 'DICOM'} ${studyDescription || ''} ${rows && columns ? `(${rows}x${columns}, ${bitsAllocated || '?'} bit)` : ''}`.trim(),
  };
}
