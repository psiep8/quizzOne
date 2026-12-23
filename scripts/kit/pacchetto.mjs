#!/usr/bin/env node
/**
 * `kit:pacchetto` — lo zip del core, con il runtime Java dentro.
 *
 * <p>Il kit non installa niente sul PC: il server gira con il runtime `jlink`
 * incluso, il frontend è già compilato e `cloudflared` è nella cartella
 * `tools`. Lo zip è la sorgente dei download del sito; il manifest accanto
 * contiene hash e byte di ogni file.</p>
 *
 * <pre>
 * npm run build:prod
 * node scripts/mvn.mjs -DskipTests package
 * npm run kit:pacchetto
 * </pre>
 *
 * <p>Il runtime si crea da un JDK 25 con `jlink`. Su questa macchina il JDK
 * portatile sta in `.tools/jdk-*`; altrove basta `JAVA_HOME`. Se `jlink` non
 * c'è, il comando si ferma e dice dove cercarlo: meglio di uno zip che sembra
 * pronto e non parte.</p>
 */

import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildManifest } from './crea-manifest.mjs';
import { creaZip } from './zip.mjs';
import { verificaContenuti } from './verifica-contenuti.mjs';

export const RADICE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * Moduli del runtime. La lista è quella che serve a Spring Boot 4 su H2 più
 * TLS e compressione: `jlink` non sa leggere le dipendenze dentro il fat jar
 * (`jdeps` vede solo il boot loader), quindi meglio qualche modulo in più che
 * un `NoClassDefFoundError` la sera della serata.
 */
export const MODULI_RUNTIME = [
  'java.base',
  'java.compiler',
  'java.desktop',
  'java.instrument',
  'java.logging',
  'java.management',
  'java.naming',
  'java.net.http',
  'java.prefs',
  'java.rmi',
  'java.scripting',
  'java.security.jgss',
  'java.security.sasl',
  'java.sql',
  'java.transaction.xa',
  'java.xml',
  'java.xml.crypto',
  'jdk.crypto.ec',
  'jdk.crypto.cryptoki',
  'jdk.jfr',
  'jdk.unsupported',
  'jdk.zipfs',
];

export function leggiVersione(root = RADICE) {
  return readFileSync(join(root, 'VERSION'), 'utf8').trim();
}

function eseguibile(nome, piattaforma = process.platform) {
  return piattaforma === 'win32' ? `${nome}.exe` : nome;
}

function architetturaPe(percorso) {
  const dati = readFileSync(percorso);
  if (dati.length < 70 || dati.toString('ascii', 0, 2) !== 'MZ') return null;
  const intestazione = dati.readUInt32LE(0x3c);
  if (intestazione + 6 > dati.length || dati.toString('ascii', intestazione, intestazione + 4) !== 'PE\u0000\u0000') {
    return null;
  }
  return new Map([[0x014c, 'ia32'], [0x8664, 'x64'], [0xaa64, 'arm64']]).get(dati.readUInt16LE(intestazione + 4)) ?? null;
}

/** Cerca un JDK adatto alla piattaforma del runtime: `JAVA_HOME`, poi `.tools/jdk-*`. */
export function trovaJavaHome(root = RADICE, piattaforma = process.platform, arch = process.arch) {
  const java = eseguibile('java', piattaforma);
  const jlink = eseguibile('jlink', piattaforma);
  const compatibile = (home) => {
    const binario = join(home, 'bin', java);
    if (!existsSync(binario) || !existsSync(join(home, 'bin', jlink))) return false;
    return piattaforma !== 'win32' || architetturaPe(binario) === arch;
  };
  if (
    process.env.JAVA_HOME &&
    compatibile(process.env.JAVA_HOME)
  ) {
    return resolve(process.env.JAVA_HOME);
  }
  const tools = join(root, '.tools');
  if (!existsSync(tools)) return null;
  const candidati = readdirSync(tools)
    .filter((nome) => /^jdk/i.test(nome))
    .sort()
    .reverse();
  for (const nome of candidati) {
    const home = join(tools, nome);
    if (compatibile(home)) return home;
  }
  return null;
}

export function trovaJlink(javaHome, piattaforma = process.platform) {
  if (!javaHome) return null;
  const percorso = join(javaHome, 'bin', eseguibile('jlink', piattaforma));
  return existsSync(percorso) ? percorso : null;
}

export function comandoRuntime({ jlink, outDir, moduli = MODULI_RUNTIME }) {
  return {
    comando: jlink,
    argomenti: [
      '--add-modules',
      moduli.join(','),
      '--strip-debug',
      '--no-header-files',
      '--no-man-pages',
      '--output',
      outDir,
    ],
  };
}

export function creaRuntime({ jlink, outDir, moduli = MODULI_RUNTIME, esegui = spawnSync }) {
  const { comando, argomenti } = comandoRuntime({ jlink, outDir, moduli });
  if (existsSync(outDir)) rmSync(outDir, { recursive: true, force: true });
  // I test iniettano una funzione che riceve un oggetto; in produzione si usa
  // spawnSync con la sua firma (comando, argomenti, opzioni).
  const esito = esegui === spawnSync
    ? esegui(comando, argomenti, { stdio: 'inherit' })
    : esegui({ comando, argomenti, outDir });
  if (esito.error) throw new Error(`jlink non si avvia: ${esito.error.message}`);
  if (esito.status !== 0) throw new Error(`jlink è uscito con codice ${esito.status}`);
  if (!esisteJava(outDir)) throw new Error(`jlink non ha prodotto un runtime valido in ${outDir}`);
}

function esisteJava(runtime) {
  return existsSync(join(runtime, 'bin', 'java')) || existsSync(join(runtime, 'bin', 'java.exe'));
}

function eseguiJlinkWindowsDaWsl({ comando, argomenti, outDir }) {
  const esitoWindows = spawnSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', '[System.IO.Path]::GetTempPath()'],
    { encoding: 'utf8' },
  );
  if (esitoWindows.error || esitoWindows.status !== 0) {
    throw new Error(`Non riesco a trovare la cartella temporanea Windows: ${esitoWindows.error?.message ?? esitoWindows.stderr}`);
  }
  const tempWindows = esitoWindows.stdout.trim().replace(/[\\/]+$/, '');
  const nomeRuntime = `quizzone-jlink-${process.pid}-${Date.now()}`;
  const outputWindows = `${tempWindows}\\${nomeRuntime}`;
  const converti = (percorso, direzione) => {
    const esito = spawnSync('wslpath', [direzione, percorso], { encoding: 'utf8' });
    if (esito.error || esito.status !== 0) {
      throw new Error(`Non riesco a convertire il percorso del runtime: ${esito.error?.message ?? esito.stderr}`);
    }
    return esito.stdout.trim();
  };
  const comandoWindows = converti(comando, '-w');
  const outputLinux = converti(outputWindows, '-u');
  const argomentiWindows = [...argomenti];
  const indiceOutput = argomentiWindows.indexOf('--output');
  if (indiceOutput < 0 || !argomentiWindows[indiceOutput + 1]) {
    throw new Error('Argomenti jlink senza cartella --output.');
  }
  argomentiWindows[indiceOutput + 1] = outputWindows;
  const quotaPowerShell = (valore) => `'${String(valore).replace(/'/g, "''")}'`;
  const comandoPowerShell = [
    '&',
    quotaPowerShell(comandoWindows),
    ...argomentiWindows.map(quotaPowerShell),
    '; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }',
  ].join(' ');
  let esito;
  try {
    esito = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', comandoPowerShell], {
      stdio: 'inherit',
    });
    if (esito.error) throw new Error(`jlink Windows non si avvia: ${esito.error.message}`);
    if (esito.status !== 0) throw new Error(`jlink Windows è uscito con codice ${esito.status}`);
    cpSync(outputLinux, outDir, { recursive: true });
    return { status: 0 };
  } finally {
    rmSync(outputLinux, { recursive: true, force: true });
  }
}

function eseguiJlinkPiattaforma({ comando, argomenti, outDir, piattaforma }) {
  if (piattaforma === 'win32' && process.platform !== 'win32' && process.env.WSL_DISTRO_NAME) {
    return eseguiJlinkWindowsDaWsl({ comando, argomenti, outDir });
  }
  return spawnSync(comando, argomenti, { stdio: 'inherit' });
}

function copia(origine, destinazione) {
  if (!existsSync(origine)) throw new Error(`File mancante: ${origine}`);
  mkdirSync(dirname(destinazione), { recursive: true });
  cpSync(origine, destinazione);
}

function copiaCartella(origine, destinazione) {
  if (!existsSync(origine)) throw new Error(`Cartella mancante: ${origine}`);
  mkdirSync(dirname(destinazione), { recursive: true });
  cpSync(origine, destinazione, { recursive: true });
}

/**
 * `jlink` lascia i file `legal/*` come symlink. Il manifest rifiuta i symlink
 * (un link può puntare fuori dal kit e cambiare dopo la firma), quindi qui il
 * contenuto viene copiato al posto del link, senza toccare i controlli.
 */
function materializzaSymlink(radice) {
  for (const voce of readdirSync(radice, { withFileTypes: true })) {
    const percorso = join(radice, voce.name);
    if (voce.isSymbolicLink()) {
      const destinazione = resolve(dirname(percorso), readlinkSync(percorso));
      if (!statSync(destinazione).isFile()) {
        throw new Error(`Symlink non materializzabile nel kit: ${percorso}`);
      }
      unlinkSync(percorso);
      copyFileSync(destinazione, percorso);
    } else if (voce.isDirectory()) {
      materializzaSymlink(percorso);
    }
  }
}

function vociCartella(radice, cartella, modoSpeciale) {
  const voci = [];
  const cammina = (assoluta) => {
    for (const voce of readdirSync(assoluta, { withFileTypes: true })) {
      const percorso = join(assoluta, voce.name);
      if (voce.isDirectory()) {
        cammina(percorso);
      } else if (voce.isFile()) {
        const relativo = percorso.slice(radice.length + 1).split('\\').join('/');
        const eseguibile = /\/runtime\/bin\//.test(`/${relativo}`) || /\/tools\/cloudflared/.test(`/${relativo}`);
        voci.push({
          nome: relativo,
          dati: readFileSync(percorso),
          modo: modoSpeciale?.(relativo) ?? (eseguibile ? 0o755 : 0o644),
        });
      }
    }
  };
  cammina(cartella);
  return voci;
}

export function trovaCloudflared(root = RADICE, piattaforma = process.platform, arch = process.arch) {
  const compatibile = (percorso) => {
    if (!existsSync(percorso)) return false;
    if (piattaforma !== 'win32') return !/\.exe$/i.test(percorso);
    return /\.exe$/i.test(percorso) && architetturaPe(percorso) === arch;
  };
  const candidati = [
    process.env.CLOUDFLARED,
    join(root, '.tools', `cloudflared-${arch}.exe`),
    join(root, '.tools', 'cloudflared', 'cloudflared.exe'),
    join(root, '.tools', 'cloudflared', 'cloudflared'),
    join(root, '.tools', 'cloudflared.exe'),
    join(root, '.tools', 'cloudflared'),
  ].filter(Boolean);
  return candidati.find(compatibile) ?? null;
}

function estensioneCloudflared(percorso, piattaforma) {
  return piattaforma === 'win32' ? /\.exe$/i.test(percorso) : !/\.exe$/i.test(percorso);
}

/**
 * Costruisce staging, manifest e zip. Le dipendenze esterne (jlink, file da
 * copiare) sono iniettabili così i test girano senza JDK né build completa.
 */
export async function costruisciPacchetto({
  root = RADICE,
  versione = leggiVersione(root),
  jar,
  frontend,
  cloudflared,
  piattaforma = process.platform,
  arch = process.arch,
  javaHome = trovaJavaHome(root, piattaforma, arch),
  jlink = trovaJlink(javaHome, piattaforma),
  moduli = MODULI_RUNTIME,
  eseguiJlink,
  contenuti,
  outDir = join(root, 'dist', 'kit'),
  staging = join(root, '.cache', 'kit-staging'),
  senzaRuntime = false,
  richiediContenuti = true,
} = {}) {
  const jarReale = resolve(jar ?? join(root, 'apps', 'backend', 'target', `quizzone-be-${versione}.jar`));
  const frontendReale = resolve(frontend ?? join(root, 'apps', 'frontend', 'dist', 'quizzone-fe', 'browser'));

  if (!existsSync(jarReale)) {
    throw new Error(`Jar assente: ${jarReale}\nLancia prima: node scripts/mvn.mjs -DskipTests package`);
  }
  if (!existsSync(frontendReale) || !existsSync(join(frontendReale, 'index.html'))) {
    throw new Error(`Frontend compilato assente: ${frontendReale}\nLancia prima: npm run build:prod`);
  }
  if (!senzaRuntime && !jlink) {
    throw new Error(
      `jlink per ${piattaforma} non trovato: serve un JDK 25 completo per la piattaforma target (non solo il JRE).\n` +
        'Imposta JAVA_HOME oppure metti il JDK in .tools/jdk-*. Per una prova senza runtime: --senza-runtime.',
    );
  }

  // L'etichetta «SCARICA TUTTO» deve corrispondere a un pacchetto che contiene
  // davvero testi, musica, foto e mappa: se il jar è vecchio il download sarebbe
  // completo solo sulla carta. `--senza-contenuti` resta per le prove isolate.
  if (richiediContenuti) {
    const contenuti = verificaContenuti({ root, jar: jarReale, frontend: frontendReale });
    if (!contenuti.ok) {
      throw new Error(
        'Contenuti mancanti o non validi nel kit:\n  - ' + contenuti.problemi.join('\n  - ')
          + '\nRigenera con npm run karaoke:testi e python scripts/generate-questions/generate_media.py, '
          + 'sostituisci le copertine segnaposto con copertine vere, '
          + 'poi ricompila il backend con node scripts/mvn.mjs -DskipTests package.',
      );
    }
  }

  rmSync(staging, { recursive: true, force: true });
  mkdirSync(staging, { recursive: true });

  copia(jarReale, join(staging, 'core', 'server', basename(jarReale)));
  copiaCartella(frontendReale, join(staging, 'core', 'frontend'));

  if (!senzaRuntime) {
    const runtimeDir = join(staging, 'core', 'runtime');
    creaRuntime({
      jlink,
      outDir: runtimeDir,
      moduli,
      esegui: eseguiJlink ?? ((opzioni) => eseguiJlinkPiattaforma({ ...opzioni, piattaforma })),
    });
    materializzaSymlink(runtimeDir);
    const javaAtteso = join(runtimeDir, 'bin', eseguibile('java', piattaforma));
    if (!existsSync(javaAtteso)) {
      throw new Error(`Il runtime creato non è per ${piattaforma}: manca ${javaAtteso}`);
    }
    if (piattaforma === 'win32' && architetturaPe(javaAtteso) !== arch) {
      throw new Error(`Il runtime Java non è per Windows ${arch}: ${javaAtteso}`);
    }
  }

  const binarioCloudflared = cloudflared ? resolve(cloudflared) : trovaCloudflared(root, piattaforma, arch);
  if (binarioCloudflared && !estensioneCloudflared(binarioCloudflared, piattaforma)) {
    throw new Error(`cloudflared non compatibile con ${piattaforma}: ${binarioCloudflared}`);
  }
  if (binarioCloudflared && piattaforma === 'win32' && architetturaPe(binarioCloudflared) !== arch) {
    throw new Error(`cloudflared non è per Windows ${arch}: ${binarioCloudflared}`);
  }
  if (binarioCloudflared && existsSync(binarioCloudflared)) {
    const nome = piattaforma === 'win32' ? 'cloudflared.exe' : 'cloudflared';
    copia(binarioCloudflared, join(staging, 'core', 'tools', nome));
  }

  // Pacchetti aggiuntivi (banche, caccia, media generati): ogni sottocartella
  // diventa un pacchetto e ogni file finisce nel manifest.
  const pacchettiExtra = [];
  if (contenuti && existsSync(contenuti)) {
    for (const voce of readdirSync(contenuti, { withFileTypes: true })) {
      if (!voce.isDirectory() || voce.name.startsWith('.')) continue;
      copiaCartella(join(contenuti, voce.name), join(staging, voce.name));
      pacchettiExtra.push({
        id: voce.name,
        name: voce.name,
        what: `Contenuti ${voce.name}`,
        required: true,
        dir: voce.name,
      });
    }
  }

  writeFileSync(
    join(staging, 'core', 'LEGGIMI.txt'),
    [
      `quizzOne — kit core ${versione}`,
      '',
      'Questo archivio contiene il gioco, il frontend compilato e il runtime Java.',
      senzaRuntime
        ? 'ATTENZIONE: pacchetto di prova senza runtime Java.'
        : [
            'Avvio: usa il Launcher, oppure avvia il jar passando il frontend',
            'con SPRING_WEB_RESOURCES_STATIC_LOCATIONS=file:///PERCORSO/core/frontend/,classpath:/static/',
            'e SPRING_MVC_STATIC_PATH_PATTERN=/** (senza, /tv risponde 404).',
            'Apri la TV con ?regia=<CONTROL_SECRET>: senza, resta in lobby e la partita non parte.',
            'Esempio nella guida docs/PRODUZIONE-PUB.md.',
          ].join('\n'),
      '',
      'Il Launcher verifica ogni file con manifest.json prima di abilitare GIOCA.',
      'Non modificare i file: un byte diverso e la verifica fallisce (usa RIPARA).',
      '',
      'Attribuzioni e licenze dei contenuti generati sono nel sito, pagina Crediti.',
    ].join('\n'),
  );

  const manifest = await buildManifest({
    root: staging,
    version: versione,
    packagesPath: undefined,
  });

  mkdirSync(outDir, { recursive: true });
  const manifestPath = join(outDir, 'manifest.json');
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  const voci = vociCartella(staging, staging);
  voci.push({ nome: 'manifest.json', dati: readFileSync(manifestPath), modo: 0o644 });
  const zipPath = join(outDir, `quizzone-kit-core-${versione}.zip`);
  writeFileSync(zipPath, creaZip(voci));

  return {
    zipPath,
    manifestPath,
    manifest,
    bytes: statSync(zipPath).size,
    pacchettiExtra,
  };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const argomento = (nome) => {
    const indice = process.argv.indexOf(nome);
    return indice >= 0 ? process.argv[indice + 1] : '';
  };
  try {
    const esito = await costruisciPacchetto({
      jar: argomento('--jar') || undefined,
      frontend: argomento('--frontend') || undefined,
      cloudflared: argomento('--cloudflared') || undefined,
      piattaforma: argomento('--platform') || process.platform,
      arch: argomento('--arch') || process.arch,
      javaHome: argomento('--java-home') || undefined,
      contenuti: argomento('--contenuti') || undefined,
      outDir: argomento('--out') ? resolve(argomento('--out')) : undefined,
      senzaRuntime: process.argv.includes('--senza-runtime'),
      richiediContenuti: !process.argv.includes('--senza-contenuti'),
    });
    console.log(
      `KIT — ${esito.zipPath} (${(esito.bytes / 1024 / 1024).toFixed(1)} MB), ` +
        `${esito.manifest.packages.length} pacchetti, ${esito.manifest.totalBytes} byte dichiarati`,
    );
  } catch (errore) {
    console.error(`KIT — ${errore.message}`);
    process.exit(1);
  }
}
