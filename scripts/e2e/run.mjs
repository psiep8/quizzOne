// Comandi E2E con il server giusto:
//   fix   -> solo gli spec cambiati (dev server, comodo mentre si lavora)
//   smoke -> un test per area sul build di produzione
//   frame -> budget frame, da solo, sul build di produzione
//   full  -> suite intera con shard (parallelo.mjs) e frame isolati
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureBuild } from './build.mjs';
import { cleanupPorts } from './port-utils.mjs';
import { attendiQuiete } from './quiete.mjs';

const rootDir = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const mode = process.argv[2] ?? 'full';
const extra = process.argv.slice(3);
const frontendPort = Number(process.env.E2E_FRONTEND_PORT) || 4295;
const backendPort = Number(process.env.E2E_BACKEND_PORT) || 8095;

function playwright(args, env = {}) {
  const result = spawnSync('npx', ['playwright', 'test', ...args], {
    cwd: rootDir,
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, ...env },
  });
  return result.status ?? 1;
}

function staticEnv(jar, output) {
  return {
    E2E_STATIC: '1',
    E2E_BACKEND_JAR: jar,
    E2E_SKIP_BUILD: '1',
    E2E_FRONTEND_PORT: String(frontendPort),
    E2E_BACKEND_PORT: String(backendPort),
    E2E_DB_NAME: `quizzone-e2e-${backendPort}`,
    E2E_OUTPUT_DIR: output,
  };
}

cleanupPorts([frontendPort, backendPort], { label: 'E2E' });

if (mode === 'fix') {
  // La config usa il dev server: qui non serve compilare il bundle di produzione.
  const status = playwright(['--only-changed=origin/main', '--workers=1', ...extra]);
  process.exit(status);
}

if (mode === 'full') {
  const status = spawnSync(process.execPath, ['scripts/e2e/parallelo.mjs', '--frame', ...extra], {
    cwd: rootDir,
    stdio: 'inherit',
  }).status;
  process.exit(status ?? 1);
}

if (mode !== 'smoke' && mode !== 'frame') {
  console.error(`[E2E] modo sconosciuto: ${mode}. Usa fix, smoke, frame o full.`);
  process.exit(2);
}

const { jar } = ensureBuild();
// Il build può essere lungo: un server rimasto da una corsa interrotta non
// deve rubare la porta a questa.
cleanupPorts([frontendPort, backendPort], { label: 'E2E' });
// Il budget frame vale solo a macchina ferma: qui `e2e:frame` parte da solo,
// ma può trovare browser o backend di un giro precedente ancora in chiusura.
if (mode === 'frame') await attendiQuiete();
const args = [
  '--grep',
  '@' + mode,
  '--workers=1',
  ...extra,
];
const status = playwright(args, staticEnv(jar, `test-results/${mode}`));
process.exit(status);
