import fs from 'fs';
import { defineConfig } from '@playwright/test';

const e2ePort = Number(process.env.E2E_PORT || 3199);
const baseURL = process.env.E2E_BASE_URL || `https://127.0.0.1:${e2ePort}`;

const cachedHeadlessShell =
  '/home/alpha/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const launchExecutable = fs.existsSync(cachedHeadlessShell) ? cachedHeadlessShell : undefined;

export default defineConfig({
  testDir: './test/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [['list']],
  use: {
    baseURL,
    ignoreHTTPSErrors: true,
    serviceWorkers: 'block',
    headless: true,
    acceptDownloads: true,
    launchOptions: {
      ...(launchExecutable ? { executablePath: launchExecutable } : {}),
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    },
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'node scripts/e2e-server.js',
        url: `${baseURL}/trust`,
        ignoreHTTPSErrors: true,
        reuseExistingServer: false,
        timeout: 60_000,
      },
});
