#!/usr/bin/env node
/**
 * N-22: normalizza la banca indizi già scritta.
 *
 * Regole: quattro tipi diversi (professione, epoca, carriera, anagrafica),
 * al massimo un indizio anagrafico, mai nei primi due. Il vecchio terzo indizio
 * (data e luogo di nascita) passa in fondo; il fatto di carriera sale al terzo
 * posto. Il secondo indizio perde il luogo di nascita e tiene secolo e ruolo.
 * Riscrive anche il campione di 30 persone in `docs/DOMANDE-DA-REVISIONARE.md`.
 *
 * Uso: node scripts/banche/normalizza-indizi.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const bancaPath = join(root, 'apps', 'backend', 'src', 'main', 'resources', 'questions', 'celebrita-indizi.json');
const reviewPath = join(root, 'docs', 'DOMANDE-DA-REVISIONARE.md');
const banca = JSON.parse(readFileSync(bancaPath, 'utf8'));

const SECOLO = /(?:Primo|Secondo|Terzo|Quarto|Quinto|Sesto|Settimo)?\s*secolo(?:\s*a\.C\.)?|Trecento|Quattrocento|Cinquecento|Seicento|Settecento|Ottocento|Novecento|Duemila/i;

function senzaLuogo(testo) {
  const colon = testo.indexOf(': ');
  if (colon < 0) return testo;
  const prefisso = testo.slice(0, colon);
  if (!SECOLO.test(prefisso)) return testo;
  const secolo = prefisso.split(', ').find((parte) => SECOLO.test(parte));
  return `${secolo}: ${testo.slice(colon + 2)}`;
}

const TIPI = ['professione', 'epoca', 'carriera', 'anagrafica'];
for (const persona of banca.persone ?? []) {
  // Lo sport lascia il vecchio ambito 3: la quarta manche è sua.
  if (persona.sottoAmbito === 'sport') persona.ambito = 4;
  // Già normalizzata: non si rimescola una seconda volta.
  if (persona.indizi[2]?.tipo === 'carriera' && persona.indizi[3]?.tipo === 'anagrafica') continue;
  const [professione, epoca, anagrafica, carriera] = persona.indizi;
  persona.indizi = [
    { ...professione, tipo: TIPI[0] },
    { ...epoca, testo: senzaLuogo(epoca.testo), tipo: TIPI[1] },
    { ...carriera, tipo: TIPI[2] },
    { ...anagrafica, tipo: TIPI[3] },
  ];
}

banca.version = 3;
banca.nota = 'Quattro indizi per persona, di tipi diversi: professione, epoca, carriera e al massimo un dato anagrafico, mai nei primi due. `verificato` dice che il testo è ricavato dalla voce citata e vi compare; la revisione umana resta a campione su trenta persone.';
writeFileSync(bancaPath, `${JSON.stringify(banca, null, 2)}\n`, 'utf8');

// Campione di trenta, distribuito fra i quattro ambiti.
const perAmbito = new Map();
for (const persona of banca.persone ?? []) {
  if (!perAmbito.has(persona.ambito)) perAmbito.set(persona.ambito, []);
  perAmbito.get(persona.ambito).push(persona);
}
const campione = [];
for (let giro = 0; campione.length < 30 && giro < 20; giro += 1) {
  for (const gruppo of [1, 2, 3, 4]) {
    const persona = perAmbito.get(gruppo)?.[giro];
    if (persona && campione.length < 30) campione.push(persona);
  }
}

const inizio = '<!-- CELEBRITA-INDIZI:INIZIO -->';
const fine = '<!-- CELEBRITA-INDIZI:FINE -->';
const righe = [inizio, '', '## Banca indizi Celebrità (revisione a campione)', ''];
righe.push('Generata da `scripts/banche/genera-indizi.mjs` e normalizzata da');
righe.push('`scripts/banche/normalizza-indizi.mjs`: quattro tipi diversi per persona');
righe.push(`(professione, epoca, carriera, anagrafica), con al massimo un dato di nascita e mai nei primi due.`);
righe.push('Campione di **30 persone**, distribuito fra i quattro ambiti, dalla voce di it.wikipedia citata su ogni riga.');
righe.push('');
righe.push('| Persona | Ambito | Indizi (professione → anagrafica) |');
righe.push('| --- | --- | --- |');
for (const persona of campione) {
  const indizi = persona.indizi
    .map((clue, index) => `${index + 1}. ${clue.testo} _(${clue.tipo})_`)
    .join('<br>');
  righe.push(`| **${persona.nome}** | ${persona.ambito} · ${persona.sottoAmbito} | ${indizi} |`);
}
righe.push('', fine);

const blocco = righe.join('\n');
const corrente = readFileSync(reviewPath, 'utf8');
const start = corrente.indexOf(inizio);
const end = corrente.indexOf(fine);
const prossimo = start >= 0 && end > start
  ? `${corrente.slice(0, start)}${blocco}${corrente.slice(end + fine.length)}`
  : `${corrente.trimEnd()}\n\n${blocco}\n`;
writeFileSync(reviewPath, prossimo, 'utf8');

const conteggi = {};
for (const persona of banca.persone ?? []) conteggi[persona.ambito] = (conteggi[persona.ambito] ?? 0) + 1;
console.log(`${banca.persone.length} persone normalizzate, campione ${campione.length}, per ambito ${JSON.stringify(conteggi)}`);