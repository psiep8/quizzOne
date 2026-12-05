/**
 * B1 — la regola del banco del Sette e Mezzo è una sola.
 *
 * <p>Il banco non ha una soglia: gioca **dopo** la squadra e chiama finché non
 * la batte, quindi il pareggio è suo. I testi che raccontano ai giocatori una
 * regola diversa (la vecchia «banco a 7,25» o il banco che «pesca fino a 3»)
 * sono un difetto: qui si controllano i file vivi, non i registri storici.</p>
 *
 * <p>Uso: `node scripts/checks/regola-banco.mjs` esce 1 con l'elenco dei file
 * fuori regola.</p>
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** I file che parlano della regola al giocatore o al presentatore. */
export const LIVE_FILES = [
  'CHANGELOG.md',
  'DESCRIZIONE-GIOCO.md',
  'README.md',
  'PRESENTAZIONE-QUIZZONE.md',
  'docs/PRESENTATORE.md',
  'docs/MANUALE-TELEFONO.md',
  'apps/frontend/src/app/shared/manual/manual-content.ts',
  // Le parole delle demo stanno in demo-copy.ts: demo-scripts.ts costruisce
  // solo struttura e cifre, e dalla riscrittura in tre battute non contiene più
  // il testo che arriva in sala.
  'apps/frontend/src/app/features/tv/demo/demo-copy.ts',
  'apps/frontend/src/app/features/bonus/sette-e-mezzo/sette-e-mezzo-bonus.component.ts',
  'apps/frontend/src/app/features/games/sette-e-mezzo/sette-e-mezzo-rules.ts',
];

/**
 * I documenti che devono dire la regola a parole. I registri storici
 * (`docs/fix/**`, `docs/ROADMAP-SECONDA-SERATA.md`, `docs/STATUS-2026-11-28.md`)
 * sono esclusi apposta: raccontano misure e tappe superate.
 */
export const RULE_FILES = [
  'CHANGELOG.md',
  'DESCRIZIONE-GIOCO.md',
  'README.md',
  'PRESENTAZIONE-QUIZZONE.md',
  'docs/PRESENTATORE.md',
  'docs/MANUALE-TELEFONO.md',
  'apps/frontend/src/app/shared/manual/manual-content.ts',
  'apps/frontend/src/app/features/tv/demo/demo-copy.ts',
];

/** Forme vietate: soglie fisse e il vecchio 7,25. */
export const FORBIDDEN = [
  { label: 'banco a 7,25', pattern: /7[.,]25/ },
  { label: 'banco che pesca fino a 3', pattern: /pesca fino a 3/i },
  { label: 'banco fermo da 3 e mezzo', pattern: /si ferma da 3 e mezzo/i },
];

/** La regola vera, nelle due parti che ogni documento deve contenere. */
export const RULE = [
  { label: 'il banco gioca dopo', pattern: /banco che gioca dopo|banco gioca dopo/i },
  { label: 'il pareggio è suo', pattern: /pareggio (?:è|e') (?:suo|del banco)/i },
];

/**
 * Toglie l'enfasi Markdown e comprime gli spazi: la frase deve contare, non la
 * formattazione (`**gioca dopo**` è la stessa regola di `gioca dopo`).
 */
export function normalize(text) {
  return String(text)
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Scansiona una mappa `file -> testo`. Restituisce gli errori in chiaro.
 * @param {Map<string, string>} files
 * @param {string[]} ruleFiles
 */
export function checkRegolaBanco(files, ruleFiles = RULE_FILES) {
  const errors = [];

  for (const [file, text] of files) {
    const plain = normalize(text);
    for (const { label, pattern } of FORBIDDEN) {
      if (pattern.test(plain)) errors.push(`${file}: dice ancora «${label}»`);
    }
  }

  for (const file of ruleFiles) {
    const text = files.get(file);
    if (text === undefined) {
      errors.push(`${file}: manca dal controllo (file non letto)`);
      continue;
    }
    const plain = normalize(text);
    for (const { label, pattern } of RULE) {
      if (!pattern.test(plain)) errors.push(`${file}: non dice «${label}»`);
    }
  }

  return errors;
}

/** Legge i file vivi dal disco; i mancanti restano `undefined` e fanno rumore. */
export function readLiveFiles(root = ROOT) {
  const files = new Map();
  for (const file of LIVE_FILES) {
    try {
      files.set(file, readFileSync(resolve(root, file), 'utf8'));
    } catch {
      files.set(file, '');
    }
  }
  return files;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const errors = checkRegolaBanco(readLiveFiles());
  if (errors.length) {
    console.error('REGOLA DEL BANCO — fuori regola:');
    for (const error of errors) console.error(`- ${error}`);
    process.exit(1);
  }
  console.log('REGOLA DEL BANCO — ok: il banco gioca dopo e chiama finché non vi batte, il pareggio è suo.');
}
