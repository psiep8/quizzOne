import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bankDistribution,
  bankShouldDraw,
  buildDeck,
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

test('il banco gioca dopo: chiama finché non batte lo sfidante [M-02]', () => {
  assert.equal(bankShouldDraw(2, 6), true);
  assert.equal(bankShouldDraw(5.5, 6), true);
  // Pareggio: vince il banco, quindi si ferma appena arriva allo sfidante.
  assert.equal(bankShouldDraw(6, 6), false);
  assert.equal(bankShouldDraw(6, 5), false);
  assert.equal(bankShouldDraw(7.5, 7.5), false);
  // Banco già sballato: non chiama altro.
  assert.equal(bankShouldDraw(8, 7), false);
  // Sfidante sballato: il banco incassa senza scoprirsi.
  assert.equal(bankShouldDraw(1, 8.5), false);
});

test('una mano produce sempre un esito noto', () => {
  const random = seededRandom(7);
  for (let index = 0; index < 500; index += 1) {
    assert.match(playHand(random, 'sta a 5,5'), /^(WIN|NATURAL|LOSE|BUST)$/);
  }
});

test('la misura è ripetibile con lo stesso seme', () => {
  const first = simulate('sta a 5,5', 5_000, 42);
  const second = simulate('sta a 5,5', 5_000, 42);
  assert.equal(first.wins, second.wins);
});

test('la distribuzione del banco copre il totale dello sfidante e somma a 1', () => {
  const distribution = bankDistribution(6);
  const total = [...distribution.values()].reduce((sum, probability) => sum + probability, 0);
  assert.ok(Math.abs(total - 1) < 1e-9, `somma ${total}`);

  // Il banco si ferma solo a 6 o più: sotto non può chiudere.
  for (const key of distribution.keys()) {
    if (key === 'BUST') continue;
    assert.ok(Number(key) >= 6, `totale ${key}`);
  }

  // Sfidante sballato: il banco non gioca.
  assert.equal(bankDistribution(9).size, 0);
});

test('la strategia ottimale pesca sui totali bassi e sta da 3 in su', () => {
  // Con il banco che deve battere, fermarsi sotto 3 non serve: il banco arriva
  // comunque. Si pesca per mettersi in piedi, poi si sta.
  const hit = optimalPolicy();
  assert.equal(hit(1), true);
  assert.equal(hit(2.5), true);
  assert.equal(hit(3), false);
  assert.equal(hit(7), false);
});

test('la tabella delle strategie copre tutte le strategie più quella calcolata [M-02]', () => {
  const rows = matrix(2_000);
  assert.deepEqual(
    rows.map((row) => row.strategy).sort(),
    ['ottimale', 'random', 'sta a 3', 'sta a 4', 'sta a 5,5', 'sta a 6', 'sta a 6,5', 'sta sempre'].sort(),
  );
  for (const row of rows) {
    for (const rate of [row.winRate, row.naturalRate, row.bustRate, row.bankBustRate]) {
      assert.ok(rate >= 0 && rate <= 1, `frequenza ${rate}`);
    }
  }
});
