#!/usr/bin/env node
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'medscript-e2e-'));
const dbPath = path.join(tmpDir, 'sqlite.db');
const telemetryPath = path.join(tmpDir, 'telemetry.db');
const cctvPath = path.join(tmpDir, 'cctv.db');

const majorNodeVersion = Number(process.versions.node.split('.')[0] || 0);
const bundledNode = path.join(process.cwd(), 'runtime', 'node', 'bin', 'node');
const nodeBin =
  majorNodeVersion < 20 && fs.existsSync(bundledNode)
    ? bundledNode
    : process.execPath;

const env = {
  ...process.env,
  NODE_ENV: 'production',
  PORT: process.env.E2E_PORT || '3199',
  HOSTNAME: '127.0.0.1',
  DATABASE_PATH: dbPath,
  EDGE_DATABASE_PATH: telemetryPath,
  DEVICE_TELEMETRY_DB_PATH: telemetryPath,
  CCTV_DATABASE_PATH: cctvPath,
  MEDSCRIPT_DOCTOR_KEY_DIR: path.join(tmpDir, 'doctor-keys'),
  MEDSCRIPT_AUDIT_WORM_DIR: path.join(tmpDir, 'audit-worm'),
  MEDSCRIPT_KMS_KEY: process.env.MEDSCRIPT_KMS_KEY || crypto.randomBytes(32).toString('hex'),
  MEDSCRIPT_PHI_KEY: process.env.MEDSCRIPT_PHI_KEY || crypto.randomBytes(32).toString('hex'),
  CLINICAL_SEAL_KEY: process.env.CLINICAL_SEAL_KEY || crypto.randomBytes(32).toString('hex'),
  INTERNAL_GATEWAY_SECRET: process.env.INTERNAL_GATEWAY_SECRET || crypto.randomBytes(32).toString('hex'),
};
delete env.MEDSCRIPT_DEMO_SEED;
delete env.MEDSCRIPT_ALLOW_SIMULATED_CCTV;
delete env.ENABLE_CITADEL_MODE;
delete env.ENABLE_LAN_MIRRORING;
delete env.ENABLE_MESH_REPLICATION;
delete env.ENABLE_STATE_ACTOR_ENCLAVE;
delete env.ENABLE_EXPERIMENTAL_DEFENSE_MODULES;

const child = spawn(nodeBin, [path.join(process.cwd(), 'server.js')], {
  cwd: process.cwd(),
  env,
  stdio: 'inherit',
});

let cleanedUp = false;
function cleanup() {
  if (cleanedUp) return;
  cleanedUp = true;
  try {
    child.kill('SIGTERM');
  } catch {}
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {}
}

process.on('SIGINT', () => {
  cleanup();
  process.exit(0);
});
process.on('SIGTERM', () => {
  cleanup();
  process.exit(0);
});
process.on('exit', cleanup);

child.on('exit', (code) => {
  cleanup();
  process.exit(code ?? 0);
});
