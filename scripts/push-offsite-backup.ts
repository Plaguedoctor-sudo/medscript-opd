import fs from 'fs';
import path from 'path';
import { readExternalKey } from '../src/lib/external-kms';
import { stageOffsiteBackup, verifyOffsiteBackup } from '../src/lib/offsite-backups';

const fileArg = process.argv[2];
if (!fileArg) {
  console.error('USAGE: offsite:push <encrypted-backup-file>');
  process.exit(1);
}

const file = path.resolve(fileArg);
const destination = path.resolve(
  process.env.MEDSCRIPT_OFFSITE_DIR || path.join(process.cwd(), 'security/offsite-backups')
);
const key = readExternalKey();

if (!fs.existsSync(file)) {
  console.error('Off-site source backup not found.');
  process.exit(1);
}

const manifest = stageOffsiteBackup(file, destination, key);
if (!verifyOffsiteBackup(manifest, key, destination)) {
  console.error('OFF-SITE BACKUP VERIFICATION FAILED');
  process.exit(1);
}
console.log(`OFF-SITE BACKUP STAGED: ${manifest.filename} (${manifest.bytes} bytes, sha256=${manifest.sha256})`);
console.log('For true object-lock/WORM retention, replicate this signed artifact to an immutable off-site store.');
