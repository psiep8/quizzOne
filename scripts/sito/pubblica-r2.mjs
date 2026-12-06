#!/usr/bin/env node
/**
 * Pubblica su R2 tutti i file dichiarati in `manifest.json`, non solo lo zip.
 *
 * <p>Il Launcher scarica ogni file del manifest con `/api/download`, quindi la
 * chiave R2 deve essere esattamente `file.path` (per esempio
 * `core/server/quizzone-be-4.0.0.jar`). Lo zip è solo un comodo archivio di
 * distribuzione e non viene usato dal gate.</p>
 *
 * <p>Ordine di caricamento: prima tutti i file di dati, poi `manifest.json`.
 * Se qualcosa si interrompe, il sito continua a vedere il manifest vecchio e
 * non espone un kit incompleto.</p>
 *
 * <pre>
 * node scripts/sito/pubblica-r2.mjs --check
 * node scripts/sito/pubblica-r2.mjs
 * </pre>
 */

import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { verifyManifest } from '../kit/crea-manifest.mjs';

export const RADICE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const MANIFEST = 'manifest.json';

/**
 * Percorso di una chiave R2: deve restare relativo e non può uscire dalla
 * radice. Le chiavi sono sempre POSIX, anche su Windows.
 */
export function percorsoR2Valido(percorso) {
  const pulito = String(percorso ?? '').replaceAll('\\', '/');
  if (!pulito || pulito.startsWith('/') || pulito.length > 512) return false;
  if (pulito.split('/').some((parte) => !parte || parte === '.' || parte === '..')) return false;
  return /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(pulito);
}

export function sha256File(percorso) {
  return new Promise((risolvi, rifiuta) => {
    const hash = createHash('sha256');
    const stream = createReadStream(percorso);
    stream.on('error', rifiuta);
    stream.on('data', (pezzo) => hash.update(pezzo));
    stream.on('end', () => risolvi(hash.digest('hex')));
  });
}

/**
 * Verifica manifest e file locali e restituisce l'elenco ordinato da caricare.
 * Il manifest esterno viene messo per ultimo.
 */
export async function vociDaPubblicare({
  manifestPath = join(RADICE, 'dist', 'kit', MANIFEST),
  root = join(RADICE, '.cache', 'kit-staging'),
} = {}) {
  const percorsoManifest = resolve(manifestPath);
  const radice = resolve(root);
  if (!existsSync(percorsoManifest)) throw new Error(`Manifest assente: ${percorsoManifest}`);
  const manifest = JSON.parse(readFileSync(percorsoManifest, 'utf8'));

  const verifica = await verifyManifest({ root: radice, manifest });
  if (!verifica.ok) {
    const dettagli = verifica.problems
      .slice(0, 12)
      .map((problema) => `[${problema.kind}] ${problema.path}: ${problema.detail}`)
      .join('\n');
    const resto = verifica.problems.length > 12 ? `\n… altri ${verifica.problems.length - 12}` : '';
    throw new Error(`Manifest non coerente con ${radice}:\n${dettagli}${resto}`);
  }

  const visti = new Set();
  const file = [];
  for (const pacchetto of manifest.packages ?? []) {
    for (const voce of pacchetto.files ?? []) {
      const chiave = String(voce.path ?? '');
      if (!percorsoR2Valido(chiave)) throw new Error(`Percorso R2 non valido: ${chiave || '(vuoto)'}`);
      if (chiave === MANIFEST) throw new Error(`Il manifest non può essere un file del pacchetto: ${chiave}`);
      if (visti.has(chiave)) throw new Error(`File duplicato nel manifest: ${chiave}`);
      visti.add(chiave);
      const assoluto = join(radice, ...chiave.split('/'));
      if (!existsSync(assoluto) || !statSync(assoluto).isFile()) throw new Error(`File assente: ${assoluto}`);
      const bytes = statSync(assoluto).size;
      if (bytes !== voce.bytes) {
        throw new Error(`${chiave}: ${bytes} byte su disco, ${voce.bytes} nel manifest`);
      }
      const sha256 = await sha256File(assoluto);
      if (sha256 !== voce.sha256) throw new Error(`${chiave}: sha256 diverso dal manifest`);
      file.push({ key: chiave, file: assoluto, bytes, sha256 });
    }
  }

  file.push({ key: MANIFEST, file: percorsoManifest, bytes: statSync(percorsoManifest).size });
  return { manifest, manifestPath: percorsoManifest, root: radice, voci: file };
}

export function risolviWrangler(root = RADICE) {
  const locale = join(root, 'apps', 'sito', 'node_modules', 'wrangler', 'bin', 'wrangler.js');
  return existsSync(locale) ? locale : null;
}

export function comandoUpload({ bucket, key, file, wrangler = risolviWrangler() }) {
  const args = ['r2', 'object', 'put', `${bucket}/${key}`, '--file', file, '--remote'];
  return wrangler
    ? { comando: process.execPath, argomenti: [wrangler, ...args] }
    : { comando: 'wrangler', argomenti: args };
}

/**
 * Carica i file; il manifest va per ultimo. `esegui` è iniettabile nei test.
 */
export async function pubblica({
  bucket = 'quizzone-kit',
  manifestPath,
  root,
  wrangler = risolviWrangler(),
  dryRun = false,
  check = false,
  esegui = spawnSync,
  log = console.log,
} = {}) {
  const esito = await vociDaPubblicare({ manifestPath, root });
  const dati = esito.voci.filter((voce) => voce.key !== MANIFEST);
  log(`R2 — ${dati.length} file del manifest + manifest.json (${esito.manifest.totalBytes} byte dichiarati)`);

  if (check || dryRun) {
    if (dryRun) {
      log(`R2 — dry-run, bucket ${bucket}`);
      for (const voce of esito.voci) log(`  ${bucket}/${voce.key}`);
    } else {
      log('R2 — verifica locale ok, nessun upload eseguito');
    }
    return { ...esito, caricati: 0, dryRun, check };
  }

  let caricati = 0;
  for (const voce of esito.voci) {
    const { comando, argomenti } = comandoUpload({ bucket, key: voce.key, file: voce.file, wrangler });
    const risultato = esegui(comando, argomenti, { stdio: 'inherit' });
    if (risultato?.error) throw new Error(`wrangler non si avvia: ${risultato.error.message}`);
    if (risultato?.status !== 0) throw new Error(`wrangler è uscito con codice ${risultato?.status} su ${voce.key}`);
    caricati += 1;
    if (caricati % 100 === 0) log(`R2 — ${caricati}/${esito.voci.length}`);
  }
  log(`R2 — ${caricati} oggetti caricati, manifest.json per ultimo`);
  return { ...esito, caricati, dryRun, check };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const argomento = (nome) => {
    const indice = process.argv.indexOf(nome);
    return indice >= 0 ? process.argv[indice + 1] : '';
  };
  try {
    await pubblica({
      bucket: argomento('--bucket') || 'quizzone-kit',
      manifestPath: argomento('--manifest') || undefined,
      root: argomento('--root') || undefined,
      wrangler: argomento('--wrangler') || risolviWrangler(),
      dryRun: process.argv.includes('--dry-run'),
      check: process.argv.includes('--check'),
    });
  } catch (errore) {
    console.error(`R2 — ${errore.message}`);
    process.exit(1);
  }
}
