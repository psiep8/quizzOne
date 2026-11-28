/**
 * Simulazione del Sette e Mezzo.
 *
 * <p>Serve a una cosa sola: scegliere la soglia del banco. Il banco pesca
 * finché è sotto la soglia; le squadre giocano una strategia dichiarata. Si
 * misura la percentuale di mani vinte dalla squadra (naturale compreso) per
 * ogni coppia strategia × soglia, come chiede il foglio della serata.</p>
 *
 * <p>Le regole sono le stesse di
 * `apps/frontend/src/app/features/games/sette-e-mezzo/sette-e-mezzo-rules.ts`:
 * Asso 1, numeri il loro valore, figure 0,5, Re di denari matta al valore
 * migliore sotto 7,5, banco che vince i pareggi.</p>
 */

import { pathToFileURL } from 'node:url';

export const SUITS = ['DENARI', 'COPPE', 'SPADE', 'BASTONI'];
export const RANKS = ['ASSO', '2', '3', '4', '5', '6', '7', 'FANTE', 'CAVALLO', 'RE'];
export const MATTA = 'RE-DENARI';
export const TARGET = 7.5;

const FIGURES = new Set(['FANTE', 'CAVALLO', 'RE']);

export function buildDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) deck.push(`${rank}-${suit}`);
  }
  return deck;
}

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(cards, random) {
  const deck = [...cards];
  for (let index = deck.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [deck[index], deck[swap]] = [deck[swap], deck[index]];
  }
  return deck;
}

export function cardValue(card) {
  const rank = String(card).split('-')[0];
  if (rank === 'ASSO') return 1;
  if (FIGURES.has(rank)) return 0.5;
  const numeric = Number(rank);
  return Number.isFinite(numeric) ? numeric : 0;
}

function round(value) {
  return Math.round(value * 10) / 10;
}

/**
 * La matta prende il valore più alto, a passi di mezzo punto, che tiene la mano
 * dentro 7,5: la stessa regola di `sette-e-mezzo-rules.ts`.
 */
export function mattaValue(cards) {
  if (!cards.includes(MATTA)) return null;
  const base = round(cards.filter((card) => card !== MATTA).reduce((sum, card) => sum + cardValue(card), 0));
  const best = Math.floor((TARGET - base) * 2 + 1e-9) / 2;
  if (best < 0.5) return 0.5;
  return Math.min(best, 7);
}

export function handTotal(cards) {
  const base = round(cards.filter((card) => card !== MATTA).reduce((sum, card) => sum + cardValue(card), 0));
  const matta = mattaValue(cards);
  return round(matta === null ? base : base + matta);
}

export function isNatural(cards) {
  if (cards.length !== 2) return false;
  if (handTotal(cards) !== TARGET) return false;

  const rank = (card) => String(card).split('-')[0];
  const [first, second] = cards;
  const isFigure = (card) => FIGURES.has(rank(card));
  if (rank(first) === '7') return isFigure(second) || second === MATTA;
  if (rank(second) === '7') return isFigure(first) || first === MATTA;
  if (first === MATTA) return isFigure(second);
  if (second === MATTA) return isFigure(first);
  return false;
}

export function bankShouldDraw(total, soglia) {
  return total <= TARGET && total < soglia;
}

export function settleHand(hand, bank) {
  const playerTotal = handTotal(hand);
  const bankTotal = handTotal(bank);

  if (playerTotal > TARGET) return 'BUST';
  if (isNatural(hand)) return isNatural(bank) ? 'LOSE' : 'NATURAL';
  if (bankTotal > TARGET) return 'WIN';
  if (playerTotal > bankTotal) return 'WIN';
  // Pareggio: vince il banco.
  return 'LOSE';
}

/** Totale dopo una carta, matta compresa: la matta porta a 7,5 se ci sta. */
export function totalWithCard(total, card) {
  const next = card === MATTA
    ? (total + 0.5 <= TARGET ? TARGET : total + 0.5)
    : total + cardValue(card);
  return round(next);
}

/** Le strategie di squadra dichiarate nel foglio della serata. */
export const PLAYER_STRATEGIES = {
  'sta sempre': () => false,
  'sta a 3': (total) => total < 3,
  'sta a 4': (total) => total < 4,
  'sta a 5,5': (total) => total < 5.5,
  'sta a 6': (total) => total < 6,
  'sta a 6,5': (total) => total < 6.5,
  random: (total, random) => total < TARGET && random() < 0.5,
};

/** Distribuzione delle carte per la strategia ottimale (mazzo infinito). */
const CARD_MIX = (() => {
  const counts = new Map();
  for (const card of buildDeck()) {
    const key = card === MATTA ? 'MATTA' : cardValue(card);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([key, count]) => ({ key, probability: count / 40 }));
})();

/** Distribuzione finale del banco: totale → probabilità, più lo sballo. */
export function bankDistribution(soglia) {
  let pending = new Map([['0', 1]]);
  let dealt = 0;
  // Due carte di partenza.
  while (dealt < 2) {
    const next = new Map();
    for (const [total, probability] of pending) {
      for (const { key, probability: cardProbability } of CARD_MIX) {
        const value = key === 'MATTA' ? totalWithCard(Number(total), MATTA) : round(Number(total) + key);
        next.set(String(value), (next.get(String(value)) ?? 0) + probability * cardProbability);
      }
    }
    pending = next;
    dealt += 1;
  }

  const final = new Map();
  while (pending.size) {
    const next = new Map();
    for (const [total, probability] of pending) {
      const value = Number(total);
      if (value > TARGET) {
        final.set('BUST', (final.get('BUST') ?? 0) + probability);
        continue;
      }
      if (value >= soglia) {
        final.set(total, (final.get(total) ?? 0) + probability);
        continue;
      }
      for (const { key, probability: cardProbability } of CARD_MIX) {
        const after = key === 'MATTA' ? totalWithCard(value, MATTA) : round(value + key);
        next.set(String(after), (next.get(String(after)) ?? 0) + probability * cardProbability);
      }
    }
    pending = next;
  }
  return final;
}

/** Vincita della squadra che sta su `total` contro la distribuzione del banco. */
function standWin(total, bank) {
  let win = bank.get('BUST') ?? 0;
  for (const [key, probability] of bank) {
    if (key === 'BUST') continue;
    if (Number(key) < total) win += probability;
  }
  return win;
}

/**
 * Strategia ottimale: a ogni totale si sceglie pesca o stai confrontando la
 * vincita attesa (mazzo infinito, naturale trascurato perché raro). Restituisce
 * il predicato «pesca».
 */
export function optimalPolicy(soglia = 6) {
  const bank = bankDistribution(soglia);
  const totals = [];
  for (let half = 1; half <= 15; half += 1) totals.push(half / 2);

  const value = new Map();
  const hit = new Map();
  for (const total of [...totals].reverse()) {
    const stay = standWin(total, bank);
    let draw = 0;
    for (const { key, probability } of CARD_MIX) {
      const after = key === 'MATTA' ? totalWithCard(total, MATTA) : round(total + key);
      draw += probability * (after > TARGET ? 0 : (value.get(after) ?? 0));
    }
    value.set(total, Math.max(stay, draw));
    hit.set(total, draw > stay + 1e-12);
  }
  return (total) => hit.get(total) ?? false;
}

/** Una mano: mazzo rimescolato, due carte a testa, poi le pescate. */
export function playHand(random, soglia, strategy = 'sta a 5,5') {
  const shouldHit = typeof strategy === 'function' ? strategy : PLAYER_STRATEGIES[strategy];
  const deck = shuffle(buildDeck(), random);
  const hand = [deck.pop(), deck.pop()];
  const bank = [deck.pop(), deck.pop()];

  // Il naturale non pesca: la mano è già chiusa.
  if (!isNatural(hand) && !isNatural(bank)) {
    while (shouldHit(handTotal(hand), random) && hand.length < 10) {
      hand.push(deck.pop());
      if (handTotal(hand) > TARGET) break;
    }
    while (bankShouldDraw(handTotal(bank), soglia) && bank.length < 10) {
      bank.push(deck.pop());
      if (handTotal(bank) > TARGET) break;
    }
  }

  return settleHand(hand, bank);
}

/**
 * Frequenze su `hands` mani. `seed` rende la misura ripetibile: due giri con
 * lo stesso seme danno lo stesso numero, anche su macchine diverse.
 */
export function simulate(soglia, hands = 200_000, seed = 2026, strategy = 'sta a 5,5') {
  const random = seededRandom(seed);
  let wins = 0;
  let naturals = 0;
  let busts = 0;

  for (let index = 0; index < hands; index += 1) {
    const outcome = playHand(random, soglia, strategy);
    if (outcome === 'WIN') wins += 1;
    if (outcome === 'NATURAL') {
      wins += 1;
      naturals += 1;
    }
    if (outcome === 'BUST') busts += 1;
  }

  return {
    soglia,
    hands,
    wins,
    winRate: wins / hands,
    naturalRate: naturals / hands,
    bustRate: busts / hands,
  };
}

const THRESHOLDS = [3.5, 4.5, 5.5, 6, 6.5, 7.5];

/**
 * Sceglie la soglia con la vittoria delle squadre fra 42% e 45%, la più vicina
 * al centro della forbice. Se nessuna ci cade, restituisce la più vicina.
 */
export function chooseThreshold(hands = 200_000, strategy = 'sta a 5,5') {
  const rows = THRESHOLDS.map((soglia) => simulate(soglia, hands, 2026, strategy));

  const inRange = rows.filter((row) => row.winRate >= 0.42 && row.winRate <= 0.45);
  const pool = inRange.length ? inRange : rows;
  const best = pool.reduce((chosen, row) =>
    Math.abs(row.winRate - 0.435) < Math.abs(chosen.winRate - 0.435) ? row : chosen);

  return { best, rows };
}

/** Tabella completa: righe le soglie, colonne le strategie, più lo sballo del banco. */
export function matrix(hands = 60_000, seed = 2026) {
  const strategies = [...Object.keys(PLAYER_STRATEGIES), 'ottimale'];

  return THRESHOLDS.map((soglia) => {
    // L'ottimale si calcola contro il banco di quella riga, non contro uno solo.
    const policies = { ...PLAYER_STRATEGIES, ottimale: optimalPolicy(soglia) };
    const row = { soglia, bankBust: bankDistribution(soglia).get('BUST') ?? 0, rates: {} };
    for (const name of strategies) {
      row.rates[name] = simulate(soglia, hands, seed, policies[name]).winRate;
    }
    return row;
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const hands = Number(process.env.SIM_HANDS ?? 100_000);
  const table = matrix(hands);
  const strategies = [...Object.keys(PLAYER_STRATEGIES), 'ottimale'];
  const width = 14;

  console.log(`MANI PER CELLA ${hands.toLocaleString('it-IT')} · seme 2026 · vittorie squadra`);
  console.log(`${'BANCO'.padEnd(10)}${strategies.map((name) => name.padStart(width)).join('')}${'SBALLO'.padStart(10)}`);
  for (const row of table) {
    const cells = strategies
      .map((name) => `${(row.rates[name] * 100).toFixed(1)}%`.padStart(width))
      .join('');
    console.log(`${`< ${row.soglia}`.padEnd(10)}${cells}${`${(row.bankBust * 100).toFixed(1)}%`.padStart(10)}`);
  }
}
