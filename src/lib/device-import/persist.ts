import crypto from 'crypto';
import { sqlite } from '@/db';
import { logAuditEvent } from '@/lib/audit';
import {
  parseDeviceDocument,
  resolveDevicePatient,
  linkDevicePatientId,
  type ImportFormat,
  type ParsedDeviceDocument,
} from '@/lib/device-import';
import { generateLabReportSeal } from '@/lib/military-crypto';
import { computeEcgSeal, computeXraySeal } from '@/lib/clinical/diagnostics-crypto';
import { sealPatientDocument } from '@/lib/document-crypto';
import { safeWireLabReportToSpine } from '@/lib/clinical/encounter-wiring';

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS device_imports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_format TEXT NOT NULL,
    source_system TEXT NOT NULL,
    source_id TEXT,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    modality TEXT,
    record_type TEXT NOT NULL,
    record_id INTEGER NOT NULL,
    payload_sha256 TEXT NOT NULL,
    summary TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_device_imports_patient ON device_imports(patient_id);
  CREATE INDEX IF NOT EXISTS idx_device_imports_source_id ON device_imports(source_id);
`);

export interface DeviceImportResult {
  success: boolean;
  patientId?: number;
  recordId?: number;
  recordType?: string;
  matchType?: string;
  summary?: string;
  error?: string;
}

function stamp(): string {
  return new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14) + crypto.randomBytes(2).toString('hex').toUpperCase();
}

function estimateHeartRate(samples: number[], sampleRateHz?: number): number {
  if (!sampleRateHz || sampleRateHz <= 0 || samples.length < sampleRateHz) return 72;
  const threshold = Math.max(...samples.slice(0, sampleRateHz * 4)) * 0.7;
  let lastPeak = -Math.floor(sampleRateHz * 0.3);
  const intervals: number[] = [];
  for (let i = 1; i < samples.length - 1; i++) {
    if (samples[i] > threshold && samples[i] >= samples[i - 1] && samples[i] > samples[i + 1] && i - lastPeak > sampleRateHz * 0.3) {
      if (lastPeak > 0) intervals.push(i - lastPeak);
      lastPeak = i;
    }
  }
  if (!intervals.length) return 72;
  const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const bpm = Math.round((60 * sampleRateHz) / mean);
  return bpm >= 30 && bpm <= 220 ? bpm : 72;
}

function storeParsedDocument(doc: ParsedDeviceDocument, patientId: number, payloadSha: string, actorName: string): {
  recordType: string;
  recordId: number;
} {
  const now = Date.now();

  if (doc.format === 'HL7_ORU' || doc.format === 'ASTM_E1394') {
    const reportNo = `IMP-LAB-${stamp()}`;
    const results = JSON.stringify(doc.observations);
    const testName = doc.summary.split(' — ')[0] || 'Imported Lab Panel';
    const digitalSealHash = generateLabReportSeal({
      id: 0,
      reportNo,
      testName,
      results,
      status: 'COMPLETED',
      technicianName: `${doc.sourceSystem} (import)`,
      reportedAt: now,
    });
    const res = sqlite
      .prepare(`
        INSERT INTO lab_reports (report_no, patient_id, test_name, category, sample_type, reported_at, status, technician_name, results, notes, digital_seal_hash, created_at)
        VALUES (?, ?, ?, 'Imported', 'AUTO', ?, 'COMPLETED', ?, ?, ?, ?, ?)
      `)
      .run(reportNo, patientId, testName, now, `${doc.sourceSystem} (import)`, results,
        `Machine import (${doc.format}), payload SHA-256 ${payloadSha}. Clinician review required.`, digitalSealHash, now);
    const recordId = Number(res.lastInsertRowid);
    safeWireLabReportToSpine({
      reportId: recordId,
      patientId,
      testName,
      results: doc.observations.map((o) => ({
        parameter: o.name || o.code,
        value: o.value || '',
        unit: o.unit || '',
        referenceRange: o.referenceRange || '',
        flag: 'NORMAL',
      })),
      source: doc.sourceSystem,
    });
    return { recordType: 'lab_report', recordId };
  }

  if (doc.modality === 'ECG' && doc.waveforms?.length) {
    const recordNo = `IMP-ECG-${stamp()}`;
    const lead = doc.waveforms.find((w) => /II/i.test(w.lead)) || doc.waveforms[0];
    const heartRate = estimateHeartRate(lead.samples, lead.sampleRateHz);
    const interpretation = `Imported ${doc.format} waveform (${doc.waveforms.length} lead(s)) — pending clinician review`;
    const digitalSeal = computeEcgSeal({
      recordNo, patientId, testDate: now, heartRate, rhythm: 'Imported — Pending Review',
      interpretation, urgentFinding: false, reportingDoctor: actorName,
    });
    const res = sqlite
      .prepare(`
        INSERT INTO ecg_records (record_no, patient_id, test_date, clinical_indication, heart_rate, rhythm, interpretation, status, technician_name, reporting_doctor, digital_seal, created_at)
        VALUES (?, ?, ?, 'Device import', ?, 'Imported — Pending Review', ?, 'PRELIMINARY', ?, ?, ?, ?)
      `)
      .run(recordNo, patientId, now, heartRate, interpretation, `${doc.sourceSystem} (import)`, actorName, digitalSeal, now);
    const recordId = Number(res.lastInsertRowid);

    // Store sealed waveform payload for lossless retrieval and re-analysis
    const waveformJson = JSON.stringify({ format: doc.format, sourceSystem: doc.sourceSystem, waveforms: doc.waveforms });
    sqlite
      .prepare(`
        INSERT INTO patient_documents (patient_id, title, document_type, file_data, file_name, mime_type, notes, uploaded_by, uploaded_at)
        VALUES (?, ?, 'ECG_WAVEFORM', ?, ?, 'application/json', ?, ?, ?)
      `)
      .run(patientId, `Imported ECG Waveform (${recordNo})`, sealPatientDocument(Buffer.from(waveformJson).toString('base64')),
        `${recordNo}.json`, doc.summary, `${doc.sourceSystem} (import)`, now);
    return { recordType: 'ecg_record', recordId };
  }

  if (doc.format === 'DICOM' && doc.rawBytes) {
    const base64 = Buffer.from(doc.rawBytes).toString('base64');
    const sealed = sealPatientDocument(base64);
    let recordType = 'patient_document';
    let recordId = Number(
      sqlite.prepare(`
        INSERT INTO patient_documents (patient_id, title, document_type, file_data, file_name, mime_type, notes, uploaded_by, uploaded_at)
        VALUES (?, ?, 'IMAGING_DICOM', ?, ?, 'application/dicom', ?, ?, ?)
      `).run(
        patientId,
        `Imported DICOM: ${doc.studyDescription || doc.sourceSystem}`,
        sealed,
        `${doc.studyUid || stamp()}.dcm`,
        `${doc.summary}; payload SHA-256 ${payloadSha}`,
        `${doc.sourceSystem} (import)`,
        now
      ).lastInsertRowid
    );

    // Also register a preliminary X-Ray record for conventional radiography modalities
    if (doc.modality === 'XRAY') {
      const studyNo = `IMP-XRAY-${stamp()}`;
      const findings = `Imported DICOM radiograph (${doc.summary}) — pending radiologist review`;
      const digitalSeal = computeXraySeal({
        studyNo, patientId, studyDate: now, anatomicalRegion: 'Imported DICOM',
        viewPosition: 'UNKNOWN', findings, impression: findings, urgentFinding: false, reportingDoctor: actorName,
      });
      recordId = Number(
        sqlite.prepare(`
          INSERT INTO xray_records (study_no, patient_id, study_date, anatomical_region, view_position, clinical_indication, findings, impression, status, radiographer_name, reporting_doctor, digital_seal, created_at)
          VALUES (?, ?, ?, 'Imported DICOM', 'UNKNOWN', 'Device import', ?, ?, 'PRELIMINARY', ?, ?, ?, ?)
        `).run(studyNo, patientId, now, findings, findings, `${doc.sourceSystem} (import)`, actorName, digitalSeal, now).lastInsertRowid
      );
      recordType = 'xray_record';
    }
    return { recordType, recordId };
  }

  throw new Error(`No storage handler for ${doc.format} (${doc.modality || 'unknown modality'})`);
}

export async function persistDeviceDocument(
  format: ImportFormat,
  payload: string,
  actorName = 'Medical Staff',
  actorRole = 'SYSTEM'
): Promise<DeviceImportResult> {
  const payloadSha = crypto.createHash('sha256').update(payload).digest('hex');
  let doc: ParsedDeviceDocument;
  try {
    doc = parseDeviceDocument(format, payload);
  } catch (err) {
    await logAuditEvent({ action: 'AUTH_LOGIN_FAILURE', actorRole: 'SYSTEM',
      details: `Device import parse failed (${format}): ${(err as Error).message}`, status: 'FAILURE' });
    return { success: false, error: (err as Error).message };
  }

  const match = resolveDevicePatient(doc.identity);
  if (match.status !== 'MATCHED') {
    await logAuditEvent({ action: 'AUTH_LOGIN_FAILURE', actorRole: 'SYSTEM',
      details: `Device import rejected (${format}): ${match.reason}`, status: 'FAILURE' });
    return { success: false, error: match.reason };
  }

  // Idempotency: a retried MLLP/ASTM/DICOM delivery must never create duplicate records.
  const prior = sqlite
    .prepare('SELECT patient_id, record_type, record_id, summary FROM device_imports WHERE source_format = ? AND payload_sha256 = ? LIMIT 1')
    .get(doc.format, payloadSha) as
    | { patient_id: number; record_type: string; record_id: number; summary: string }
    | undefined;
  if (prior) {
    return {
      success: true,
      patientId: prior.patient_id,
      recordId: prior.record_id,
      recordType: prior.record_type,
      matchType: 'external_id',
      summary: `Duplicate delivery ignored (${prior.summary})`,
    };
  }

  linkDevicePatientId(match.patientId, doc.sourceSystem, doc.identity.externalId || doc.sourceId || '');
  try {
    const stored = storeParsedDocument(doc, match.patientId, payloadSha, actorName);
    sqlite
      .prepare(`
        INSERT INTO device_imports (source_format, source_system, source_id, patient_id, modality, record_type, record_id, payload_sha256, summary, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(doc.format, doc.sourceSystem, doc.sourceId || null, match.patientId, doc.modality || null,
        stored.recordType, stored.recordId, payloadSha, doc.summary, Date.now());

    await logAuditEvent({ action: 'DEVICE_DOCUMENT_IMPORTED', actorRole,
      details: `Device import ${doc.format} from ${doc.sourceSystem}: ${doc.summary} -> patient #${match.patientId} via ${match.matchType}`,
      status: 'SUCCESS' });

    return { success: true, patientId: match.patientId, recordId: stored.recordId,
      recordType: stored.recordType, matchType: match.matchType, summary: doc.summary };
  } catch (err) {
    await logAuditEvent({ action: 'AUTH_LOGIN_FAILURE', actorRole: 'SYSTEM',
      details: `Device import storage failed (${format}): ${(err as Error).message}`, status: 'FAILURE' });
    return { success: false, error: (err as Error).message };
  }
}
