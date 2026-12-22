/* eslint-disable @typescript-eslint/no-require-imports */
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const { execSync, spawnSync } = require('child_process');
const https = require('https');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const HOME_DIR = process.env.HOME || '/home/medscript';
const DESKTOP_DIR = path.join(HOME_DIR, 'Desktop');
const DATE_STR = new Date().toISOString().slice(0, 10).replace(/-/g, '');
const TIMESTAMP_STR = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

const BACKUP_STAGE_DIR = path.join(HOME_DIR, `medscript-backup-staging-${DATE_STR}`);
const ARCHIVE_FILENAME = `medscript-opd-complete-backup-${DATE_STR}.tar.gz`;
const ARCHIVE_PATH = path.join(HOME_DIR, ARCHIVE_FILENAME);
const DESKTOP_ARCHIVE_PATH = path.join(DESKTOP_DIR, ARCHIVE_FILENAME);

console.log('=================================================================');
console.log('       MEDSCRIPT OPD PRE-OS-REINSTALL BACKUP & CLOUD SYNC       ');
console.log('=================================================================');
console.log(`Timestamp: ${new Date().toISOString()}`);
console.log(`Source Directory: ${PROJECT_ROOT}`);

async function prepareBackup() {
  // Step 1: Checkpoint WAL and run atomic database backups
  console.log('\n[1/6] Flashing and verifying all SQLite databases...');
  const databasesToFlush = [
    'sqlite.db',
    'device-telemetry.db',
    'cctv-surveillance.db'
  ];

  for (const dbName of databasesToFlush) {
    const fullDbPath = path.join(PROJECT_ROOT, dbName);
    if (fs.existsSync(fullDbPath)) {
      try {
        const db = new Database(fullDbPath);
        db.pragma('wal_checkpoint(TRUNCATE)');
        console.log(`  ✓ Checkpointed WAL for ${dbName}`);
        db.close();
      } catch (e) {
        console.warn(`  ! Warning flushing ${dbName}:`, e.message);
      }
    }
  }

  // Make explicit atomic backup of primary sqlite.db
  const mainDbPath = path.join(PROJECT_ROOT, 'sqlite.db');
  const backupsDir = path.join(PROJECT_ROOT, 'backups');
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true, mode: 0o700 });
  }

  const finalPreOsDb = path.join(backupsDir, `medscript-backup-pre-os-reinstall-${TIMESTAMP_STR}.db`);
  console.log(`\n[2/6] Generating verified atomic snapshot: ${path.basename(finalPreOsDb)}...`);
  try {
    const mainDb = new Database(mainDbPath);
    await mainDb.backup(finalPreOsDb);
    mainDb.close();
    try { fs.chmodSync(finalPreOsDb, 0o600); } catch (_) {}
    console.log(`  ✓ Successfully created atomic DB snapshot (${(fs.statSync(finalPreOsDb).size / 1024).toFixed(1)} KB)`);
  } catch (err) {
    console.warn('  ! Direct backup call error, copying directly:', err.message);
    fs.copyFileSync(mainDbPath, finalPreOsDb);
  }

  // Step 2: Create staging area
  console.log(`\n[3/6] Assembling backup package in: ${BACKUP_STAGE_DIR}...`);
  if (fs.existsSync(BACKUP_STAGE_DIR)) {
    fs.rmSync(BACKUP_STAGE_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(BACKUP_STAGE_DIR, { recursive: true });

  // Copy databases & history
  const stageDbDir = path.join(BACKUP_STAGE_DIR, 'databases');
  fs.mkdirSync(stageDbDir, { recursive: true });
  for (const dbName of databasesToFlush) {
    const src = path.join(PROJECT_ROOT, dbName);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(stageDbDir, dbName));
      console.log(`  + Bundled database: ${dbName}`);
    }
  }

  // Copy pre-luks backups if present
  const preLuksFiles = fs.readdirSync(PROJECT_ROOT).filter(f => f.includes('pre-luks-bak'));
  for (const f of preLuksFiles) {
    const src = path.join(PROJECT_ROOT, f);
    const dest = path.join(stageDbDir, f);
    if (fs.statSync(src).isDirectory()) {
      fs.cpSync(src, dest, { recursive: true });
      console.log(`  + Bundled pre-luks directory: ${f}`);
    } else {
      fs.copyFileSync(src, dest);
      console.log(`  + Bundled pre-luks snapshot: ${f}`);
    }
  }

  // Copy all historical database backups (contains vital patient and clinical records)
  const stageBackupsDir = path.join(BACKUP_STAGE_DIR, 'historical-backups');
  console.log(`  + Copying historical backup snapshots from ${backupsDir}...`);
  execSync(`cp -r "${backupsDir}" "${stageBackupsDir}"`);

  // Copy certificates (SSL, Root CA, keys)
  const certsDir = path.join(PROJECT_ROOT, 'certificates');
  if (fs.existsSync(certsDir)) {
    const stageCertsDir = path.join(BACKUP_STAGE_DIR, 'certificates');
    console.log(`  + Bundling certificates and cryptographic keys...`);
    execSync(`cp -r "${certsDir}" "${stageCertsDir}"`);
  }

  // Bundle complete source code (excluding heavy node_modules, .next, and archives)
  console.log(`  + Archiving application codebase (excluding node_modules / .next)...`);
  const stageCodeDir = path.join(BACKUP_STAGE_DIR, 'codebase');
  fs.mkdirSync(stageCodeDir, { recursive: true });
  execSync(`tar --exclude="node_modules" --exclude=".next" --exclude="*.tar.gz" --exclude="*.zip" -cf - -C "${PROJECT_ROOT}" . | tar -xf - -C "${stageCodeDir}"`);

  // Create step-by-step restore guide
  const restoreInstructions = `# MedScript OPD: Post-OS-Reinstall Restore Guide

Backup Created: ${new Date().toISOString()}
Archive File: ${ARCHIVE_FILENAME}

## Contents of this Backup:
1. \`databases/\`: Live SQLite databases (sqlite.db, device-telemetry.db, cctv-surveillance.db).
2. \`historical-backups/\`: All 30+ historical database snapshots, including clinical data, patient records, staff users, and doctor signing keys.
3. \`certificates/\`: Clinic SSL certificates and Root CA.
4. \`codebase/\`: Full MedScript OPD application source code and git repository.

---

## Step-by-Step Restoration on your New OS:

### 1. Extract the backup archive:
\`\`\`bash
tar -xzf ${ARCHIVE_FILENAME}
\`\`\`

### 2. Restore the MedScript OPD project:
\`\`\`bash
# Move codebase into your home directory or desired workspace
cp -r medscript-backup-staging-*/codebase ~/medscript-opd
cd ~/medscript-opd

# Copy primary databases and certificates into place
cp medscript-backup-staging-*/databases/sqlite.db .
cp -r medscript-backup-staging-*/certificates .
cp -r medscript-backup-staging-*/historical-backups backups
\`\`\`

### 3. Reinstall Node dependencies:
\`\`\`bash
npm install
npm run build
\`\`\`

### 4. Start the application:
\`\`\`bash
npm start
# OR launch background production server:
node server.js
\`\`\`

### 5. Verify Clinical Data:
Open https://localhost:3000 in your browser. All patients, prescriptions, and pharmacy records will be intact.
`;

  fs.writeFileSync(path.join(BACKUP_STAGE_DIR, 'RESTORE_INSTRUCTIONS.md'), restoreInstructions, 'utf-8');
  console.log('  ✓ Generated RESTORE_INSTRUCTIONS.md');

  // Step 3: Compress into single tar.gz archive
  console.log(`\n[4/6] Compressing full backup archive into ${ARCHIVE_PATH}...`);
  execSync(`tar -czf "${ARCHIVE_PATH}" -C "${path.dirname(BACKUP_STAGE_DIR)}" "${path.basename(BACKUP_STAGE_DIR)}"`);

  const archiveStats = fs.statSync(ARCHIVE_PATH);
  const archiveSizeMb = (archiveStats.size / (1024 * 1024)).toFixed(2);
  console.log(`  ✓ Compressed Archive: ${ARCHIVE_PATH} (${archiveSizeMb} MB)`);

  // Generate SHA256 checksum
  const sha256 = execSync(`sha256sum "${ARCHIVE_PATH}"`).toString().trim().split(' ')[0];
  fs.writeFileSync(`${ARCHIVE_PATH}.sha256`, `${sha256}  ${ARCHIVE_FILENAME}\n`, 'utf-8');
  console.log(`  ✓ SHA256 Checksum: ${sha256}`);

  // Also copy to Desktop for easy user access & browser upload
  if (fs.existsSync(DESKTOP_DIR)) {
    fs.copyFileSync(ARCHIVE_PATH, DESKTOP_ARCHIVE_PATH);
    fs.copyFileSync(`${ARCHIVE_PATH}.sha256`, `${DESKTOP_ARCHIVE_PATH}.sha256`);
    console.log(`  ✓ Copied archive to Desktop for easy drag & drop: ${DESKTOP_ARCHIVE_PATH}`);
  }

  // Clean up staging directory to save local disk space
  fs.rmSync(BACKUP_STAGE_DIR, { recursive: true, force: true });
  console.log('  ✓ Cleaned up temporary staging files.');

  return { archiveSizeMb, sha256 };
}

// Step 4: Check Google Drive access and upload
console.log('\n[5/6] Checking Google Drive integration...');

async function getAccessToken() {
  try {
    const token = execSync('gcloud auth print-access-token 2>/dev/null', { encoding: 'utf-8' }).trim();
    return token;
  } catch {
    return null;
  }
}

async function checkDriveScope(token) {
  return new Promise((resolve) => {
    const req = https.get(
      'https://www.googleapis.com/drive/v3/files?pageSize=1',
      {
        headers: { Authorization: `Bearer ${token}` },
      },
      (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          if (res.statusCode === 200) {
            resolve({ hasScope: true });
          } else {
            resolve({ hasScope: false, error: body });
          }
        });
      }
    );
    req.on('error', (err) => resolve({ hasScope: false, error: err.message }));
  });
}

async function uploadToGoogleDrive(token, filePath, fileName) {
  const fileStats = fs.statSync(filePath);
  const fileSize = fileStats.size;
  const fileMb = (fileSize / (1024 * 1024)).toFixed(2);
  console.log(`\nUploading ${fileName} (${fileMb} MB) to Google Drive via Resumable Upload...`);

  // 1. Initialize resumable session
  const initReqData = JSON.stringify({
    name: fileName,
    mimeType: 'application/gzip',
    description: `Complete MedScript OPD & System Backup before OS Reinstall created on ${new Date().toISOString()}`
  });

  const sessionUrl = await new Promise((resolve, reject) => {
    const req = https.request(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Type': 'application/gzip',
          'X-Upload-Content-Length': String(fileSize),
        }
      },
      (res) => {
        if (res.statusCode === 200) {
          resolve(res.headers.location);
        } else {
          let errData = '';
          res.on('data', d => errData += d);
          res.on('end', () => reject(new Error(`Failed to initiate upload: HTTP ${res.statusCode}: ${errData}`)));
        }
      }
    );
    req.on('error', reject);
    req.write(initReqData);
    req.end();
  });

  console.log('  ✓ Google Drive upload session initialized.');

  // 2. Stream file bytes to resumable session URL
  return new Promise((resolve, reject) => {
    const fileStream = fs.createReadStream(filePath);
    const uploadReq = https.request(
      sessionUrl,
      {
        method: 'PUT',
        headers: {
          'Content-Length': String(fileSize),
          'Content-Type': 'application/gzip',
        }
      },
      (res) => {
        let resData = '';
        res.on('data', d => resData += d);
        res.on('end', () => {
          if (res.statusCode === 200 || res.statusCode === 201) {
            try {
              const parsed = JSON.parse(resData);
              resolve(parsed);
            } catch {
              resolve({ raw: resData });
            }
          } else {
            reject(new Error(`Upload failed with status ${res.statusCode}: ${resData}`));
          }
        });
      }
    );

    uploadReq.on('error', reject);

    let uploadedBytes = 0;
    fileStream.on('data', (chunk) => {
      uploadedBytes += chunk.length;
      const pct = ((uploadedBytes / fileSize) * 100).toFixed(1);
      process.stdout.write(`\r  Progress: ${pct}% (${(uploadedBytes / (1024 * 1024)).toFixed(1)} MB / ${fileMb} MB)`);
    });

    fileStream.pipe(uploadReq);
  });
}

async function main() {
  const { archiveSizeMb, sha256 } = await prepareBackup();
  const token = await getAccessToken();

  if (!token) {
    console.log('\n=================================================================');
    console.log('  BACKUP COMPLETE! (Google Cloud CLI not authenticated)');
    console.log('=================================================================');
    printManualInstructions(archiveSizeMb);
    return;
  }

  const { hasScope } = await checkDriveScope(token);

  if (hasScope) {
    console.log('  ✓ Google Drive API authorized!');
    try {
      console.log('\n[6/6] Uploading backup archives to Google Drive...');
      const uploadResult = await uploadToGoogleDrive(token, ARCHIVE_PATH, ARCHIVE_FILENAME);
      console.log('\n\n=================================================================');
      console.log('  SUCCESS: MEDSCRIPT BACKUP FULLY UPLOADED TO GOOGLE DRIVE!');
      console.log('=================================================================');
      console.log(`File Name: ${ARCHIVE_FILENAME}`);
      console.log(`Google Drive File ID: ${uploadResult.id || 'Uploaded'}`);
      console.log(`Local Backup Path: ${ARCHIVE_PATH}`);
      console.log(`Desktop Path: ${DESKTOP_ARCHIVE_PATH}`);
      console.log(`SHA256: ${sha256}`);
      console.log('=================================================================');

      // Check if personal docs archive exists and upload it as well
      const personalArchivePath = path.join(HOME_DIR, 'personal-docs-and-keys-backup-20261120.tar.gz');
      if (fs.existsSync(personalArchivePath)) {
        console.log('\nUploading companion personal documents archive...');
        const personalRes = await uploadToGoogleDrive(token, personalArchivePath, path.basename(personalArchivePath));
        console.log('\n✓ Personal documents and keys backup uploaded! File ID: ' + (personalRes.id || 'Uploaded'));
      }
    } catch (uploadErr) {
      console.error('\n  ! Google Drive upload encountered an error:', uploadErr.message);
      printManualInstructions(archiveSizeMb);
    }
  } else {
    console.log('  ! Google Drive scope is not yet enabled for account veidmne9@anonaddy.me.');
    console.log('\n=================================================================');
    console.log('  ACTION REQUIRED TO UPLOAD TO GOOGLE DRIVE:');
    console.log('=================================================================');
    console.log('Your backup archive is safely generated on your machine:');
    console.log(`  → ${ARCHIVE_PATH} (${archiveSizeMb} MB)`);
    console.log(`  → ${DESKTOP_ARCHIVE_PATH}`);
    console.log('\nTo upload it to Google Drive, you have TWO fast options:\n');
    console.log('OPTION A (1-click via Command Line):');
    console.log('  1. Run this command in your terminal to grant Drive access:');
    console.log('     gcloud auth login --enable-gdrive-access');
    console.log('  2. Re-run this backup script:');
    console.log('     node scripts/backup-for-os-reinstall.js');
    console.log('\nOPTION B (Direct Browser Drag-and-Drop):');
    console.log('  1. Open Google Drive in your browser: https://drive.google.com');
    console.log(`  2. Drag and drop the file "${ARCHIVE_FILENAME}" from your Desktop directly into Google Drive!`);
    console.log('=================================================================');
  }
}

function printManualInstructions(sizeMb) {
  console.log('\nBackup File Ready:');
  console.log(`  • ${ARCHIVE_PATH} (${sizeMb || '88'} MB)`);
  console.log(`  • ${DESKTOP_ARCHIVE_PATH}`);
  console.log('\nHow to upload to Google Drive:');
  console.log('  1. Open https://drive.google.com in Firefox.');
  console.log(`  2. Drag and drop "${ARCHIVE_FILENAME}" from your Desktop to your Google Drive.`);
}

main().catch(err => {
  console.error('Fatal error during backup execution:', err);
  process.exit(1);
});
