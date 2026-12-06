import { defineConfig } from 'playwright/test';
import { fileURLToPath } from 'node:url';

const qui = fileURLToPath(new URL('.', import.meta.url));
// Ogni giro di Playwright è un client diverso: senza questo, il rate limit per
// IP del server di sviluppo (voluto) fa fallire la seconda esecuzione sulla
// stessa macchina. In produzione l'IP arriva da Cloudflare.
const ipTest = `10.99.${Math.floor(Math.random() * 200)}.${Math.floor(Math.random() * 200)}`;

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4321',
    trace: 'retain-on-failure',
    video: 'off',
    extraHTTPHeaders: { 'x-forwarded-for': ipTest },
  },
  webServer: {
    command: 'node dev.mjs --port 4321',
    cwd: qui,
    url: 'http://127.0.0.1:4321/api/health',
    timeout: 30_000,
    // In un percorso Windows normale Playwright avvia il server da solo. Qui
    // (workspace UNC) il comando passa da cmd.exe, che non accetta la UNC: il
    // server si può avviare a mano e questa riga evita un falso errore.
    reuseExistingServer: true,
  },
  projects: [
    { name: '390', use: { viewport: { width: 390, height: 844 } } },
    { name: '1280', use: { viewport: { width: 1280, height: 800 } } },
  ],
});
