/**
 * `check:manuali` — i due manuali dicono gli stessi numeri del codice.
 *
 * <p>Il controllo è volutamente meccanico: estrae le card e la tabella dei
 * punteggi dai due HTML, confronta i valori con le costanti dei motori di gioco
 * e confronta il testo visibile della versione a colori con quella B/N. Del CSS
 * guarda solo la galleria, perché è quello che decide se le foto si leggono: un
 * solo blocco di stile per manuale e la tavola dei telefoni a tre colonne da
 * 50 mm. Il resto dell'impaginazione può cambiare, le regole no.</p>
 *
 * <p>Uso: `npm run check:manuali`.</p>
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const MANUALS = [
  'docs/manuale-serata.html',
  'docs/manuale-serata-bn.html',
];

// I moduli di gioco importano senza estensione, come fa Angular. Node invece
// vuole il `.ts`: questo hook colma solo quella differenza, senza toccare il
// codice dell'app.
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) {
        return nextResolve(`${specifier}.ts`, context);
      }
      throw error;
    }
  },
});

const { GAME_TIMINGS } = await import('../../apps/frontend/src/app/shared/models/game-timings.ts');
const {
  BONUS_SCORING,
  IMAGE_BLUR_MANCHE_POINTS,
  MUSIC_FIRST_LISTEN_POINTS,
  MUSIC_SECOND_LISTEN_POINTS,
  MUSIC_SECOND_LISTEN_PENALTY,
  SCORING_RULES,
} = await import('../../apps/frontend/src/app/shared/models/scoring-rules.ts');
const { QUIZ_ROUND_POINTS, quizManchePoints } = await import(
  '../../apps/frontend/src/app/shared/models/quiz-points.ts'
);
const { WHEEL_MANCHE_POINTS } = await import(
  '../../apps/frontend/src/app/shared/models/wheel-scoring.ts'
);
const { ultimaPoints } = await import(
  '../../apps/frontend/src/app/features/games/ultima-spiaggia/ultima-points.ts'
);
const { BANCO_REGOLA, MATTA_ATTIVA, SETTE_E_MEZZO_TARGET } = await import(
  '../../apps/frontend/src/app/features/games/sette-e-mezzo/sette-e-mezzo-rules.ts'
);

const ENTITIES = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
};

/** Testo visibile, con una riga per blocco: serve a leggere card e tabelle. */
export function visibleText(html) {
  let text = String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6]|section|article|td|th)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  for (const [entity, value] of Object.entries(ENTITIES)) {
    text = text.split(entity).join(value);
  }
  return text
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Testo su una riga: per le uguaglianze e le ricerche semplici. */
export function flatText(html) {
  return visibleText(html).replace(/\s+/g, ' ').trim();
}

/** La card di un gioco, cercata dal titolo `<h3>`. */
export function article(html, title) {
  const articles = html.match(/<article\b[\s\S]*?<\/article>/gi) ?? [];
  const wanted = flatText(title).toLocaleLowerCase('it');
  return articles.find((block) => flatText(block).toLocaleLowerCase('it').startsWith(wanted)) ?? '';
}

/** La riga della tabella punteggi che comincia con il nome del gioco. */
export function scoreRow(html, title) {
  const rows = html.match(/<tr>[\s\S]*?<\/tr>/gi) ?? [];
  const wanted = flatText(title).toLocaleLowerCase('it');
  return rows.find((row) => flatText(row).toLocaleLowerCase('it').startsWith(wanted)) ?? '';
}

/** La copertina, per controllare il changelog senza confonderlo con le card. */
export function cover(html) {
  return (html.split('<!-- 01 COPERTINA -->')[1] ?? '').split('<!-- 02 ')[0] ?? '';
}

/** Quante pagine dichiara il documento. */
export function pageCount(html) {
  return (html.match(/<section\b[^>]*class="[^"]*\bpage\b/gi) ?? []).length;
}

/**
 * Testo normalizzato per la parità: il B/N toglie solo il suffisso dal titolo.
 * Il suggerimento di stampa è un'indicazione di interfaccia, non una regola:
 * la versione B/N può dire «risparmio inchiostro» senza rompere la parità.
 */
export function parityText(html) {
  const content = String(html).replace(
    /<div\b[^>]*class="[^"]*\bscreen-hint\b[^"]*"[^>]*>[\s\S]*?<\/div>/gi,
    ' ',
  );
  return flatText(content).replace(/\(B\/N\)/gi, '').replace(/\s+/g, ' ').trim();
}

function lower(value) {
  return String(value).toLocaleLowerCase('it');
}

function issue(problems, path, where, detail) {
  problems.push({ path, where, detail });
}

function expectIncludes(problems, path, where, text, needle) {
  if (!lower(text).includes(lower(needle))) {
    issue(problems, path, where, `manca «${needle}»`);
  }
}

function expectExcludes(problems, path, where, text, needle) {
  if (lower(text).includes(lower(needle))) {
    issue(problems, path, where, `non deve più comparire «${needle}»`);
  }
}

/** Il controllo completo sui due manuali. */
export function scanManuals(root = ROOT) {
  const problems = [];
  const documents = MANUALS.map((path) => ({
    path,
    html: readFileSync(resolve(root, path), 'utf8'),
  }));

  for (const { path, html } of documents) {
    // Otto pagine di regole più le quattro tavole fotografiche: la TV e i
    // telefoni in tre tavole da sei, altrimenti a sette colonne il testo
    // dentro le schermate era illeggibile.
    if (pageCount(html) !== 12) {
      issue(problems, path, 'pagine', `attese 12 pagine, trovate ${pageCount(html)}`);
    }

    // La galleria si riscrive a ogni `docs:galleria`: un solo blocco di stile.
    // Due blocchi vogliono dire che il generatore ha appeso invece di
    // sostituire, e con la copia in più tornano le vecchie regole.
    const blocchiStile = (html.match(/GALLERIA:STILE:INIZIO/g) ?? []).length;
    if (blocchiStile !== 1) {
      issue(problems, path, 'galleria (blocchi)', `atteso 1 blocco GALLERIA:STILE, trovati ${blocchiStile}`);
    }
    // La tavola dei telefoni sta su tre colonne da 50 mm, una regola sola:
    // a 390 px lo schermo si legge, a sette colonne (22 mm) il testo dentro le
    // schermate spariva. Non basta vietare `repeat(7, …)`: si pretende la
    // misura giusta, e una copia in più vuol dire che il generatore ha appeso
    // invece di sostituire.
    const tavole = html.match(/\.gallery\.phones\s*\{[^}]*\}/g) ?? [];
    const colonne = tavole.map((regola) => {
      const trovato = /grid-template-columns\s*:\s*([^;}]+)/.exec(regola);
      return trovato ? trovato[1].trim() : 'nessuna colonna';
    });
    const treColonne = /grid-template-columns\s*:\s*repeat\(\s*3\s*,\s*50mm\s*\)/;
    if (tavole.length !== 1 || !treColonne.test(tavole[0])) {
      issue(
        problems,
        path,
        'galleria (colonne)',
        `attesa una sola regola .gallery.phones a repeat(3,50mm), trovate ${tavole.length}: ${colonne.join(' | ') || 'nessuna'}`,
      );
    }

    const all = flatText(html);
    const coverText = flatText(cover(html));
    const quiz = article(html, 'QUIZ');
    const indovina = article(html, 'INDOVINA CHI');
    const musica = article(html, 'MUSICA');
    const ruota = article(html, 'RUOTA DELLA FORTUNA');
    const ultima = article(html, 'ULTIMA SPIAGGIA');
    const bomba = article(html, 'BOMBA');
    const sette = article(html, 'SETTE E MEZZO');

    // Copertina e formati: sono i numeri che il presentatore legge per primo.
    expectIncludes(problems, path, 'copertina', coverText, '4×15 s');
    expectIncludes(problems, path, 'copertina', coverText, '4×45 s');
    expectIncludes(problems, path, 'copertina', coverText, '4 round ×5 manche');

    // Quiz — N-17 / N-18: quattro manches da 15 s, 1000 divisi per difficoltà.
    expectIncludes(problems, path, 'Quiz', quiz, '4 MANCHE');
    expectIncludes(problems, path, 'Quiz', quiz, '15 SEC');
    expectIncludes(problems, path, 'Quiz', quiz, '4,5 secondi');
    expectIncludes(problems, path, 'Quiz', quiz, '1.000');
    expectIncludes(problems, path, 'Quiz', quiz, '167 / 167 / 333 / 333');
    expectIncludes(problems, path, 'Quiz', quiz, '111 / 222 / 333 / 334');
    expectExcludes(problems, path, 'Quiz', quiz, '3 MANCHE');
    expectExcludes(problems, path, 'Quiz', all, '3×15');
    const quizExample = quizManchePoints(['facile', 'facile', 'medio', 'medio']).join(' / ');
    expectIncludes(problems, path, 'Quiz (calcolo)', quiz, quizExample);
    if (GAME_TIMINGS.QUIZ.manches !== 4 || GAME_TIMINGS.QUIZ.mancheSeconds !== 15) {
      issue(problems, path, 'Quiz (codice)', 'GAME_TIMINGS.QUIZ non è più 4×15');
    }
    if (QUIZ_ROUND_POINTS !== 1000) {
      issue(problems, path, 'Quiz (codice)', `QUIZ_ROUND_POINTS è ${QUIZ_ROUND_POINTS}, atteso 1000`);
    }

    // Indovina chi — N-20 / N-21 / N-22: quattro manches da 45 s, ±500.
    expectIncludes(problems, path, 'Indovina chi', indovina, '4 MANCHE');
    expectIncludes(problems, path, 'Indovina chi', indovina, '45 SEC');
    expectIncludes(problems, path, 'Indovina chi', indovina, '±500');
    expectIncludes(problems, path, 'Indovina chi', indovina, '±2.000');
    expectIncludes(problems, path, 'Indovina chi', indovina, 'Sport/Motori');
    expectExcludes(problems, path, 'Indovina chi', indovina, '±333');
    const blurTotal = IMAGE_BLUR_MANCHE_POINTS.reduce((sum, points) => sum + points, 0);
    const blurred = String(blurTotal).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    expectIncludes(problems, path, 'Indovina chi (calcolo)', indovina, `±${blurred}`);
    if (GAME_TIMINGS.IMAGE_BLUR.manches !== 4 || GAME_TIMINGS.IMAGE_BLUR.seconds !== 45) {
      issue(problems, path, 'Indovina chi (codice)', 'GAME_TIMINGS.IMAGE_BLUR non è più 4×45');
    }

    // Musica: quattro round da cinque brani, due ascolti, 200/100/−50.
    expectIncludes(problems, path, 'Musica', musica, '5 MANCHE');
    expectIncludes(problems, path, 'Musica', musica, '4 secondi');
    expectIncludes(problems, path, 'Musica', musica, '12 secondi');
    expectIncludes(problems, path, 'Musica', musica, `+${MUSIC_FIRST_LISTEN_POINTS}`);
    expectIncludes(problems, path, 'Musica', musica, `+${MUSIC_SECOND_LISTEN_POINTS}`);
    expectIncludes(problems, path, 'Musica', musica, `−${Math.abs(MUSIC_SECOND_LISTEN_PENALTY)}`);
    expectIncludes(problems, path, 'Musica', musica, '+4.000');
    expectExcludes(problems, path, 'Musica', musica, '750');
    if (GAME_TIMINGS.MUSIC.manches !== 5 || GAME_TIMINGS.MUSIC.listenSeconds.join('+') !== '4+12') {
      issue(problems, path, 'Musica (codice)', 'GAME_TIMINGS.MUSIC non è più 5 manche / 4+12 s');
    }

    // Ruota — N-26: due manches da 35 s, ±500 per manche, round ±1000.
    expectIncludes(problems, path, 'Ruota', ruota, '2 MANCHE');
    expectIncludes(problems, path, 'Ruota', ruota, '35 SEC');
    expectIncludes(problems, path, 'Ruota', ruota, `±${WHEEL_MANCHE_POINTS}`);
    expectIncludes(problems, path, 'Ruota', ruota, '±1.000');
    expectExcludes(problems, path, 'Ruota', ruota, '75 SEC');
    if (GAME_TIMINGS.WHEEL_OF_FORTUNE.manches !== 2 || GAME_TIMINGS.WHEEL_OF_FORTUNE.mancheSeconds !== 35) {
      issue(problems, path, 'Ruota (codice)', 'GAME_TIMINGS.WHEEL_OF_FORTUNE non è più 2×35');
    }
    if (WHEEL_MANCHE_POINTS * 2 !== 1000) {
      issue(problems, path, 'Ruota (codice)', 'le due manche della Ruota non sommano 1000');
    }

    // Ultima spiaggia — N-41: la sbagliata costa il livello intero.
    expectIncludes(problems, path, 'Ultima spiaggia', ultima, '−livello intero');
    expectExcludes(problems, path, 'Ultima spiaggia', ultima, '−metà');
    expectIncludes(problems, path, 'Ultima spiaggia (codice)', SCORING_RULES.ULTIMA_SPIAGGIA.note, 'più basso rimasto');
    expectIncludes(problems, path, 'Ultima spiaggia (codice)', SCORING_RULES.ULTIMA_SPIAGGIA.note, 'paga quel livello');
    if (ultimaPoints(false, 500) !== -500 || ultimaPoints(false, 100) !== -100) {
      issue(problems, path, 'Ultima spiaggia (codice)', 'ultimaPoints non restituisce −livello');
    }

    // Bomba — N-31: con sole bombe si disinnesca, senza malus.
    expectIncludes(problems, path, 'Bomba', bomba, 'solo bombe');
    expectIncludes(problems, path, 'Bomba', bomba, 'disinnesca');
    expectIncludes(problems, path, 'Bomba (codice)', SCORING_RULES.BOMBA.note, 'restano solo bombe');
    expectIncludes(problems, path, 'Bomba (codice)', SCORING_RULES.BOMBA.note, 'non si chiude');
    expectIncludes(problems, path, 'Bomba (codice)', SCORING_RULES.BOMBA.note, 'disinnesca');

    // Sette e Mezzo — N-50: nome, 7½, matta, pareggi del banco.
    expectIncludes(problems, path, 'Sette e Mezzo', sette, 'SETTE E MEZZO');
    expectIncludes(problems, path, 'Sette e Mezzo', sette, '7½');
    expectIncludes(problems, path, 'Sette e Mezzo', sette, 'matta');
    expectIncludes(problems, path, 'Sette e Mezzo', sette, 'pareggi');
    expectExcludes(problems, path, 'Sette e Mezzo', all, 'BLACKJACK');
    expectExcludes(problems, path, 'Sette e Mezzo', all, 'Blackjack');
    expectExcludes(problems, path, 'Sette e Mezzo', all, 'banco si ferma a 17');
    if (SETTE_E_MEZZO_TARGET !== 7.5 || !MATTA_ATTIVA) {
      issue(problems, path, 'Sette e Mezzo (codice)', 'target o matta non sono più 7,5 / attiva');
    }
    expectIncludes(problems, path, 'Sette e Mezzo (codice)', BANCO_REGOLA, 'BATTERVI');
    expectIncludes(problems, path, 'Sette e Mezzo (bonus)', BONUS_SCORING.BONUS_SETTE_E_MEZZO.note, 'pareggi');

    // Tabella dei punteggi: non basta correggere la card, la tavola deve seguire.
    const rows = {
      quiz: scoreRow(html, 'QUIZ'),
      indovina: scoreRow(html, 'INDOVINA CHI'),
      musica: scoreRow(html, 'MUSICA'),
      ruota: scoreRow(html, 'RUOTA'),
      bomba: scoreRow(html, 'BOMBA'),
      sette: scoreRow(html, 'SETTE E MEZZO'),
      ultima: scoreRow(html, 'ULTIMA SPIAGGIA'),
    };
    expectIncludes(problems, path, 'tabella Quiz', rows.quiz, '4 manche');
    expectIncludes(problems, path, 'tabella Indovina chi', rows.indovina, '4 manche');
    expectIncludes(problems, path, 'tabella Indovina chi', rows.indovina, '±2.000');
    expectIncludes(problems, path, 'tabella Musica', rows.musica, '+200');
    expectIncludes(problems, path, 'tabella Musica', rows.musica, '−50');
    expectIncludes(problems, path, 'tabella Ruota', rows.ruota, '2 manche');
    expectIncludes(problems, path, 'tabella Ruota', rows.ruota, '35 s');
    expectIncludes(problems, path, 'tabella Bomba', rows.bomba, 'solo bombe');
    expectIncludes(problems, path, 'tabella Sette e Mezzo', rows.sette, '7½');
    expectIncludes(problems, path, 'tabella Ultima spiaggia', rows.ultima, '−livello intero');
    expectExcludes(problems, path, 'tabella Ultima spiaggia', rows.ultima, '−metà');

    // Vecchi nomi e vecchi formati non devono tornare in nessun punto.
    for (const legacy of ['±333', '±334', '4×30', '3×45', '−metà del livello', '1000 / +750']) {
      expectExcludes(problems, path, 'legacy', all, legacy);
    }
  }

  // Parità delle due versioni: stesso testo visibile, cambia solo il colore.
  const [color, bn] = documents;
  if (parityText(color.html) !== parityText(bn.html)) {
    const a = parityText(color.html);
    const b = parityText(bn.html);
    let index = 0;
    while (index < Math.min(a.length, b.length) && a[index] === b[index]) index += 1;
    issue(
      problems,
      bn.path,
      'parità IT/B/N',
      `testo diverso al carattere ${index}: «${a.slice(index, index + 80)}» vs «${b.slice(index, index + 80)}»`,
    );
  }

  return problems;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const problems = scanManuals();
  if (problems.length) {
    console.error(`MANUALI — ${problems.length} problemi:`);
    for (const problem of problems) {
      console.error(`- ${problem.path} [${problem.where}] ${problem.detail}`);
    }
    process.exit(1);
  }
  const pages = MANUALS.map((path) => pageCount(readFileSync(resolve(ROOT, path), 'utf8')));
  console.log(
    `MANUALI — ok: ${MANUALS.length} manuali, ${pages.join(' + ')} pagine, numeri allineati al codice, parità IT/B-N`,
  );
}