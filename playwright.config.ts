import { defineConfig } from 'playwright/test';
import { checkFreeDiskSpace } from './e2e/disk-space';
import { BACKEND_PORT, FRONTEND_PORT } from './e2e/ports';

// Al caricamento della config, quindi prima dei webServer: un disco pieno deve
// fallire subito e dire il perché, non sembrare un browser chiuso a metà corsa.
checkFreeDiskSpace();

export default defineConfig({
  testDir: './e2e',
  // I baselines devono valere su Windows e Linux: niente suffisso di piattaforma.
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${FRONTEND_PORT}`,
    trace: 'retain-on-failure',
    // Il disco della macchina E2E può essere quasi pieno: i video delle 55
    // prove si accumulano e le scritture falliscono con ENOSPC, che Playwright
    // riporta come "browser closed". Il trace resta per i fallimenti.
    video: 'off',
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
        DB_URL: 'jdbc:h2:mem:pubgame-e2e;DB_CLOSE_DELAY=-1',
        CONTROL_SECRET: 'e2e-control-secret-0000000000000000',
        ALLOWED_ORIGINS: `http://127.0.0.1:${FRONTEND_PORT},http://localhost:${FRONTEND_PORT}`,
        // Un'altra build Maven nella stessa cartella riscrive target/classes e
        // devtools riavvierebbe il backend a metà prova: l'H2 in memoria si
        // svuoterebbe e i telefoni riceverebbero 410 sulla sessione.
        SPRING_DEVTOOLS_RESTART_ENABLED: 'false',
        // La C-4 Playwright deve raccogliere un tesoro senza conoscere le
        // posizioni nascoste: il server mette il primo sulla partenza solo E2E.
        PUBGAME_CACCIA_E2E_NEAR_START: 'true',
      },
    },
    {
      command: `npx ng serve --port ${FRONTEND_PORT} --host 127.0.0.1`,
      cwd: 'apps/frontend',
      url: `http://127.0.0.1:${FRONTEND_PORT}/tv`,
      timeout: 240_000,
      reuseExistingServer: false,
      // La shell può esportare PORT=0: Angular lo preferisce a --port e
      // sceglierebbe una porta casuale, facendo scadere l'attesa di Playwright.
      env: { BE_PORT: String(BACKEND_PORT), PORT: String(FRONTEND_PORT) },
    },
  ],
});
