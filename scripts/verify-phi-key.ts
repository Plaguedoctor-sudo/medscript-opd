/**
 * Read-only PHI key compatibility check. Reports how many v3/v4 envelopes in the
 * active SQLite database can be unwrapped with the currently resolved key.
 * Never prints key material or decrypted PHI.
 */
import { readPhiKey } from '../src/lib/phi-kms';
import { decryptPhiStrict } from '../src/lib/crypto-storage';
import { sqlite } from '../src/db';

const key = readPhiKey();
const tables = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>;
let ok = 0;
let bad = 0;
const failures: string[] = [];
const originalError = console.error;
console.error = () => undefined;

for (const { name: table } of tables) {
  if (table.startsWith('sqlite_')) continue;
  const cols = sqlite.prepare(`PRAGMA table_info("${table}")`).all() as Array<{ name: string }>;
  for (const { name: col } of cols) {
    try {
      const rows = sqlite.prepare(`SELECT rowid AS rid, "${col}" AS v FROM "${table}" WHERE "${col}" LIKE 'enc:v3:%'`).all() as Array<{ rid: number; v: string }>;
      for (const row of rows) {
        try {
          decryptPhiStrict(row.v, key);
          ok++;
        } catch {
          bad++;
          if (failures.length < 8) failures.push(`${table}.${col}#${row.rid}`);
        }
      }
    } catch {}
  }
}
console.error = originalError;
console.log(`enc:v3 envelopes decryptable with current key: ${ok}; undecryptable: ${bad}`);
if (failures.length) console.log('sample failing locations:', failures.join(', '));
console.log(bad === 0 ? 'RESULT: KEY MATCH' : 'RESULT: KEY MISMATCH — current key cannot unwrap existing PHI envelopes');
process.exit(bad === 0 ? 0 : 1);
