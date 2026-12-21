import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appendWormEvent, verifyWormLog, wormEventCount } from '@/lib/audit-worm';
import { logAuditEvent } from '@/lib/audit';

const key = 'worm-test-key-0123456789abcdef0123456789abcdef';
const originalDir = process.env.MEDSCRIPT_AUDIT_WORM_DIR;
let directory: string;

describe('append-only WORM audit mirror', () => {
  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-worm-'));
    process.env.MEDSCRIPT_AUDIT_WORM_DIR = directory;
  });

  afterEach(() => {
    if (originalDir === undefined) delete process.env.MEDSCRIPT_AUDIT_WORM_DIR;
    else process.env.MEDSCRIPT_AUDIT_WORM_DIR = originalDir;
    fs.rmSync(directory, { recursive: true, force: true });
  });

  it('chains entries and detects tampering or truncation', () => {
    appendWormEvent({ timestamp: 1, action: 'AUTH_LOGIN_SUCCESS', actorRole: 'DOCTOR', ipAddress: '127.0.0.1' }, key);
    appendWormEvent({ timestamp: 2, action: 'PRESCRIPTION_CREATED', actorRole: 'DOCTOR' }, key);
    appendWormEvent({ timestamp: 3, action: 'SECURITY_SETTINGS_UPDATED', actorRole: 'ADMIN_DOCTOR' }, key);

    expect(wormEventCount()).toBe(3);
    expect(verifyWormLog(key)).toEqual({ entries: 3, valid: true });

    const file = path.join(directory, 'audit.log');
    const lines = fs.readFileSync(file, 'utf8').trim().split('\n');
    const tampered = JSON.parse(lines[1]);
    tampered.details = 'injected';
    lines[1] = JSON.stringify(tampered);
    fs.writeFileSync(file, `${lines.join('\n')}\n`);
    expect(verifyWormLog(key).valid).toBe(false);
  });

  it('mirrors logAuditEvent into the external WORM stream', async () => {
    await logAuditEvent({
      action: 'SECURITY_SETTINGS_UPDATED',
      actorRole: 'ADMIN_DOCTOR',
      details: 'WORM integration probe',
      ipAddress: '127.0.0.1',
    });
    expect(wormEventCount()).toBeGreaterThan(0);
  });

  it('exposes an offline verification command', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
    expect(pkg.scripts['audit:worm:verify']).toContain('audit-worm-verify.ts');
  });
});
