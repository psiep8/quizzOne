import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bankDistribution,
  buildDeck,
  chooseThreshold,
  handTotal,
  isNatural,
  matrix,
  optimalPolicy,
  playHand,
  seededRandom,
  simulate,
} from './sette-mezzo.mjs';

test('il mazzo della simulazione ha 40 carte tutte diverse', () => {
  const deck = buildDeck();
  assert.equal(deck.length, 40);
  assert.equal(new Set(deck).size, 40);
});

test('le regole della simulazione sono quelle del gioco', () => {
  // La matta prende il valore migliore: 6 + 1,5 = 7,5.
  assert.equal(handTotal(['6-COPPE', 'RE-DENARI']), 7.5);
  assert.equal(handTotal(['7-COPPE', 'RE-DENARI']), 7.5);
  assert.equal(handTotal(['7-COPPE', 'RE-DENARI', 'ASSO-SPADE']), 8.5);
  assert.equal(isNatural(['7-COPPE', 'FANTE-SPADE']), true);
  assert.equal(isNatural(['RE-DENARI', 'FANTE-SPADE']), true);
  assert.equal(isNatural(['RE-DENARI', '5-COPPE']), false);
  assert.equal(handTotal(['7-COPPE', 'ASSO-SPADE', '2-DENARI']), 10);
});

test('una mano produce sempre un esito noto', () => {
  const random = seededRandom(7);
  for (let index = 0; index < 500; index += 1) {
    assert.match(playHand(random, 5.5), /^(WIN|NATURAL|LOSE|BUST)$/);
  }
});

test('la soglia scelta fa vincere le squadre fra il 42% e il 45%', () => {
  const { best } = chooseThreshold(50_000);
  assert.ok(best.winRate >= 0.42 && best.winRate <= 0.45, `vittorie ${best.winRate}`);
});

test('la misura è ripetibile con lo stesso seme', () => {
  const first = simulate(5.5, 5_000, 42);
  const second = simulate(5.5, 5_000, 42);
  assert.equal(first.wins, second.wins);
});

test('la tabella delle strategie copre sei soglie e sette strategie [M-02]', () => {
  const rows = matrix(2_000);
  assert.equal(rows.length, 6);

  const expected = ['random', 'ottimale', 'sta a 3', 'sta a 4', 'sta a 5,5', 'sta a 6', 'sta a 6,5', 'sta sempre'].sort();
  for (const row of rows) {
    assert.deepEqual(Object.keys(row.rates).sort(), expected);
    for (const rate of Object.values(row.rates)) {
      assert.ok(rate >= 0 && rate <= 1, `vittorie ${rate}`);
    }
  }
});

test('la distribuzione del banco è una probabilità e non sta mai sotto soglia [M-02]', () => {
  const distribution = bankDistribution(6);
  const total = [...distribution.values()].reduce((sum, probability) => sum + probability, 0);
  assert.ok(Math.abs(total - 1) < 1e-9, `somma ${total}`);

  for (const key of distribution.keys()) {
    if (key === 'BUST') continue;
    assert.ok(Number(key) >= 6, `totale ${key}`);
  }
});

test('la strategia ottimale pesca sui totali bassi e sta sui 7 [M-02]', () => {
  // Banco fermo da 3 e mezzo: la pesca conviene fino a 3 e mezzo, non oltre.
  const hit = optimalPolicy(3.5);
  assert.equal(hit(1), true);
  assert.equal(hit(3.5), true);
  assert.equal(hit(4), false);
  assert.equal(hit(7), false);
});
