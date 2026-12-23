import { describe, it, expect, beforeAll, afterAll }  from 'vitest';
import fs from 'fs';
import path from 'path';
import { sqlite } from '@/db';
import {
  getSystemComponents,
  checkForComponentUpdates,
  createPreUpgradeSnapshot,
  upgradeSingleComponent,
  upgradeAllComponents,
  getUpgradeHistory,
  DEFAULT_COMPONENTS,
} from '@/lib/system-upgrade';
import { execSync } from 'child_process';
import { signUpgradeArtifact } from '@/lib/upgrade-signature';

describe('Linux-Style System Component Upgrade & Package Manager Engine', () => {
  beforeAll(() => {
    // Ensure clean test environment
    try {
      sqlite.prepare('DELETE FROM system_components').run();
      sqlite.prepare('DELETE FROM system_upgrade_logs').run();
    } catch {}
  });

  afterAll(() => {
    // Restore default seed
    try {
      sqlite.prepare('DELETE FROM system_components').run();
      getSystemComponents();
    } catch {}
  });

  it('ensures DEFAULT_COMPONENTS defines 7 essential clinical system subsystems', () => {
    expect(DEFAULT_COMPONENTS.length).toBe(7);
    const ids = DEFAULT_COMPONENTS.map((c) => c.id);
    expect(ids).toContain('medscript-core');
    expect(ids).toContain('medscript-db-sqlite');
    expect(ids).toContain('medscript-security-pki');
    expect(ids).toContain('medscript-formulary');
    expect(ids).toContain('medscript-edge-telemetry');
    expect(ids).toContain('medscript-runtime-node');
    expect(ids).toContain('medscript-ui-base');
  });

  it('seeds and retrieves system components with complete metadata', () => {
    const components = getSystemComponents();
    expect(components.length).toBe(7);

    const core = components.find((c) => c.id === 'medscript-core');
    expect(core).toBeDefined();
    expect(core?.packageName).toBe('medscript-core');
    expect(core?.category).toBe('CORE');
    expect(core?.installedVersion).toBe('1.1.1');
    expect(core?.availableVersion).toBe('1.1.2');
    expect(Array.isArray(core?.changelog)).toBe(true);
    expect(core?.changelog.length).toBeGreaterThan(0);
    expect(core?.integrityHash.startsWith('sha256:')).toBe(true);
  });

  it('runs checkForComponentUpdates and generates apt-style package output', async () => {
    const result = await checkForComponentUpdates();
    expect(result.totalPackages).toBe(7);
    expect(result.components.length).toBe(7);
    expect(result.aptOutput).toContain('$ medscript-apt update');
    expect(result.aptOutput).toContain('Reading package lists... Done');
    expect(result.aptOutput).toContain('Building dependency tree... Done');
    expect(result.checkedAt).toBeGreaterThan(0);
  });

  it('creates NIST SP 800-88 compliant pre-upgrade safety snapshot under backups/', () => {
    const backupPath = createPreUpgradeSnapshot();
    expect(fs.existsSync(backupPath)).toBe(true);
    expect(path.basename(backupPath).startsWith('pre-upgrade-snapshot-')).toBe(true);

    const stat = fs.statSync(backupPath);
    expect(stat.size).toBeGreaterThan(0);

    // Clean up test snapshot
    try {
      fs.unlinkSync(backupPath);
    } catch {}
  });

  it('upgrades a single component and updates version, status, and audit log', async () => {
    const componentId = 'medscript-formulary';

    // Verify initial status
    const before = sqlite.prepare('SELECT * FROM system_components WHERE id = ?').get(componentId) as { available_version: string };
    expect(before).toBeDefined();
    const targetVersion = before.available_version;
    const signingKey = 'upgrade-signing-key-0123456789abcdef0123456789abcdef';
    process.env.MEDSCRIPT_UPGRADE_SIGNING_KEY = signingKey;
    process.env.MEDSCRIPT_UPGRADE_SIGNATURE = signUpgradeArtifact(componentId, targetVersion, signingKey);

    const res = await upgradeSingleComponent(componentId, 'Dr. Test Administrator');
    expect(res.success).toBe(true);
    expect(res.upgradedCount).toBe(1);
    expect(res.logs.some((l) => l.includes('medscript-apt install --only-upgrade'))).toBe(true);
    expect(res.logs.some((l) => l.includes('successfully upgraded'))).toBe(true);

    // Verify DB update
    const after = sqlite.prepare('SELECT * FROM system_components WHERE id = ?').get(componentId) as { installed_version: string; status: string; last_upgraded_at: number };
    expect(after.installed_version).toBe(targetVersion);
    expect(after.status).toBe('UP_TO_DATE');
    expect(after.last_upgraded_at).toBeGreaterThan(0);

    // Verify upgrade logs table
    const logs = getUpgradeHistory();
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0].componentId).toBe(componentId);
    expect(logs[0].toVersion).toBe(targetVersion);
    expect(logs[0].performedBy).toBe('Dr. Test Administrator');

    // Clean up created snapshot
    if (res.backupPath && fs.existsSync(res.backupPath)) {
      try {
        fs.unlinkSync(res.backupPath);
      } catch {}
    }
  });

  it('rejects batch upgradeAllComponents without valid signed artifacts', async () => {
    const prevKey = process.env.MEDSCRIPT_UPGRADE_SIGNING_KEY;
    delete process.env.MEDSCRIPT_UPGRADE_SIGNING_KEY;
    await expect(upgradeAllComponents('CMO Admin')).rejects.toThrow(/UPGRADE_SIGNATURE_REQUIRED/);
    if (prevKey !== undefined) process.env.MEDSCRIPT_UPGRADE_SIGNING_KEY = prevKey;
  });

  it('upgrades all remaining components in batch like apt-get upgrade -y when signatures are valid', async () => {
    const signingKey = 'upgrade-signing-key-0123456789abcdef0123456789abcdef';
    process.env.MEDSCRIPT_UPGRADE_SIGNING_KEY = signingKey;
    const pendingBefore = getSystemComponents().filter(
      (c) => c.status !== 'UP_TO_DATE' || c.installedVersion !== c.availableVersion
    );
    const signatures: Record<string, string> = {};
    for (const comp of pendingBefore) {
      signatures[comp.id] = signUpgradeArtifact(comp.id, comp.availableVersion, signingKey);
    }

    const res = await upgradeAllComponents('CMO Admin', signatures);
    expect(res.success).toBe(true);
    expect(res.logs.some((l) => l.includes('$ medscript-apt upgrade -y'))).toBe(true);
    expect(res.logs.some((l) => l.includes('All'))).toBe(true);

    // All components must now be UP_TO_DATE
    const components = getSystemComponents();
    const pending = components.filter((c) => c.status !== 'UP_TO_DATE');
    expect(pending.length).toBe(0);

    // Clean up created snapshot
    if (res.backupPath && fs.existsSync(res.backupPath)) {
      try {
        fs.unlinkSync(res.backupPath);
      } catch {}
    }
  });

  it('handles idempotency gracefully when all components are already up to date', async () => {
    const res = await upgradeAllComponents('CMO Admin');
    expect(res.success).toBe(true);
    expect(res.upgradedCount).toBe(0);
    expect(res.logs.some((l) => l.includes('0 upgraded, 0 newly installed'))).toBe(true);
  });

  it('ensures package.json includes system upgrade CLI commands', () => {
    const pkgPath = path.resolve(__dirname, '..', '..', '..', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

    expect(pkg.scripts['system:check-updates']).toBe('node scripts/system-upgrade.js check');
    expect(pkg.scripts['system:upgrade']).toBe('node scripts/system-upgrade.js upgrade');
  });

  it('ensures scripts/system-upgrade.js runs cleanly from command line', () => {
    const scriptPath = path.resolve(__dirname, '..', '..', '..', 'scripts', 'system-upgrade.js');
    expect(fs.existsSync(scriptPath)).toBe(true);

    const output = execSync(`node "${scriptPath}" check`, { encoding: 'utf8' });
    expect(output).toContain('MEDSCRIPT OPD - LINUX SYSTEM COMPONENT UPGRADE MANAGER');
    expect(output).toContain('medscript-apt update');
    expect(output).toContain('medscript-core');
  });
});
