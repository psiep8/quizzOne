#!/usr/bin/env node
/**
 * Scanner dello stile delle attese (spec §7.5).
 *
 * Controlla il CSS del componente e il markup del telefono: niente filter,
 * backdrop-filter, gradienti, vetro, ombre morbide, radius fuori dagli oggetti
 * tondi, colori fuori dai token, emoji come grafica. Il controllo sul computed
 * style vero sta in `e2e/attesa.spec.ts`.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const qui = dirname(fileURLToPath(import.meta.url));
const radice = resolve(qui, '../..');
const css = readFileSync(
  resolve(radice, 'apps/frontend/src/app/features/remote/attesa/attesa.component.css'),
  'utf8',
);
const html = readFileSync(
  resolve(radice, 'apps/frontend/src/app/features/remote/remote.component.html'),
  'utf8',
);
const restyle = readFileSync(
  resolve(radice, 'apps/frontend/src/app/features/remote/restyle.css'),
  'utf8',
);

const errori = [];
const vietati = [
  [/backdrop-filter\s*:/i, 'backdrop-filter'],
  [/(^|[^-])filter\s*:/im, 'filter'],
  [/(linear|radial|conic)-gradient/i, 'gradiente'],
  [/rgba?\(/i, 'colore rgb/rgba fuori dai token'],
  [/#[0-9a-f]{3,8}\b/i, 'colore esadecimale fuori dai token'],
];
for (const [re, nome] of vietati) {
  if (re.test(css)) errori.push(`CSS: ${nome} vietato`);
}

for (const match of css.matchAll(/box-shadow\s*:\s*([^;]+);/gi)) {
  const valore = match[1];
  if (/\d+px\s+\d+px\s+[1-9]\d*px/.test(valore)) {
    errori.push(`CSS: ombra con blur (${valore.trim()})`);
  }
}

for (const match of css.matchAll(/border-radius\s*:\s*([^;]+);/gi)) {
  const valore = match[1].trim();
  if (valore !== '50%') errori.push(`CSS: border-radius ${valore} fuori dagli oggetti tondi`);
}

const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
if (emoji.test(css)) errori.push('CSS: emoji come grafica');

if (/wait-orb|wait-ring|wait-core|waitVariant|waitIcon/.test(html)) {
  errori.push('HTML: resta il vecchio tondo con emoji');
}
if (/wait-orb|wait-ring|wait-core|waitPen|waitCards|waitChip|waitBall|waitBubble/.test(restyle)) {
  errori.push('restyle.css: restano le sei animazioni del vecchio tondo');
}

if (errori.length > 0) {
  console.error('check:attesa FALLITO');
  for (const e of errori) console.error(`  - ${e}`);
  process.exit(1);
}
console.log('check:attesa OK — nessun filter, blur, gradiente, radius o emoji fuori regola');
