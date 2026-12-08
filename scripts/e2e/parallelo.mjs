// Shard Playwright isolati: ogni processo ha porta frontend, porta backend,
// database H2 e output propri. I test @frame restano fuori dagli shard e
// girano per primi, da soli, sul build di produzione.
//
// Due scelte reggono i tempi della corsa piena:
// - `ingressi.spec.ts` misura i frame (`framesOver50 === 0`) e da solo pesa
//   più di dieci minuti: i suoi test N-10 stanno in un processo loro, così
//   nessun altro test gli ruba CPU e la misura resta valida anche se gli altri
//   shard lavorano.
// - il resto dei file è bilanciato per **durata misurata**, non per numero di
//   test: `--shard` di Playwright divide per numero di test e lasciava N-10
//   insieme ad altri dieci.
//
// Un worker per shard, sempre: due test nello stesso backend si contendono la
// partita attiva (`/games/active`, localStorage gameId) e sotto carico fanno
// fallire Azzardo e N-06. Gli shard in più sono processi separati, ognuno con
// il proprio backend.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { rigaRossi, uscitaFinale } from './verdetto.mjs';
import { eseguiShard } from './shard-run.mjs';
import { cpus, freemem, totalmem } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureBuild } from './build.mjs';
import { cleanupPorts } from './port-utils.mjs';
import { attendiQuiete } from './quiete.mjs';
import { balance, buildUnits, rootSpecs } from './plan.mjs';

const rootDir = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const requested = Number(process.env.E2E_SHARDS || 0);
const freeGb = freemem() / 1024 ** 3;
const totalGb = totalmem() / 1024 ** 3;
// Ogni shard avvia un backend, un Chromium e fino a 20 contesti: sotto 2 GB
// liberi per shard si riduce, invece di riempire la macchina di swap. Windows
// chiama «libera» solo la RAM davvero a zero e conta la cache in standby come
// occupata, quindi il conto usa anche il 40% della RAM totale, che il sistema
// può recuperare.
const usableGb = Math.max(freeGb, totalGb * 0.4);
const byRam = freeGb < 3 ? 1 : Math.max(1, Math.floor(usableGb / 2));
const byCpu = Math.max(1, Math.floor(cpus().length / 2));
// Cinque shard per il resto della suite, che da solo vale più di quaranta
// minuti; i test che misurano foto, frame e timer girano prima, uno per volta.
// Tre shard in parallelo, non cinque: ogni shard è un backend + un frontend
// completi, e con cinque il bootstrap della TV (`.pairing-code`) scadeva a
// volte sotto carico. `E2E_SHARDS` può alzarlo o abbassarlo a mano.
const shards = Math.max(1, Math.min(3, requested || 3, byRam, byCpu));
const frameRequested = process.argv.includes('--frame');
const frameArg = '@frame';
// Playwright si lancia con node e senza shell: con `shell: true` su Windows gli
// argomenti non vengono quotati, quindi uno spazio o una `|` dentro `--grep`
// spezzavano il comando («'frame' non è riconosciuto come comando»).
const require = createRequire(import.meta.url);
// `playwright/cli.js` non è esportato dal pacchetto: si passa dal package.json,
// che invece lo è.
const playwrightCli = resolve(
  require.resolve('playwright/package.json'),
  '..',
  'cli.js',
);

const units = buildUnits(rootSpecs(resolve(rootDir, 'e2e')));

const soloFrame = units.filter((unit) => unit.quiet);
const rest = units.filter((unit) => !unit.quiet);
// Prima la fase tranquilla, poi gli shard. I test N-10 misurano layout shift,
// ratio della foto e frame: con altre tre macchine da gioco accanto la foto del
// round a volte non arriva e la misura non vale. Girano quindi da soli, uno
// dietro l'altro, e solo dopo partono gli shard del resto della suite.
const quietGroups = soloFrame.map((unit) => ({ minutes: unit.minutes, units: [unit], workers: 1 }));
const groups = balance(rest, Math.max(1, shards)).map((group) => ({
  ...group,
  workers: 1,
}));

console.log(
  `[E2E] ${quietGroups.length + groups.length} processi (RAM libera ${freeGb.toFixed(1)} GB, `
  + `${cpus().length} CPU); frame esclusi dagli shard.`,
);
for (const group of quietGroups) {
  console.log(
    `[E2E] fase tranquilla: ${group.minutes.toFixed(1)} min stimati, `
    + `${group.units.map((unit) => unit.file).join(', ')}`,
  );
}
for (const [index, group] of groups.entries()) {
  console.log(
    `[E2E] shard ${index + 1}: ${group.minutes.toFixed(1)} min stimati, `
    + `${group.units.length} unità`,
  );
}

const { jar } = ensureBuild();
cleanupPorts([4295, 8095], { label: 'E2E' });

const frontendBase = Number(process.env.E2E_SHARD_FRONTEND_BASE) || 4300;
const backendBase = Number(process.env.E2E_SHARD_BACKEND_BASE) || 8100;
const outputRoot = 'test-results/shard';
const ports = [];

function argsFor(group) {
  const files = [...new Set(group.units.map((unit) => unit.file))];
  const args = [...files];
  const greps = group.units.map((unit) => unit.grep).filter(Boolean);
  const inverted = group.units.map((unit) => unit.grepInvert).filter(Boolean);
  if (greps.length) args.push('--grep', greps.join('|'));
  // Niente `|` negli argomenti: con `shell: true` su Windows la barra verticale
  // è una pipe di cmd.exe e il comando dopo di essa viene eseguito a parte
  // ("'frame' non è riconosciuto come comando"). Si passa quindi un solo
  // pattern: i test @frame stanno solo in ingressi.spec.ts, così l'unità che
  // esclude N-10 esclude già anche loro.
  args.push('--grep-invert', inverted.length ? inverted[0] : frameArg);
  return args;
}

async function run(args, env, label) {
  const { uscita, esito, rosso } = await eseguiShard({
    cli: playwrightCli,
    args,
    env,
    label,
    cwd: rootDir,
    logPath: `${outputRoot}-${label}.log`,
  });
  if (!rosso) return 0;
  rossi.push(label);
  console.error(`[E2E] ${label} rosso (uscita ${uscita}, esito ${esito ?? 'assente'})`);
  return 1;
}

let slot = 0;
function launch(group) {
  const index = slot;
  slot += 1;
  const frontend = frontendBase + index * 10;
  const backend = backendBase + index * 10;
  const label = `shard-${index + 1}`;
  ports.push([frontend, backend]);
  cleanupPorts([frontend, backend], { label: 'E2E' });
  // Un'unità può chiedere variabili sue (il pin del tema T-5): valgono per il
  // solo backend di questo processo.
  const extraEnv = Object.assign({}, ...group.units.map((unit) => unit.env ?? {}));
  const finished = run(
    [
      ...argsFor(group),
      `--workers=${group.workers}`,
      `--output=test-results/${label}`,
    ],
    {
      E2E_STATIC: '1',
      E2E_BACKEND_JAR: jar,
      E2E_SKIP_BUILD: '1',
      E2E_FRONTEND_PORT: String(frontend),
      E2E_BACKEND_PORT: String(backend),
      E2E_DB_NAME: `quizzone-e2e-${backend}`,
      E2E_OUTPUT_DIR: `test-results/${label}`,
      ...extraEnv,
    },
    label,
  );
  // Il verdetto non può fidarsi del solo codice d'uscita: nel giro del 4
  // dicembre lo shard 13 ha scritto `1 failed` ma il processo è risultato
  // uscire con 0. Si leggono quindi entrambi, e basta un segnale rosso.
  // Il verdetto e l'eventuale riga rossa li produce `run`.
  return finished;
}

/** Shard e fasi chiuse in rosso, per il riepilogo finale. */
const rossi = [];

/** Esito dichiarato da Playwright nel log dello shard. */
let code = 0;

// Il budget frame si misura per primo, a macchina ferma. Il 6 dicembre 2026,
// dopo un'ora di shard, N-10b dava 16 frame oltre 50 ms (max 117) e D2 un
// frame a 50,4 ms; gli stessi test da soli stavano a 33 ms. Non era il
// disegno: era la macchina ancora calda. Qui si parte dal build appena fatto,
// con l'attesa che nessun backend o browser del giro precedente sia vivo.
if (frameRequested) {
  cleanupPorts([4295, 8095], { label: 'E2E frame' });
  await attendiQuiete();
  code = await run(
    ['--grep', frameArg, '--workers=1', '--output=test-results/frame'],
    {
      E2E_STATIC: '1',
      E2E_BACKEND_JAR: jar,
      E2E_SKIP_BUILD: '1',
      E2E_FRONTEND_PORT: '4295',
      E2E_BACKEND_PORT: '8095',
      E2E_DB_NAME: 'quizzone-e2e-frame',
      E2E_OUTPUT_DIR: 'test-results/frame',
    },
    'frame',
  );
  cleanupPorts([4295, 8095], { label: 'E2E frame' });
  // Anche le fasi tranquille misurano frame e layout shift: si aspetta che il
  // backend e il browser del frame siano davvero usciti.
  await attendiQuiete();
}

// Fase tranquilla: un processo per volta, con la macchina libera. Un rosso non
// ferma il giro: si raccolgono tutti i fallimenti e si chiude con 1 alla fine.
for (const group of quietGroups) {
  if ((await launch(group)) !== 0) code = 1;
}

{
  const results = await Promise.all(groups.map((group) => launch(group)));
  if (results.some((value) => value !== 0)) code = 1;
}

cleanupPorts(ports.flat(), { label: 'E2E' });

const riga = rigaRossi(rossi);
if (riga) console.error(riga);
code = uscitaFinale(rossi);

process.exit(code);
