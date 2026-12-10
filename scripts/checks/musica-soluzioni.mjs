#!/usr/bin/env node
/**
 * Musica — le sigle e le pubblicità hanno la risposta giusta.
 *
 * Nei temi «Colonne sonore» e «Pubblicità» la risposta non è il titolo del
 * brano: è l'opera (film, serie, cartone) o la campagna. Questo controllo
 * verifica che ogni brano di quei due temi porti la soluzione completa, così
 * la TV, il reveal e la regia mostrano la stessa risposta.
 *
 * Uso: node scripts/checks/musica-soluzioni.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const BANK = join(ROOT, 'apps/backend/src/main/resources/questions/music-themes.json');
const SOUNDTRACK = 'Colonne sonore';
const AD = 'Pubblicità';
const KINDS = new Set(['film', 'serie', 'cartone']);

const bank = JSON.parse(readFileSync(BANK, 'utf8'));
const tracks = Array.isArray(bank.tracks) ? bank.tracks : [];
const problems = [];

for (const track of tracks) {
  const label = `${String(track.artist ?? '').trim()} — ${String(track.title ?? '').trim()}`;
  const theme = String(track.theme ?? '').trim();
  if (theme === SOUNDTRACK) {
    const work = String(track.work ?? '').trim();
    const kind = String(track.workKind ?? '').trim().toLowerCase();
    if (!work) problems.push(`${label}: colonna sonora senza opera`);
    if (!KINDS.has(kind)) problems.push(`${label}: workKind «${kind}» non valido`);
  }
  if (theme === AD) {
    const campaign = String(track.campaign ?? '').trim();
    const [brand, ...rest] = campaign.split('—');
    if (!brand.trim()) problems.push(`${label}: pubblicità senza marca`);
    if (!rest.join('—').trim()) problems.push(`${label}: pubblicità senza soggetto o campagna`);
  }
}

const soundtracks = tracks.filter((track) => track.theme === SOUNDTRACK).length;
const ads = tracks.filter((track) => track.theme === AD).length;

if (problems.length) {
  console.error(`MUSICA-SOLUZIONI — ${problems.length} problemi su ${soundtracks} colonne sonore e ${ads} pubblicità:`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}

console.log(
  `MUSICA-SOLUZIONI — ok: ${soundtracks} colonne sonore con opera e tipo, `
  + `${ads} pubblicità con marca e campagna, su ${tracks.length} brani.`,
);
