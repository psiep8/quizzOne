/**
 * Tabella della simulazione Arena (N-47), 10 000 partite per riga.
 *
 * Stessa regola di `arena-simulation.ts` (che ha i test): salti fissi ±5/+6
 * contro `5 × (0,6 + 0,8d)` e `6 × (1,4 − 0,8d)`. Il cerchio resta a 100 per
 * i primi 20 secondi e scende a 14 alla fine dei 130.
 *
 * Uso:
 *   node scripts/sim/arena.mjs
 *   node scripts/sim/arena.mjs --games 100000 --seed 7
 */

export const ARENA_SECONDS = 130;
export const SHRINK_GRACE_SECONDS = 20;
export const MIN_RADIUS = 14;
export const ANSWER_SECONDS = 6;
export const DEFAULT_GAMES = 10_000;
export const DEFAULT_SEED = 2026;
export const START_DISTANCE = 55;
export const EDGE_START_DISTANCE = 80;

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

export function radiusAt(seconds) {
  if (seconds <= SHRINK_GRACE_SECONDS) return 100;
  const progress = Math.min(1, (seconds - SHRINK_GRACE_SECONDS) / (ARENA_SECONDS - SHRINK_GRACE_SECONDS));
  return 100 - (100 - MIN_RADIUS) * progress;
}

export function movementFor(distance, isCorrect, rule) {
  const d = Math.max(0, Math.min(100, distance)) / 100;
  if (rule === 'fixed') return isCorrect ? -5 : 6;
  const step = isCorrect ? 5 * (0.6 + 0.8 * d) : 6 * (1.4 - 0.8 * d);
  return isCorrect ? -step : step;
}

export function simulate({ accuracy, games = DEFAULT_GAMES, seed = DEFAULT_SEED, rule = 'proportional', startDistance = START_DISTANCE }) {
  const random = seededRandom(seed);
  let center = 0;
  let survived = 0;
  let totalSurvival = 0;
  let totalCenter = 0;
  for (let game = 0; game < games; game += 1) {
    let distance = startDistance;
    let eliminatedAt = null;
    let centerAt = null;
    for (let second = 1; second <= ARENA_SECONDS; second += 1) {
      if (second % ANSWER_SECONDS === 0) {
        const correct = random() < accuracy;
        distance = Math.max(0, Math.min(100, distance + movementFor(distance, correct, rule)));
        if (centerAt === null && distance <= 0.01) centerAt = second;
      }
      if (distance > radiusAt(second) + 2) {
        eliminatedAt = second;
        break;
      }
    }
    if (centerAt !== null) {
      center += 1;
      totalCenter += centerAt;
    }
    if (eliminatedAt === null) {
      survived += 1;
      totalSurvival += ARENA_SECONDS;
    } else {
      totalSurvival += eliminatedAt;
    }
  }
  return {
    accuracy,
    rule,
    games,
    centerRate: center / games,
    survivalRate: survived / games,
    averageSurvivalSeconds: totalSurvival / games,
    averageCenterSeconds: center ? totalCenter / center : 0,
  };
}

const percent = (value) => `${(value * 100).toFixed(1)}%`;
const seconds = (value) => `${value.toFixed(1)} s`;

export function report(games = DEFAULT_GAMES, seed = DEFAULT_SEED) {
  console.log(`Arena N-47 · ${games} partite per riga · seme ${seed} · partenza ${START_DISTANCE}%`);
  console.log('Regola        Precisione  Al centro  Nel cerchio  Tempo medio  Tempo al centro');
  for (const rule of ['fixed', 'proportional']) {
    for (const accuracy of [0.5, 0.6, 0.7]) {
      const row = simulate({ accuracy, games, seed, rule });
      console.log(
        `${rule === 'fixed' ? 'fissa ±5/+6' : 'proporzionale'}`.padEnd(14),
        percent(accuracy).padStart(10),
        percent(row.centerRate).padStart(10),
        percent(row.survivalRate).padStart(12),
        seconds(row.averageSurvivalSeconds).padStart(12),
        seconds(row.averageCenterSeconds).padStart(16),
      );
    }
  }
  console.log(`\nRecupero dal bordo (partenza ${EDGE_START_DISTANCE}%, precisione 60%)`);
  for (const rule of ['fixed', 'proportional']) {
    const row = simulate({ accuracy: 0.6, games, seed, rule, startDistance: EDGE_START_DISTANCE });
    console.log(
      `${rule === 'fixed' ? 'fissa ±5/+6' : 'proporzionale'}`.padEnd(14),
      `centro ${percent(row.centerRate)}`.padStart(18),
      `cerchio ${percent(row.survivalRate)}`.padStart(20),
      `tempo ${seconds(row.averageSurvivalSeconds)}`.padStart(18),
    );
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('arena.mjs')) {
  const arg = (name, fallback) => {
    const index = process.argv.indexOf(`--${name}`);
    return index >= 0 ? Number(process.argv[index + 1]) : fallback;
  };
  report(arg('games', DEFAULT_GAMES), arg('seed', DEFAULT_SEED));
}
