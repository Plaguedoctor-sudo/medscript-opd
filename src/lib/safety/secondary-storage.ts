/** Shared configuration and manifest helpers for offline secondary storage. */
import fs from 'fs';
import path from 'path';

export const SECONDARY_MOUNT = process.env.MEDSCRIPT_SECONDARY_MOUNT || '/mnt/medscript-secondary';
export const SECONDARY_REPO = path.join(SECONDARY_MOUNT, 'restic');
export const SECONDARY_MANIFEST = path.join(process.cwd(), 'backups', 'secondary-manifest.jsonl');

export interface SecondaryManifestEntry {
  checkedAt: string;
  snapshotId: string;
  backupFile: string;
  companionFile: string;
  sha256: string;
  status: 'SUCCESS' | 'FAILED';
}

export function readSecondaryManifest(file = SECONDARY_MANIFEST): SecondaryManifestEntry[] {
  try {
    return fs.readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => JSON.parse(line) as SecondaryManifestEntry)
      .filter((e) => e && e.checkedAt && e.status === 'SUCCESS');
  } catch {
    return [];
  }
}

export function latestSecondarySnapshot(entries: SecondaryManifestEntry[]): {
  entry: SecondaryManifestEntry;
  ageHours: number;
} | null {
  if (!entries.length) return null;
  const sorted = [...entries].sort((a, b) => Date.parse(b.checkedAt) - Date.parse(a.checkedAt));
  const latest = sorted[0];
  const ageHours = (Date.now() - Date.parse(latest.checkedAt)) / 3_600_000;
  return { entry: latest, ageHours: Number.isFinite(ageHours) ? ageHours : Infinity };
}

export function deviceOf(filePath: string): number | null {
  try {
    return fs.statSync(filePath).dev;
  } catch {
    return null;
  }
}

export function isSamePhysicalDevice(primaryPath: string, secondaryRepoPath: string): boolean {
  const a = deviceOf(primaryPath);
  const b = deviceOf(secondaryRepoPath);
  return a !== null && b !== null && a === b;
}

export function secondaryHealth(
  primaryPath: string,
  manifestFile = SECONDARY_MANIFEST,
  mount = SECONDARY_MOUNT
): {
  status: 'OK' | 'DEGRADED' | 'CRITICAL';
  detail: string;
} {
  const latest = latestSecondarySnapshot(readSecondaryManifest(manifestFile));
  const mounted = fs.existsSync(mount) && deviceOf(mount) !== null && fs.readdirSync(mount).length > 0;
  if (!latest) {
    return { status: 'DEGRADED', detail: 'no verified secondary restic snapshot found' };
  }
  if (latest.ageHours > 6) {
    return { status: 'CRITICAL', detail: `secondary snapshot ${latest.ageHours.toFixed(1)}h old (target hourly)` };
  }
  if (latest.ageHours > 2) {
    return { status: 'DEGRADED', detail: `secondary snapshot ${latest.ageHours.toFixed(1)}h old (target hourly)` };
  }
  if (mounted && isSamePhysicalDevice(primaryPath, mount)) {
    return { status: 'DEGRADED', detail: 'secondary mount is on the same physical device as primary' };
  }
  if (mounted) {
    return { status: 'DEGRADED', detail: 'secondary encrypted disk is still mounted (expected locked between hourly backups)' };
  }
  return { status: 'OK', detail: `verified snapshot ${latest.entry.snapshotId.slice(0, 8)} (${latest.ageHours.toFixed(1)}h old), secondary disk locked` };
}
