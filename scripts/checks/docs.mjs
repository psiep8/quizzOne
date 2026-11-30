/**
 * `check:docs` — i documenti vivi non mentono e non puntano al vuoto.
 *
 * <p>Tre controlli, tutti meccanici:</p>
 * <ol>
 *   <li><b>Link rotti.</b> Ogni `[testo](percorso)` relativo deve esistere.
 *       Ancore, URL esterni e mail restano fuori: non li possiamo verificare.</li>
 *   <li><b>Parole vietate.</b> «Blackjack», «PubGame» e «7,25» sono nomi che il
 *       gioco non usa più; restano solo dove sono storia (CHANGELOG) o tecnica
 *       (nomi di pacchetti e tag immagine), e quei casi sono elencati.</li>
 *   <li><b>Versione.</b> Ogni documento vivo dichiara la versione di gioco in
 *       testa, così si vede subito se è vecchio.</li>
 * </ol>
 *
 * Uso: `node scripts/checks/docs.mjs`.
 */

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, resolve, relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** Documenti vivi: radice + docs/, esclusi i rapporti storici e i fix. */
export function liveDocs(root = ROOT) {
  const docs = readdirSync(root)
    .filter((name) => name.endsWith('.md'))
    .map((name) => name);

  for (const name of readdirSync(resolve(root, 'docs'))) {
    if (name.endsWith('.md')) docs.push(join('docs', name));
  }

  // La storia non si riscrive: il CHANGELOG cita i vecchi nomi di proposito.
  return docs.filter((path) => path !== 'CHANGELOG.md').sort();
}

/**
 * I documenti che leggono il presentatore e le squadre: qui i nomi vecchi sono
 * un errore, non storia. Audio e registro restano fuori dal controllo delle
 * parole (citano i file e le tappe di prima di proposito).
 */
export const PLAYER_DOCS = new Set([
  'README.md',
  'DESCRIZIONE-GIOCO.md',
  'PRESENTAZIONE-QUIZZONE.md',
  'AGENTS.md',
  'docs/PRESENTATORE.md',
  'docs/PANNELLO-ADMIN.md',
  'docs/MANUALE-TELEFONO.md',
  'docs/SETUP-LOCALE.md',
  'docs/SERATA-PROVA.md',
  'docs/AVVIO-SERATA-ADMIN.md',
  'docs/TEMPI-SERATA.md',
  'docs/PUNTEGGI-MASSIMI-MINIMI.md',
  'docs/BONUS-CANTA-LA-CANZONE.md',
]);

/** I link relativi di un markdown, con la riga per poterli indicare. */
export function relativeLinks(text) {
  const links = [];
  const pattern = /\[[^\]]*\]\(([^)\s]+)\)/g;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    const target = match[1];
    if (/^(https?:|mailto:|tel:|#)/.test(target)) continue;
    if (target.startsWith('/_asset/')) continue;
    links.push({ target: target.split('#')[0], line: text.slice(0, match.index).split('\n').length });
  }
  return links.filter((link) => link.target !== '');
}

export function brokenLinks(path, text, root = ROOT) {
  const broken = [];
  for (const link of relativeLinks(text)) {
    const absolute = resolve(root, dirname(path), link.target);
    if (!existsSync(absolute)) {
      broken.push({ path, line: link.line, target: link.target });
    }
  }
  return broken;
}

/**
 * Le parole vietate, con le eccezioni dichiarate.
 * `Blackjack` sopravvive solo in CHANGELOG (storia) e nel test di protocollo
 * che verifica che il nome vecchio non torni.
 */
export const FORBIDDEN = [
  {
    pattern: /black\s*jack/i,
    why: 'il gioco si chiama Sette e Mezzo',
    allowed: (path) => path === 'CHANGELOG.md' || path.startsWith('docs/fix/'),
  },
  {
    pattern: /pubgame\.md/i,
    why: 'la presentazione si chiama PRESENTAZIONE-QUIZZONE.md',
    allowed: () => false,
  },
  {
    pattern: /\b7[.,]25\b/,
    why: 'il Sette e Mezzo non si scrive 7,25',
    allowed: (path) => path === 'CHANGELOG.md' || path.startsWith('docs/fix/'),
  },
];

/** Tutte le violazioni trovate nei documenti vivi. */
/**
 * I loop audio citati nei documenti devono esistere davvero.
 * Nel giro B4 `gioco-blackjack.m4a` è diventato `gioco-sette-e-mezzo.m4a`: i
 * documenti che lo citavano indicavano un file che non c'era più.
 */
export function missingAudio(text, root = ROOT) {
  const missing = [];
  const pattern = /`(loop\/[a-z0-9-]+\.m4a)`/g;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    if (!existsSync(resolve(root, 'apps/frontend/public/assets/audio', match[1]))) {
      missing.push({ target: match[1], line: text.slice(0, match.index).split('\n').length });
    }
  }
  return missing;
}

export function scanDocs(root = ROOT) {
  const problems = [];
  for (const path of liveDocs(root)) {
    const text = readFileSync(resolve(root, path), 'utf8');
    for (const audio of missingAudio(text, root)) {
      problems.push({ kind: 'audio', path, line: audio.line, detail: `${audio.target} non esiste` });
    }
    for (const broken of brokenLinks(path, text, root)) {
      problems.push({ kind: 'link', path, line: broken.line, detail: broken.target });
    }
    text.split('\n').forEach((line, index) => {
      if (!PLAYER_DOCS.has(path)) return;
      for (const rule of FORBIDDEN) {
        if (rule.allowed(path)) continue;
        if (rule.pattern.test(line)) {
          problems.push({ kind: 'parola', path, line: index + 1, detail: `${line.trim().slice(0, 90)} — ${rule.why}` });
        }
      }
    });
    if (path !== 'README.md' && !/VERSIONE|Versione di gioco/.test(text)) {
      problems.push({ kind: 'versione', path, line: 1, detail: 'manca la versione di gioco in testa' });
    }
  }
  return problems;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const problems = scanDocs();
  if (problems.length) {
    console.error(`DOCS — ${problems.length} problemi:`);
    for (const problem of problems) {
      console.error(`- ${problem.path}:${problem.line} [${problem.kind}] ${problem.detail}`);
    }
    process.exit(1);
  }
  console.log(`DOCS — ok: ${liveDocs().length} documenti vivi, nessun link rotto, nessuna parola vietata`);
}
