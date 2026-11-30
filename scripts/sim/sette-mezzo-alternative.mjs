/**
 * B2 — le alternative alla regola del banco, misurate su 100 000 mani.
 *
 * <p>La regola attuale (il banco gioca dopo e chiama finché non vi batte, il
 * pareggio è suo) dà alla squadra al massimo il 37,7% di vittorie: è il numero
 * vero, misurato, e non si aggiusta. Questo script misura le leve che il
 * committente ha chiesto di confrontare <b>senza toccare il codice</b>:</p>
 *
 * <ul>
 *   <li><b>A</b> — regola attuale (riferimento);</li>
 *   <li><b>B</b> — pareggio alla squadra: il banco deve superarla;</li>
 *   <li><b>C</b> — il banco si ferma da 5,5 anche se non batte (regola fissa,
 *       «naturale» da gioco vero);</li>
 *   <li><b>D</b> — il banco si ferma da 6;</li>
 *   <li><b>E</b> — premi più alti (250/500 → 500/1000), probabilità invariate.</li>
 * </ul>
 *
 * <p>Per ogni regola la strategia della squadra è <b>ricalcolata</b> (non si
 * confronta una strategia ottimale contro regole diverse), poi si simulano
 * 100 000 mani con lo stesso seme.</p>
 *
 * Uso: `node scripts/sim/sette-mezzo-alternative.mjs [mani]`.
 */

import { pathToFileURL } from 'node:url';
import {
  TARGET,
  buildDeck,
  cardValue,
  handTotal,
  isNatural,
  seededRandom,
  shuffle,
} from './sette-mezzo.mjs';

const MATTA = 'RE-DENARI';

/** Le regole del banco da confrontare. */
export const RULES = {
  'A · attuale (pareggio al banco)': {
    kind: 'reactive',
    tieToPlayer: false,
    draws: (bank, player) => bank < player,
  },
  'B · pareggio alla squadra': {
    kind: 'reactive',
    tieToPlayer: true,
    draws: (bank, player) => bank <= player,
  },
  'C · banco fermo da 5,5': {
    kind: 'fixed',
    tieToPlayer: false,
    threshold: 5.5,
    draws: (bank) => bank < 5.5,
  },
  'D · banco fermo da 6': {
    kind: 'fixed',
    tieToPlayer: false,
    threshold: 6,
    draws: (bank) => bank < 6,
  },
};

/** Distribuzione delle carte (mazzo infinito), come il simulatore vero. */
const CARD_MIX = (() => {
  const counts = new Map();
  for (const card of buildDeck()) {
    const key = card === MATTA ? 'MATTA' : cardValue(card);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([key, count]) => ({ key, probability: count / 40 }));
})();

const round = (value) => Math.round(value * 10) / 10;
const add = (map, key, probability) => map.set(key, (map.get(key) ?? 0) + probability);

/** Totale dopo una carta, matta compresa: la matta porta a 7,5 se ci sta. */
function totalWithCard(total, card) {
  const next = card === MATTA
    ? (total + 0.5 <= TARGET ? TARGET : total + 0.5)
    : total + cardValue(card);
  return round(next);
}

/**
 * Come finisce la mano del banco contro `playerTotal` sotto `rule`:
 * totale finale → probabilità, più `BUST`.
 */
export function bankDistribution(playerTotal, rule) {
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
      const keepsDrawing = rule.kind === 'fixed'
        ? rule.draws(value)
        : !(value >= playerTotal - (rule.tieToPlayer ? 0 : 0)) && rule.draws(value, playerTotal);
      if (!keepsDrawing) {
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
function standWin(total, bank, rule) {
  let win = bank.get('BUST') ?? 0;
  for (const [key, probability] of bank) {
    if (key === 'BUST') continue;
    const value = Number(key);
    if (value < total) win += probability;
    else if (rule.tieToPlayer && value === total) win += probability;
  }
  return win;
}

/**
 * Strategia ottimale **per quella regola**: a ogni totale si confronta la
 * vincita dello stare con quella del pescare. Restituisce il predicato «pesca».
 */
export function optimalPolicy(rule) {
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
    const stay = standWin(total, bankDistribution(total, rule), rule);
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

/** Valore dei punti: la leva dei premi (E) non cambia le probabilità. */
export const POINTS = {
  standard: { win: 250, natural: 500, loss: 250 },
  alto: { win: 500, natural: 1000, loss: 250 },
};

/**
 * Una mano giocata per intero sotto `rule`. Restituisce esito e totali.
 */
export function playHandDetail(random, shouldHit, rule) {
  const deck = shuffle(buildDeck(), random);
  const hand = [deck.pop(), deck.pop()];
  const bank = [deck.pop(), deck.pop()];

  if (!isNatural(hand) && !isNatural(bank)) {
    while (shouldHit(handTotal(hand)) && hand.length < 10) {
      hand.push(deck.pop());
      if (handTotal(hand) > TARGET) break;
    }
  }

  const playerTotal = handTotal(hand);
  if (playerTotal <= TARGET && !isNatural(hand)) {
    while (bank.length < 10) {
      const bankTotal = handTotal(bank);
      if (bankTotal > TARGET) break;
      const draws = rule.kind === 'fixed' ? rule.draws(bankTotal) : rule.draws(bankTotal, playerTotal);
      if (!draws) break;
      bank.push(deck.pop());
    }
  }

  const bankTotal = handTotal(bank);
  const playerNatural = isNatural(hand);
  const bankNatural = isNatural(bank);

  let outcome;
  if (playerTotal > TARGET) outcome = 'LOSE';
  else if (playerNatural && !bankNatural) outcome = 'NATURAL';
  else if (playerNatural && bankNatural) outcome = rule.tieToPlayer ? 'NATURAL' : 'LOSE';
  else if (bankTotal > TARGET) outcome = 'WIN';
  else if (playerTotal > bankTotal) outcome = 'WIN';
  else if (playerTotal === bankTotal) outcome = rule.tieToPlayer ? 'WIN' : 'LOSE';
  else outcome = 'LOSE';

  return { outcome, playerTotal, bankTotal, bankBust: bankTotal > TARGET && !bankNatural };
}

/**
 * Frequenze ed esperienza attesa su `hands` mani. `shouldHit` è un predicato
 * (totale → pesca?), non una fabbrica: chi chiama decide la strategia.
 */
export function simulate(rule, shouldHit, hands = 100_000, seed = 2026) {
  const random = seededRandom(seed);

  let wins = 0;
  let naturals = 0;
  let busts = 0;
  let bankBusts = 0;
  let standard = 0;
  let alto = 0;

  for (let index = 0; index < hands; index += 1) {
    const hand = playHandDetail(random, shouldHit, rule);
    if (hand.outcome === 'WIN') {
      wins += 1;
      standard += POINTS.standard.win;
      alto += POINTS.alto.win;
    }
    if (hand.outcome === 'NATURAL') {
      wins += 1;
      naturals += 1;
      standard += POINTS.standard.natural;
      alto += POINTS.alto.natural;
    }
    if (hand.outcome === 'LOSE') {
      standard -= POINTS.standard.loss;
      alto -= POINTS.alto.loss;
    }
    if (hand.playerTotal > TARGET) busts += 1;
    if (hand.bankBust) bankBusts += 1;
  }

  return {
    hands,
    winRate: wins / hands,
    naturalRate: naturals / hands,
    bustRate: busts / hands,
    bankBustRate: bankBusts / hands,
    evStandard: standard / hands,
    evAlto: alto / hands,
  };
}

/** Strategie fisse, per mostrare anche cosa fa chi non ottimizza. */
export const FIXED = {
  'sta sempre': () => false,
  'sta a 3': (total) => total < 3,
  'sta a 5,5': (total) => total < 5.5,
};

/** La tabella completa: per ogni regola la strategia migliore e i numeri. */
export function table(hands = 100_000, seed = 2026) {
  const rows = [];
  for (const [name, rule] of Object.entries(RULES)) {
    const policy = optimalPolicy(rule);
    const best = simulate(rule, policy, hands, seed);
    const always = simulate(rule, FIXED['sta sempre'], hands, seed);
    const three = simulate(rule, FIXED['sta a 3'], hands, seed);
    const conservative = simulate(rule, FIXED['sta a 5,5'], hands, seed);
    rows.push({ name, rule, best, always, three, conservative });
  }
  return rows;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const hands = Number(process.env.SIM_HANDS ?? 100_000);
  const rows = table(hands);

  const pct = (value) => `${(value * 100).toFixed(1)}%`;
  const pt = (value) => `${value >= 0 ? '+' : ''}${value.toFixed(1)}`;

  console.log(`SETTE E MEZZO — alternative del banco · ${hands.toLocaleString('it-IT')} mani per riga · seme 2026`);
  console.log('Ogni riga usa la strategia MIGLIORE per quella regola (ricalcolata), non una strategia comune.');
  console.log('');
  console.log('REGOLA                           VITTORIE  NATURALI  SBALLA  BANCO SBALLA   EV 250/500   EV 500/1000');
  for (const row of rows) {
    console.log(
      row.name.padEnd(33)
      + pct(row.best.winRate).padStart(9)
      + pct(row.best.naturalRate).padStart(10)
      + pct(row.best.bustRate).padStart(8)
      + pct(row.best.bankBustRate).padStart(14)
      + pt(row.best.evStandard).padStart(13)
      + pt(row.best.evAlto).padStart(14),
    );
  }

  console.log('');
  console.log('CONTROLLO — la stessa regola con strategie fisse (quanto conta la scelta):');
  console.log('REGOLA                           sta sempre   sta a 3   sta a 5,5     MIGLIORE');
  for (const row of rows) {
    console.log(
      row.name.padEnd(33)
      + pct(row.always.winRate).padStart(12)
      + pct(row.three.winRate).padStart(10)
      + pct(row.conservative.winRate).padStart(12)
      + pct(row.best.winRate).padStart(13),
    );
  }
}
