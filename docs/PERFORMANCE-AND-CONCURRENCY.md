# M14 — Concurrency, Transactions & Durability

## Safety settings
- `journal_mode = WAL`, `busy_timeout = 10000`, `foreign_keys = ON`, `secure_delete = ON`, `temp_store = MEMORY`
- **`synchronous = FULL`** on the primary clinical DB — every committed prescription/audit transaction is synced to disk before acknowledgement.
- `runClinicalTransaction(fn)` (`src/lib/db/clinical-transaction.ts`) wraps multi-table clinical writes in **`BEGIN IMMEDIATE`** so concurrent desks cannot deadlock on deferred read-to-write upgrades, and guarantees all-or-nothing rollback.
- `withBusyRetry()` (`src/lib/db-concurrency.ts`) retries transient `SQLITE_BUSY` with backoff.

## Isolated benchmark
```bash
BENCH_RUNS=300 BENCH_READ_WORKERS=4 BENCH_READS=200 npx tsx scripts/load-benchmark.ts
```
Runs against a **temporary isolated SQLite DB with synthetic non-PHI rows** using the real core schema — never touches `sqlite.db`. Measures atomic encounter+observation write transactions and interleaved reads.

Reference result on the development machine (200 clinical transactions, WAL + `synchronous=FULL`):
- write p50 **2.3 ms**, write p95 **3.42 ms**, ~**409 writes/sec**
- read p95 **0.016 ms**, `quick_check: ok`

## Honest limits
- Synthetic, **single-process** benchmark — not a 20–50 concurrent-clinician multi-process/network load test; hardware and disk I/O vary widely.
- SQLite WAL files grow under sustained writes (`wal_autocheckpoint = 1000`); monitor disk headroom via `health-check.ts`.
- If multi-clinic / multi-node becomes a requirement, migrating to PostgreSQL is a deliberate architectural change that would sacrifice the offline-first appliance simplicity.
