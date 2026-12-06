#!/usr/bin/env node
/**
 * `npm run docs:schede` — una scheda a pagina per ogni gioco e bonus.
 *
 * <p>Legge `scripts/docs/schede.json` (diciannove voci: la serata, tredici
 * giochi, cinque bonus), controlla che le due foto esistano e riscrive il
 * blocco compreso fra `<!-- SCHEDE:INIZIO -->` e `<!-- SCHEDE:FINE -->` nei due
 * manuali: colore e bianco e nero. Le foto sono quelle vere di
 * `docs/screens/`, non disegni.</p>
 *
 * <p>Uso: `npm run docs:schede`.</p>
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DOCS = join(ROOT, 'docs');
const JSON_PATH = join(ROOT, 'scripts/docs/schede.json');
const INIZIO = '<!-- SCHEDE:INIZIO -->';
const FINE = '<!-- SCHEDE:FINE -->';
const STILE_INIZIO = '/* SCHEDE:STILE:INIZIO */';
const STILE_FINE = '/* SCHEDE:STILE:FINE */';

export const STILE = `
    .scheda{display:flex;flex-direction:column;gap:2.5mm}
    .scheda-head{display:flex;justify-content:space-between;align-items:baseline;border-bottom:3px solid var(--coal);padding-bottom:1.2mm}
    .scheda-head h2{margin:0;font-size:23pt;line-height:.95}
    .scheda-kind{font:700 6.4pt/1 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--tomato);text-align:right}
    .scheda-body{display:grid;grid-template-columns:minmax(0,1fr) 68mm;gap:4mm;align-items:start}
    .scheda-note{margin-top:auto;margin-bottom:2mm;padding-top:1.5mm;border-top:1px solid var(--coal)}
    .scheda-note span{font:700 6pt/1.2 var(--mono);letter-spacing:.1em;color:var(--tomato);text-transform:uppercase}
    .scheda-note i{display:block;height:7mm;border-bottom:1px dotted var(--coal)}
    .scheda-text{display:flex;flex-direction:column;gap:2mm;min-height:0}
    .scheda-summary{margin:0;font-size:9.6pt;line-height:1.32}
    .scheda-text h3{margin:1mm 0 0;font:700 7pt/1.2 var(--mono);letter-spacing:.1em;color:var(--tomato);text-transform:uppercase}
    .scheda-how{margin:0;padding-left:4.5mm;font-size:8.7pt;line-height:1.3}
    .scheda-how li{margin-bottom:.8mm}
    .scheda-score{margin-top:auto;padding:2mm 2.4mm;background:var(--paper-hi);border:2px solid var(--coal);box-shadow:3px 3px 0 var(--coal);font:700 8.2pt/1.3 var(--mono)}
    .scheda-score b{display:block;margin-bottom:.6mm;font-size:6.6pt;letter-spacing:.1em;color:var(--tomato)}
    .scheda-shots{display:flex;flex-direction:column;gap:2mm}
    .scheda-shots figure{margin:0}
    .scheda-shots img{display:block;width:100%;border:2px solid var(--coal)}
    .scheda-shots figcaption{padding:.7mm 1mm;border:2px solid var(--coal);border-top:0;background:var(--paper-hi);font:700 5.8pt/1.2 var(--mono);letter-spacing:.06em;text-transform:uppercase}
`;

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Le foto sono tutte dentro `docs/screens/`, così il PDF le trova. */
export function fotoPath(photo) {
  return `screens/${photo}`;
}

export function pagina(voce, indice, totale) {
  const numero = String(indice + 1).padStart(2, '0');
  const [tv, telefono] = voce.photos;
  const captions = voce.captions ?? ['TV', 'telefono'];
  return `
<section class="page scheda">
  <div class="topline"><span><b class="tag">S${numero}</b> / ${escapeHtml(voce.kind)}</span><span class="folio">scheda ${numero} / ${totale}</span></div>
  <div class="scheda-head">
    <h2>${escapeHtml(voce.name)}</h2>
    <span class="scheda-kind">${escapeHtml(voce.kind)}</span>
  </div>
  <div class="scheda-body">
    <div class="scheda-text">
      <p class="scheda-summary">${escapeHtml(voce.summary)}</p>
      <h3>Come si gioca</h3>
      <ol class="scheda-how">${voce.how.map((riga) => `<li>${escapeHtml(riga)}</li>`).join('')}</ol>
      <div class="scheda-score"><b>Punteggio</b>${escapeHtml(voce.score)}</div>
    </div>
    <div class="scheda-shots">
      <figure><img src="${fotoPath(tv)}" alt="${escapeHtml(voce.name)} in TV"><figcaption>${escapeHtml(captions[0])}</figcaption></figure>
      <figure><img src="${fotoPath(telefono)}" alt="${escapeHtml(voce.name)} sul telefono"><figcaption>${escapeHtml(captions[1])}</figcaption></figure>
    </div>
  </div>
  <div class="scheda-note"><span>Note della serata</span><i></i><i></i><i></i></div>
</section>`;
}

/** Controlla le voci e le foto; ritorna i file mancanti. */
export function controllaVoci(voci, screens = join(DOCS, 'screens')) {
  const problemi = [];
  if (voci.length !== 19) problemi.push(`attese 19 voci, trovate ${voci.length}`);
  const chiavi = new Set();
  for (const voce of voci) {
    for (const campo of ['slug', 'name', 'kind', 'summary', 'how', 'score', 'photos']) {
      if (!voce[campo] || (Array.isArray(voce[campo]) && voce[campo].length === 0)) {
        problemi.push(`${voce.name ?? voce.slug}: manca ${campo}`);
      }
    }
    if (chiavi.has(voce.slug)) problemi.push(`${voce.slug}: slug duplicato`);
    chiavi.add(voce.slug);
    if (!Array.isArray(voce.how) || voce.how.length < 2) problemi.push(`${voce.slug}: servono almeno due righe di gioco`);
    for (const foto of voce.photos ?? []) {
      if (!existsSync(join(screens, foto))) problemi.push(`${voce.slug}: foto mancante ${foto}`);
    }
  }
  return problemi;
}

export function bloccoSchede(voci) {
  return `${INIZIO}\n${voci.map((voce, indice) => pagina(voce, indice, voci.length)).join('\n')}\n${FINE}`;
}

function togliBlocchi(html, inizio, fine) {
  let testo = html;
  for (;;) {
    const da = testo.indexOf(inizio);
    if (da < 0) return testo;
    const a = testo.indexOf(fine, da);
    if (a < 0) return testo;
    let fino = a + fine.length;
    if (testo[fino] === '\n') fino += 1;
    testo = testo.slice(0, da) + testo.slice(fino);
  }
}

/**
 * Riscrive un manuale: blocco delle schede e stile.
 *
 * <p>Le schede stanno prima delle tavole fotografiche; se le tavole non ci sono
 * ancora, si appendono in fondo. `opzioni.docs` e `opzioni.screens` servono al
 * test su una copia temporanea.</p>
 */
export function inietta(file, bn, opzioni = {}) {
  const html = readFileSync(file, 'utf8');
  const voci = opzioni.voci ?? JSON.parse(readFileSync(JSON_PATH, 'utf8'));
  const problemi = controllaVoci(voci, opzioni.screens ?? join(opzioni.docs ?? DOCS, 'screens'));
  if (problemi.length) {
    for (const problema of problemi) console.error(`[schede] ${problema}`);
    throw new Error(`schede non valide: ${problemi.length} problemi`);
  }

  const stileFoto = bn ? `${STILE}\n    .scheda-shots img{filter:grayscale(1) contrast(1.04)}` : STILE;
  const pulito = togliBlocchi(html, STILE_INIZIO, STILE_FINE).replace(
    '</style>',
    `${STILE_INIZIO}\n${stileFoto}\n    ${STILE_FINE}\n</style>`,
  );
  const senza = togliBlocchi(pulito, INIZIO, FINE);
  const blocco = bloccoSchede(voci);
  const galleria = senza.indexOf('<!-- GALLERIA:INIZIO -->');
  const chiuso = galleria >= 0
    ? `${senza.slice(0, galleria)}${blocco}\n${senza.slice(galleria)}`
    : senza.replace('</body>', `${blocco}\n</body>`);
  writeFileSync(file, chiuso, 'utf8');
  if (!opzioni.quiet) {
    console.log(`scritto ${file.replace(ROOT + '/', '')}: ${voci.length} schede`);
  }
}

/** I due manuali: colori e B/N. */
export function generaSchede(opzioni = {}) {
  const docs = opzioni.docs ?? DOCS;
  const voci = opzioni.voci ?? JSON.parse(readFileSync(JSON_PATH, 'utf8'));
  inietta(join(docs, 'manuale-serata.html'), false, { ...opzioni, docs, voci });
  inietta(join(docs, 'manuale-serata-bn.html'), true, { ...opzioni, docs, voci });
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) generaSchede();
