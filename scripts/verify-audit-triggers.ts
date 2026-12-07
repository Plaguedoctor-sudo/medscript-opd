import { sqlite } from '../src/db';

const required = ['prevent_audit_log_delete', 'prevent_audit_log_update'];
const rows = sqlite
  .prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'audit_logs'")
  .all() as Array<{ name: string }>;
const present = new Set(rows.map((row) => row.name));
const missing = required.filter((name) => !present.has(name));

if (missing.length > 0) {
  console.error(`AUDIT TRIGGER CHECK FAILED: missing ${missing.join(', ')}`);
  process.exit(1);
}

console.log(`AUDIT TRIGGER CHECK PASSED: ${required.length} insert-only triggers present.`);
