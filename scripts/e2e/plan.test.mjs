// Guardia del piano degli shard: ogni spec deve avere una durata misurata e i
// gruppi non devono sbilanciarsi. Nasce dal caso `badge-hud`: 4,4 minuti
// stimati 1 perché nessuno aveva aggiunto la voce, e nessun test se ne
// accorgeva.
//
// Il limite dello sbilanciamento è la durata della spec più lunga: una spec non
// si può spezzare, quindi nessun piano può avere uno scarto minore.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  EXCLUDED_SPECS,
  QUIET_UNITS,
  WEIGHTS_MINUTES,
  balance,
  buildUnits,
  rootSpecs,
  specName,
} from './plan.mjs';

const rootDir = fileURLToPath(new URL('../..', import.meta.url));
const files = rootSpecs(join(rootDir, 'e2e'));

test('piano E2E: ogni spec ha un peso o un\'unità tranquilla', () => {
  const all = new Set(
    QUIET_UNITS.filter((unit) => unit.all).map((unit) => specName(unit.file)),
  );
  const planned = new Set(buildUnits(files).map((unit) => specName(unit.file)));

  for (const file of files) {
    const name = specName(file);
    if (EXCLUDED_SPECS.has(name)) {
      assert.ok(EXCLUDED_SPECS.get(name).trim(), `${name}: esclusione senza motivo`);
      continue;
    }
    assert.ok(
      Object.hasOwn(WEIGHTS_MINUTES, name) || all.has(name),
      `${name} non ha un peso in WEIGHTS_MINUTES né un'unità tranquilla "all": `
      + 'la corsa piena userebbe un minuto per default.',
    );
    assert.ok(planned.has(name), `${name} non entra nel piano degli shard.`);
  }
});

test('piano E2E: i pesi sono validi e non restano voci orfane', () => {
  const names = new Set(files.map(specName));
  for (const [name, minutes] of Object.entries(WEIGHTS_MINUTES)) {
    assert.ok(names.has(name), `WEIGHTS_MINUTES contiene ${name}, che non è una spec della radice.`);
    assert.ok(Number.isFinite(minutes) && minutes > 0, `${name}: peso non valido (${minutes}).`);
  }
  for (const name of EXCLUDED_SPECS.keys()) {
    assert.ok(names.has(name), `${name} è escluso dal piano ma non esiste in e2e/.`);
  }
});

test('piano E2E: i gruppi restano bilanciati', () => {
  const rest = buildUnits(files).filter((unit) => !unit.quiet);
  const total = rest.reduce((sum, unit) => sum + unit.minutes, 0);
  const largest = Math.max(...rest.map((unit) => unit.minutes));

  for (const count of [2, 3]) {
    const groups = balance(rest, count);
    assert.equal(groups.length, Math.min(count, rest.length), `con ${count} shard i gruppi sono ${groups.length}`);
    assert.ok(
      Math.abs(groups.reduce((sum, group) => sum + group.minutes, 0) - total) < 1e-9,
      `con ${count} shard il piano perde o duplica minuti`,
    );

    const assigned = groups.flatMap((group) => group.units);
    assert.equal(assigned.length, rest.length, `con ${count} shard mancano unità`);
    assert.ok(
      assigned.every((unit) => rest.includes(unit)),
      `con ${count} shard un'unità non viene dal piano`,
    );

    const spread = Math.max(...groups.map((group) => group.minutes))
      - Math.min(...groups.map((group) => group.minutes));
    assert.ok(
      spread <= largest + 1e-9,
      `con ${count} shard lo scarto è ${spread.toFixed(1)} min, oltre la spec più lunga `
      + `(${largest.toFixed(1)} min): il bilanciamento è rotto.`,
    );
  }
});

test('piano E2E: balance mette le unità lunghe sui gruppi più scarichi', () => {
  const groups = balance([5, 4, 3, 2, 1].map((minutes) => ({ minutes })), 2);
  assert.deepEqual(
    groups.map((group) => group.minutes).sort((left, right) => left - right),
    [7, 8],
  );
});
