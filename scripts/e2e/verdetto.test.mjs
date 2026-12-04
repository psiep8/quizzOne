import assert from 'node:assert/strict';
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
