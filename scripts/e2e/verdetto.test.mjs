import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { esitoDaLog, rigaRossi, shardRosso, uscitaFinale } from './verdetto.mjs';

test('shard verde solo con uscita 0 ed esito non fallito', () => {
  assert.equal(shardRosso(0, 'passed'), false);
  assert.equal(shardRosso(0, null), false);
});

test('un test rosso è rosso anche se il processo esce con 0', () => {
  assert.equal(shardRosso(0, 'failed'), true);
});

test('un processo uscito male è rosso comunque', () => {
  assert.equal(shardRosso(1, null), true);
  assert.equal(shardRosso(2, 'passed'), true);
});

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));

// Prova integrata: un finto shard passa dal vero `eseguiShard` (spawn, log,
// verdetto) e il processo chiude con il codice del runner.
for (const caso of [
  { nome: 'rosso', flag: '--rosso', esce: 1, riga: '[E2E] falliti: shard-1' },
  { nome: 'verde', flag: '--verde', esce: 0, riga: null },
]) {
  test(`un finto shard ${caso.nome} chiude con EXIT ${caso.esce}`, () => {
    const esito = spawnSync(process.execPath, ['scripts/e2e/runner-prova.mjs', caso.flag], {
      cwd: root,
      encoding: 'utf8',
    });
    assert.equal(esito.status, caso.esce);
    if (caso.riga) assert.match(esito.stderr, new RegExp(caso.riga.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    else assert.equal(esito.stderr.trim(), '');
  });
}

test('elenco e codice finale raccolgono tutti i rossi', () => {
  assert.equal(rigaRossi([]), null);
  assert.equal(rigaRossi(['shard-3']), '[E2E] falliti: shard-3');
  assert.equal(rigaRossi(['shard-2', 'shard-15', 'frame']), '[E2E] falliti: shard-2, shard-15, frame');
  assert.equal(uscitaFinale([]), 0);
  assert.equal(uscitaFinale(['shard-2']), 1);
  assert.equal(uscitaFinale(['shard-2', 'frame']), 1);
});

test("l'esito si legge dal riepilogo del log", () => {
  assert.equal(esitoDaLog('  ok 1 e2e/x.spec.ts\n  1 passed (2.0s)\n'), 'passed');
  assert.equal(esitoDaLog('  x  1 e2e/x.spec.ts\n  1 failed\n'), 'failed');
  assert.equal(esitoDaLog('1 failed\n1 passed\n'), 'failed');
  assert.equal(esitoDaLog('Running 1 test using 1 worker\n'), null);
  assert.equal(esitoDaLog(''), null);
});
