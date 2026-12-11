#!/usr/bin/env node
/**
 * `check:caccia-mappa` — la mappa Palata c'è, ed è quella del manifest.
 *
 * <p>Gli asset della mappa sono generati e ignorati da Git. Se non sono mai
 * stati generati, questo controllo avvisa e la build prosegue: `/caccia`
 * mostra il suo messaggio di mappa assente. Se invece ci sono, la build
 * verifica, senza Python:</p>
 *
 * <ol>
 *   <li>`index.json` elenca Palata con i percorsi giusti;</li>
 *   <li>`manifest.json` esiste e gli SHA-256 di scena, maschera e PNG combaciano;</li>
 *   <li>`walk.bin` ha la dimensione dichiarata e i pezzi del telefono ci sono;</li>
 *   <li>la scena è passata ai controlli del generatore (`checks.passed`).</li>
 * </ol>
 *
 * <p>Una mappa presente ma incoerente esce con 1 e dice come rigenerarla.
 * Uso: `node scripts/checks/caccia-mappa.mjs`.</p>
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { pngSize } from './caccia-personaggi.mjs';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** Cartella degli asset generati, rispetto alla radice del repository. */
export const ASSETS = 'apps/frontend/public/assets/treasure-hunt';
export const SLUG = 'palata';
/** File con il proprio SHA-256 nel manifest. */
export const FILES = ['scene.json', 'walk.bin', 'map-tv.png'];
export const HINT = 'npm run caccia:palata';

function readJson(path, problems) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    problems.push(`${path}: ${error.message}`);
    return null;
  }
}

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

/**
 * La mappa non è mai stata generata in questo clone.
 *
 * <p>Senza `index.json` non c'è niente da pubblicare: la build continua e
 * `/caccia` mostra il suo messaggio di mappa assente. Una mappa presente ma
 * incoerente resta invece un errore che ferma la build.</p>
 */
export function mapAbsent(root = ROOT) {
  return !existsSync(join(root, ASSETS, 'index.json'));
}

/** Tutti i problemi trovati: vuoto quando la mappa è completa. */
export function checkMappa(root = ROOT) {
  const problems = [];
  const base = join(root, ASSETS);
  const indexPath = join(base, 'index.json');

  if (!existsSync(indexPath)) {
    problems.push(`${ASSETS}/index.json: manca`);
    return problems;
  }

  const index = readJson(indexPath, problems);
  const maps = index && Array.isArray(index.maps) ? index.maps : null;
  if (index && maps === null) problems.push(`${ASSETS}/index.json: manca l'elenco «maps»`);
  const entries = maps === null ? [] : maps.filter((entry) => entry && entry.id === SLUG);
  if (maps !== null && entries.length !== 1) {
    problems.push(`${ASSETS}/index.json: attesa una sola mappa «${SLUG}», trovate ${entries.length}`);
  }
  for (const entry of entries) {
    for (const key of ['map', 'scene', 'walk', 'manifest']) {
      if (typeof entry[key] !== 'string' || !existsSync(join(base, entry[key]))) {
        problems.push(`${ASSETS}/index.json: «${SLUG}.${key}» punta a un file assente`);
      }
    }
    if (entry.checks_passed !== true) {
      problems.push(`${ASSETS}/index.json: la mappa «${SLUG}» non è passata ai controlli`);
    }
  }

  const folder = join(base, SLUG);
  const manifestPath = join(folder, 'manifest.json');
  if (!existsSync(manifestPath)) {
    problems.push(`${ASSETS}/${SLUG}/manifest.json: manca`);
    return problems;
  }
  const manifest = readJson(manifestPath, problems);
  if (!manifest) return problems;

  const files = manifest.files && typeof manifest.files === 'object' ? manifest.files : {};
  for (const name of FILES) {
    const path = join(folder, name);
    if (!existsSync(path)) {
      problems.push(`${ASSETS}/${SLUG}/${name}: manca`);
      continue;
    }
    const expected = files[name];
    if (typeof expected !== 'string') {
      problems.push(`${ASSETS}/${SLUG}/manifest.json: manca lo SHA-256 di ${name}`);
    } else if (sha256(path) !== expected) {
      problems.push(`${ASSETS}/${SLUG}/${name}: non corrisponde all'hash del manifest`);
    }
  }

  const walkPath = join(folder, 'walk.bin');
  const grid = manifest.walk_grid;
  if (existsSync(walkPath)) {
    if (!grid || typeof grid !== 'object' || !Number.isInteger(grid.width) || !Number.isInteger(grid.height)) {
      problems.push(`${ASSETS}/${SLUG}/manifest.json: manca la griglia calpestabile`);
    } else {
      const rowBytes = Math.ceil(grid.width / 8);
      if (statSync(walkPath).size !== rowBytes * grid.height) {
        problems.push(
          `${ASSETS}/${SLUG}/walk.bin: ${statSync(walkPath).size} byte, attesi ${rowBytes * grid.height} per ${grid.width}×${grid.height}`,
        );
      }
      if (grid.bytes !== statSync(walkPath).size) {
        problems.push(`${ASSETS}/${SLUG}/manifest.json: walk_grid.bytes non torna`);
      }
    }
  }

  const mapPath = join(folder, 'map-tv.png');
  if (existsSync(mapPath)) {
    const size = pngSize(readFileSync(mapPath));
    const declared = manifest.image_size_px;
    if (size === null) {
      problems.push(`${ASSETS}/${SLUG}/map-tv.png: non è un PNG`);
    } else if (!Array.isArray(declared) || declared[0] !== size.width || declared[1] !== size.height) {
      problems.push(`${ASSETS}/${SLUG}/manifest.json: image_size_px non torna con map-tv.png`);
    }
  }

  const scenePath = join(folder, 'scene.json');
  if (existsSync(scenePath)) {
    const scene = readJson(scenePath, problems);
    if (scene && scene.checks?.passed !== true) {
      problems.push(`${ASSETS}/${SLUG}/scene.json: la scena non è passata ai controlli`);
    }
  }

  const chunks = Array.isArray(manifest.phone_chunks) ? manifest.phone_chunks : null;
  if (chunks === null || chunks.length === 0) {
    problems.push(`${ASSETS}/${SLUG}/manifest.json: mancano i pezzi del telefono`);
  } else {
    for (const chunk of chunks) {
      if (!chunk || typeof chunk.file !== 'string') {
        problems.push(`${ASSETS}/${SLUG}/manifest.json: pezzo del telefono senza file`);
        continue;
      }
      const path = join(folder, chunk.file);
      if (!existsSync(path)) {
        problems.push(`${ASSETS}/${SLUG}/${chunk.file}: pezzo del telefono mancante`);
        continue;
      }
      const size = pngSize(readFileSync(path));
      if (size === null || size.width !== chunk.width_px || size.height !== chunk.height_px) {
        problems.push(`${ASSETS}/${SLUG}/${chunk.file}: dimensione diversa da quella del manifest`);
      }
    }
  }

  return problems;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (mapAbsent()) {
    console.warn('MAPPA — nessuna mappa generata: la build continua senza la Caccia.');
    console.warn(`Per pubblicarla, rigenerala con: ${HINT}`);
    process.exit(0);
  }
  const problems = checkMappa();
  if (problems.length) {
    console.error('MAPPA — la build si ferma: la mappa Palata non è coerente.');
    for (const problem of problems) console.error(`- ${problem}`);
    console.error(`\nRigenerala dagli input versionati con: ${HINT}`);
    process.exit(1);
  }
  const manifest = JSON.parse(
    readFileSync(join(ROOT, ASSETS, SLUG, 'manifest.json'), 'utf8'),
  );
  console.log(
    `MAPPA — ok: Palata ${manifest.width_m}×${manifest.height_m} m, ` +
      `${manifest.phone_chunks.length} pezzi del telefono, hash coerenti`,
  );
}
