#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const localNode = path.join(root, 'runtime', 'node', 'bin', 'node');
const runtimeBin = path.dirname(localNode);

const [major] = process.versions.node.split('.').map(Number);
if (major < 20 && fs.existsSync(localNode)) {
  const res = spawnSync(localNode, [__filename, ...process.argv.slice(2)], {
    cwd: root,
    stdio: 'inherit',
    env: {
      ...process.env,
      PATH: `${runtimeBin}:${process.env.PATH || ''}`,
      XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME || '/tmp',
      XDG_CACHE_HOME: process.env.XDG_CACHE_HOME || '/tmp',
    },
  });
  process.exit(res.status ?? 1);
}

const playwrightCli = path.join(root, 'node_modules', '@playwright', 'test', 'cli.js');
const result = spawnSync(process.execPath, [playwrightCli, 'test', ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
  env: {
    ...process.env,
    PATH: major < 20 && fs.existsSync(runtimeBin) ? `${runtimeBin}:${process.env.PATH || ''}` : process.env.PATH,
    XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME || '/tmp',
    XDG_CACHE_HOME: process.env.XDG_CACHE_HOME || '/tmp',
  },
});

process.exit(result.status ?? 1);
