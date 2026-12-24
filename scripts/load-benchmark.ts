#!/usr/bin/env tsx
/**
 * M14: Isolated synthetic SQLite load / durability benchmark.
 * NEVER touches the live clinic database. Uses WAL + synchronous=FULL and the
 * real core schema, with synthetic non-PHI records only.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import Database from 'better-sqlite3';
import { ensureCoreTables } from '../src/db/bootstrap-schema';
import { runClinicalTransaction } from '../src/lib/db/clinical-transaction';

const runs = Math.max(10, Number(process.env.BENCH_RUNS || 300));
const readWorkers = Math.max(1, Math.min(16, Number(process.env.BENCH_READ_WORKERS || 4)));
const readsPerWorker = Math.max(10, Number(process.env.BENCH_READS || 200));
const dbPath = path.join(os.tmpdir(), `medscript-load-bench-${process.pid}.db`);
for (const s of ['', '-wal', '-shm']) { try { fs.unlinkSync(dbPath + s); } catch {} }

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('busy_timeout = 10000');
db.pragma('synchronous = FULL');
db.pragma('secure_delete = ON');
ensureCoreTables(db);

function percentile(sorted: number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
}

async function main() {
try {
  // Seed synthetic patients
  const seed = runClinicalTransaction((d) => {
    const stmt = d.prepare('INSERT INTO patients (reg_no, name, age, gender, created_at) VALUES (?, ?, 30, ?, ?)');
    for (let i = 0; i < Math.max(20, Math.floor(runs / 5)); i++) {
      stmt.run(`BENCH-${i}`, 'Synthetic Patient', i % 2 ? 'Male' : 'Female', Date.now());
    }
    return (d.prepare('SELECT COUNT(*) AS c FROM patients').get() as { c: number }).c;
  }, db);

  // Atomic multi-table clinical writes under BEGIN IMMEDIATE + synchronous=FULL
  const latencies: number[] = [];
  for (let i = 0; i < runs; i++) {
    const patientId = (i % seed) + 1;
    const t0 = performance.now();
    runClinicalTransaction((d) => {
      const now = Date.now();
      const uuid = `bench-${process.pid}-${i}`;
      const encId = Number(d.prepare(`
        INSERT INTO encounters (uuid, patient_id, encounter_type, encounter_date, status, created_at)
        VALUES (?, ?, 'OPD', ?, 'COMPLETED', ?)
      `).run(uuid, patientId, now, now).lastInsertRowid);
      d.prepare(`
        INSERT INTO observations (encounter_id, patient_id, category, code, value_number, recorded_at, source, created_at)
        VALUES (?, ?, 'LAB', 'BENCH-1', ?, ?, 'benchmark', ?)
      `).run(encId, patientId, 10 + (i % 10), now, now);
    }, db);
    latencies.push(performance.now() - t0);
  }
  latencies.sort((a, b) => a - b);

  // Interleaved concurrent-style readers
  const readTimings: number[] = [];
  const reader = db.prepare('SELECT COUNT(*) AS c FROM observations WHERE patient_id = ?');
  const jobs = Array.from({ length: readWorkers }, async (_, w) => {
    for (let i = 0; i < readsPerWorker; i++) {
      const t0 = performance.now();
      reader.get((i + w) % seed + 1);
      readTimings.push(performance.now() - t0);
      await Promise.resolve();
    }
  });
  await Promise.all(jobs);
  readTimings.sort((a, b) => a - b);

  const walBytes = fs.existsSync(dbPath + '-wal') ? fs.statSync(dbPath + '-wal').size : 0;
  const result = {
    profile: 'WAL + synchronous=FULL + secure_delete=ON (isolated synthetic DB)',
    patients: seed,
    clinicalTransactions: runs,
    writeP50Ms: Number(percentile(latencies, 0.5).toFixed(2)),
    writeP95Ms: Number(percentile(latencies, 0.95).toFixed(2)),
    writesPerSecond: Number((runs / (latencies.reduce((a, b) => a + b, 0) / 1000)).toFixed(1)),
    readP95Ms: Number(percentile(readTimings, 0.95).toFixed(3)),
    walBytes,
    integrity: (db.pragma('quick_check') as Array<{ quick_check: string }>)[0]?.quick_check,
  };
  console.log(JSON.stringify(result, null, 2));
  if (result.integrity !== 'ok') process.exitCode = 1;
} finally {
  db.close();
  for (const s of ['', '-wal', '-shm']) { try { fs.unlinkSync(dbPath + s); } catch {} }
}
}
void main();
