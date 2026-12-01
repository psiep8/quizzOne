import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BETS,
  DEFAULT_SEED,
  STRATEGIES,
  playBet,
  seededRandom,
  simulate,
  simulateAll,
} from './azzardo.mjs';

test('la simulazione è ripetibile con lo stesso seme', () => {
  const first = simulateAll(1_000, 42);
  const second = simulateAll(1_000, 42);
  assert.equal(first[0].total, second[0].total);
  assert.equal(first[2].wins, second[2].wins);
});

test('la risposta giusta è equiprobabile sulle quattro opzioni', () => {
  const random = seededRandom(7);
  const counts = [0, 0, 0, 0];
  for (let index = 0; index < 4_000; index += 1) {
    const outcome = playBet(STRATEGIES[0], random);
    counts[outcome.answerIndex] += 1;
  }
  for (const count of counts) {
    assert.ok(count > 900 && count < 1_100, `distribuzione sbilanciata: ${counts}`);
  }
});

test('tutto su una: 500 se giusta, −200 se sbagliata, EV −25', () => {
  const random = seededRandom(2026);
  const outcomes = Array.from({ length: 4_000 }, () => playBet(STRATEGIES[0], random));
  assert.deepEqual(new Set(outcomes.map((outcome) => outcome.points)), new Set([500, -200]));

  const result = simulate(STRATEGIES[0], DEFAULT_BETS, DEFAULT_SEED);
  assert.equal(result.coverage, 1);
  assert.equal(result.multiplier, 1);
  assert.ok(Math.abs(result.ev + 25) < 6, `EV inatteso: ${result.ev}`);
});

test('2+2+3+3 e uniforme coprono quattro risposte e perdono in media 112,5', () => {
  for (const strategy of [STRATEGIES[1], STRATEGIES[2]]) {
    const result = simulate(strategy, DEFAULT_BETS, DEFAULT_SEED);
    assert.equal(result.coverage, 4);
    assert.equal(result.multiplier, 0.25);
    assert.equal(result.wins, 0, `${strategy.label} non dovrebbe avere puntate vincenti`);
    assert.ok(Math.abs(result.ev + 112.5) < 6, `EV inatteso: ${result.ev}`);
  }
});

test('coprire due risposte paga ×0,6 e perde in media 60 sulla prima manche', () => {
  const random = seededRandom(99);
  const outcomes = Array.from({ length: 4_000 }, () => playBet(STRATEGIES[3], random));
  assert.deepEqual(new Set(outcomes.map((outcome) => outcome.points)), new Set([80, -200]));

  const result = simulate(STRATEGIES[3], DEFAULT_BETS, DEFAULT_SEED);
  assert.equal(result.coverage, 2);
  assert.equal(result.multiplier, 0.6);
  assert.ok(Math.abs(result.ev + 60) < 6, `EV inatteso: ${result.ev}`);
});

test('spalmare le fiches è peggio che puntarle tutte su una', () => {
  const [allIn, split, uniform] = simulateAll(2_000, 99);
  assert.ok(allIn.ev > split.ev);
  // Le due distribuzioni hanno la stessa attesa; il campione le separa di poco.
  assert.ok(Math.abs(split.ev - uniform.ev) < 5);
});
