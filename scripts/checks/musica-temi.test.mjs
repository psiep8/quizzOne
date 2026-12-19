import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ERA_THEMES,
  FAMILY_THEMES,
  MUSICAL_FAMILY_THEMES,
  auditMusicBank,
  eraFor,
  loadBank,
  simulateEvenings,
  simulateThemeDraws,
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
 * tema e per era sono in `scripts/banche/musica-conteggi.json`: qui si controlla
 * che la banca non perda pezzi e che ogni tema resti giocabile.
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

test("PP-05: i temi d'epoca pescano solo dai temi musicali (mai Pubblicità o Colonne sonore)", () => {
  assert.deepEqual(
    [...MUSICAL_FAMILY_THEMES].sort(),
    ['Dance & disco', 'Italiano', 'Latino & tormentoni', 'Pop', 'Rap & trap', 'Rock'],
  );
  for (const theme of ERA_THEMES) {
    const pool = pools.get(theme);
    assert.ok(pool.length > 0, `${theme}: pool vuota`);
    for (const track of pool) {
      assert.ok(MUSICAL_FAMILY_THEMES.includes(track.theme),
        `${theme}: ${track.artist} — ${track.title} ha tema ${track.theme}`);
      assert.ok(track.era === theme, `${theme}: ${track.artist} — ${track.title} ha era ${track.era}`);
    }
    assert.ok(pool.every((track) => track.theme !== 'Pubblicità' && track.theme !== 'Colonne sonore'));
  }
});

test('PP-05: Coldplay e i brani pop-rock stanno in Pop, non in Rock', () => {
  const coldplay = bank.tracks.filter((track) => /coldplay/i.test(track.artist));
  assert.equal(coldplay.length, 5);
  for (const track of coldplay) {
    assert.equal(track.theme, 'Pop', `${track.title} è ancora in ${track.theme}`);
    assert.ok(pools.get('Pop').includes(track));
    assert.ok(!pools.get('Rock').includes(track));
  }
  assert.ok(!pools.get('Rock').some((track) => /coldplay/i.test(track.artist)));
});

test("PP-05: ogni brano ha un tema di famiglia e un'era coerente con l'anno", () => {
  assert.deepEqual(FAMILY_THEMES, [
    'Colonne sonore',
    'Dance & disco',
    'Italiano',
    'Latino & tormentoni',
    'Pop',
    'Pubblicità',
    'Rap & trap',
    'Rock',
  ]);
  assert.equal(eraFor(1969), null);
  assert.equal(eraFor(1970), "Anni '70-'80");
  assert.equal(eraFor(1989), "Anni '70-'80");
  assert.equal(eraFor(1990), "Anni '90-2000");
  assert.equal(eraFor(2009), "Anni '90-2000");
  assert.equal(eraFor(2010), 'Anni 2010-oggi');

  for (const track of bank.tracks) {
    assert.ok(FAMILY_THEMES.includes(track.theme), `tema non di famiglia: ${track.title} (${track.theme})`);
    assert.ok(!ERA_THEMES.includes(track.theme), `tema d'epoca usato come theme: ${track.title}`);
    const expected = eraFor(track.year);
    assert.equal(track.era || null, expected, `era incoerente per ${track.artist} — ${track.title} (${track.year})`);
  }

  const report = auditMusicBank(bank, { draws: 0 });
  assert.equal(report.ok, true, report.problems.join('\n'));
  assert.equal(report.themeCounts['Anni \'70-\'80'], pools.get("Anni '70-'80").length);
});

test('PP-05: auditMusicBank rifiuta era mancante, era sbagliata, doppioni e tema sconosciuto', () => {
  assert.equal(auditMusicBank(bank, { draws: 0 }).ok, true);

  const missingEra = structuredClone(bank);
  const modern = missingEra.tracks.find((track) => track.year >= 1970);
  modern.era = '';
  const missingReport = auditMusicBank(missingEra, { draws: 0 });
  assert.equal(missingReport.ok, false);
  assert.ok(missingReport.problems.some((problem) => /senza era/.test(problem)));

  const wrongEra = structuredClone(bank);
  const modern2 = wrongEra.tracks.find((track) => track.year >= 2010);
  modern2.era = "Anni '70-'80";
  const wrongReport = auditMusicBank(wrongEra, { draws: 0 });
  assert.equal(wrongReport.ok, false);
  assert.ok(wrongReport.problems.some((problem) => /era incoerente/.test(problem)));

  const duplicate = structuredClone(bank);
  duplicate.tracks.push({ ...duplicate.tracks[0] });
  const duplicateReport = auditMusicBank(duplicate, { draws: 0 });
  assert.equal(duplicateReport.ok, false);
  assert.ok(duplicateReport.problems.some((problem) => /doppio/.test(problem)));

  const unknown = structuredClone(bank);
  unknown.tracks[0].theme = 'Jazz';
  const unknownReport = auditMusicBank(unknown, { draws: 0 });
  assert.equal(unknownReport.ok, false);
  assert.ok(unknownReport.problems.some((problem) => /tema sconosciuto/.test(problem)));
});

test('PP-05: 1000 estrazioni per ogni tema non pescano mai brani fuori regola', () => {
  const report = simulateThemeDraws(bank, { draws: 1000 });
  assert.equal(report.draws, 1000);
  assert.equal(report.themes, ERA_THEMES.length + FAMILY_THEMES.length);
  assert.deepEqual(report.errors, []);
  for (const theme of ERA_THEMES) {
    const pool = pools.get(theme);
    assert.ok(pool.every((track) => MUSICAL_FAMILY_THEMES.includes(track.theme) && track.era === theme));
  }
  for (const theme of FAMILY_THEMES) {
    const pool = pools.get(theme);
    assert.ok(pool.every((track) => track.theme === theme));
  }
});

test('PP-05: minimi per tema ed era dopo le esclusioni', () => {
  const counts = JSON.parse(readFileSync(new URL('../../scripts/banche/musica-conteggi.json', import.meta.url), 'utf8'));
  assert.ok(counts.minimiEra, 'mancano i minimi per era in musica-conteggi.json');
  for (const [theme, minimum] of Object.entries(counts.minimiEra)) {
    assert.ok(ERA_THEMES.includes(theme), `minimo d'era su tema sconosciuto: ${theme}`);
    assert.ok(pools.get(theme).length >= minimum,
      `${theme}: ${pools.get(theme).length} brani musicali, minimo ${minimum}`);
  }
  for (const [theme, minimum] of Object.entries(counts.minimi)) {
    if (!FAMILY_THEMES.includes(theme)) continue;
    const count = bank.tracks.filter((track) => track.theme === theme).length;
    assert.ok(count >= minimum, `${theme}: ${count} brani, minimo ${minimum}`);
  }
});
