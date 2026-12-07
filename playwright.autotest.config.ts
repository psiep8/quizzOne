import { defineConfig } from 'playwright/test';

/**
 * Banco del collaudo autonomo.
 *
 * Non avvia nessun server: usa i dev server locali già in ascolto
 * (frontend 4200, backend 8080). Le prove girano in serie, una partita alla
 * volta, con screenshot e misure scritte in docs/test-autonomo/.
 */
export default defineConfig({
  testDir: './e2e/autotest',
  timeout: 300_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: 'test-results/autotest',
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  use: {
    baseURL: process.env.AT_FRONTEND || 'http://127.0.0.1:4200',
    trace: 'off',
    video: 'off',
    actionTimeout: 20_000,
  },
});
