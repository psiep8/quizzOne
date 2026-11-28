/**
 * Simulazione del Sette e Mezzo.
 *
 * <p>Serve a due cose: misurare quanto spesso vince la squadra contro il banco
 * vero e scegliere la strategia migliore da suggerire al tavolo.</p>
 *
 * <p>Il banco non ha una soglia fissa: gioca **dopo** lo sfidante e chiama
 * carte finché non lo batte (a parità vince il banco, quindi si ferma appena
 * arriva al suo totale). Se lo sfidante ha sballato il banco incassa senza
 * scoprirsi. È la regola della variante uno-contro-uno, la stessa di
 * `apps/frontend/src/app/features/games/sette-e-mezzo/sette-e-mezzo-rules.ts`.</p>
 *
 * <p>Le regole delle carte sono le stesse del gioco: Asso 1, numeri il loro
 * valore, figure 0,5, Re di denari matta al valore migliore sotto 7,5.</p>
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

/**
 * Il banco chiama carte finché non ha raggiunto lo sfidante. Pareggio al banco,
 * quindi si ferma appena arriva al totale avversario; se lo sfidante ha
 * sballato non scopre nemmeno la carta.
 */
export function bankShouldDraw(bankTotal, playerTotal) {
  if (bankTotal > TARGET) return false;
  if (playerTotal > TARGET) return false;
  return bankTotal < playerTotal;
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

function add(map, key, probability) {
  map.set(key, (map.get(key) ?? 0) + probability);
}

/**
 * Come finisce la mano del banco quando deve battere `playerTotal`: totale
 * finale → probabilità, più `BUST`. Se lo sfidante ha sballato il banco non
 * gioca e la distribuzione è vuota.
 */
export function bankDistribution(playerTotal) {
  if (playerTotal > TARGET) return new Map();

  const deal = (pending) => {
    const next = new Map();
    for (const [total, probability] of pending) {
      for (const { key, probability: cardProbability } of CARD_MIX) {
        const value = key === 'MATTA' ? totalWithCard(Number(total), MATTA) : round(Number(total) + key);
        add(next, String(value), probability * cardProbability);
      }
    }
    return next;
  };

  let pending = deal(deal(new Map([['0', 1]])));
  const final = new Map();

  while (pending.size) {
    const next = new Map();
    for (const [total, probability] of pending) {
      const value = Number(total);
      if (value > TARGET) {
        add(final, 'BUST', probability);
        continue;
      }
      // Il banco si ferma appena arriva allo sfidante: il pareggio è suo.
      if (!(value < playerTotal)) {
        add(final, total, probability);
        continue;
      }
      for (const { key, probability: cardProbability } of CARD_MIX) {
        const after = key === 'MATTA' ? totalWithCard(value, MATTA) : round(value + key);
        add(next, String(after), probability * cardProbability);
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
 * Strategia ottimale contro un banco che reagisce: a ogni totale si confronta
 * la vincita attesa dello stare (contro il banco che deve battere *quel*
 * totale) con quella del pescare. Restituisce il predicato «pesca».
 */
export function optimalPolicy() {
  const totals = [];
  for (let half = 1; half <= 15; half += 1) totals.push(half / 2);

  const value = new Map();
  const hit = new Map();

  for (const total of [...totals].sort((a, b) => b - a)) {
    if (total > TARGET) {
      value.set(total, 0);
      hit.set(total, false);
      continue;
    }
    const stay = standWin(total, bankDistribution(total));
    if (total === TARGET) {
      value.set(total, stay);
      hit.set(total, false);
      continue;
    }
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

function policyOf(strategy) {
  return typeof strategy === 'function' ? strategy : PLAYER_STRATEGIES[strategy];
}

/**
 * Una mano giocata per intero: prima la squadra, poi il banco che deve
 * batterla. Restituisce esito, sballo del banco e totale della squadra.
 */
export function playHandDetail(random, strategy = 'sta a 5,5') {
  const shouldHit = policyOf(strategy);
  const deck = shuffle(buildDeck(), random);
  const hand = [deck.pop(), deck.pop()];
  const bank = [deck.pop(), deck.pop()];

  // Il naturale non pesca: la mano è già chiusa.
  if (!isNatural(hand) && !isNatural(bank)) {
    while (shouldHit(handTotal(hand), random) && hand.length < 10) {
      hand.push(deck.pop());
      if (handTotal(hand) > TARGET) break;
    }
  }

  // Il banco scopre e chiama solo se lo sfidante è rimasto in piedi.
  const playerTotal = handTotal(hand);
  if (playerTotal <= TARGET && !isNatural(hand)) {
    while (bankShouldDraw(handTotal(bank), playerTotal) && bank.length < 10) {
      bank.push(deck.pop());
      if (handTotal(bank) > TARGET) break;
    }
  }

  return {
    outcome: settleHand(hand, bank),
    playerTotal,
    bankTotal: handTotal(bank),
    bankBust: handTotal(bank) > TARGET,
  };
}

/** Solo l'esito, come prima: comodo per i test e per chi confronta stringhe. */
export function playHand(random, strategy = 'sta a 5,5') {
  return playHandDetail(random, strategy).outcome;
}

/**
 * Frequenze su `hands` mani con la strategia indicata. `seed` rende la misura
 * ripetibile: due giri con lo stesso seme danno lo stesso numero.
 */
export function simulate(strategy = 'sta a 5,5', hands = 200_000, seed = 2026) {
  const random = seededRandom(seed);
  let wins = 0;
  let naturals = 0;
  let busts = 0;
  let bankBusts = 0;

  for (let index = 0; index < hands; index += 1) {
    const hand = playHandDetail(random, strategy);
    if (hand.outcome === 'WIN') wins += 1;
    if (hand.outcome === 'NATURAL') {
      wins += 1;
      naturals += 1;
    }
    if (hand.outcome === 'BUST') busts += 1;
    if (hand.bankBust) bankBusts += 1;
  }

  return {
    strategy: typeof strategy === 'string' ? strategy : 'calcolata',
    hands,
    seed,
    wins,
    winRate: wins / hands,
    naturalRate: naturals / hands,
    bustRate: busts / hands,
    bankBustRate: bankBusts / hands,
  };
}

/** Tabella delle strategie: vittorie della squadra e sballo del banco. */
export function matrix(hands = 60_000, seed = 2026) {
  const policies = { ...PLAYER_STRATEGIES, ottimale: optimalPolicy() };
  return Object.entries(policies).map(([name, policy]) => ({
    ...simulate(policy, hands, seed),
    // Il nome della riga vince su quello interno di `simulate`.
    strategy: name,
  }));
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const hands = Number(process.env.SIM_HANDS ?? 100_000);
  const rows = matrix(hands);
  const width = 12;

  console.log(`MANI PER CELLA ${hands.toLocaleString('it-IT')} · seme 2026 · il banco chiama per battere`);
  console.log(`${'SQUADRA'.padEnd(12)}${'VITTORIE'.padStart(width)}${'NATURALI'.padStart(width)}${'SBALLA'.padStart(width)}${'BANCO SBALLA'.padStart(14)}`);
  for (const row of rows) {
    const cells = [row.winRate, row.naturalRate, row.bustRate, row.bankBustRate]
      .map((rate) => `${(rate * 100).toFixed(1)}%`.padStart(width))
      .join('');
    console.log(`${row.strategy.padEnd(12)}${cells}`);
  }
}
