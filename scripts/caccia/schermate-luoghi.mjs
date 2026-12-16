import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

/**
 * Rigenera le schermate dei luoghi dopo una modifica alla mappa.
 *
 * Avvia il banco E2E (backend H2 in memoria + dev server Angular), apre una
 * partita CACCIA vera e lancia `e2e/autotest/caccia-luoghi.spec.ts`.
 */
const env = {
  ...process.env,
  AT_FRONTEND: 'http://127.0.0.1:4297',
  AT_BACKEND: 'http://127.0.0.1:8097',
  AT_SECRET: 'e2e-control-secret-0000000000000000',
  E2E_FRONTEND_PORT: '4297',
  E2E_BACKEND_PORT: '8097',
};

const version = readFileSync('VERSION', 'utf8').trim();
const jar = `apps/backend/target/quizzone-be-${version}.jar`;
if (!env.E2E_BACKEND_JAR && existsSync(jar)) env.E2E_BACKEND_JAR = jar;

const result = spawnSync(
  'npx',
  ['playwright', 'test', 'e2e/autotest/caccia-luoghi.spec.ts', '--workers=1'],
  { stdio: 'inherit', env, shell: true },
);
process.exit(result.status ?? 1);
