import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { expiredBackups, pruneExpiredBackups } from '@/lib/backup-retention';

const now = 2_000_000_000_000;
const day = 24 * 60 * 60 * 1000;

function createDirectory(): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-retention-'));
  fs.writeFileSync(path.join(directory, 'medscript-backup-old.db.enc'), 'old');
  fs.writeFileSync(path.join(directory, 'medscript-backup-new.db.enc'), 'new');
  fs.utimesSync(path.join(directory, 'medscript-backup-old.db.enc'), new Date(now - 31 * day), new Date(now - 31 * day));
  fs.utimesSync(path.join(directory, 'medscript-backup-new.db.enc'), new Date(now - 2 * day), new Date(now - 2 * day));
  return directory;
}

describe('backup retention policy', () => {
  it('identifies and shreds only expired snapshots', () => {
    const directory = createDirectory();
    expect(expiredBackups(directory, now, 30)).toHaveLength(1);
    expect(pruneExpiredBackups(directory, now, 30)).toBe(1);
    expect(fs.readdirSync(directory)).toEqual(['medscript-backup-new.db.enc']);
    fs.rmSync(directory, { recursive: true, force: true });
  });

  it('exposes prune commands', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['backups:prune']).toContain('prune-backups.ts');
    expect(pkg.scripts['backups:prune:apply']).toContain('--apply');
  });
});
