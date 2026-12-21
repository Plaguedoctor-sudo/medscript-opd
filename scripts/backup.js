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

    const finalPath = encryptedPath;
    const stats = fs.statSync(finalPath);
    const sizeKb = (stats.size / 1024).toFixed(1);
    const durationMs = Date.now() - startTime;

    console.log(`✓ Encrypted backup created with secure permissions! (${sizeKb} KB in ${durationMs}ms)`);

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
        fs.unlinkSync(item.fullPath);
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
