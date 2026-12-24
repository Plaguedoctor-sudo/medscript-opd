#!/usr/bin/env tsx
/**
 * Orthanc -> MedScript OPD DICOM ingest bridge.
 * Polls a local Orthanc DICOM C-STORE SCP for newly stored instances and forwards
 * their DICOM bytes to /api/device-import for patient identity resolution and
 * sealed storage. Never logs PHI.
 */
import fs from 'fs';

const orthancUrl = (process.env.ORTHANC_URL || 'http://127.0.0.1:8042').replace(/\/+$/, '');
const appUrl = (process.env.MEDSCRIPT_APP_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const token = process.env.MEDSCRIPT_DEVICE_IMPORT_TOKEN || '';
const stateFile = process.env.ORTHANC_STATE_FILE || '';
const intervalMs = Number(process.env.ORTHANC_POLL_MS || 10000);

if (token.length < 16) {
  console.error('FATAL: MEDSCRIPT_DEVICE_IMPORT_TOKEN (>=16 chars) is required.');
  process.exit(1);
}

let processed = new Set<string>();
if (stateFile && fs.existsSync(stateFile)) {
  try {
    processed = new Set(JSON.parse(fs.readFileSync(stateFile, 'utf8')) as string[]);
  } catch {
    console.warn('Could not read Orthanc ingest state; starting fresh.');
  }
}
function saveState() {
  if (stateFile) fs.writeFileSync(stateFile, JSON.stringify([...processed]), { mode: 0o600 });
}

async function pollOnce() {
  try {
    const listRes = await fetch(`${orthancUrl}/instances`, { signal: AbortSignal.timeout(8000) });
    if (!listRes.ok) throw new Error(`Orthanc HTTP ${listRes.status}`);
    const ids = (await listRes.json()) as string[];
    for (const id of ids) {
      if (processed.has(id)) continue;
      try {
        const fileRes = await fetch(`${orthancUrl}/instances/${encodeURIComponent(id)}/file`, { signal: AbortSignal.timeout(15000) });
        if (!fileRes.ok) throw new Error(`file HTTP ${fileRes.status}`);
        const base64 = Buffer.from(await fileRes.arrayBuffer()).toString('base64');
        const res = await fetch(`${appUrl}/api/device-import`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-medscript-device-token': token },
          body: JSON.stringify({ format: 'DICOM', payload: base64 }),
          signal: AbortSignal.timeout(20000),
        });
        const data = (await res.json().catch(() => ({}))) as { success?: boolean; patientId?: number; error?: string };
        if (res.ok && data.success) {
          processed.add(id);
          saveState();
          console.log(`[orthanc-ingest ${new Date().toISOString()}] stored instance ${id} -> patient #${data.patientId}`);
        } else {
          console.warn(`[orthanc-ingest] instance ${id} deferred: ${data.error || `HTTP ${res.status}`}`);
        }
      } catch (err) {
        console.warn(`[orthanc-ingest] instance ${id} deferred: ${(err as Error).message}`);
      }
    }
  } catch (err) {
    console.warn(`[orthanc-ingest] poll failed: ${(err as Error).message}`);
  }
}

console.log(`[orthanc-ingest] polling ${orthancUrl} -> ${appUrl}/api/device-import every ${intervalMs}ms`);
pollOnce();
setInterval(() => { void pollOnce(); }, intervalMs);
