#!/usr/bin/env node
/**
 * Prova di download pulito: serve il kit in staging su 127.0.0.1, scarica ogni
 * file con lo stesso motore del Launcher (`.part`, sha256, rename atomico) in
 * una cartella temporanea e controlla che testi, musica, foto e mappa siano
 * davvero arrivati.
 *
 * <pre>
 * npm run kit:pacchetto
 * npm run kit:verifica-download
 * </pre>
 */

import { createReadStream, existsSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { scaricaPacchetto } from '../../apps/launcher/src/archivio.mjs';
import { elencoZip } from './zip.mjs';

export const RADICE = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MIME = { '.jar': 'application/java-archive', '.json': 'application/json', '.png': 'image/png', '.m4a': 'audio/mp4' };

function file(percorso) {
  return existsSync(percorso) && statSync(percorso).isFile();
}

function controllaContenuti({ cartella, manifest, problems }) {
  const core = manifest.packages.find((pacchetto) => pacchetto.id === 'core');
  if (!core) {
    problems.push('manifest: manca il pacchetto core');
    return {};
  }

  const server = join(cartella, 'core', 'server');
  let jar = null;
  if (existsSync(server)) {
    // Il nome del jar è dichiarato nel manifest; non serve un file spia.
    const dichiarato = core.files.find((voce) => voce.path.includes('/server/') && voce.path.endsWith('.jar'));
    if (dichiarato) jar = join(cartella, dichiarato.path);
  }
  if (!jar || !file(jar)) {
    problems.push('download: manca il jar del server');
  }
  let voci = [];
  if (jar && file(jar)) {
    try {
      voci = elencoZip(readFileSync(jar)).map((voce) => voce.nome);
    } catch (error) {
      problems.push(`download: jar non leggibile (${error.message})`);
    }
  }
  const controlla = (suffisso, etichetta) => {
    if (voci.length && !voci.some((nome) => nome.endsWith(suffisso))) problems.push(`download: ${etichetta} assente dal jar`);
  };
  controlla('questions/lyrics-bonus-it.json', 'testi karaoke');
  controlla('questions/bonus-scelte.json', 'scelte karaoke');
  controlla('questions/media-it.json', 'indice musica/foto');
  if (voci.length && !voci.some((nome) => nome.includes('static/media/music/'))) problems.push('download: musica assente dal jar');
  if (voci.length && !voci.some((nome) => nome.includes('static/media/people/'))) problems.push('download: foto assenti dal jar');

  const frontend = join(cartella, 'core', 'frontend');
  for (const [percorso, etichetta] of [
    ['assets/treasure-hunt/index.json', 'indice mappa'],
    ['assets/treasure-hunt/palata/manifest.json', 'mappa Palata'],
  ]) {
    if (!file(join(frontend, percorso))) problems.push(`download: ${etichetta} assente dal frontend`);
  }

  return {
    files: core.files.length,
    musica: voci.filter((nome) => nome.includes('static/media/music/') && !nome.endsWith('/')).length,
    foto: voci.filter((nome) => nome.includes('static/media/people/') && !nome.endsWith('/')).length,
    testi: voci.some((nome) => nome.endsWith('questions/lyrics-bonus-it.json')),
    mappa: file(join(frontend, 'assets/treasure-hunt/palata/manifest.json')),
  };
}

export async function verificaDownload({ root = RADICE, manifestPath, staging, out = null } = {}) {
  const radice = resolve(root);
  const manifestFile = manifestPath ? resolve(manifestPath) : join(radice, 'dist/kit/manifest.json');
  const cartellaKit = staging ? resolve(staging) : join(radice, '.cache/kit-staging');
  if (!file(manifestFile)) throw new Error(`Manifest assente: ${manifestFile}`);
  if (!existsSync(cartellaKit)) throw new Error(`Staging assente: ${cartellaKit}`);
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  const problems = [];
  const temporanea = out ? resolve(out) : mkdtempSync(join(tmpdir(), 'quizzone-download-'));
  const creato = !out;

  const server = createServer((richiesta, risposta) => {
    const percorso = decodeURIComponent(new URL(richiesta.url, 'http://127.0.0.1').pathname).replace(/^\/+/, '');
    const assoluto = resolve(cartellaKit, percorso);
    if (!assoluto.startsWith(cartellaKit + sep) || !file(assoluto)) {
      risposta.writeHead(404).end('assente');
      return;
    }
    risposta.writeHead(200, {
      'content-type': MIME[extname(assoluto).toLowerCase()] ?? 'application/octet-stream',
      'content-length': statSync(assoluto).size,
    });
    createReadStream(assoluto).pipe(risposta);
  });

  try {
    await new Promise((ok, errore) => {
      server.once('error', errore);
      server.listen(0, '127.0.0.1', ok);
    });
    const porta = server.address().port;
    const base = `http://127.0.0.1:${porta}`;
    for (const pacchetto of manifest.packages) {
      const esito = await scaricaPacchetto({
        pacchetto,
        cartella: temporanea,
        urlPerFile: (percorso) => `${base}/${percorso.split('/').map(encodeURIComponent).join('/')}`,
      });
      if (!esito.ok) {
        for (const errore of esito.errori) problems.push(`download ${pacchetto.id}: ${errore.path} (${errore.code})`);
      }
    }
    const report = controllaContenuti({ cartella: temporanea, manifest, problems });
    return { ok: problems.length === 0, problems, report, cartella: temporanea };
  } finally {
    await new Promise((ok) => server.close(ok));
    if (creato) rmSync(temporanea, { recursive: true, force: true });
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const argomento = (nome) => {
    const indice = process.argv.indexOf(nome);
    return indice >= 0 ? process.argv[indice + 1] : undefined;
  };
  try {
    const esito = await verificaDownload({
      manifestPath: argomento('--manifest') || undefined,
      staging: argomento('--staging') || undefined,
      out: argomento('--out') || null,
    });
    if (!esito.ok) {
      for (const problema of esito.problems) console.error(`  ✗ ${problema}`);
      process.exit(1);
    }
    const r = esito.report;
    console.log(`DOWNLOAD — ok: ${r.files} file core, ${r.musica} brani, ${r.foto} foto, testi ${r.testi ? 'sì' : 'no'}, mappa ${r.mappa ? 'sì' : 'no'}`);
  } catch (errore) {
    console.error(`DOWNLOAD — ${errore.message}`);
    process.exit(1);
  }
}
