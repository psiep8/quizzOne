/**
 * Simulazione dell'Azzardo (N-38).
 *
 * Dodici fiches da cinquanta punti vanno puntate tutte; quelle lasciate sul
 * banco si perdono. La risposta giusta paga `fiches × 50 × quota`, moltiplicato
 * per la copertura: 1 risposta ×1,0, 2 ×0,9, 3 ×0,7, 4 ×2/3. Le fiches
 * sbagliate perdono `fiches × 50 × perdita della manche` (100%, 80%, 60%, 40%),
 * senza moltiplicatore. Se la giusta non è la puntata più alta, la vincita
 * scende di 100 per ogni fiche di scarto dalla seconda. Vincita e perdita sono
 * tagliate a 500 punti per manche; con una fiche sulla giusta la perdita si
 * ferma a 450, con due o più a 400, mentre la giusta vuota resta a 500.
 *
 * Le strategie sono: tutto su una risposta, due risposte 6+6, tre risposte
 * 4+4+4 e quattro risposte 3+3+3+3. La risposta giusta è equiprobabile fra le
 * quattro opzioni.
 *
 * Uso:
 *   node scripts/sim/azzardo.mjs
 *   node scripts/sim/azzardo.mjs --bets 100000 --seed 7
 */

import { pathToFileURL } from 'node:url';

export const AZZARDO_CHIPS = 12;
export const AZZARDO_CHIP_VALUE = 50;
export const AZZARDO_COVERAGE_MULTIPLIERS = [1, 0.9, 0.7, 2 / 3];
export const AZZARDO_PRIMARY_MISS_PENALTY = 100;
export const AZZARDO_MAX_WIN = 500;
export const AZZARDO_MAX_LOSS = 500;
export const AZZARDO_MAX_LOSS_WITH_CORRECT = AZZARDO_MAX_LOSS - AZZARDO_CHIP_VALUE;
export const AZZARDO_MAX_LOSS_WITH_MULTIPLE_CORRECT = AZZARDO_MAX_LOSS - 2 * AZZARDO_CHIP_VALUE;
export const DEFAULT_BETS = 10_000;
export const DEFAULT_SEED = 2026;
export const DEFAULT_ODDS = 3;
export const DEFAULT_LOSS = 1;

export const STRATEGIES = [
  { id: 'all-in', label: 'tutto su una (12)', chips: [12, 0, 0, 0] },
  { id: 'two', label: 'due risposte 6+6', chips: [6, 6, 0, 0] },
  { id: 'three', label: 'tre risposte 4+4+4', chips: [4, 4, 4, 0] },
  { id: 'four', label: 'quattro risposte 3+3+3+3', chips: [3, 3, 3, 3] },
];

/** PRNG mulberry32: stesso seme, stessa tabella. */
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

export function coveredAnswers(chips) {
  return chips.filter((value) => value > 0).length;
}

export function coverageMultiplierFor(covered) {
  const count = Math.max(1, Math.min(4, Math.floor(covered) || 0));
  return AZZARDO_COVERAGE_MULTIPLIERS[count - 1];
}

export function maxLossFor(correctChips) {
  if (correctChips <= 0) return AZZARDO_MAX_LOSS;
  if (correctChips === 1) return AZZARDO_MAX_LOSS_WITH_CORRECT;
  return AZZARDO_MAX_LOSS_WITH_MULTIPLE_CORRECT;
}

/** Una puntata: risposta giusta uniforme e conversione in punti. */
export function playBet(strategy, random, options = {}) {
  const odds = options.odds ?? DEFAULT_ODDS;
  const lossMultiplier = options.lossMultiplier ?? DEFAULT_LOSS;
  const answerIndex = Math.floor(random() * 4);
  const chips = strategy.chips;
  const correctChips = chips[answerIndex] ?? 0;
  // Anche le fiches lasciate sul banco sono perse: la simulazione conta tutte
  // le fiches della manche, non solo quelle collocate sul tavolo.
  const wrongChips = Math.max(0, AZZARDO_CHIPS - correctChips);
  const covered = coveredAnswers(chips);
  const multiplier = coverageMultiplierFor(covered);
  const secondChips = chips.reduce(
    (max, value, index) => index === answerIndex ? max : Math.max(max, value),
    0,
  );
  const primaryPenalty = Math.max(0, secondChips - correctChips) * AZZARDO_PRIMARY_MISS_PENALTY;
  const win = Math.max(0, Math.min(
    AZZARDO_MAX_WIN,
    Math.round(correctChips * AZZARDO_CHIP_VALUE * odds * multiplier),
  ) - primaryPenalty);
  const loss = Math.min(
    maxLossFor(correctChips),
    Math.round(wrongChips * AZZARDO_CHIP_VALUE * lossMultiplier),
  );

  return {
    answerIndex,
    covered,
    multiplier,
    primaryPenalty,
    win,
    loss,
    points: win - loss,
  };
}

/** Aggrega `bets` puntate della stessa strategia. */
export function simulate(strategy, bets = DEFAULT_BETS, seed = DEFAULT_SEED, options = {}) {
  const random = seededRandom(seed);
  const coverage = coveredAnswers(strategy.chips);
  let total = 0;
  let wins = 0;

  for (let index = 0; index < bets; index += 1) {
    const { points } = playBet(strategy, random, options);
    total += points;
    if (points > 0) wins += 1;
  }

  return {
    id: strategy.id,
    label: strategy.label,
    bets,
    seed,
    coverage,
    multiplier: coverageMultiplierFor(coverage),
    total,
    ev: total / bets,
    wins,
    winRate: wins / bets,
  };
}

export function simulateAll(bets = DEFAULT_BETS, seed = DEFAULT_SEED, options = {}) {
  return STRATEGIES.map((strategy) => simulate(strategy, bets, seed, options));
}

function formatNumber(value, digits = 1) {
  return value.toLocaleString('it-IT', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function printTable(results, options = {}) {
  const odds = options.odds ?? DEFAULT_ODDS;
  const lossMultiplier = options.lossMultiplier ?? DEFAULT_LOSS;
  const bets = results[0]?.bets ?? DEFAULT_BETS;
  console.log(`Azzardo — ${bets.toLocaleString('it-IT')} puntate per strategia`);
  console.log(`Livello 2: quota ×${odds}, perdita ${Math.round(lossMultiplier * 100)}%, `
    + `${AZZARDO_CHIPS} fiches da ${AZZARDO_CHIP_VALUE} punti, tetti ±${AZZARDO_MAX_WIN}`);
  console.log('');
  console.log('Strategia                 Copertura  Molt.   EV/manche   Vittorie');
  for (const result of results) {
    console.log(
      `${result.label.padEnd(25)} `
      + `${String(result.coverage).padStart(9)}  `
      + `${formatNumber(result.multiplier, 2).padStart(5)}  `
      + `${formatNumber(result.ev, 1).padStart(9)}  `
      + `${formatNumber(result.winRate * 100, 1).padStart(8)}%`,
    );
  }
  console.log('');
  console.log('EV/manche = punti medi per manche. Vittorie = puntate con saldo positivo.');
}

export function main(argv = process.argv.slice(2)) {
  const betsArg = argv.indexOf('--bets');
  const seedArg = argv.indexOf('--seed');
  const bets = betsArg >= 0 ? Number(argv[betsArg + 1]) : DEFAULT_BETS;
  const seed = seedArg >= 0 ? Number(argv[seedArg + 1]) : DEFAULT_SEED;
  if (!Number.isFinite(bets) || bets <= 0 || !Number.isFinite(seed)) {
    console.error('Uso: node scripts/sim/azzardo.mjs [--bets 10000] [--seed 2026]');
    process.exitCode = 1;
    return;
  }
  printTable(simulateAll(Math.floor(bets), Math.floor(seed)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
