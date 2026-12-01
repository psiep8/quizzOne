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

test('tutto su una: 500 se giusta, −500 se sbagliata, EV −250', () => {
  const random = seededRandom(2026);
  const outcomes = Array.from({ length: 4_000 }, () => playBet(STRATEGIES[0], random));
  assert.deepEqual(new Set(outcomes.map((outcome) => outcome.points)), new Set([500, -500]));

  const result = simulate(STRATEGIES[0], DEFAULT_BETS, DEFAULT_SEED);
  assert.equal(result.coverage, 1);
  assert.equal(result.multiplier, 1);
  // Con 10 000 puntate l'errore standard è ~4,3: la banda larga evita di
  // scambiare una fluttuazione del seme per un cambio di regola.
  assert.ok(Math.abs(result.ev + 250) < 20, `EV inatteso: ${result.ev}`);
});

test('due risposte 6+6 perdono in media 310: la difesa non conviene', () => {
  const random = seededRandom(99);
  const outcomes = Array.from({ length: 4_000 }, () => playBet(STRATEGIES[1], random));
  assert.deepEqual(new Set(outcomes.map((outcome) => outcome.points)), new Set([-120, -500]));

  const result = simulate(STRATEGIES[1], DEFAULT_BETS, DEFAULT_SEED);
  assert.equal(result.coverage, 2);
  assert.equal(result.multiplier, 0.2);
  assert.ok(Math.abs(result.ev + 310) < 20, `EV inatteso: ${result.ev}`);
});

test('tre e quattro risposte perdono ancora di più', () => {
  for (const strategy of [STRATEGIES[2], STRATEGIES[3]]) {
    const result = simulate(strategy, DEFAULT_BETS, DEFAULT_SEED);
    assert.ok(result.coverage >= 3);
    assert.ok(result.multiplier <= 0.1);
    assert.equal(result.wins, 0, `${strategy.label} non dovrebbe avere puntate vincenti`);
    assert.ok(result.ev < -310, `EV inatteso: ${result.ev}`);
  }
});

test('spalmare le fiches è sempre peggio che puntarle tutte su una', () => {
  const [allIn, two, three, four] = simulateAll(2_000, 99);
  assert.ok(allIn.ev > two.ev);
  assert.ok(two.ev > three.ev);
  assert.ok(three.ev > four.ev);
});
