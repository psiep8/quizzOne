#!/usr/bin/env node
/**
 * `npm run docs:galleria` — le schede fotografiche dentro i due manuali.
 *
 * <p>Prende le coppie vere di `docs/screens/manuale/` e riscrive il blocco
 * compreso fra i marcatori `<!-- GALLERIA:INIZIO -->` e `<!-- GALLERIA:FINE -->`
 * in `manuale-serata.html` (colori) e `manuale-serata-bn.html` (foto in
 * bianco e nero). Se una coppia manca, il comando lo dice e non finge.</p>
 *
 * <p>Uso: `npm run docs:galleria`.</p>
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DOCS = join(ROOT, 'docs');
const SHOTS = join(DOCS, 'screens/manuale');

const VOCI = [
  ['quiz', 'Quiz'],
  ['musica', 'Indovina la canzone'],
  ['indovina-chi', 'Indovina chi'],
  ['ruota-della-fortuna', 'Ruota della fortuna'],
  ['timeline', 'Timeline'],
  ['time-buzzer', 'Time Buzzer'],
  ['bomba', 'Bomba'],
  ['tennis-battle', 'Tennis Battle'],
  ['ultima-spiaggia', 'Ultima spiaggia'],
  ['azzardo', 'Azzardo'],
  ['arena', 'Arena Battle Royale'],
  ['speed-rush', 'Speed Rush'],
  ['biglie', 'Biglie'],
  ['karaoke', 'Bonus · Karaoke'],
  ['sette-e-mezzo', 'Bonus · Sette e Mezzo'],
  ['caccia', 'Bonus · Caccia al tesoro'],
  ['cavallo', 'Bonus · Cavallo di battaglia'],
  ['casino', 'Bonus · Casino 7 manche'],
];

export const STILE_INIZIO = '/* GALLERIA:STILE:INIZIO */';
const STILE_FINE = '/* GALLERIA:STILE:FINE */';
const STILE = `
    .gallery{display:grid;grid-template-columns:repeat(4,1fr);gap:2.6mm;margin-top:3mm}
    /* Tre colonne da 50 mm: a 390 px lo schermo del telefono si legge (7 colonne
       lo riducevano a 22 mm, dove il testo dentro le schermate spariva). */
    .gallery.phones{grid-template-columns:repeat(3,50mm);justify-content:center;gap:3.5mm}
    .shot{margin:0;border:2px solid var(--coal);box-shadow:4px 4px 0 var(--coal);background:var(--paper-hi)}
    .shot img{display:block;width:100%;height:auto}
    .shot figcaption{font:700 6.2pt/1.2 var(--mono);letter-spacing:.03em;text-transform:uppercase;padding:1mm 1.3mm;border-top:2px solid var(--coal)}
    .gallery.phones .shot figcaption{font-size:6pt;padding:.8mm 1mm}
`;

/* GALLERIA:STILE */
function pagina(numero, titolo, kicker, classe, celle) {
  return `
<!-- GALLERIA:INIZIO -->
<section class="page tight">
  <div class="topline"><span class="tag">quizzOne / schede</span><span class="folio">${numero}</span></div>
  <div class="kicker">${kicker}</div>
  <h2>${titolo}</h2>
  <div class="gallery${classe}">${celle}</div>
</section>
<!-- GALLERIA:FINE -->`;
}

function scheda(slug, label, suffisso) {
  return `<figure class="shot"><img src="screens/manuale/${slug}-${suffisso}.png" alt="${label}"><figcaption>${label}</figcaption></figure>`;
}

function blocco(shots) {
  const mancanti = [];
  for (const [slug] of VOCI) {
    for (const suffisso of ['tv', 'telefono']) {
      if (!existsSync(join(shots, `${slug}-${suffisso}.png`))) mancanti.push(`${slug}-${suffisso}.png`);
    }
  }
  if (mancanti.length) {
    console.warn(`Coppie mancanti (${mancanti.length}): ${mancanti.join(', ')}`);
  }
  const tv = VOCI.map(([slug, label]) => scheda(slug, label, 'tv')).join('');
  // I telefoni stanno sei per tavola: tre tavole, schermo leggibile.
  const gruppi = [VOCI.slice(0, 6), VOCI.slice(6, 12), VOCI.slice(12)];
  const telefoni = gruppi.map((gruppo, indice) => pagina(
    String(10 + indice).padStart(2, '0'),
    indice === 0 ? 'LE SCHEDE<br>SUL TELEFONO' : 'LE SCHEDE<br>SUL TELEFONO<br>(SEGUE)',
    `le stesse voci · 390 px · tavola ${indice + 1}/3`,
    ' phones',
    gruppo.map(([slug, label]) => scheda(slug, label, 'telefono')).join(''),
  ));
  const pagine = [
    pagina(String(9).padStart(2, '0'), 'LE SCHEDE<br>SUL VIDEO', 'diciotto giochi e bonus · TV', '', tv),
    ...telefoni,
  ].join('\n');
  return { testo: pagine, mancanti };
}

/**
 * Toglie ogni blocco compreso fra i due marcatori, riga compresa.
 *
 * <p>I marcatori contengono `/*` e `*`: costruiti in una RegExp diventavano
 * quantificatori e il replace ne toglieva uno solo per volta. A ogni giro ne
 * restava una copia di stile in più, con la vecchia regola a sette colonne.</p>
 */
function togliBlocchi(html, inizio, fine) {
  let testo = html;
  for (;;) {
    let da = testo.indexOf(inizio);
    if (da < 0) return testo;
    const a = testo.indexOf(fine, da);
    if (a < 0) return testo;
    // Si toglie il blocco con il solo a capo che segue: quello prima appartiene
    // al documento e mangiarlo faceva derivare il file di qualche carattere a
    // ogni giro, quindi due esecuzioni non erano identiche.
    let fino = a + fine.length;
    if (testo[fino] === '\n') fino += 1;
    testo = testo.slice(0, da) + testo.slice(fino);
  }
}

/**
 * Riscrive un manuale: stile e tavole della galleria.
 *
 * <p>`opzioni.docs` e `opzioni.shots` servono al test, che lavora su una copia
 * temporanea; `opzioni.quiet` spegne il log quando il file è una copia.</p>
 */
export function inietta(file, bn, opzioni = {}) {
  const html = readFileSync(file, 'utf8');
  const { testo, mancanti } = blocco(opzioni.shots ?? SHOTS);
  // Nel manuale B/N le foto perdono il colore: stesso scatto, stessa lettura.
  const stileFoto = bn ? `${STILE}\n    .shot img{filter:grayscale(1) contrast(1.04)}` : STILE;
  // Il CSS si riscrive a ogni giro: senza marcatori le correzioni restavano
  // dentro il file e le colonne non cambiavano più.
  const legacy = /\n\s*\.gallery\{display:grid[\s\S]*?\.gallery\.phones \.shot figcaption\{[^}]*\}/g;
  const pulito = togliBlocchi(html, STILE_INIZIO, STILE_FINE).replace(legacy, '');
  const stile = pulito.replace(
    '</style>',
    `${STILE_INIZIO}\n${stileFoto}\n    ${STILE_FINE}\n</style>`,
  );
  // Le tavole si tolgono con tutta la riga bianca che le separa: prendendo un
  // solo a capo ne restava uno per pagina, e due esecuzioni non erano identiche.
  const senzaPagine = stile.replace(/\n*<!-- GALLERIA:INIZIO -->[\s\S]*?<!-- GALLERIA:FINE -->\n*/g, '');
  const chiuso = senzaPagine.replace('</body>', `${testo}\n</body>`);
  writeFileSync(file, chiuso, 'utf8');
  if (!opzioni.quiet) {
    console.log(`scritto ${file.replace(ROOT + '/', '')}${mancanti.length ? ` (mancano ${mancanti.length} file)` : ''}`);
  }
}

/** I due manuali: colori e B/N. */
export function generaManuali(opzioni = {}) {
  const docs = opzioni.docs ?? DOCS;
  inietta(join(docs, 'manuale-serata.html'), false, opzioni);
  inietta(join(docs, 'manuale-serata-bn.html'), true, opzioni);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) generaManuali();
