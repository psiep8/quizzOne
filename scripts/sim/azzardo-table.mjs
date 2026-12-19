/**
 * Tabella completa dell'Azzardo: sorgente JSON + PDF.
 *
 * <p>I 455 valori non sono scritti a mano: vengono da `azzardo-rules.ts`, la
 * stessa funzione che usa il gioco. Il test `azzardo-table.spec.ts` rilegge il
 * JSON e lo confronta con le regole, così la tabella non può divergere dal
 * codice. Il PDF è solo la resa tipografica dello stesso JSON.</p>
 *
 * Uso:
 *   node --experimental-strip-types scripts/sim/azzardo-table.mjs
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import {
  AZZARDO_CHIPS,
  AZZARDO_CHIP_VALUE,
  AZZARDO_COVERAGE_MULTIPLIERS,
  AZZARDO_MAX_LOSS_PER_MANCHE,
  AZZARDO_MAX_LOSS_WITH_CORRECT_PER_MANCHE,
  AZZARDO_MAX_LOSS_WITH_MULTIPLE_CORRECT_PER_MANCHE,
  AZZARDO_MAX_LOSS_PER_ROUND,
  AZZARDO_MAX_WIN_PER_MANCHE,
  AZZARDO_MAX_WIN_PER_ROUND,
  AZZARDO_PRIMARY_MISS_PENALTY,
  chipsBreakdown,
  coveredAnswers,
  coverageMultiplierFor,
} from '../../apps/frontend/src/app/features/games/azzardo/azzardo-rules.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const JSON_PATH = resolve(ROOT, 'docs/TABELLA-AZZARDO.json');
const PDF_PATH = resolve(ROOT, 'docs/TABELLA-AZZARDO.pdf');
const LEVEL = 2;
const MANCHE = 0;
const AVAILABLE = 500;

const VERSION = readFileSync(resolve(ROOT, 'VERSION'), 'utf8').trim();

/** Tutte le distribuzioni di 12 fiches su quattro risposte, in ordine. */
export function combinations(total = AZZARDO_CHIPS) {
  const rows = [];
  for (let a = total; a >= 0; a -= 1) {
    for (let b = total - a; b >= 0; b -= 1) {
      for (let c = total - a - b; c >= 0; c -= 1) {
        rows.push([a, b, c, total - a - b - c]);
      }
    }
  }
  return rows;
}

function signed(value) {
  if (value === 0) return '0';
  return `${value > 0 ? '+' : '−'}${Math.abs(value)}`;
}

function multiplierLabel(value) {
  if (value === 1) return '1,0';
  return Number(value.toFixed(2)).toString().replace('.', ',');
}

function outcomeLabel(outcome) {
  return `${signed(outcome.win)} / ${signed(-outcome.loss)} = ${signed(outcome.points)}`;
}

function outcomeClass(outcome) {
  if (outcome.points > 0) return 'pos';
  if (outcome.points < 0) return 'neg';
  return 'zero';
}

function buildRows() {
  return combinations().map((chips, index) => {
    const outcomes = [0, 1, 2, 3].map((answerIndex) => {
      const breakdown = chipsBreakdown({
        chips,
        answerIndex,
        level: LEVEL,
        manche: MANCHE,
        available: AVAILABLE,
      });
      return {
        win: breakdown.win,
        loss: breakdown.loss,
        points: breakdown.points,
        primaryPenalty: breakdown.primaryPenalty,
      };
    });
    const covered = coveredAnswers(chips);
    return {
      n: index + 1,
      chips,
      covered,
      coverageMultiplier: coverageMultiplierFor(covered),
      outcomes,
    };
  });
}

function html(rows) {
  const bodyRows = rows.map((row) => {
    const chips = row.chips.join('-');
    const cells = row.outcomes.map((outcome) =>
      `<td class="${outcomeClass(outcome)}">${outcomeLabel(outcome)}</td>`).join('');
    return `<tr><td class="n">${row.n}</td><td class="chips">${chips}</td>`
      + `<td class="num">${row.covered}</td>`
      + `<td class="num">×${multiplierLabel(row.coverageMultiplier)}</td>${cells}</tr>`;
  }).join('');

  return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<title>Tabella completa dell'Azzardo</title>
<style>
  @page { size: A4 landscape; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    color: #171713;
    background: #fffdf5;
    font-family: "Segoe UI", Arial, sans-serif;
    font-variant-numeric: tabular-nums;
  }
  .sheet { padding: 11mm 9mm 6mm; }
  .intro {
    min-height: 170mm;
    padding: 8mm 10mm;
    border: 2px solid #171713;
    background: linear-gradient(135deg, #fff8dc 0%, #fffdf5 55%, #f2f7e8 100%);
    break-after: page;
  }
  .kicker { margin: 0 0 6mm; font-size: 10px; font-weight: 800; letter-spacing: .18em; color: #6b5b2a; }
  h1 { margin: 0; font-size: 34px; line-height: .95; letter-spacing: -.04em; }
  h2 { margin: 8mm 0 2mm; font-size: 15px; text-transform: uppercase; letter-spacing: .08em; }
  p, li { font-size: 10.5px; line-height: 1.38; }
  .lead { max-width: 190mm; font-size: 12px; }
  .formula {
    display: inline-block;
    margin: 4mm 0 2mm;
    padding: 3mm 5mm;
    border: 1px solid #171713;
    border-radius: 2mm;
    background: #171713;
    color: #fffdf5;
    font-family: Consolas, monospace;
    font-size: 11px;
  }
  .cols { display: grid; grid-template-columns: 1.1fr .9fr; gap: 9mm; margin-top: 5mm; }
  .box { border-top: 3px solid #171713; padding-top: 3mm; }
  .box h2 { margin-top: 0; }
  .examples { width: 100%; border-collapse: collapse; margin-top: 2mm; font-size: 10px; }
  .examples td { padding: 1.4mm 1.6mm; border-bottom: 1px solid #d8d2bf; vertical-align: top; }
  .examples td:first-child { font-weight: 800; white-space: nowrap; }
  .small { color: #5d574a; font-size: 9px; }
  .table-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin: 0 0 2mm;
    padding-bottom: 1.5mm;
    border-bottom: 2px solid #171713;
  }
  .table-head h1 { font-size: 18px; letter-spacing: -.02em; }
  .table-head span { font-size: 8px; color: #5d574a; }
  table.main { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 7.1px; }
  table.main thead { display: table-header-group; }
  table.main th {
    padding: 1.3mm .9mm;
    border-bottom: 1.5px solid #171713;
    background: #171713;
    color: #fffdf5;
    font-size: 6.4px;
    letter-spacing: .04em;
    text-transform: uppercase;
    text-align: center;
  }
  table.main td { padding: .9mm .9mm; border-bottom: .25px solid #ddd6c3; text-align: center; white-space: nowrap; }
  table.main tr:nth-child(even) td { background: #faf6e8; }
  table.main tr { break-inside: avoid; }
  table.main .n { width: 7mm; color: #8a826f; }
  table.main .chips { width: 19mm; font-weight: 800; letter-spacing: .02em; }
  table.main .num { width: 10mm; }
  .pos { color: #17652f; font-weight: 700; }
  .neg { color: #a12620; }
  .zero { color: #5d574a; }
  .footer-note { margin-top: 3mm; font-size: 7px; color: #6a6456; }
</style>
</head>
<body>
  <section class="sheet intro">
    <p class="kicker">QUIZZONE · AZZARDO · VERSIONE ${VERSION}</p>
    <h1>Tabella completa<br>delle 455 combinazioni</h1>
    <p class="lead">Dodici fiches da ${AZZARDO_CHIP_VALUE} punti, tutte da puntare su quattro risposte.
    La puntata vale solo con tutte e dodici le fiches: a 12/12 il telefono fa una pausa di
    1,5 secondi con barra e ANNULLA, poi invia da solo; con meno di 12 fiches la squadra non
    gioca la manche e prende la penalità di chi non punta. Qui ci sono tutte le distribuzioni
    possibili e i punti reali di ogni esito, calcolati dalle stesse regole del gioco.</p>
    <div class="formula">vincita = max(0, min(500, fiches giuste × 50 × quota × copertura) − primaria sbagliata)<br>
    tetto perdita = 500 se è vuota, 450 con una fiche, 400 con due o più<br>
    perdita = min(tetto perdita, fiches sbagliate × 50 × 100/80/60/40%)<br>
    saldo = vincita − perdita</div>
    <div class="cols">
      <div class="box">
        <h2>Come leggere una cella</h2>
        <p><b>+400 / −400 = 0</b> significa: se vince quella risposta, la vincita è 400,
        la perdita è 400 e il saldo della manche è 0.</p>
        <p>La tabella usa il <b>livello 2 (quota ×3)</b> e la <b>prima manche (perdita 100%)</b>.
        Le altre quote e le manche 80/60/40% si ricalcolano con la formula qui sopra.</p>
        <p><b>Perdita:</b> se la risposta giusta ha <b>zero fiches</b>, il tetto è 500;
        con <b>una fiche</b> scende a 450, con <b>due o più</b> a 400. Per questo −500
        compare solo quando la giusta resta vuota.</p>
        <p><b>Copertura:</b> 1 risposta ×${multiplierLabel(AZZARDO_COVERAGE_MULTIPLIERS[0])}
        · 2 ×${multiplierLabel(AZZARDO_COVERAGE_MULTIPLIERS[1])}
        · 3 ×${multiplierLabel(AZZARDO_COVERAGE_MULTIPLIERS[2])}
        · 4 ×${multiplierLabel(AZZARDO_COVERAGE_MULTIPLIERS[3])}.</p>
        <p><b>Primaria sbagliata:</b> se la risposta giusta non è la puntata più alta,
        la vincita scende di ${AZZARDO_PRIMARY_MISS_PENALTY} punti per ogni fiche di scarto
        dalla seconda. Esempio: 4+5+2+1 con la giusta sulla 4 → 400 − 100 = 300.</p>
      </div>
      <div class="box">
        <h2>I casi che contano</h2>
        <table class="examples">
          <tr><td>12-0-0-0</td><td>giusta: +500 / 0 = +500<br>sbagliata: 0 / −500 = −500</td></tr>
          <tr><td>6-6-0-0</td><td>giusta: +500 / −300 = +200<br>sbagliata: 0 / −500 = −500</td></tr>
          <tr><td>4-4-4-0</td><td>giusta su una 4: +420 / −400 = +20</td></tr>
          <tr><td>4-4-2-2</td><td>giusta su una 4: +400 / −400 = 0</td></tr>
          <tr><td>3-3-3-3</td><td>giusta su una 3: +300 / −400 = −100</td></tr>
          <tr><td>3-2-6-1</td><td>giusta sulla 3: 0 / −400 = −400<br>giusta sulla 2: 0 / −400 = −400<br>giusta sulla 1: 0 / −450 = −450</td></tr>
          <tr><td>4-5-2-1</td><td>giusta sulla 4: +300 / −400 = −100</td></tr>
          <tr><td>4-5-3-0</td><td>giusta sulla 4: +320 / −400 = −80</td></tr>
          <tr><td>0-1-11-0</td><td>giusta sulla 1: 0 / −450 = −450<br>giusta sulla 0: 0 / −500 = −500</td></tr>
        </table>
        <p class="small">Le puntate parziali non esistono: la puntata vale solo con tutte e
        ${AZZARDO_CHIPS} le fiches, e le 455 righe le usano tutte. Con meno di ${AZZARDO_CHIPS}
        fiches la squadra non gioca la manche. Se la perdita supera i punti posseduti, si paga
        solo quello che si ha; la tabella assume almeno ${AZZARDO_MAX_LOSS_PER_MANCHE} punti.</p>
        <p class="small">Tetti: +${AZZARDO_MAX_WIN_PER_MANCHE} / −${AZZARDO_MAX_LOSS_PER_MANCHE}
        a manche, ma −${AZZARDO_MAX_LOSS_WITH_CORRECT_PER_MANCHE} con una fiche sulla giusta
        e −${AZZARDO_MAX_LOSS_WITH_MULTIPLE_CORRECT_PER_MANCHE} con due o più;
        +${AZZARDO_MAX_WIN_PER_ROUND} / −${AZZARDO_MAX_LOSS_PER_ROUND} nel round.</p>
      </div>
    </div>
  </section>

  <section class="sheet">
    <div class="table-head">
      <h1>Tutte le 455 combinazioni</h1>
      <span>livello 2 · quota ×3 · prima manche · perdita 100% · almeno 500 punti</span>
    </div>
    <table class="main">
      <thead>
        <tr>
          <th>#</th><th>A-B-C-D</th><th>Cop.</th><th>Molt.</th>
          <th>Vince A</th><th>Vince B</th><th>Vince C</th><th>Vince D</th>
        </tr>
      </thead>
      <tbody>${bodyRows}</tbody>
    </table>
    <p class="footer-note">Generato da <b>azzardo-rules.ts</b> con
    <b>scripts/sim/azzardo-table.mjs</b>. Il test <b>azzardo-table.spec.ts</b> rigenera
    le 455 combinazioni e confronta ogni valore con <b>TABELLA-AZZARDO.json</b>.</p>
  </section>
</body>
</html>`;
}

async function writePdf(rows) {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(html(rows), { waitUntil: 'load' });
    await page.pdf({
      path: PDF_PATH,
      format: 'A4',
      landscape: true,
      printBackground: true,
      margin: { top: '0', right: '0', bottom: '10mm', left: '0' },
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: '<div style="width:100%;padding:0 10mm;font:7px \'Segoe UI\',Arial,sans-serif;color:#6a6456;display:flex;justify-content:space-between;">'
        + '<span>quizzOne · Azzardo · tabella delle 455 combinazioni</span>'
        + '<span>pagina <span class="pageNumber"></span> / <span class="totalPages"></span></span>'
        + '</div>',
    });
  } finally {
    await browser.close();
  }
}

const rows = buildRows();
const source = {
  version: VERSION,
  level: LEVEL,
  manche: MANCHE,
  available: AVAILABLE,
  chips: AZZARDO_CHIPS,
  chipValue: AZZARDO_CHIP_VALUE,
  odds: LEVEL + 1,
  lossPercent: 100,
  coverageMultipliers: [...AZZARDO_COVERAGE_MULTIPLIERS],
  primaryMissPenalty: AZZARDO_PRIMARY_MISS_PENALTY,
  maxLossWithCorrect: AZZARDO_MAX_LOSS_WITH_CORRECT_PER_MANCHE,
  maxLossWithMultipleCorrect: AZZARDO_MAX_LOSS_WITH_MULTIPLE_CORRECT_PER_MANCHE,
  rows,
};

writeFileSync(JSON_PATH, `${JSON.stringify(source, null, 2)}\n`, 'utf8');
await writePdf(rows);
console.log(`Azzardo — ${rows.length} combinazioni`);
console.log(`JSON: ${JSON_PATH}`);
console.log(`PDF:  ${PDF_PATH}`);
