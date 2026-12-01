import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AZZARDO_MAX_LOSS_WITH_CORRECT,
  AZZARDO_MAX_LOSS_WITH_MULTIPLE_CORRECT,
  DEFAULT_BETS,
  DEFAULT_SEED,
  STRATEGIES,
  maxLossFor,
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

test('la giusta vuota paga −500, una fiche −450, due o più −400', () => {
  // random 0,3 sceglie la risposta B: le dodici fiches su A lasciano la
  // giusta vuota e il saldo resta −500.
  const empty = playBet({ chips: [12, 0, 0, 0] }, () => 0.3);
  assert.equal(empty.win, 0);
  assert.equal(empty.loss, 500);
  assert.equal(empty.points, -500);

  // Con una fiche sulla giusta il tetto scende di un gettone: −450.
  const one = playBet({ chips: [1, 11, 0, 0] }, () => 0);
  assert.equal(AZZARDO_MAX_LOSS_WITH_CORRECT, 450);
  assert.equal(one.win, 0);
  assert.equal(one.loss, 450);
  assert.equal(one.points, -450);

  // Con due o più fiche sulla giusta il tetto scende ancora: −400.
  assert.equal(AZZARDO_MAX_LOSS_WITH_MULTIPLE_CORRECT, 400);
  assert.equal(maxLossFor(0), 500);
  assert.equal(maxLossFor(1), 450);
  assert.equal(maxLossFor(2), 400);
  assert.equal(maxLossFor(3), 400);
  const two = playBet({ chips: [2, 10, 0, 0] }, () => 0);
  assert.equal(two.win, 0);
  assert.equal(two.loss, 400);
  assert.equal(two.points, -400);

  // La fascia 3-2-6-1 non appiattisce più il 3 e il 2 sull'1.
  const threeCorrect = playBet({ chips: [3, 2, 6, 1] }, () => 0);
  const twoCorrect = playBet({ chips: [3, 2, 6, 1] }, () => 0.3);
  const oneCorrect = playBet({ chips: [3, 2, 6, 1] }, () => 0.9);
  assert.equal(threeCorrect.loss, 400);
  assert.equal(threeCorrect.points, -400);
  assert.equal(twoCorrect.loss, 400);
  assert.equal(twoCorrect.points, -400);
  assert.equal(oneCorrect.loss, 450);
  assert.equal(oneCorrect.points, -450);
});

test('due risposte 6+6: +200 se giusta, −500 se sbagliata, EV −150', () => {
  const random = seededRandom(99);
  const outcomes = Array.from({ length: 4_000 }, () => playBet(STRATEGIES[1], random));
  assert.deepEqual(new Set(outcomes.map((outcome) => outcome.points)), new Set([200, -500]));

  const result = simulate(STRATEGIES[1], DEFAULT_BETS, DEFAULT_SEED);
  assert.equal(result.coverage, 2);
  assert.equal(result.multiplier, 0.9);
  assert.ok(Math.abs(result.ev + 150) < 20, `EV inatteso: ${result.ev}`);
});

test('4+4+4 vince poco quando prende la giusta, ma resta una scommessa', () => {
  const random = seededRandom(42);
  const outcomes = Array.from({ length: 4_000 }, () => playBet(STRATEGIES[2], random));
  assert.deepEqual(new Set(outcomes.map((outcome) => outcome.points)), new Set([20, -500]));

  const result = simulate(STRATEGIES[2], DEFAULT_BETS, DEFAULT_SEED);
  assert.equal(result.coverage, 3);
  assert.equal(result.multiplier, 0.7);
  assert.ok(result.wins > 0);
  assert.ok(result.ev < 0, `EV inatteso: ${result.ev}`);
});

test('3+3+3+3 resta sotto zero: la difesa a quattro risposte non paga', () => {
  const result = simulate(STRATEGIES[3], DEFAULT_BETS, DEFAULT_SEED);
  assert.equal(result.coverage, 4);
  assert.ok(result.multiplier < 0.7);
  assert.equal(result.wins, 0);
  assert.ok(result.ev < 0, `EV inatteso: ${result.ev}`);
});

test('le strategie a quattro risposte restano in perdita', () => {
  const [allIn, two, three, four] = simulateAll(2_000, 99);
  assert.ok(allIn.ev < 0);
  assert.ok(two.ev < 0);
  assert.ok(three.ev < 0);
  assert.ok(four.ev < 0);
});
