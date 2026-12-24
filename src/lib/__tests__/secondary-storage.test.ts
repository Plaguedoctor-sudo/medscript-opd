import { describe, it, expect, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  readSecondaryManifest,
  latestSecondarySnapshot,
  isSamePhysicalDevice,
  secondaryHealth,
  type SecondaryManifestEntry,
} from '@/lib/safety/secondary-storage';

const temps: string[] = [];
function tempFile(content?: string): string {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sec-storage-')), 'manifest.jsonl');
  temps.push(path.dirname(f));
  if (content) fs.writeFileSync(f, content);
  return f;
}
afterEach(() => { while (temps.length) fs.rmSync(temps.pop()!, { recursive: true, force: true }); });

function entry(hoursAgo: number, id = 'snap-12345678'): SecondaryManifestEntry {
  return {
    checkedAt: new Date(Date.now() - hoursAgo * 3_600_000).toISOString(),
    snapshotId: id,
    backupFile: 'medscript-backup-test.db.enc',
    companionFile: 'medscript-backup-test.db.companions.enc',
    sha256: 'a'.repeat(64),
    status: 'SUCCESS',
  };
}

describe('Offline secondary storage helpers', () => {
  it('parses manifest lines and ignores failed/blank entries', () => {
    const f = tempFile([JSON.stringify(entry(1)), '', JSON.stringify({ ...entry(0), status: 'FAILED' })].join('\n'));
    expect(readSecondaryManifest(f)).toHaveLength(1);
  });

  it('reports latest snapshot age', () => {
    const f = tempFile([entry(5, 'old'), entry(0.5, 'new')].map((e) => JSON.stringify(e)).join('\n'));
    const latest = latestSecondarySnapshot(readSecondaryManifest(f));
    expect(latest?.entry.snapshotId).toBe('new');
    expect(latest!.ageHours).toBeLessThan(1);
  });

  it('degrades when no secondary snapshot exists and alerts when stale', () => {
    const missing = tempFile();
    expect(secondaryHealth('/nonexistent-primary.db', missing, '/nonexistent-mount').status).toBe('DEGRADED');
    expect(secondaryHealth('/nonexistent-primary.db', tempFile(JSON.stringify(entry(8))), '/nonexistent-mount').status)
      .toBe('CRITICAL');
    expect(secondaryHealth('/nonexistent-primary.db', tempFile([JSON.stringify(entry(3))].join('\n')), '/nonexistent-mount').status)
      .toBe('DEGRADED');
    expect(secondaryHealth('/nonexistent-primary.db', tempFile([JSON.stringify(entry(0.5))].join('\n')), '/nonexistent-mount').status)
      .toBe('OK');
  });

  it('detects when primary and secondary are on the same physical device', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'same-dev-'));
    temps.push(dir);
    const a = path.join(dir, 'a.db');
    const b = path.join(dir, 'b.db');
    fs.writeFileSync(a, 'x');
    fs.writeFileSync(b, 'y');
    expect(isSamePhysicalDevice(a, b)).toBe(true);
  });
});
