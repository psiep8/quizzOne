// Shard Playwright isolati: ogni processo ha porta frontend, porta backend,
// database H2 e output propri. I test @frame restano fuori dagli shard e
// girano dopo, da soli, sul build di produzione.
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { cpus, freemem } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureBuild } from './build.mjs';
import { cleanupPorts } from './port-utils.mjs';

const rootDir = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const requested = Number(process.env.E2E_SHARDS || 0);
const freeGb = freemem() / 1024 ** 3;
// Ogni shard avvia un backend, un Chromium e fino a 20 contesti: sotto 2 GB
// liberi per shard si riduce, invece di riempire la macchina di swap.
const byRam = Math.max(1, Math.floor(freeGb / 2));
const byCpu = Math.max(1, Math.floor(cpus().length / 2));
const shards = Math.max(
  1,
  Math.min(3, requested || 3, byRam, byCpu),
);
const frameRequested = process.argv.includes('--frame');

console.log(
  `[E2E] ${shards} shard (RAM libera ${freeGb.toFixed(1)} GB, ${cpus().length} CPU); `
  + 'frame esclusi dagli shard.',
);

const { jar } = ensureBuild();
cleanupPorts([4295, 8095], { label: 'E2E' });

const frontendBase = Number(process.env.E2E_SHARD_FRONTEND_BASE) || 4300;
const backendBase = Number(process.env.E2E_SHARD_BACKEND_BASE) || 8100;
const outputRoot = 'test-results/shard';
const ports = [];

function run(args, env, label) {
  const logPath = `${outputRoot}-${label}.log`;
  const log = createWriteStream(logPath, { flags: 'w' });
  const child = spawn('npx', ['playwright', 'test', ...args], {
    cwd: rootDir,
    env: { ...process.env, ...env },
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const prefix = (chunk) => {
    const text = chunk.toString();
    log.write(text);
    for (const line of text.split(/\r?\n/)) if (line) console.log(`[${label}] ${line}`);
  };
  child.stdout.on('data', prefix);
  child.stderr.on('data', prefix);
  return new Promise((resolveCode) => {
    child.on('error', (error) => {
      log.write(`${error.stack ?? error.message}\n`);
      resolveCode(1);
    });
    child.on('exit', (code) => {
      log.end();
      resolveCode(code ?? 1);
    });
  });
}

let code = 0;
if (shards === 1) {
  cleanupPorts([frontendBase, backendBase], { label: 'E2E' });
  ports.push([frontendBase, backendBase]);
  code = await run(
    ['--workers=1', '--grep-invert', '@frame', '--output=test-results/shard-1'],
    {
      E2E_STATIC: '1',
      E2E_BACKEND_JAR: jar,
      E2E_SKIP_BUILD: '1',
      E2E_FRONTEND_PORT: String(frontendBase),
      E2E_BACKEND_PORT: String(backendBase),
      E2E_DB_NAME: `pubgame-e2e-${backendBase}`,
      E2E_OUTPUT_DIR: 'test-results/shard-1',
    },
    'shard-1',
  );
} else {
  const jobs = [];
  for (let index = 0; index < shards; index += 1) {
    const frontend = frontendBase + index * 10;
    const backend = backendBase + index * 10;
    ports.push([frontend, backend]);
    cleanupPorts([frontend, backend], { label: 'E2E' });
    jobs.push(
      run(
        [
          `--shard=${index + 1}/${shards}`,
          '--workers=1',
          '--grep-invert',
          '@frame',
          `--output=test-results/shard-${index + 1}`,
        ],
        {
          E2E_STATIC: '1',
          E2E_BACKEND_JAR: jar,
          E2E_SKIP_BUILD: '1',
          E2E_FRONTEND_PORT: String(frontend),
          E2E_BACKEND_PORT: String(backend),
          E2E_DB_NAME: `pubgame-e2e-${backend}`,
          E2E_OUTPUT_DIR: `test-results/shard-${index + 1}`,
        },
        `shard-${index + 1}`,
      ),
    );
  }
  const results = await Promise.all(jobs);
  code = results.some((value) => value !== 0) ? 1 : 0;
}

cleanupPorts(ports.flat(), { label: 'E2E' });

if (code === 0 && frameRequested) {
  cleanupPorts([4295, 8095], { label: 'E2E frame' });
  const result = await run(
    ['--grep', '@frame', '--workers=1', '--output=test-results/frame'],
    {
      E2E_STATIC: '1',
      E2E_BACKEND_JAR: jar,
      E2E_SKIP_BUILD: '1',
      E2E_FRONTEND_PORT: '4295',
      E2E_BACKEND_PORT: '8095',
      E2E_DB_NAME: 'pubgame-e2e-frame',
      E2E_OUTPUT_DIR: 'test-results/frame',
    },
    'frame',
  );
  cleanupPorts([4295, 8095], { label: 'E2E frame' });
  code = result;
}

process.exit(code);
