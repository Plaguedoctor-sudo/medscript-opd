/* eslint-disable @typescript-eslint/no-require-imports */
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { readKmsKey } = require('./kms-key');

const projectRoot = path.resolve(__dirname, '..');
const dbPath = process.env.DATABASE_PATH || path.join(projectRoot, 'sqlite.db');
const backupsDir = path.join(projectRoot, 'backups');
const MAX_BACKUPS = 30; // Keep last 30 backups

async function performBackup() {
  const startTime = Date.now();
  console.log('--- MedScript OPD Automated Backup ---');
  console.log(`Timestamp: ${new Date().toISOString()}`);
  console.log(`Source Database: ${dbPath}`);

  if (!fs.existsSync(dbPath)) {
    console.error(`Error: Source database does not exist at ${dbPath}`);
    process.exit(1);
  }

  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true, mode: 0o700 });
    console.log(`Created backup directory: ${backupsDir}`);
  }

  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
  const targetBackupPath = path.join(backupsDir, `medscript-backup-${timestamp}.db`);

  const db = new Database(dbPath);

  try {
    console.log(`Creating atomic backup to: ${targetBackupPath}...`);
    // better-sqlite3 native async backup
    await db.backup(targetBackupPath);

    try {
      fs.chmodSync(targetBackupPath, 0o600);
    } catch {
      // Ignore if non-POSIX
    }

    // Step 73: encrypt every backup by default and shred the plaintext snapshot.
    const passphrase = process.env.MEDSCRIPT_BACKUP_KEY || readKmsKey();
    if (!passphrase || passphrase.length < 16) {
      throw new Error('No external backup encryption key available; refusing to store a plaintext backup.');
    }
    const plaintext = fs.readFileSync(targetBackupPath);
    const salt = crypto.randomBytes(16);
    const iv = crypto.randomBytes(12);
    const key = crypto.scryptSync(passphrase, salt, 32, { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 });
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const encryptedPath = `${targetBackupPath}.enc`;
    fs.writeFileSync(
      encryptedPath,
      Buffer.concat([salt, iv, cipher.getAuthTag(), ciphertext]),
      { mode: 0o600 }
    );

    const decrypt = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decrypt.setAuthTag(fs.readFileSync(encryptedPath).subarray(28, 44));
    const verified = Buffer.concat([
      decrypt.update(fs.readFileSync(encryptedPath).subarray(44)),
      decrypt.final(),
    ]);
    if (!verified.equals(plaintext)) throw new Error('Backup encryption verification failed');

    fs.writeFileSync(targetBackupPath, crypto.randomBytes(plaintext.length), { mode: 0o600 });
    fs.writeFileSync(targetBackupPath, Buffer.alloc(plaintext.length), { mode: 0o600 });
    fs.unlinkSync(targetBackupPath);

    // Companion bundle: doctor signing keys + physically separated compartment DBs.
    // These MUST be backed up from the same snapshot as sqlite.db, otherwise
    // DOCTOR_KEY_STORE_MISMATCH breaks clinical sealing on restore.
    const keyDir = process.env.MEDSCRIPT_DOCTOR_KEY_DIR
      ? path.resolve(process.env.MEDSCRIPT_DOCTOR_KEY_DIR)
      : path.join(projectRoot, 'security', 'doctor-keys');
    const companionFiles = [];
    for (const candidate of [
      process.env.CCTV_DATABASE_PATH || path.join(projectRoot, 'cctv-surveillance.db'),
      process.env.DEVICE_TELEMETRY_DB_PATH || process.env.EDGE_DATABASE_PATH || path.join(projectRoot, 'device-telemetry.db'),
    ]) {
      if (fs.existsSync(candidate)) {
        companionFiles.push({ name: path.basename(candidate), data: fs.readFileSync(candidate).toString('base64') });
      }
    }
    if (fs.existsSync(keyDir)) {
      for (const file of fs.readdirSync(keyDir)) {
        const full = path.join(keyDir, file);
        if (fs.statSync(full).isFile()) {
          companionFiles.push({ name: `doctor-keys/${file}`, data: fs.readFileSync(full).toString('base64') });
        }
      }
    }
    const companionPlain = Buffer.from(JSON.stringify({ createdAt: new Date().toISOString(), files: companionFiles }));
    const compSalt = crypto.randomBytes(16);
    const compIv = crypto.randomBytes(12);
    const compKey = crypto.scryptSync(passphrase, compSalt, 32, { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 });
    const compCipher = crypto.createCipheriv('aes-256-gcm', compKey, compIv);
    const compCiphertext = Buffer.concat([compCipher.update(companionPlain), compCipher.final()]);
    const companionPath = `${targetBackupPath}.companions.enc`;
    fs.writeFileSync(companionPath, Buffer.concat([compSalt, compIv, compCipher.getAuthTag(), compCiphertext]), { mode: 0o600 });
    const compDecrypt = crypto.createDecipheriv('aes-256-gcm', compKey, compIv);
    compDecrypt.setAuthTag(fs.readFileSync(companionPath).subarray(28, 44));
    if (!Buffer.concat([compDecrypt.update(fs.readFileSync(companionPath).subarray(44)), compDecrypt.final()]).equals(companionPlain)) {
      throw new Error('Companion bundle encryption verification failed');
    }

    const finalPath = encryptedPath;
    const stats = fs.statSync(finalPath);
    const sizeKb = (stats.size / 1024).toFixed(1);
    const durationMs = Date.now() - startTime;

    console.log(`✓ Encrypted backup created with secure permissions! (${sizeKb} KB in ${durationMs}ms)`);
    console.log(`✓ Encrypted companion bundle (${companionFiles.length} key/compartment files): ${path.basename(companionPath)}`);

    // Prune old backups if count > MAX_BACKUPS
    const backupFiles = fs
      .readdirSync(backupsDir)
      .filter((file) => file.startsWith('medscript-backup-') && file.endsWith('.db.enc'))
      .map((file) => ({
        name: file,
        fullPath: path.join(backupsDir, file),
        time: fs.statSync(path.join(backupsDir, file)).mtimeMs,
      }))
      .sort((a, b) => b.time - a.time);

    if (backupFiles.length > MAX_BACKUPS) {
      console.log(`Rotating backups (keeping newest ${MAX_BACKUPS})...`);
      const filesToDelete = backupFiles.slice(MAX_BACKUPS);
      for (const item of filesToDelete) {
        const companion = item.fullPath.replace(/\.db\.enc$/, '.db.companions.enc');
        for (const target of [item.fullPath, companion]) {
          if (fs.existsSync(target)) fs.unlinkSync(target);
        }
        console.log(`- Pruned older backup: ${item.name}`);
      }
    }

    console.log(`Total retained backups: ${Math.min(backupFiles.length, MAX_BACKUPS)}`);
    console.log('--------------------------------------');
  } catch (err) {
    console.error('Backup failed with error:', err);
    process.exit(1);
  } finally {
    db.close();
  }
}

performBackup();
