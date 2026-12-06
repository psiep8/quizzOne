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

const STILE_INIZIO = '/* GALLERIA:STILE:INIZIO */';
const STILE_FINE = '/* GALLERIA:STILE:FINE */';
const STILE = `
    .gallery{display:grid;grid-template-columns:repeat(6,1fr);gap:2.2mm;margin-top:2.5mm}
    .gallery.phones{grid-template-columns:repeat(8,1fr);gap:1.8mm}
    .shot{margin:0;border:2px solid var(--coal);box-shadow:4px 4px 0 var(--coal);background:var(--paper-hi)}
    .shot img{display:block;width:100%;height:auto}
    .shot figcaption{font:700 5.4pt/1.18 var(--mono);letter-spacing:.02em;text-transform:uppercase;padding:.8mm 1mm;border-top:2px solid var(--coal)}
    .gallery.phones .shot figcaption{font-size:4.8pt;padding:.7mm .9mm}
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

function blocco(manuale, bn) {
  const mancanti = [];
  for (const [slug] of VOCI) {
    for (const suffisso of ['tv', 'telefono']) {
      if (!existsSync(join(SHOTS, `${slug}-${suffisso}.png`))) mancanti.push(`${slug}-${suffisso}.png`);
    }
  }
  if (mancanti.length) {
    console.warn(`Coppie mancanti (${mancanti.length}): ${mancanti.join(', ')}`);
  }
  const tv = VOCI.map(([slug, label]) => scheda(slug, label, 'tv')).join('');
  const telefoni = VOCI.map(([slug, label]) => scheda(slug, label, 'telefono')).join('');
  const pagine = [
    pagina(String(9).padStart(2, '0'), 'LE SCHEDE<br>SUL VIDEO', 'diciassette giochi e bonus · TV', '', tv),
    pagina(String(10).padStart(2, '0'), 'LE SCHEDE<br>SUL TELEFONO', 'le stesse voci · 390 px', ' phones', telefoni),
  ].join('\n');
  return { testo: pagine, mancanti };
}

function inietta(file, bn) {
  const html = readFileSync(file, 'utf8');
  const { testo, mancanti } = blocco(file, bn);
  // Nel manuale B/N le foto perdono il colore: stesso scatto, stessa lettura.
  const stileFoto = bn ? `${STILE}\n    .shot img{filter:grayscale(1) contrast(1.04)}` : STILE;
  // Il CSS si riscrive a ogni giro: senza marcatori le correzioni restavano
  // dentro il file e le colonne non cambiavano più.
  const legacy = /\n\s*\.gallery\{display:grid[\s\S]*?\.gallery\.phones \.shot figcaption\{[^}]*\}/;
  const pulito = html
    .replace(new RegExp(`${STILE_INIZIO}[\\s\\S]*?${STILE_FINE}`), '')
    .replace(legacy, '');
  const stile = pulito.replace(
    '</style>',
    `${STILE_INIZIO}\n${stileFoto}\n    ${STILE_FINE}\n</style>`,
  );
  const senzaPagine = stile.replace(/<!-- GALLERIA:INIZIO -->[\s\S]*?<!-- GALLERIA:FINE -->\n?/g, '');
  const chiuso = senzaPagine.replace('</body>', `${testo}\n</body>`);
  writeFileSync(file, chiuso, 'utf8');
  console.log(`scritto ${file.replace(ROOT + '/', '')}${mancanti.length ? ` (mancano ${mancanti.length} file)` : ''}`);
}

inietta(join(DOCS, 'manuale-serata.html'), false);
inietta(join(DOCS, 'manuale-serata-bn.html'), true);
