#!/usr/bin/env node

/**
 * Ensures node_modules/.bin symlinks point to the bundled Node 20 runtime
 * so npm scripts, Next.js, and Vitest run reproducibly across all environments.
 */

const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const runtimeBin = path.join(projectRoot, 'runtime', 'node', 'bin');
const nodeModulesBin = path.join(projectRoot, 'node_modules', '.bin');

if (fs.existsSync(runtimeBin)) {
  if (!fs.existsSync(nodeModulesBin)) {
    fs.mkdirSync(nodeModulesBin, { recursive: true });
  }

  const binaries = ['node', 'npm', 'npx'];
  for (const bin of binaries) {
    const target = path.join(runtimeBin, bin);
    const linkPath = path.join(nodeModulesBin, bin);
    if (fs.existsSync(target)) {
      try {
        if (fs.existsSync(linkPath) || fs.lstatSync(linkPath).isSymbolicLink()) {
          fs.unlinkSync(linkPath);
        }
      } catch {}
      try {
        fs.symlinkSync(path.relative(nodeModulesBin, target), linkPath);
      } catch (err) {
        // Fallback to copy if symlink is not permitted
        try {
          fs.copyFileSync(target, linkPath);
          fs.chmodSync(linkPath, 0o755);
        } catch {}
      }
    }
  }
}
