/** ASTM E1381/E1394 laboratory instrument record parser. */
import type { ParsedDeviceDocument, DeviceObservation } from './types';

export function parseAstm(text: string): ParsedDeviceDocument {
  const trimmed = text.trim();
  if (!trimmed) throw new Error('Empty ASTM payload');
  // Strip frame control characters (STX, ETX, EOT, ENQ, ACK, CR) and line sequence numbers.
  const lines = trimmed
    .replace(/[\x02\x03\x04\x05\x06\r]/g, '\n')
    .split(/\r\n|\r|\n/)
    .map((l) => l.replace(/^\d+/, '').trim())
    .filter(Boolean);

  const header = lines.find((l) => l.startsWith('H|'));
  const headerFields = header ? header.split('|') : [];
  const sourceSystem = headerFields[4]?.split('^')[0]?.trim() || 'ASTM_DEVICE';
  const sourceId = headerFields[12]?.trim() || headerFields[5]?.trim() || undefined;

  const patient = lines.find((l) => l.startsWith('P|'));
  const p = patient ? patient.split('|') : [];
  const identity = {
    patientId: p[2]?.split('^')[0]?.trim() || undefined,
    regNo: p[2]?.split('^')[0]?.trim() || undefined,
    externalSystem: sourceSystem,
    externalId: p[2]?.split('^')[0]?.trim() || undefined,
  };
  const patientName = p[5] ? p[5].replace(/\^/g, ' ').trim() : undefined;

  const order = lines.find((l) => l.startsWith('O|'));
  const o = order ? order.split('|') : [];
  const orderName = o[4]?.split('^')[1] || o[4]?.split('^')[0] || 'ASTM Lab Panel';

  const observations: DeviceObservation[] = [];
  for (const line of lines) {
    if (!line.startsWith('R|')) continue;
    const f = line.split('|');
    const parts = (f[2] || '').split('^').map((x) => x.trim()).filter(Boolean);
    const code = parts[parts.length - 1] || '';
    const name = code || 'Result';
    const value = (f[3] || '').trim();
    if (!value) continue;
    observations.push({
      code,
      name,
      value,
      unit: f[4]?.trim() || undefined,
      referenceRange: f[5]?.trim() || undefined,
      flag: f[6]?.trim() || undefined,
      timestamp: f[12]?.trim() || undefined,
    });
  }
  if (!observations.length) throw new Error('ASTM payload contains no R (result) records');

  return {
    format: 'ASTM_E1394',
    sourceSystem,
    sourceId,
    identity,
    modality: 'LAB',
    observations,
    patientName,
    summary: `${orderName} — ${observations.length} result(s)`,
  };
}
