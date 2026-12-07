#!/usr/bin/env node
/**
 * Manifest del kit: ogni file che si scarica, con byte e sha256.
 *
 * <p>Il Launcher non parte finché il manifest non è verificato al 100%: per
 * questo il manifest è generato dalla build e non scritto a mano. La radice è
 * una cartella di staging con una sottocartella per pacchetto:</p>
 *
 * <pre>
 * staging/
 *   core/      server, frontend, runtime Java
 *   banche/    domande e dati
 *   caccia/    mappa generata (facoltativa)
 * </pre>
 *
 * <p>Un file fuori da un pacchetto è un errore: se la build aggiunge qualcosa
 * senza dichiararlo, il manifest lo vedrebbe mancare e il test fallirebbe
 * comunque. Meglio dirlo qui, con il percorso esatto.</p>
 *
 * <p>Uso:</p>
 * <pre>
 * node scripts/kit/crea-manifest.mjs --root dist/kit/staging --out dist/kit/manifest.json
 * node scripts/kit/crea-manifest.mjs --root dist/kit/staging --check
 * </pre>
 */

import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SCHEMA = 1;
export const MANIFEST = 'manifest.json';

/** Nomi che non entrano mai nel manifest: sono stato locale o il manifest stesso. */
export const ESCLUSI = new Set([MANIFEST, 'manifest.example.json', '.DS_Store', 'Thumbs.db']);

/** Percorso assoluto -> percorso del manifest, sempre con `/`. */
export function percorsoManifest(radice, assoluto) {
  return assoluto.slice(radice.length + 1).split(sep).join('/');
}

export async function sha256File(percorso) {
  const hash = createHash('sha256');
  for await (const pezzo of createReadStream(percorso)) hash.update(pezzo);
  return hash.digest('hex');
}

function leggiPacchetti(configPath) {
  if (!configPath) return null;
  const config = JSON.parse(readFileSync(configPath, 'utf8'));
  if (!Array.isArray(config.packages) || config.packages.length === 0) {
    throw new Error(`${configPath}: serve un array "packages" non vuoto`);
  }
  const visti = new Set();
  return config.packages.map((pacchetto) => {
    for (const campo of ['id', 'name', 'what', 'dir']) {
      if (!pacchetto[campo] || typeof pacchetto[campo] !== 'string') {
        throw new Error(`${configPath}: pacchetto senza "${campo}"`);
      }
    }
    if (visti.has(pacchetto.dir)) throw new Error(`${configPath}: cartella ripetuta "${pacchetto.dir}"`);
    visti.add(pacchetto.dir);
    return {
      id: pacchetto.id,
      name: pacchetto.name,
      what: pacchetto.what,
      required: pacchetto.required !== false,
      dir: pacchetto.dir,
    };
  });
}

function cammina(radice, cartella, esclusi) {
  const trovati = [];
  for (const voce of readdirSync(cartella, { withFileTypes: true })) {
    const assoluto = join(cartella, voce.name);
    // Solo il manifest alla radice è il file di servizio del kit: una mappa
    // può avere il proprio manifest.json e deve entrare nel download.
    if (voce.name.startsWith('.')) continue;
    if (voce.name === MANIFEST || voce.name === 'manifest.example.json') {
      // Solo quello alla radice è il file di servizio del kit.
      if (assoluto === join(radice, voce.name)) continue;
    } else if (ESCLUSI.has(voce.name)) {
      continue;
    }
    if (voce.isSymbolicLink()) {
      throw new Error(`Symlink non ammesso nel kit: ${percorsoManifest(radice, assoluto)}`);
    }
    if (voce.isDirectory()) {
      trovati.push(...cammina(radice, assoluto, esclusi));
    } else if (voce.isFile()) {
      if (voce.name.endsWith('.part') || voce.name.endsWith('.tmp') || voce.name.startsWith('~$')) continue;
      trovati.push(assoluto);
    }
  }
  return trovati;
}

/**
 * Costruisce il manifest leggendo davvero i byte su disco.
 *
 * @param {{root: string, version: string, packagesPath?: string, now?: Date, baseUrl?: string}} opzioni
 */
export async function buildManifest({ root, version, packagesPath, now = new Date(), baseUrl }) {
  const radice = resolve(root);
  if (!existsSync(radice) || !statSync(radice).isDirectory()) {
    throw new Error(`Radice del kit non trovata: ${radice}`);
  }
  if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(`Versione non valida: ${version}`);
  }

  const configurati = leggiPacchetti(packagesPath);
  const cartelle = configurati ?? readdirSync(radice, { withFileTypes: true })
    .filter((voce) => voce.isDirectory() && !voce.name.startsWith('.'))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((voce) => ({
      id: voce.name,
      name: voce.name.charAt(0).toUpperCase() + voce.name.slice(1),
      what: `Pacchetto ${voce.name}`,
      required: true,
      dir: voce.name,
    }));

  if (cartelle.length === 0) throw new Error(`Nessun pacchetto in ${radice}`);

  // Ogni voce in radice deve essere un pacchetto dichiarato: un file sciolto
  // (o una cartella dimenticata) non finirebbe in nessun download.
  const ammesse = new Set(cartelle.map((pacchetto) => pacchetto.dir));
  for (const voce of readdirSync(radice, { withFileTypes: true })) {
    if (voce.name.startsWith('.') || ESCLUSI.has(voce.name)) continue;
    if (!voce.isDirectory()) {
      throw new Error(`File fuori da un pacchetto: ${voce.name}`);
    }
    if (!ammesse.has(voce.name)) {
      throw new Error(`Cartella non dichiarata nei pacchetti: ${voce.name}`);
    }
  }

  const pacchetti = [];
  for (const pacchetto of cartelle) {
    const cartella = join(radice, pacchetto.dir);
    if (!existsSync(cartella) || !statSync(cartella).isDirectory()) {
      throw new Error(`Pacchetto "${pacchetto.id}": cartella mancante (${pacchetto.dir})`);
    }
    const file = cammina(radice, cartella, ESCLUSI).sort((a, b) =>
      percorsoManifest(radice, a).localeCompare(percorsoManifest(radice, b), 'en'),
    );
    if (file.length === 0) {
      throw new Error(`Pacchetto "${pacchetto.id}": nessun file`);
    }
    const voci = [];
    for (const assoluto of file) {
      const percorso = percorsoManifest(radice, assoluto);
      const dimensione = statSync(assoluto).size;
      voci.push({ path: percorso, bytes: dimensione, sha256: await sha256File(assoluto) });
    }
    pacchetti.push({
      id: pacchetto.id,
      name: pacchetto.name,
      what: pacchetto.what,
      required: pacchetto.required,
      bytes: voci.reduce((somma, voce) => somma + voce.bytes, 0),
      files: voci,
    });
  }

  return {
    schema: SCHEMA,
    version,
    generatedAt: now.toISOString(),
    ...(baseUrl ? { baseUrl: baseUrl.replace(/\/$/, '') } : {}),
    totalBytes: pacchetti.reduce((somma, pacchetto) => somma + pacchetto.bytes, 0),
    packages: pacchetti,
  };
}

/**
 * Confronta un manifest con i byte presenti su disco.
 * `problems` è vuoto solo se ogni file c'è, ogni hash coincide e non avanza
 * nulla: è la stessa condizione che il Launcher chiama «100% verificato».
 */
export async function verifyManifest({ root, manifest, packagesPath }) {
  const radice = resolve(root);
  let atteso;
  try {
    atteso = await buildManifest({
      root: radice,
      version: manifest?.version,
      packagesPath,
      now: new Date(manifest?.generatedAt ?? Date.now()),
      baseUrl: manifest?.baseUrl,
    });
  } catch (errore) {
    // Una cartella svuotata o un file sciolto non devono diventare uno stack
    // trace: il Launcher deve leggere «manca questo» e RIPARA.
    return {
      ok: false,
      atteso: null,
      problems: [{ kind: 'costruzione', path: MANIFEST, detail: errore.message }],
    };
  }
  const problems = [];

  if (manifest?.schema !== SCHEMA) {
    problems.push({ kind: 'schema', path: MANIFEST, detail: `schema ${manifest?.schema ?? 'assente'}, atteso ${SCHEMA}` });
  }
  if (manifest?.version !== atteso.version) {
    problems.push({ kind: 'versione', path: MANIFEST, detail: `${manifest?.version} invece di ${atteso.version}` });
  }

  const indice = new Map();
  for (const pacchetto of atteso.packages) {
    for (const file of pacchetto.files) indice.set(file.path, { ...file, pacchetto: pacchetto.id });
  }
  const dichiarati = new Map();
  for (const pacchetto of manifest?.packages ?? []) {
    for (const file of pacchetto.files ?? []) {
      if (dichiarati.has(file.path)) {
        problems.push({ kind: 'duplicato', path: file.path, detail: 'presente due volte nel manifest' });
      }
      dichiarati.set(file.path, { ...file, pacchetto: pacchetto.id });
    }
  }

  for (const [percorso, file] of indice) {
    const dichiarato = dichiarati.get(percorso);
    if (!dichiarato) {
      problems.push({ kind: 'mancante', path: percorso, detail: `${file.bytes} byte non dichiarati` });
      continue;
    }
    if (dichiarato.bytes !== file.bytes) {
      problems.push({ kind: 'dimensione', path: percorso, detail: `${dichiarato.bytes} invece di ${file.bytes}` });
    }
    if (dichiarato.sha256 !== file.sha256) {
      problems.push({ kind: 'hash', path: percorso, detail: 'sha256 diverso dal file su disco' });
    }
  }
  for (const percorso of dichiarati.keys()) {
    if (!indice.has(percorso)) {
      problems.push({ kind: 'in-più', path: percorso, detail: 'dichiarato ma assente dal disco' });
    }
  }

  return { ok: problems.length === 0, problems, atteso };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const argomento = (nome) => {
    const indice = process.argv.indexOf(nome);
    return indice >= 0 ? process.argv[indice + 1] : '';
  };
  const root = resolve(argomento('--root') || '.');
  const out = resolve(argomento('--out') || join(root, MANIFEST));
  const version = argomento('--version') || readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'VERSION'), 'utf8').trim();
  const packagesPath = argomento('--pacchetti') || undefined;
  const baseUrl = argomento('--base-url') || undefined;
  const check = process.argv.includes('--check');

  if (check) {
    const manifest = JSON.parse(readFileSync(out, 'utf8'));
    const esito = await verifyManifest({ root, manifest, packagesPath });
    if (!esito.ok) {
      console.error(`MANIFEST — ${esito.problems.length} problemi:`);
      for (const problema of esito.problems) console.error(`- [${problema.kind}] ${problema.path}: ${problema.detail}`);
      process.exit(1);
    }
    console.log(`MANIFEST — ok: ${manifest.packages.length} pacchetti, ${manifest.totalBytes} byte, ogni hash coincide`);
    process.exit(0);
  }

  const manifest = await buildManifest({ root, version, packagesPath, baseUrl });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  const file = manifest.packages.reduce((somma, pacchetto) => somma + pacchetto.files.length, 0);
  console.log(`MANIFEST — ${manifest.packages.length} pacchetti, ${file} file, ${manifest.totalBytes} byte -> ${out}`);
}
