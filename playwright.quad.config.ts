import { defineConfig } from 'playwright/test';
import { BACKEND_PORT, FRONTEND_PORT } from './e2e/ports';

/**
 * Banco della sonda quad.
 *
 * Stesse regole del banco E2E — backend e frontend veri, H2 in memoria, segreto
 * di regia noto — ma su porte e cartella sue, così la sonda non tocca la serata
 * aperta sul dev server (4200/8080) e non entra nella suite `npm run test:e2e`.
 *
 * Il test legge il backend e il frontend da `AT_BACKEND` e `AT_FRONTEND`, gli
 * stessi nomi del collaudo autonomo: qui vengono impostati prima che i file di
 * test siano caricati.
 */
const dbName = process.env.E2E_DB_NAME || `quizzone-quad-${BACKEND_PORT}`;
process.env.AT_BACKEND ||= `http://127.0.0.1:${BACKEND_PORT}`;
process.env.AT_FRONTEND ||= `http://127.0.0.1:${FRONTEND_PORT}`;

export default defineConfig({
  testDir: './e2e/quad',
  timeout: 300_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  outputDir: 'test-results/quad',
  use: {
    baseURL: `http://127.0.0.1:${FRONTEND_PORT}`,
    trace: 'retain-on-failure',
    video: 'off',
    actionTimeout: 20_000,
  },
  webServer: [
    {
      command: 'node scripts/e2e/backend.mjs',
      url: `http://127.0.0.1:${BACKEND_PORT}/health`,
      timeout: 240_000,
      reuseExistingServer: false,
      env: {
        SERVER_PORT: String(BACKEND_PORT),
        SERVER_ADDRESS: '127.0.0.1',
        DB_URL: `jdbc:h2:mem:${dbName};DB_CLOSE_DELAY=-1`,
        CONTROL_SECRET: 'e2e-control-secret-0000000000000000',
        ALLOWED_ORIGINS: `http://127.0.0.1:${FRONTEND_PORT},http://localhost:${FRONTEND_PORT},http://anna.localhost:${FRONTEND_PORT},http://bruno.localhost:${FRONTEND_PORT},http://carlo.localhost:${FRONTEND_PORT}`,
        SPRING_DEVTOOLS_RESTART_ENABLED: 'false',
        E2E_BACKEND_JAR: process.env.E2E_BACKEND_JAR ?? '',
      },
    },
    {
      command: `npx ng serve --port ${FRONTEND_PORT} --host 127.0.0.1`,
      cwd: 'apps/frontend',
      url: `http://127.0.0.1:${FRONTEND_PORT}/tv`,
      timeout: 240_000,
      reuseExistingServer: false,
      env: {
        BE_PORT: String(BACKEND_PORT),
        PORT: String(FRONTEND_PORT),
      },
    },
  ],
});
