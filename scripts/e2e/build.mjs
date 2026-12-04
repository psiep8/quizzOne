// Prepara una volta sola gli artefatti della suite veloce:
// - frontend statico in configurazione development (il build di produzione
//   elimina `window.ng`, che i test usano per pilotare la TV);
// - jar backend (gli shard lo avviano in processi Java separati).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const frontendIndex = join(rootDir, 'apps', 'frontend', 'dist', 'quizzone-fe', 'browser', 'index.html');
const backendTarget = join(rootDir, 'apps', 'backend', 'target');

function backendJar() {
  if (!existsSync(backendTarget)) return null;
  const jars = readdirSync(backendTarget)
    .filter((name) => name.endsWith('.jar') && !name.endsWith('-sources.jar') && !name.endsWith('-javadoc.jar'))
    .map((name) => join(backendTarget, name))
    .filter((path) => statSync(path).isFile())
    .sort((a, b) => statSync(b).size - statSync(a).size);
  return jars[0] ?? null;
}

function run(command, args) {
  console.log(`[E2E build] ${command} ${args.join(' ')}`);
  // Solo `npm` è un .cmd e ha bisogno della shell; node invece va lanciato
  // diretto: passandolo per cmd.exe il percorso con lo spazio
  // («C:\Program Files\nodejs\node.exe») veniva spezzato e il comando falliva.
  const shell = command === 'npm' && process.platform === 'win32';
  execFileSync(command, args, { cwd: rootDir, stdio: 'inherit', shell });
}

/** Ritorna il percorso del jar; con E2E_SKIP_BUILD=1 usa gli artefatti presenti. */
export function ensureBuild() {
  const skip = process.env.E2E_SKIP_BUILD === '1';
  if (!skip || !existsSync(frontendIndex)) {
    if (!skip) run('npm', ['run', 'build', '--workspace', 'quizzone-fe', '--', '--configuration', 'development']);
  }
  if (!existsSync(frontendIndex)) {
    throw new Error(
      `Build frontend assente: ${frontendIndex}. Esegui "npm run build:frontend" o togli E2E_SKIP_BUILD=1.`,
    );
  }

  let jar = backendJar();
  if (!skip || !jar) {
    if (!skip) run(process.execPath, ['scripts/mvn.mjs', '-DskipTests', 'package']);
    jar = backendJar();
  }
  if (!jar) {
    throw new Error(
      'Jar backend assente in apps/backend/target. Esegui "npm run build:backend" o togli E2E_SKIP_BUILD=1.',
    );
  }
  console.log(`[E2E build] frontend: ${frontendIndex}`);
  console.log(`[E2E build] backend: ${jar}`);
  return { frontendIndex, jar };
}
