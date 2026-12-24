/** HL7 aECG XML and standard CSV ECG waveform importers. */
import { XMLParser } from 'fast-xml-parser';
import type { ParsedDeviceDocument } from './types';

type XmlNode = Record<string, unknown>;

function asArray<T>(v: T | T[] | undefined): T[] {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

function asNode(v: unknown): XmlNode {
  return v && typeof v === 'object' ? (v as XmlNode) : {};
}

export function parseAecgXml(xml: string): ParsedDeviceDocument {
  const trimmed = xml.trim();
  if (!trimmed) throw new Error('Empty aECG XML');
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', parseTagValue: false, trimValues: true });
  const doc = parser.parse(trimmed) as Record<string, unknown>;
  const root = asNode(doc.AnnotatedECG || doc.annotatedECG || doc);

  const patientNode = asNode(asNode(root.recordTarget).patient || asNode(root.subject).patient);
  const idNodes = asArray(patientNode.id);
  const firstId = asNode(idNodes[0]);
  const extId = firstId['@_extension'] ? String(firstId['@_extension']) : undefined;
  const identity = {
    patientId: extId,
    regNo: extId,
    externalSystem: firstId['@_root'] ? String(firstId['@_root']) : 'AECG_DEVICE',
    externalId: extId,
  };
  const nameNode = asNode(patientNode.name);
  const patientName = nameNode.family && nameNode.given
    ? `${String(nameNode.given)} ${String(nameNode.family)}`.trim()
    : typeof patientNode.name === 'string' ? patientNode.name : undefined;

  const sequenceSets = asArray(asNode(root.component).sequenceSet as unknown);
  const waveforms: Array<{ lead: string; samples: number[]; sampleRateHz?: number }> = [];
  for (const set of sequenceSets) {
    for (const comp of asArray(asNode(set).component as unknown)) {
      const compNode = asNode(comp);
      const seqNode = asNode(compNode.sequence);
      if (!compNode.sequence) continue;
      const codeNode = asNode(seqNode.code);
      const valueNode = asNode(seqNode.value);
      const lead = String(codeNode['@_displayName'] || codeNode['@_code'] || 'LEAD');
      const samples = asArray(valueNode.samples as unknown)
        .map((s) => Number(s && typeof s === 'object' ? (s as XmlNode)['@_value'] : s))
        .filter((n) => Number.isFinite(n));
      if (!samples.length) {
        const single = Number(asNode(valueNode.numericalValue)['@_value']);
        if (Number.isFinite(single)) samples.push(single);
      }
      if (samples.length) {
        const rate = Number(valueNode['@_sampleRate'] || seqNode['@_sampleRate']);
        waveforms.push({ lead, samples, sampleRateHz: Number.isFinite(rate) && rate > 0 ? rate : undefined });
      }
    }
  }
  if (!waveforms.length) throw new Error('aECG XML contains no waveform samples');

  return {
    format: 'HL7_AECG_XML',
    sourceSystem: identity.externalSystem || 'AECG_DEVICE',
    identity,
    modality: 'ECG',
    observations: [],
    waveforms,
    patientName,
    summary: `aECG — ${waveforms.length} lead(s), ${waveforms.reduce((n, w) => n + w.samples.length, 0)} samples`,
  };
}

/** CSV ECG format: header `time,I,II,V1,...` or `lead,time,value` rows. */
export function parseEcgCsv(csv: string): ParsedDeviceDocument {
  const lines = csv.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) throw new Error('ECG CSV needs a header and at least one sample row');
  const header = lines[0].split(',').map((s) => s.trim());
  const leadMap = new Map<string, number[]>();

  if (header[0].toLowerCase() === 'lead' && header.some((h) => h.toLowerCase() === 'value')) {
    const leadIdx = header.findIndex((h) => h.toLowerCase() === 'lead');
    const valIdx = header.findIndex((h) => h.toLowerCase() === 'value');
    for (const line of lines.slice(1)) {
      const f = line.split(',');
      const lead = (f[leadIdx] || '').trim();
      const val = Number(f[valIdx]);
      if (!lead || !Number.isFinite(val)) continue;
      if (!leadMap.has(lead)) leadMap.set(lead, []);
      leadMap.get(lead)!.push(val);
    }
  } else {
    const leadHeaders = header.slice(1);
    for (const h of leadHeaders) leadMap.set(h, []);
    for (const line of lines.slice(1)) {
      const f = line.split(',');
      leadHeaders.forEach((h, idx) => {
        const val = Number(f[idx + 1]);
        if (Number.isFinite(val)) leadMap.get(h)!.push(val);
      });
    }
  }

  const waveforms = [...leadMap.entries()]
    .filter(([, samples]) => samples.length > 0)
    .map(([lead, samples]) => ({ lead, samples }));
  if (!waveforms.length) throw new Error('ECG CSV contains no numeric waveform samples');

  return {
    format: 'ECG_CSV',
    sourceSystem: 'ECG_CSV_IMPORT',
    identity: {},
    modality: 'ECG',
    observations: [],
    waveforms,
    summary: `ECG CSV — ${waveforms.length} lead(s), ${waveforms.reduce((n, w) => n + w.samples.length, 0)} samples`,
  };
}
