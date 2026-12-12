import { defineConfig, devices } from 'playwright/test';
import { checkFreeDiskSpace, checkFreeRam } from './e2e/disk-space';
import { BACKEND_PORT, FRONTEND_PORT } from './e2e/ports';

// Al caricamento della config, quindi prima dei webServer: un disco pieno o la
// RAM esaurita devono fallire subito e dire il perché, non sembrare un browser
// chiuso a metà corsa.
checkFreeDiskSpace();
checkFreeRam();

const staticMode = process.env.E2E_STATIC === '1';
const dbName = process.env.E2E_DB_NAME || `quizzone-e2e-${BACKEND_PORT}`;

export default defineConfig({
  testDir: './e2e',
  // I baselines devono valere su Windows e Linux: niente suffisso di piattaforma.
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: Number(process.env.E2E_WORKERS) || 1,
  outputDir: process.env.E2E_OUTPUT_DIR || 'test-results',
  reporter: [['list']],
  // I tre progetti dei bug iPhone vivono in `e2e/webkit/`: girano solo su
  // WebKit (iPhone 14 e iPhone SE), non sulla suite desktop.
  projects: [
    {
      name: 'chromium',
      testIgnore: /webkit\//,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'webkit-iphone-14',
      testMatch: /webkit\/.*\.spec\.ts/,
      use: { ...devices['iPhone 14'], browserName: 'webkit' },
    },
    {
      name: 'webkit-iphone-se',
      testMatch: /webkit\/.*\.spec\.ts/,
      use: { ...devices['iPhone SE'], browserName: 'webkit' },
    },
  ],
  use: {
    baseURL: `http://127.0.0.1:${FRONTEND_PORT}`,
    trace: 'retain-on-failure',
    // Il disco della macchina E2E può essere quasi pieno: i video delle 55
    // prove si accumulano e le scritture falliscono con ENOSPC, che Playwright
    // riporta come "browser closed". Il trace resta per i fallimenti.
    video: 'off',
  },
  // Su Windows il webServer passa da cmd.exe: se il progetto sta su un
  // percorso UNC cmd parte in C:\Windows e non trova gli script. In quel caso
  // backend e static server si avviano a mano e questa lista si spegne.
  webServer: process.env.E2E_NO_WEBSERVER === '1' ? undefined : [
    {
      command: 'node scripts/e2e/backend.mjs',
      url: `http://127.0.0.1:${BACKEND_PORT}/health`,
      timeout: 240_000,
      reuseExistingServer: false,
      env: {
        SERVER_PORT: String(BACKEND_PORT),
        SERVER_ADDRESS: '127.0.0.1',
        // Ogni shard ha il proprio processo JVM e il proprio H2 in memoria.
        DB_URL: `jdbc:h2:mem:${dbName};DB_CLOSE_DELAY=-1`,
        CONTROL_SECRET: 'e2e-control-secret-0000000000000000',
        ALLOWED_ORIGINS: `http://127.0.0.1:${FRONTEND_PORT},http://localhost:${FRONTEND_PORT}`,
        // Un'altra build Maven nella stessa cartella riscrive target/classes e
        // devtools riavvierebbe il backend a metà prova: l'H2 in memoria si
        // svuoterebbe e i telefoni riceverebbero 410 sulla sessione.
        SPRING_DEVTOOLS_RESTART_ENABLED: 'false',
        // La C-4 Playwright deve raccogliere un tesoro senza conoscere le
        // posizioni nascoste: il server mette il primo sulla partenza solo E2E.
        QUIZZONE_CACCIA_E2E_NEAR_START: 'true',
        // Solo la prova T-5 lo accende: fissa il tema «Colonne sonore», che il
        // sorteggio darebbe una volta su dieci. Vuoto = pin spento.
        QUIZZONE_MUSIC_THEME: process.env.QUIZZONE_MUSIC_THEME ?? '',
        // Gli shard passano un jar già compilato; senza, il launcher usa Maven.
        E2E_BACKEND_JAR: process.env.E2E_BACKEND_JAR ?? '',
      },
    },
    {
      command: staticMode
        ? 'node scripts/e2e/static-server.mjs'
        : `npx ng serve --port ${FRONTEND_PORT} --host 127.0.0.1`,
      cwd: staticMode ? undefined : 'apps/frontend',
      url: `http://127.0.0.1:${FRONTEND_PORT}/tv`,
      timeout: 240_000,
      reuseExistingServer: false,
      // La shell può esportare PORT=0: Angular lo preferisce a --port e
      // sceglierebbe una porta casuale, facendo scadere l'attesa di Playwright.
      env: {
        BE_PORT: String(BACKEND_PORT),
        PORT: String(FRONTEND_PORT),
        E2E_STATIC_DIR: 'apps/frontend/dist/quizzone-fe/browser',
      },
    },
  ],
});
