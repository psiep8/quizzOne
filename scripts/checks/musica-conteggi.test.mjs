import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

/**
 * F-1 — il catalogo non perde brani.
 *
 * <p>Il merge che ha portato HEAD a 281 brani si era mangiato 80 brani del
 * push `ba48f1b` senza che nessun test se ne accorgesse: la banca restava
 * valida, solo più corta. Qui il numero per tema è dichiarato in
 * `musica-conteggi.json` e un merge che scende sotto il minimo fa fallire la
 * prova. Lo stesso file dichiara i brani che restano fuori dalla banca
 * generata (audio assente), così la differenza 47/45 delle Colonne sonore è
 * esplicita e non silenziosa.</p>
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const CATALOG = resolve(ROOT, 'scripts/banche/musica-catalogo.json');
const BANK = resolve(ROOT, 'apps/backend/src/main/resources/questions/music-themes.json');
const COUNTS = resolve(ROOT, 'scripts/banche/musica-conteggi.json');

const norm = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const keyOf = (track) => `${norm(track.title)}|${norm(track.artist)}`;

function load() {
  return {
    catalog: JSON.parse(readFileSync(CATALOG, 'utf8')),
    bank: JSON.parse(readFileSync(BANK, 'utf8')),
    counts: JSON.parse(readFileSync(COUNTS, 'utf8')),
  };
}

function countsByTheme(tracks) {
  const counts = {};
  for (const track of tracks) counts[track.theme] = (counts[track.theme] ?? 0) + 1;
  return counts;
}

test('il catalogo non scende sotto i brani dichiarati per tema', () => {
  const { catalog, counts } = load();
  const actual = countsByTheme(catalog.tracks);
  for (const [theme, minimum] of Object.entries(counts.minimi)) {
    assert.ok(
      (actual[theme] ?? 0) >= minimum,
      `${theme}: ${actual[theme] ?? 0} brani, il minimo dichiarato è ${minimum}`,
    );
  }
  assert.deepEqual(
    Object.keys(actual).sort(),
    Object.keys(counts.minimi).sort(),
    'un tema nuovo o sparito deve passare da musica-conteggi.json',
  );
});

test('PP-05: il catalogo dichiara e rispetta i minimi per tema e per era dopo le esclusioni', () => {
  const { bank, counts } = load();
  assert.ok(counts.minimiEra, 'mancano i minimi per era in musica-conteggi.json');
  const FAMIGLIE_MUSICALI = ['Italiano', 'Rock', 'Dance & disco', 'Pop', 'Latino & tormentoni', 'Rap & trap'];
  const ERA = ["Anni '70-'80", "Anni '90-2000", 'Anni 2010-oggi'];
  for (const era of ERA) {
    const minimo = counts.minimiEra[era];
    assert.ok(Number.isInteger(minimo) && minimo > 0, `minimo d'era mancante per ${era}`);
    const trovati = bank.tracks.filter((track) => track.era === era && FAMIGLIE_MUSICALI.includes(track.theme));
    assert.ok(trovati.length >= minimo, `${era}: ${trovati.length} brani musicali, minimo ${minimo}`);
  }
  for (const theme of FAMIGLIE_MUSICALI) {
    const trovati = bank.tracks.filter((track) => track.theme === theme).length;
    assert.ok(trovati >= counts.minimi[theme], `${theme}: ${trovati} brani in banca, minimo ${counts.minimi[theme]}`);
  }
});

test('Pubblicità ha esattamente i 30 spot dichiarati', () => {
  const { catalog, counts } = load();
  const actual = countsByTheme(catalog.tracks);
  for (const [theme, total] of Object.entries(counts.esatti)) {
    assert.equal(actual[theme] ?? 0, total, `${theme}: attesi ${total} brani`);
  }
});

test('ogni brano della banca esiste nel catalogo (nessun brano orfano)', () => {
  const { catalog, bank } = load();
  const catalogKeys = new Set(catalog.tracks.map(keyOf));
  const orphans = bank.tracks.filter((track) => !catalogKeys.has(keyOf(track)));
  assert.deepEqual(
    orphans.map((track) => `${track.artist} - ${track.title}`),
    [],
    'la banca contiene brani che il catalogo non ha: una rigenerazione li perderebbe',
  );
});

test('i brani in catalogo ma non in banca sono solo quelli dichiarati', () => {
  const { catalog, bank, counts } = load();
  const bankKeys = new Set(bank.tracks.map(keyOf));
  const missing = catalog.tracks.filter((track) => !bankKeys.has(keyOf(track)));
  const declared = counts.inCatalogoSenzaBanca.map((row) =>
    `${norm(row.title)}|${norm(row.artist)}`).sort();
  assert.deepEqual(
    missing.map(keyOf).sort(),
    declared,
    'la differenza fra catalogo e banca deve essere dichiarata in musica-conteggi.json',
  );
});
