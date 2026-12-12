import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BONUSES_SERATA,
  EXPECTED_SERATA_ROUNDS,
  PROVA_BONUS_AFTER_ROUND,
  ROUNDS_PROVA,
  ROUNDS_SERATA,
  assertSerataContract,
} from './schedule.mjs';

const FIVE_BONUSES = [
  'KARAOKE',
  'SETTE_E_MEZZO',
  'CASINO_FIVE',
  'CAVALLO',
  'CASINO_NUMBER',
];

test('la prova ha 13 giochi una volta e cinque bonus dentro il giro', () => {
  assert.equal(ROUNDS_PROVA.length, 13);
  assert.equal(new Set(ROUNDS_PROVA).size, 13);
  assert.deepEqual(PROVA_BONUS_AFTER_ROUND.map((slot) => slot.type), [
    'KARAOKE', 'SETTE_E_MEZZO', 'CACCIA', 'CAVALLO', 'CASINO',
  ]);
  assert.deepEqual(PROVA_BONUS_AFTER_ROUND.map((slot) => slot.round), [3, 5, 8, 10, 12]);
});

test('la serata contiene esattamente 40 round', () => {
  assert.equal(ROUNDS_SERATA.length, EXPECTED_SERATA_ROUNDS);
});

test('la serata contiene tutti e cinque i bonus, senza duplicati', () => {
  assert.deepEqual(new Set(BONUSES_SERATA), new Set(FIVE_BONUSES));
  assert.equal(BONUSES_SERATA.length, FIVE_BONUSES.length);
});

test('il contratto rifiuta una scaletta corta', () => {
  assert.throws(
    () => assertSerataContract({ rounds: ROUNDS_SERATA.slice(0, -1) }),
    /40 round/,
  );
});

test('il contratto rifiuta un bonus mancante', () => {
  assert.throws(
    () => assertSerataContract({ bonuses: BONUSES_SERATA.slice(0, -1) }),
    /cinque bonus/,
  );
});
