import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ERA_THEMES,
  FAMILY_THEMES,
  loadBank,
  simulateEvenings,
  songKey,
  themePools,
  themeStats,
} from './musica-temi.mjs';

/**
 * C — la struttura della Musica è dimostrata su dati veri.
 *
 * I numeri che contano: 366 brani, 11 temi, ogni tema regge un round completo
 * (2 hit + 2 medi + 1 difficile, artisti distinti), e una serata da 4 round non
 * ripete né tema né brano. Le quattro nuove famiglie hanno 45 brani ciascuna,
 * bilanciati in modo uniforme per difficoltà.
 */
const bank = loadBank();
const pools = themePools(bank);

test('C: la banca ha 366 brani, 11 temi e nessun doppione', () => {
  assert.equal(bank.tracks.length, 366);
  assert.equal(pools.size, 11);
  assert.deepEqual([...pools.keys()], [...ERA_THEMES, ...FAMILY_THEMES]);

  const keys = bank.tracks.map(songKey);
  assert.equal(new Set(keys).size, keys.length, 'brano doppio nella banca');

  for (const track of bank.tracks) {
    assert.ok(track.title && track.artist && track.theme && track.difficulty, `brano incompleto: ${track.title}`);
    assert.ok(Number.isFinite(track.year), `anno mancante: ${track.title}`);
    assert.ok(['hit', 'medium', 'hard'].includes(track.difficulty), `difficoltà strana: ${track.title}`);
  }
});

test('C: ogni tema regge un round completo di 5 brani con artisti distinti', () => {
  for (const [theme, pool] of pools) {
    const stats = themeStats(pool);
    assert.ok(stats.hit >= 2, `${theme}: ${stats.hit} hit`);
    assert.ok(stats.medium >= 2, `${theme}: ${stats.medium} medi`);
    assert.ok(stats.hard >= 1, `${theme}: ${stats.hard} difficili`);
    assert.ok(stats.artists >= 5, `${theme}: ${stats.artists} artisti`);
    assert.ok(stats.capacity >= 1, `${theme}: nessun round completo`);
  }
});

test('C: le quattro famiglie richieste hanno 45 brani, 15 per difficoltà', () => {
  for (const theme of ['Dance & disco', 'Latino & tormentoni', 'Colonne sonore', 'Rap & trap']) {
    const pool = pools.get(theme);
    const stats = themeStats(pool);
    assert.equal(pool.length, 45, `${theme}: totale`);
    assert.equal(stats.hit, 15, `${theme}: facili`);
    assert.equal(stats.medium, 15, `${theme}: medi`);
    assert.equal(stats.hard, 15, `${theme}: difficili`);
  }
});

test('C: Pubblicità ha 30 brani, 10 per difficoltà', () => {
  const pool = pools.get('Pubblicità');
  const stats = themeStats(pool);
  assert.equal(pool.length, 30);
  assert.equal(stats.hit, 10);
  assert.equal(stats.medium, 10);
  assert.equal(stats.hard, 10);
  assert.ok(pool.every((track) => track.campaign), 'campagna mancante in Pubblicità');
});

test('C: le colonne sonore hanno opera e tipo di opera', () => {
  const pool = pools.get('Colonne sonore');
  assert.ok(pool.every((track) => track.work), 'opera mancante');
  assert.ok(pool.every((track) => ['film', 'serie', 'cartone'].includes(track.workKind)), 'tipo opera non valido');
  assert.equal(new Set(pool.map((track) => norm(track.work))).size, pool.length, 'opera ripetuta');
});

test('C: i 9 brani senza epoca sono tutti anteriori al 1970 (fuori dalle tre ere per scelta)', () => {
  const senzaEra = bank.tracks.filter((track) => !track.era);
  assert.equal(senzaEra.length, 9);
  assert.ok(senzaEra.every((track) => track.year < 1970));
  // L'audit lo pretende: un brano dentro un tema d'epoca deve dichiarare l'era.
  for (const theme of ERA_THEMES) {
    assert.ok(pools.get(theme).every((track) => track.era === theme));
  }
});

test('C: tre serate da 4 round non ripetono tema né brano e hanno 5 artisti per round', () => {
  const report = simulateEvenings(bank, { evenings: 3, rounds: 4 });
  assert.equal(report.length, 3);
  for (const evening of report) {
    assert.deepEqual(evening.errors, [], `serata ${evening.evening}: ${evening.errors.join('; ')}`);
    assert.equal(evening.picks.length, 4);
    assert.equal(new Set(evening.themes).size, 4);
    for (const round of evening.picks) {
      assert.equal(round.songs.length, 5);
      assert.equal(new Set(round.songs.map((label) => label.split(' — ')[0])).size, 5, 'artista doppio');
    }
  }
});
