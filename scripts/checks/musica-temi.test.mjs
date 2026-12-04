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
 * I numeri che contano: undici temi (tre epoche + otto famiglie), ogni tema
 * regge un round completo (2 hit + 2 medi + 1 difficile, artisti e soluzioni
 * distinti), e una serata da 4 round non ripete né tema né brano. Le soglie per
 * tema sono in `scripts/banche/musica-conteggi.json`: qui si controlla che la
 * banca non perda pezzi e che ogni tema resti giocabile.
 */
const bank = loadBank();
const pools = themePools(bank);

test('C: la banca ha i temi dichiarati e nessun doppione', () => {
  assert.ok(bank.tracks.length >= 386, `banca corta: ${bank.tracks.length} brani`);
  assert.equal(pools.size, ERA_THEMES.length + FAMILY_THEMES.length);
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

test('C: Pop e Latino hanno otto difficili (B2) e le carenze note restano quelle misurate', () => {
  const hard = (theme) => themeStats(pools.get(theme)).hard;
  // M-4 / B2: un tema regge tante serate quanti sono i suoi difficili, perché
  // il difficile di un round è uno solo. Sotto 8 serate il tema si scopre.
  assert.ok(hard('Pop') >= 8, `Pop: ${hard('Pop')} difficili`);
  assert.ok(hard('Latino & tormentoni') >= 8, `Latino: ${hard('Latino & tormentoni')} difficili`);
  assert.ok(hard('Colonne sonore') >= 8, `Colonne sonore: ${hard('Colonne sonore')} difficili`);
  // I difficili sono le serate che un tema regge: sotto le 2 il tema si scopre
  // subito, quindi il minimo resta dimostrato qui e non solo nel registro.
  assert.ok(hard('Rap & trap') >= 2, `Rap: ${hard('Rap & trap')} difficili`);
  assert.ok(hard('Dance & disco') >= 2, `Dance: ${hard('Dance & disco')} difficili`);
});

test('C: i brani senza epoca sono tutti anteriori al 1970 (fuori dalle tre ere per scelta)', () => {
  const senzaEra = bank.tracks.filter((track) => !track.era);
  assert.ok(senzaEra.length > 0);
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
