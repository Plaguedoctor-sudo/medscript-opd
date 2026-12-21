import { configDefaults, defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    fileParallelism: false,
    setupFiles: ['./test/setup-staging.mjs'],
    // Playwright specs live in test/e2e and are run by `npm run test:e2e`.
    exclude: [...configDefaults.exclude, '**/.next/**', '**/.staging/**', 'test/e2e/**'],
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
});
