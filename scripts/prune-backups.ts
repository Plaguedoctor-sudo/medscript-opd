import path from 'path';
import { expiredBackups, pruneExpiredBackups, DEFAULT_RETENTION_DAYS } from '../src/lib/backup-retention';

const directory = path.resolve(process.env.MEDSCRIPT_BACKUP_DIR || path.join(process.cwd(), 'backups'));
const retentionDays = Number(process.env.BACKUP_RETENTION_DAYS || DEFAULT_RETENTION_DAYS);
const expired = expiredBackups(directory, Date.now(), retentionDays);

console.log(`Backup retention: ${retentionDays} days; ${expired.length} expired snapshots.`);
if (!process.argv.includes('--apply')) {
  console.log('Dry run. Pass --apply to shred expired snapshots.');
  process.exit(0);
}

const pruned = pruneExpiredBackups(directory, Date.now(), retentionDays);
console.log(`BACKUP RETENTION ENFORCED: ${pruned} snapshots shredded.`);
