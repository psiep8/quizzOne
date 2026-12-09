import { defineConfig } from 'playwright/test';

/**
 * Solo le attese: il banco `/attesa-demo` non parla con il backend, quindi
 * questa configurazione avvia soltanto il dev server del frontend.
 * Uso: `npx ng serve --port 4300` poi `npx playwright test --config playwright.attesa.config.ts`.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: /attesa\.spec\.ts/,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.ATTESA_BASE_URL || 'http://127.0.0.1:4300',
    trace: 'retain-on-failure',
    video: 'off',
  },
});
