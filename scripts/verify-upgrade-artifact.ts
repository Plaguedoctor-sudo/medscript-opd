#!/usr/bin/env tsx
/**
 * M16 CLI: verify a signed update artifact before applying it, and optionally
 * rehearse the pre-upgrade rollback snapshot in isolation.
 */
import fs from 'fs';
import { sqlite } from '../src/db';
import { logAuditEvent } from '../src/lib/audit';
import { verifyReleaseArtifact, verifyRollbackPoint } from '../src/lib/system-upgrade/artifact-verification';

function arg(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : undefined;
}

const artifact = arg('--artifact');
const manifest = arg('--manifest');
const signature = arg('--signature');
const publicKeyPath = arg('--public-key');
const rollback = arg('--check-rollback');

if (!artifact || !manifest || !signature || !publicKeyPath) {
  console.error('USAGE: npx tsx scripts/verify-upgrade-artifact.ts --artifact <file> --manifest <json> --signature <hex|base64> --public-key <pem> [--check-rollback <snapshot.db>]');
  process.exit(1);
}

let publicKeyPem = '';
try { publicKeyPem = fs.readFileSync(publicKeyPath, 'utf8'); } catch {
  console.error('VERIFICATION FAILED: public key file unreadable');
  process.exit(1);
}

const result = verifyReleaseArtifact({ artifactPath: artifact, manifestPath: manifest, signature, publicKeyPem });
const rollbackResult = rollback ? verifyRollbackPoint(rollback) : null;
const ok = result.ok && (!rollbackResult || rollbackResult.ok);
console.log(JSON.stringify({ artifactVerified: result, rollbackRehearsal: rollbackResult, overall: ok ? 'PASS' : 'FAIL' }, null, 2));

void logAuditEvent({
  action: 'UPGRADE_ARTIFACT_VERIFICATION',
  actorRole: 'SYSTEM',
  details: `Signed update verification ${ok ? 'PASSED' : 'FAILED'}: ${result.reason || result.sha256}${rollbackResult ? `; rollback=${rollbackResult.ok ? 'ok' : rollbackResult.detail}` : ''}`,
  status: ok ? 'SUCCESS' : 'FAILURE',
}).finally(() => sqlite.close());

if (!ok) process.exitCode = 1;
