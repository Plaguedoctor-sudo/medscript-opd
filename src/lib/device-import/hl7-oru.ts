/** HL7 v2.x ORU^R01 laboratory / diagnostic result parser. */
import type { ParsedDeviceDocument, DeviceObservation } from './types';

function segmentFields(line: string, sep: string): string[] {
  return line.split(sep);
}

function component(field: string | undefined, index = 0): string {
  return (field || '').split('^')[index]?.trim() || '';
}

export function parseHl7Oru(text: string): ParsedDeviceDocument {
  const trimmed = text.trim();
  if (!trimmed) throw new Error('Empty HL7 message');
  const lines = trimmed.split(/\r\n|\r|\n/).filter(Boolean);
  const msh = lines.find((l) => l.startsWith('MSH'));
  if (!msh) throw new Error('HL7 message missing MSH segment');
  const sep = msh[3] || '|';
  const mshFields = segmentFields(msh, sep);
  const sourceSystem = component(mshFields[2] || mshFields[3], 0) || 'HL7_DEVICE';
  const messageId = mshFields[9]?.trim() || undefined;

  const pidLine = lines.find((l) => l.startsWith('PID'));
  const pid = pidLine ? segmentFields(pidLine, sep) : [];
  const identity = {
    patientId: component(pid[2], 0) || undefined,
    regNo: component(pid[3], 0) || undefined,
    externalSystem: sourceSystem,
    externalId: component(pid[3], 0) || component(pid[2], 0) || undefined,
    abhaId: pid[19]?.trim() || undefined,
  };
  const patientName = component(pid[5], 0) || undefined;

  const obr = lines.find((l) => l.startsWith('OBR'));
  const order = obr ? segmentFields(obr, sep) : [];
  const orderName = component(order[4], 0) || component(order[4], 1) || 'HL7 Diagnostic Report';

  const observations: DeviceObservation[] = [];
  for (const line of lines) {
    if (!line.startsWith('OBX')) continue;
    const f = segmentFields(line, sep);
    const value = (f[5] || '').trim();
    if (!value) continue;
    observations.push({
      code: component(f[3], 0),
      name: component(f[3], 1) || component(f[3], 0) || 'Observation',
      value,
      unit: component(f[6], 0) || undefined,
      referenceRange: f[7]?.trim() || undefined,
      flag: f[8]?.trim() || undefined,
      timestamp: f[14]?.trim() || undefined,
    });
  }
  if (!observations.length) throw new Error('HL7 ORU message contains no OBX observations');

  const modality: ParsedDeviceDocument['modality'] = /ECG/i.test(orderName)
    ? 'ECG'
    : /XRAY|RADIOLOG|CT|MRI/i.test(orderName)
      ? 'IMAGING'
      : 'LAB';

  return {
    format: 'HL7_ORU',
    sourceSystem,
    sourceId: messageId,
    identity,
    modality,
    observations,
    patientName,
    summary: `${orderName} — ${observations.length} observation(s)`,
  };
}
