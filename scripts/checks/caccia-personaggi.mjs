#!/usr/bin/env node
/**
 * `check:caccia-personaggi` — i fogli personaggio ci sono tutti, e sono giusti.
 *
 * <p>La Caccia disegna uomo e donna con i fogli di `scripts/caccia/personaggi.py`.
 * Se un foglio manca o è del tema sbagliato, il telefono ricade in silenzio
 * sulle sagome di fallback: in serata si vede, ma solo allora. Questo controllo
 * gira prima della build e verifica, senza Python:</p>
 *
 * <ol>
 *   <li>un foglio per ogni tema di `scripts/stickers/temi.json`, uomo e donna;</li>
 *   <li>PNG veri, 120×128 px (5 colonne da 24, 4 righe da 32);</li>
 *   <li>`personaggi.json` coerente con i fogli e con i temi;</li>
 *   <li>il tema di default del frontend ha il suo foglio.</li>
 * </ol>
 *
 * <p>Esce con 1 e l'elenco dei problemi. Uso: `node scripts/checks/caccia-personaggi.mjs`.</p>
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** Percorso dei fogli rispetto alla radice del repository. */
export const SPRITES = 'apps/frontend/public/assets/treasure-hunt/palata/personaggi';
const TEMI = 'scripts/stickers/temi.json';
const FRONTEND = 'apps/frontend/src/app/features/caccia/personaggi/caccia-personaggi.ts';

const CELL = { width: 24, height: 32 };
const COLUMNS = 5;
const ROWS = 4;
const FEET_PX = 30;
const MIN_BYTES = 200;
const GENERI = ['uomo', 'donna'];

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Larghezza e altezza dall'IHDR, senza decodificare l'immagine.
 * Torna `null` se il file non è un PNG.
 */
export function pngSize(buffer) {
  if (
    buffer.length < 24 ||
    !buffer.subarray(0, 8).equals(PNG_SIGNATURE) ||
    buffer.toString('ascii', 12, 16) !== 'IHDR'
  ) {
    return null;
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function readJson(path, problems) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    problems.push(`${path}: ${error.message}`);
    return null;
  }
}

/** Tutti i problemi trovati: vuoto quando la build può partire. */
export function checkPersonaggi(root = ROOT) {
  const problems = [];
  const folder = join(root, SPRITES);
  const temi = readJson(join(root, TEMI), problems);
  if (!temi || typeof temi !== 'object' || Array.isArray(temi)) {
    if (temi) problems.push(`${TEMI}: atteso un oggetto di temi`);
    return problems;
  }
  const themes = Object.keys(temi);
  if (themes.length === 0) problems.push(`${TEMI}: nessun tema`);

  if (!existsSync(folder)) {
    problems.push(`${SPRITES}: cartella assente (rigenera con npm run caccia:personaggi)`);
    return problems;
  }

  const meta = readJson(join(folder, 'personaggi.json'), problems);
  if (meta) {
    if (meta.cell?.[0] !== CELL.width || meta.cell?.[1] !== CELL.height) {
      problems.push(`personaggi.json: cella ${JSON.stringify(meta.cell)}, attesa [24, 32]`);
    }
    if (!Array.isArray(meta.columns) || meta.columns.length !== COLUMNS) {
      problems.push(`personaggi.json: attese ${COLUMNS} colonne`);
    }
    if (!Array.isArray(meta.rows) || meta.rows.length !== ROWS) {
      problems.push(`personaggi.json: attese ${ROWS} righe`);
    }
    if (meta.feet_px !== FEET_PX) {
      problems.push(`personaggi.json: feet_px ${meta.feet_px}, atteso ${FEET_PX}`);
    }
    if (!Array.isArray(meta.temi) || meta.temi.join() !== themes.join()) {
      problems.push('personaggi.json: i temi non sono quelli di temi.json');
    }
  }

  const files = readdirSync(folder);
  const attesi = new Set(themes.flatMap((theme) => GENERI.map((genere) => `${theme}-${genere}.png`)));

  for (const theme of themes) {
    for (const genere of GENERI) {
      const name = `${theme}-${genere}.png`;
      const path = join(folder, name);
      if (!existsSync(path)) {
        problems.push(`${name}: manca (rigenera con npm run caccia:personaggi)`);
        continue;
      }
      if (statSync(path).size < MIN_BYTES) {
        problems.push(`${name}: ${statSync(path).size} byte, foglio vuoto o troncato`);
        continue;
      }
      const size = pngSize(readFileSync(path));
      if (size === null) {
        problems.push(`${name}: non è un PNG`);
      } else if (size.width !== COLUMNS * CELL.width || size.height !== ROWS * CELL.height) {
        problems.push(
          `${name}: ${size.width}×${size.height} px, atteso ${COLUMNS * CELL.width}×${ROWS * CELL.height}`,
        );
      }
    }
  }

  for (const name of files) {
    if (name.endsWith('.png') && !attesi.has(name)) {
      problems.push(`${name}: foglio di un tema che temi.json non ha più`);
    }
  }

  const frontendPath = join(root, FRONTEND);
  if (existsSync(frontendPath)) {
    const source = readFileSync(frontendPath, 'utf8');
    const fallback = /CACCIA_TEMA_DEFAULT\s*=\s*'([^']+)'/.exec(source);
    if (fallback && !themes.includes(fallback[1])) {
      problems.push(
        `${FRONTEND}: tema di default «${fallback[1]}» senza foglio in ${SPRITES}`,
      );
    }
  }

  return problems;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const problems = checkPersonaggi();
  if (problems.length) {
    console.error(`PERSONAGGI — ${problems.length} problemi:`);
    for (const problem of problems) console.error(`- ${problem}`);
    process.exit(1);
  }
  const temi = Object.keys(JSON.parse(readFileSync(join(ROOT, TEMI), 'utf8')));
  console.log(`PERSONAGGI — ok: ${temi.length} temi, ${temi.length * 2} fogli in ${SPRITES}`);
}
