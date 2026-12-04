#!/usr/bin/env node
/**
 * T-5 — aggiunge `work` e `workKind` ai brani del tema «Colonne sonore».
 *
 * La banca Musica (`apps/backend/src/main/resources/questions/music-themes.json`)
 * è generata da `tagga-musica.mjs`: questo script fa una cosa sola, l'aggiunta
 * dei due campi dell'opera, e non tocca nient'altro. È idempotente: alla
 * seconda corsa non cambia un byte.
 *
 * `workKind` è `film`, `serie` o `cartone`: è la parola che la domanda stampa
 * («Da quale film, serie o cartone?») e che il reveal usa come timbro.
 */

import { readFileSync, writeFileSync } from 'node:fs';

const PATH = 'apps/backend/src/main/resources/questions/music-themes.json';

/** Titolo del brano → [opera, tipo]. Abbinamenti verificati uno per uno. */
const WORKS = new Map([
  ["(I've Had) The Time of My Life", ['Dirty Dancing', 'film']],
  ['My Heart Will Go On', ['Titanic', 'film']],
  ['Kiss Me Licia', ['Kiss Me Licia', 'cartone']],
  ['Occhi di gatto', ['Occhi di gatto', 'cartone']],
  ['Circle of Life', ['Il re leone', 'film']],
  ['Lady Oscar', ['Lady Oscar', 'cartone']],
  ['The Good, the Bad and the Ugly', ['Il buono, il brutto, il cattivo', 'film']],
  ['Time', ['Inception', 'film']],
  ['Axel F', ['Beverly Hills Cop', 'film']],
  ['Let It Go', ['Frozen - Il regno di ghiaccio', 'film']],
  ['Game of Thrones Theme', ['Il Trono di Spade', 'serie']],
  ["You've Got a Friend in Me", ['Toy Story', 'film']],
  ['Ghostbusters', ['Ghostbusters', 'film']],
  ['Eye of the Tiger', ['Rocky III', 'film']],
  ["I'll Be There for You", ['Friends', 'serie']],
  ['Running Up That Hill', ['Stranger Things', 'serie']],
  ["What's My Destiny Dragon Ball", ['Dragon Ball', 'cartone']],
  ['UFO Robot', ['UFO Robot Goldrake', 'cartone']],
  ["All'arrembaggio!", ['One Piece', 'cartone']],
  ['Beauty and the Beast', ['La bella e la bestia', 'film']],
  ['Breaking Bad Main Title Theme', ['Breaking Bad', 'serie']],
  ['California', ['The O.C.', 'serie']],
  ['Now We Are Free', ['Il gladiatore', 'film']],
  ['Naruto Shippuden', ['Naruto', 'cartone']],
  ['Raiders March', ['Indiana Jones', 'film']],
  ['A Whole New World', ['Aladdin', 'film']],
  ['The Power of Love', ['Ritorno al futuro', 'film']],
  ['Danger Zone', ['Top Gun', 'film']],
  ["I Don't Want to Miss a Thing", ['Armageddon', 'film']],
  ["Hedwig's Theme", ['Harry Potter e la pietra filosofale', 'film']],
  ['Mission: Impossible Theme', ['Mission: Impossible', 'serie']],
  ['Jurassic Park Theme', ['Jurassic Park', 'film']],
  ["He's a Pirate", ['Pirati dei Caraibi - La maledizione della prima luna', 'film']],
  ['The Pink Panther Theme', ['La Pantera Rosa', 'film']],
  ['Married Life', ['Up', 'film']],
  ['Over the Rainbow', ['Il mago di Oz', 'film']],
  ['The Imperial March', ["Star Wars: L'Impero colpisce ancora", 'film']],
  ['The Avengers', ['The Avengers', 'film']],
  ['Cornfield Chase', ['Interstellar', 'film']],
  ['Succession (Main Title Theme)', ['Succession', 'serie']],
  ['Yo Home to Bel-Air', ['Willy, il principe di Bel-Air', 'serie']],
  ['The X-Files Theme', ['X-Files', 'serie']],
  ['The Simpsons Theme', ['I Simpson', 'cartone']],
  ['The Godfather Waltz', ['Il padrino', 'film']],
  ['Buongiorno Principessa', ['La vita è bella', 'film']],
]);

const THEME = 'Colonne sonore';
const KINDS = new Set(['film', 'serie', 'cartone']);

const original = readFileSync(PATH, 'utf8');
const eol = original.includes('\r\n') ? '\r\n' : '\n';
const bank = JSON.parse(original);
const tracks = Array.isArray(bank.tracks) ? bank.tracks : [];

let added = 0;
for (const track of tracks) {
  const work = WORKS.get(String(track.title ?? '').trim());
  if (!work) continue;
  if (String(track.theme ?? '').trim() !== THEME) continue;
  const [opera, kind] = work;
  if (track.work !== opera || track.workKind !== kind) {
    track.work = opera;
    track.workKind = kind;
    added += 1;
  }
}

const next = `${JSON.stringify(bank, null, 2)}${eol}`;
if (next !== original) writeFileSync(PATH, next, 'utf8');

const soundtrack = tracks.filter((track) => String(track.theme ?? '').trim() === THEME);
const missing = soundtrack.filter(
  (track) => !track.work || !KINDS.has(String(track.workKind ?? '')),
);
const wrongTheme = tracks.filter(
  (track) =>
    String(track.theme ?? '').trim() !== THEME &&
    (track.work !== undefined || track.workKind !== undefined),
);

console.log(
  `${soundtrack.length} brani in «${THEME}» · ${added} aggiornati · ` +
    `${soundtrack.length - (added > 0 ? added : 0)} già a posto · ${missing.length} senza opera`,
);
if (soundtrack.length !== WORKS.size || missing.length > 0 || wrongTheme.length > 0) {
  if (wrongTheme.length > 0) {
    console.error(`Opera fuori dal tema Colonne sonore: ${wrongTheme.map((t) => t.title).join(', ')}`);
  }
  console.error('La tabella delle opere non copre tutti i brani del tema.');
  process.exit(1);
}
