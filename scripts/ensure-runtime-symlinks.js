#!/usr/bin/env node

/**
 * Ensures node_modules/.bin symlinks point to the bundled Node runtime only
 * when its major version matches .nvmrc, preventing stale runtimes from
 * shadowing the active Node 22 toolchain.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const runtimeBin = path.join(projectRoot, 'runtime', 'node', 'bin');
const nodeModulesBin = path.join(projectRoot, 'node_modules', '.bin');
const nvmrcPath = path.join(projectRoot, '.nvmrc');

function getRuntimeMatchesPinnedMajor() {
  const runtimeNode = path.join(runtimeBin, 'node');
  if (!fs.existsSync(runtimeNode)) return false;
  if (!fs.existsSync(nvmrcPath)) return true;

  const pinned = fs.readFileSync(nvmrcPath, 'utf8').trim().replace(/^v/, '');
  const pinnedMajor = pinned.split('.')[0];
  if (!pinnedMajor) return true;

  try {
    const version = execFileSync(runtimeNode, ['-v'], { encoding: 'utf8' }).trim().replace(/^v/, '');
    return version.split('.')[0] === pinnedMajor;
  } catch {
    return false;
  }
}

const binaries = ['node', 'npm', 'npx'];

if (fs.existsSync(runtimeBin) && getRuntimeMatchesPinnedMajor()) {
  if (!fs.existsSync(nodeModulesBin)) {
    fs.mkdirSync(nodeModulesBin, { recursive: true });
  }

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
} else if (fs.existsSync(nodeModulesBin)) {
  // Remove stale bundled runtime symlinks that no longer match .nvmrc
  for (const bin of binaries) {
    const linkPath = path.join(nodeModulesBin, bin);
    try {
      if (fs.lstatSync(linkPath).isSymbolicLink()) {
        const dest = fs.readlinkSync(linkPath);
        if (dest.includes(path.join('runtime', 'node', 'bin'))) {
          fs.unlinkSync(linkPath);
        }
      }
    } catch {}
  }
}
