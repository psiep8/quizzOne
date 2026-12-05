// Prepara una volta sola gli artefatti della suite veloce:
// - frontend statico in configurazione development (il build di produzione
//   elimina `window.ng`, che i test usano per pilotare la TV);
// - jar backend (gli shard lo avviano in processi Java separati).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const frontendIndex = join(rootDir, 'apps', 'frontend', 'dist', 'quizzone-fe', 'browser', 'index.html');
const backendTarget = join(rootDir, 'apps', 'backend', 'target');
const versionFile = join(rootDir, 'VERSION');

/**
 * Fra i jar presenti sceglie quello della versione di gioco; se non c'è, il più
 * recente. Prima si ordinava per dimensione: il 5 dicembre 2026 un
 * `quizzone-be-3.9.1.jar` rimasto in `target/` era più grosso di cinque byte del
 * 4.0.0 appena compilato, e la suite intera girò sul backend vecchio senza dirlo.
 */
export function scegliJar(voci, version) {
  const jars = voci.filter(
    (voce) => voce.name.endsWith('.jar')
      && !voce.name.endsWith('-sources.jar')
      && !voce.name.endsWith('-javadoc.jar'),
  );
  const atteso = jars.find((voce) => voce.name === `quizzone-be-${version}.jar`);
  if (atteso) return atteso;
  return [...jars].sort((a, b) => b.mtimeMs - a.mtimeMs || b.size - a.size)[0] ?? null;
}

function backendJar(version) {
  if (!existsSync(backendTarget)) return null;
  const voci = readdirSync(backendTarget)
    .map((name) => {
      const path = join(backendTarget, name);
      const stat = statSync(path);
      return stat.isFile() ? { name, path, size: stat.size, mtimeMs: stat.mtimeMs } : null;
    })
    .filter(Boolean);
  const scelto = scegliJar(voci, version);
  if (!scelto) return null;
  const atteso = `quizzone-be-${version}.jar`;
  if (scelto.name !== atteso) {
    console.log(`[E2E build] nessun ${atteso} in target: uso ${scelto.name} (il più recente)`);
  }
  return scelto.path;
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

  const version = readFileSync(versionFile, 'utf8').trim();
  let jar = backendJar(version);
  if (!skip || !jar) {
    if (!skip) run(process.execPath, ['scripts/mvn.mjs', '-DskipTests', 'package']);
    jar = backendJar(version);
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
