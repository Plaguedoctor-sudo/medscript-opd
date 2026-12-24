/**
 * M6: Standards terminology scaffolding (OpenMRS CIEL / FHIR CodeSystem shape).
 *
 * This module manages structure and mappings only. It does NOT ship clinical
 * code mappings — a licensed clinician must review and approve every mapping
 * via `approvedBy` before it is used for clinical decisions or FHIR coding.
 */
import { sqlite } from '@/db';
import { logAuditEvent } from '@/lib/audit';

export interface ConceptEntry {
  system: string;
  code: string;
  display: string;
}

export interface ConceptMapping {
  localType: string;
  localKey: string;
  system: string;
  code: string;
  display?: string;
  approvedBy?: string;
}

export interface TerminologyCoding {
  system: string;
  code: string;
  display: string;
}

function clean(v: unknown): string {
  return String(v ?? '').trim();
}

export function registerDictionary(input: { name: string; version?: string; system: string; source?: string }): number {
  const name = clean(input.name);
  const system = clean(input.system);
  if (!name || !system) throw new Error('Dictionary name and system are required');
  sqlite.prepare(`
    INSERT INTO concept_dictionaries (name, version, system, source, created_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(name) DO UPDATE SET version = excluded.version, system = excluded.system, source = excluded.source
  `).run(name, clean(input.version), system, clean(input.source), Date.now());
  return (sqlite.prepare('SELECT id FROM concept_dictionaries WHERE name = ?').get(name) as { id: number }).id;
}

export function importConcepts(dictionaryId: number, entries: ConceptEntry[]): number {
  if (!Number.isSafeInteger(dictionaryId) || dictionaryId <= 0) throw new Error('Invalid dictionary ID');
  const insert = sqlite.prepare(`
    INSERT INTO concepts (dictionary_id, system, code, display, is_active, created_at)
    VALUES (?, ?, ?, ?, 1, ?)
    ON CONFLICT(system, code) DO UPDATE SET display = excluded.display, dictionary_id = excluded.dictionary_id, is_active = 1
  `);
  let count = 0;
  const tx = sqlite.transaction((rows: ConceptEntry[]) => {
    for (const entry of rows) {
      const system = clean(entry.system);
      const code = clean(entry.code);
      const display = clean(entry.display);
      if (!system || !code || !display) continue;
      insert.run(dictionaryId, system, code, display, Date.now());
      count++;
    }
  });
  tx(entries);
  return count;
}

/** Generic `system,code,display` CSV (header optional, no PHI). */
export function parseConceptCsv(csv: string, defaultSystem?: string): ConceptEntry[] {
  const lines = csv.trim().split(/\r?\n/).filter(Boolean);
  const out: ConceptEntry[] = [];
  for (const line of lines) {
    const f = line.split(',').map((s) => s.trim());
    if (f.length < 3) continue;
    if (f[0].toLowerCase() === 'system' && f[1].toLowerCase() === 'code') continue;
    const system = f[0] || clean(defaultSystem);
    if (!system || !f[1] || !f[2]) continue;
    out.push({ system, code: f[1], display: f[2] });
  }
  return out;
}

export function resolveConcept(system: string, code: string): ConceptEntry | null {
  const row = sqlite
    .prepare('SELECT system, code, display FROM concepts WHERE system = ? AND code = ? AND is_active = 1')
    .get(clean(system), clean(code)) as ConceptEntry | undefined;
  return row || null;
}

export function listConcepts(system: string, limit = 50): ConceptEntry[] {
  return sqlite
    .prepare('SELECT system, code, display FROM concepts WHERE system = ? AND is_active = 1 ORDER BY display LIMIT ?')
    .all(clean(system), Math.max(1, Math.min(200, Math.floor(limit)))) as ConceptEntry[];
}

export function getCodingsForLocalTerm(localType: string, localKey: string): TerminologyCoding[] {
  return sqlite
    .prepare(`
      SELECT m.system, m.code, COALESCE(m.display, c.display, '') AS display
      FROM concept_mappings m
      LEFT JOIN concepts c ON c.system = m.system AND c.code = m.code AND c.is_active = 1
      WHERE m.local_type = ? AND m.local_key = ? AND (m.approved_by IS NOT NULL AND TRIM(m.approved_by) != '')
      ORDER BY m.system, m.code
    `)
    .all(clean(localType), clean(localKey)) as TerminologyCoding[];
}

export async function approveConceptMapping(mapping: ConceptMapping): Promise<void> {
  const approvedBy = clean(mapping.approvedBy);
  if (!approvedBy) throw new Error('Clinician approval (approvedBy) is required for concept mappings');
  sqlite.prepare(`
    INSERT INTO concept_mappings (local_type, local_key, system, code, display, approved_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(local_type, local_key, system) DO UPDATE SET
      code = excluded.code, display = excluded.display, approved_by = excluded.approved_by
  `).run(clean(mapping.localType), clean(mapping.localKey), clean(mapping.system),
    clean(mapping.code), clean(mapping.display), approvedBy, Date.now());
  await logAuditEvent({
    action: 'SECURITY_SETTINGS_UPDATED',
    actorRole: 'SYSTEM',
    details: `Approved terminology mapping ${mapping.localType}:${mapping.localKey} -> ${mapping.system}|${mapping.code} by ${approvedBy}`,
    status: 'SUCCESS',
  });
}

export function getCodeSystemResource(system: string): {
  resourceType: 'CodeSystem';
  status: 'active';
  url: string;
  version?: string;
  name?: string;
  content: 'fragment';
  concept: Array<{ code: string; display: string }>;
} | null {
  const entries = listConcepts(system, 200);
  if (!entries.length) return null;
  const dict = sqlite.prepare('SELECT name, version FROM concept_dictionaries WHERE system = ? LIMIT 1').get(system) as
    | { name: string; version: string } | undefined;
  return {
    resourceType: 'CodeSystem',
    status: 'active',
    url: system,
    version: dict?.version || undefined,
    name: dict?.name || undefined,
    content: 'fragment',
    concept: entries.map((e) => ({ code: e.code, display: e.display })),
  };
}
