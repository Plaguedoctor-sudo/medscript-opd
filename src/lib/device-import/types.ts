import type { DevicePatientIdentity } from './patient-identity';

export interface DeviceObservation {
  code: string;
  name: string;
  value: string;
  unit?: string;
  referenceRange?: string;
  flag?: string;
  timestamp?: string;
}

export interface ParsedDeviceDocument {
  format: 'HL7_ORU' | 'ASTM_E1394' | 'HL7_AECG_XML' | 'ECG_CSV' | 'DICOM';
  sourceSystem: string;
  sourceId?: string;
  identity: DevicePatientIdentity;
  modality?: 'ECG' | 'XRAY' | 'LAB' | 'IMAGING';
  observations: DeviceObservation[];
  waveforms?: Array<{ lead: string; samples: number[]; sampleRateHz?: number }>;
  patientName?: string;
  studyUid?: string;
  studyDescription?: string;
  transferSyntax?: string;
  rawBytes?: Uint8Array;
  summary: string;
}
