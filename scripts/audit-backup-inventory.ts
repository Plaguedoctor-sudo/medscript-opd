import fs from 'fs';
import path from 'path';
import { readExternalKey } from '../src/lib/external-kms';
import {
  classifyBackups,
  encryptPlaintextBackups,
} from '../src/lib/backup-inventory';

const directory = path.resolve(
  process.env.MEDSCRIPT_BACKUP_DIR || path.join(process.cwd(), 'backups')
);
const encrypt = process.argv.includes('--encrypt');

const classification = classifyBackups(directory);
const plaintext = classification.filter((entry) => entry.plaintextDatabase);

console.log(`Backup inventory: ${classification.length} files, ${plaintext.length} plaintext SQLite snapshots.`);
for (const entry of plaintext) console.log(` - PLAINTEXT: ${path.basename(entry.file)}`);

if (!encrypt) {
  console.log('Dry run. Pass --encrypt to seal and shred plaintext snapshots.');
  process.exit(plaintext.length === 0 ? 0 : 1);
}

const result = encryptPlaintextBackups(directory, readExternalKey());
console.log(
  `Backup encryption PASSED: ${result.encrypted} snapshots sealed, ${result.verified} verified, ${result.shredded} plaintext originals shredded.`
);
