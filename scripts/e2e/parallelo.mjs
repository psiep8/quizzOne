// Shard Playwright isolati: ogni processo ha porta frontend, porta backend,
// database H2 e output propri. I test @frame restano fuori dagli shard e
// girano dopo, da soli, sul build di produzione.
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
import { createWriteStream, readdirSync, readFileSync } from 'node:fs';
import { cpus, freemem, totalmem } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureBuild } from './build.mjs';
import { cleanupPorts } from './port-utils.mjs';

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

/** Minuti per spec misurati con tre shard (tabella di docs/SETUP-LOCALE.md). */
const WEIGHTS_MINUTES = {
  'ingressi.spec.ts': 14.6,
  'timeline-b5-n23.spec.ts': 5.5,
  'quiz-quattro-manche.spec.ts': 6.5,
  'liste-squadre.spec.ts': 4.4,
  't3-speed-arena.spec.ts': 2.5,
  'classifica-film.spec.ts': 3.7,
  'sette-mezzo.spec.ts': 3.5,
  'tv-telefoni.spec.ts': 2.6,
  'musica-5-manche.spec.ts': 2.3,
  'caccia-c4.spec.ts': 2,
  'musica-colonne-sonore.spec.ts': 2,
  'musica-vinile.spec.ts': 2,
  'azzardo-refresh.spec.ts': 1.3,
  'sette-mezzo-refresh.spec.ts': 1,
  'riepilogo.spec.ts': 0.8,
  'time-buzzer-riepilogo.spec.ts': 0.2,
};

/**
 * Unità che con altri shard accanto non valgono: misurano un tempo, aspettano
 * un ingresso o un reveal, oppure giocano una serata intera. Girano una per
 * volta nella fase tranquilla, prima degli shard, invece di allungare le attese
 * di tutti i giorni.
 *
 * - N-10 ingressi/photo/frame: la foto del round può non arrivare.
 * - N-07 Musica: cinque manche di fila; sotto carico il reveal della TV slitta.
 * - M-01 Sette e Mezzo: tavolo vero rifrescato a metà mano; sotto carico la
 *   TV non ridisegna il banco entro l'attesa.
 * - B5/N-23 a 4 squadre: la serata intera più corta, quella che sotto carico
 *   sfora il limite del test.
 * - T-5 Colonne sonore: ha bisogno del pin del tema (env per il solo processo),
 *   quindi non può stare in uno shard con gli altri.
 *
 * Gli altri test N-10 (Cavallo, badge, card, rullo) misurano solo layout shift e
 * sono passati anche sotto carico: restano negli shard.
 */
const QUIET_UNITS = [
  {
    file: 'e2e/ingressi.spec.ts',
    grep: 'N-10: ingressi',
    minutes: 6,
    quiet: true,
  },
  {
    file: 'e2e/ingressi.spec.ts',
    grep: 'la cornice di Indovina chi non si allarga',
    minutes: 2,
    quiet: true,
  },
  {
    // Misura il layout del rullo (nomi diversi in 5,5 s) con la CPU rallentata
    // di proposito: con altri shard accanto il nastro avanza di meno e la
    // misura non vale più.
    file: 'e2e/ingressi.spec.ts',
    grep: 'N-10: rullo categorie',
    minutes: 1.5,
    quiet: true,
  },
  {
    file: 'e2e/musica-5-manche.spec.ts',
    grep: 'N-07: la Musica chiude',
    minutes: 2.3,
    quiet: true,
    // Il file ha solo questa prova: non resta un'unità da mandare negli shard.
    all: true,
  },
  {
    file: 'e2e/sette-mezzo.spec.ts',
    grep: 'M-01/M-02: totale a parole',
    minutes: 3.5,
    quiet: true,
    all: true,
  },
  {
    file: 'e2e/timeline-b5-n23.spec.ts',
    grep: '4 squadre: 4/6/8 carte',
    minutes: 3,
    quiet: true,
  },
  {
    file: 'e2e/musica-colonne-sonore.spec.ts',
    grep: 'T-5: la TV chiede',
    minutes: 2,
    quiet: true,
    all: true,
    // Tema fissato per il solo backend di questo processo.
    env: { QUIZZONE_MUSIC_THEME: 'Colonne sonore' },
  },
  {
    file: 'e2e/musica-pubblicita.spec.ts',
    grep: 'F-2: la TV chiede',
    minutes: 2,
    quiet: true,
    all: true,
    // F-2: tema fissato per il solo backend di questo processo.
    env: { QUIZZONE_MUSIC_THEME: 'Pubblicità' },
  },
  {
    // T-2: misura il giro del disco e l'avanzata del braccio su una clip
    // servita dal test; con altri shard accanto i frame scattano e la misura
    // non vale più.
    file: 'e2e/musica-vinile.spec.ts',
    grep: 'T-2: disco, braccio',
    minutes: 2,
    quiet: true,
    all: true,
  },
  {
    // I tre spec più pesanti (tre telefoni veri, cinque formati, refresh a
    // metà partita): sotto cinque shard la barra del Quiz resta a zero, Speed
    // Rush non si chiude e ROUND_ENDED non arriva al telefono. Da soli sono
    // verdi e misurano quello che devono.
    file: 'e2e/quiz-quattro-manche.spec.ts',
    minutes: 4,
    quiet: true,
    all: true,
  },
  {
    file: 'e2e/t3-speed-arena.spec.ts',
    minutes: 2.8,
    quiet: true,
    all: true,
  },
  {
    file: 'e2e/tv-telefoni.spec.ts',
    minutes: 2.6,
    quiet: true,
    all: true,
  },
  {
    // N-50: le sette manche vere, refresh della TV alla sesta e telefono
    // ricaricato. Da solo: la ruota e i due telefoni vogliono la macchina.
    file: 'e2e/casino-7-manche.spec.ts',
    minutes: 5,
    quiet: true,
    all: true,
  },
  {
    // Quattro telefoni veri e una TV: sotto cinque shard un tocco del livello
    // può cadere e la TV resta a tre penalità invece di quattro.
    file: 'e2e/ultima-penalita.spec.ts',
    minutes: 3,
    quiet: true,
    all: true,
  },
];

/** Unità tranquille raggruppate per file: il resto del file va negli shard. */
const quietByFile = new Map();
for (const unit of QUIET_UNITS) {
  const list = quietByFile.get(unit.file) ?? [];
  list.push(unit);
  quietByFile.set(unit.file, list);
}

/**
 * Test che misurano il tempo vero o l'ingresso di una foto: con altri shard
 * accanto il clock della scena scivola e la foto del round può non arrivare.
 * Girano nella fase tranquilla, uno per volta.
 */
const QUIET_SPECS = new Set(['riepilogo.spec.ts', 'azzardo-refresh.spec.ts']);

function weightOf(file) {
  return WEIGHTS_MINUTES[file.replace(/^e2e[\\/]/, '')] ?? 1;
}

const specFiles = readdirSync(resolve(rootDir, 'e2e'))
  .filter((name) => name.endsWith('.spec.ts'))
  .sort()
  .map((name) => `e2e/${name}`);

const units = [];
for (const file of specFiles) {
  // La prova a venti telefoni veri vive nello smoke: nella corsa piena
  // costerebbe minuti di Chromium, e la copertura a 20 squadre la danno i tre
  // telefoni veri più i client WebSocket di Timeline, M-03 e T-3.
  if (file.endsWith('venti-telefoni.spec.ts')) continue;
  const quiet = quietByFile.get(file) ?? [];
  if (!quiet.length) {
    units.push({
      file,
      minutes: weightOf(file),
      quiet: QUIET_SPECS.has(file.replace(/^e2e[\\/]/, '')),
    });
    continue;
  }
  units.push(...quiet);
  // File con la sola prova tranquilla: nessun resto da mandare agli shard
  // (un `--grep-invert` che non lascia test fa fallire il processo).
  if (quiet.some((unit) => unit.all)) continue;
  const quietMinutes = quiet.reduce((sum, unit) => sum + unit.minutes, 0);
  units.push({
    file,
    // Il resto del file esclude le prove tranquille e i @frame, che girano
    // dopo gli shard sul build di produzione.
    grepInvert: [...quiet.map((unit) => unit.grep), frameArg].join('|'),
    minutes: Math.max(0.5, weightOf(file) - quietMinutes),
  });
}

/** Gruppi bilanciati per durata: il più lungo va sempre nel gruppo più scarico. */
function balance(items, count) {
  const groups = Array.from({ length: count }, () => ({ minutes: 0, units: [] }));
  for (const item of [...items].sort((left, right) => right.minutes - left.minutes)) {
    groups.sort((left, right) => left.minutes - right.minutes);
    groups[0].minutes += item.minutes;
    groups[0].units.push(item);
  }
  return groups.filter((group) => group.units.length);
}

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

function run(args, env, label) {
  const logPath = `${outputRoot}-${label}.log`;
  const log = createWriteStream(logPath, { flags: 'w' });
  const child = spawn(process.execPath, [playwrightCli, 'test', ...args], {
    cwd: rootDir,
    env: { ...process.env, ...env },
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
      // Il verdetto si legge dal log dello shard: si aspetta che il file sia
      // davvero chiuso, altrimenti lo si legge a metà.
      log.end(() => resolveCode(code ?? 1));
    });
  });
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
  // dicembre lo shard 13 ha scritto `1 failed` e `.last-run.json` con
  // `status: failed`, ma il processo è risultato uscire con 0 e la suite ha
  // chiuso con EXIT:0. Playwright, da solo, esce 1 (provato con un test rosso
  // volontario): il segnale che manca è il suo esito dichiarato. Si leggono
  // quindi entrambi, e si fallisce se anche uno solo dice rosso.
  return finished.then((value) => {
    const report = runStatus(label);
    if (value !== 0 || report === 'failed') {
      failed.units.push(label);
      console.error(`[E2E] ${label} rosso (uscita ${value}, esito ${report ?? 'assente'})`);
    }
    return value !== 0 ? value : report === 'failed' ? 1 : 0;
  });
}

const failed = { units: [] };

/** Esito dichiarato da Playwright nel log dello shard. */
function runStatus(label) {
  try {
    const text = readFileSync(resolve(rootDir, `${outputRoot}-${label}.log`), 'utf8');
    if (/\b\d+ failed\b/.test(text)) return 'failed';
    if (/\b\d+ passed\b/.test(text)) return 'passed';
    return null;
  } catch {
    return null;
  }
}
let code = 0;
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

if (code === 0 && frameRequested) {
  cleanupPorts([4295, 8095], { label: 'E2E frame' });
  const result = await run(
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
  code = result;
  // Anche la fase frame vale per il verdetto, non solo per il suo codice.
  if (result !== 0 || runStatus('frame') === 'failed') failed.units.push('frame');
}

if (failed.units.length) {
  console.error(`[E2E] falliti: ${failed.units.join(', ')}`);
  code = 1;
}

process.exit(code);
