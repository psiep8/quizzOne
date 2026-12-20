/**
 * Tabella della simulazione Arena (NF-05), 10 000 partite per riga.
 *
 * Stessa regola di `arena-simulation.ts` (che ha i test): ogni squadra risponde
 * ogni 1,5 s (86 turni in 130 s), il cerchio resta a 100 per i primi 20 secondi
 * e scende a 14 alla fine. Regole a confronto: `fixed` (±5/+6), `previous`
 * (N-47: avanti `5·(0,6+0,8d)`, indietro `6·(1,4−0,8d)`) e `proportional`
 * (NF-05: avanti `5·(0,25+1,15·d^0,7)`, indietro `6·(1,5−0,7·d)`).
 * La partita a 4 squadre parte alle distanze reali (30, 46,7, 63,3, 80).
 *
 * Uso:
 *   node scripts/sim/arena.mjs
 *   node scripts/sim/arena.mjs --games 100000 --seed 7
 */

export const ARENA_SECONDS = 130;
export const SHRINK_GRACE_SECONDS = 20;
export const MIN_RADIUS = 14;
export const ANSWER_SECONDS = 1.5;
export const TURNS_PER_ROUND = Math.floor(ARENA_SECONDS / ANSWER_SECONDS);
export const DEFAULT_GAMES = 10_000;
export const DEFAULT_SEED = 2026;
export const START_DISTANCE = 55;
export const EDGE_START_DISTANCE = 80;
export const DEFAULT_TEAMS = 4;
export const TEAM_START_MIN = 30;
export const TEAM_START_SPAN = 50;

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

export function teamStartDistances(teams = DEFAULT_TEAMS) {
  const count = Math.max(1, Math.floor(Number(teams) || DEFAULT_TEAMS));
  return Array.from({ length: count }, (_, index) => {
    const rankRatio = count > 1 ? index / (count - 1) : 0.5;
    return TEAM_START_MIN + rankRatio * TEAM_START_SPAN;
  });
}

export function movementFor(distance, isCorrect, rule) {
  const d = Math.max(0, Math.min(100, Number(distance) || 0)) / 100;
  if (rule === 'fixed') return isCorrect ? -5 : 6;
  const step = rule === 'previous'
    ? (isCorrect ? 5 * (0.6 + 0.8 * d) : 6 * (1.4 - 0.8 * d))
    : (isCorrect ? 5 * (0.25 + 1.15 * Math.pow(d, 0.7)) : 6 * (1.5 - 0.7 * d));
  return isCorrect ? -step : step;
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

export function simulate({ accuracy, games = DEFAULT_GAMES, seed = DEFAULT_SEED, rule = 'proportional', startDistance = START_DISTANCE }) {
  const random = seededRandom(seed);
  let center = 0;
  let survived = 0;
  let totalSurvival = 0;
  let totalCenter = 0;
  const centerTurns = [];
  for (let game = 0; game < games; game += 1) {
    let distance = startDistance;
    let eliminatedAt = null;
    let centerTurn = null;
    for (let turn = 1; turn <= TURNS_PER_ROUND; turn += 1) {
      const correct = random() < accuracy;
      distance = Math.max(0, Math.min(100, distance + movementFor(distance, correct, rule)));
      if (centerTurn === null && distance <= 0.01) centerTurn = turn;
      const seconds = turn * ANSWER_SECONDS;
      if (distance > radiusAt(seconds) + 2) {
        eliminatedAt = seconds;
        break;
      }
    }
    if (centerTurn !== null) {
      center += 1;
      centerTurns.push(centerTurn);
      totalCenter += centerTurn * ANSWER_SECONDS;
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
    medianTurnsToCenter: median(centerTurns),
  };
}

export function simulateMatch({ accuracy, games = DEFAULT_GAMES, seed = DEFAULT_SEED, rule = 'proportional', teams = DEFAULT_TEAMS }) {
  const starts = teamStartDistances(teams);
  const random = seededRandom(seed);
  let gamesWithCenter = 0;
  let teamCenters = 0;
  let survivedTeams = 0;
  const firstCenterTurns = [];
  for (let game = 0; game < games; game += 1) {
    const distances = [...starts];
    const alive = starts.map(() => true);
    const reached = starts.map(() => false);
    let firstTurn = null;
    for (let turn = 1; turn <= TURNS_PER_ROUND; turn += 1) {
      const limit = radiusAt(turn * ANSWER_SECONDS) + 2;
      for (let index = 0; index < teams; index += 1) {
        if (!alive[index]) continue;
        const correct = random() < accuracy;
        distances[index] = Math.max(0, Math.min(100, distances[index] + movementFor(distances[index], correct, rule)));
        if (!reached[index] && distances[index] <= 0.01) {
          reached[index] = true;
          teamCenters += 1;
          if (firstTurn === null) firstTurn = turn;
        }
        if (distances[index] > limit) alive[index] = false;
      }
    }
    if (firstTurn !== null) {
      gamesWithCenter += 1;
      firstCenterTurns.push(firstTurn);
    }
    survivedTeams += alive.filter(Boolean).length;
  }
  return {
    accuracy,
    rule,
    games,
    teams,
    centerRate: gamesWithCenter / games,
    medianTurnsToCenter: median(firstCenterTurns),
    teamCenterRate: teamCenters / (games * teams),
    survivalRate: survivedTeams / (games * teams),
    noArrivalRate: 1 - gamesWithCenter / games,
  };
}

const percent = (value) => `${(value * 100).toFixed(1)}%`;
const seconds = (value) => `${value.toFixed(1)} s`;
const label = (rule) => ({ fixed: 'fissa ±5/+6', previous: 'N-47', proportional: 'NF-05' })[rule];

export function report(games = DEFAULT_GAMES, seed = DEFAULT_SEED) {
  console.log(`Arena NF-05 · ${games} partite per riga · seme ${seed} · 1,5 s per turno (${TURNS_PER_ROUND} turni)`);
  console.log('Regola        Precisione  Al centro  Nel cerchio  Tempo medio  Turno mediano centro');
  for (const rule of ['fixed', 'previous', 'proportional']) {
    for (const accuracy of [0.5, 0.6, 0.7]) {
      const row = simulate({ accuracy, games, seed, rule });
      console.log(
        label(rule).padEnd(14),
        percent(accuracy).padStart(10),
        percent(row.centerRate).padStart(10),
        percent(row.survivalRate).padStart(12),
        seconds(row.averageSurvivalSeconds).padStart(12),
        String(row.medianTurnsToCenter ?? '—').padStart(21),
      );
    }
  }
  console.log(`\nPartita a 4 squadre (partenza ${teamStartDistances().map((d) => d.toFixed(1)).join('/')}%, precisione 70%)`);
  console.log('Regola        Almeno un arrivo  Turno mediano  Squadre al centro  Nel cerchio  Senza arrivi');
  for (const rule of ['previous', 'proportional']) {
    const row = simulateMatch({ accuracy: 0.7, games, seed, rule });
    console.log(
      label(rule).padEnd(14),
      percent(row.centerRate).padStart(17),
      String(row.medianTurnsToCenter ?? '—').padStart(14),
      percent(row.teamCenterRate).padStart(18),
      percent(row.survivalRate).padStart(12),
      percent(row.noArrivalRate).padStart(13),
    );
  }
  console.log(`\nRecupero dal bordo (partenza ${EDGE_START_DISTANCE}%, precisione 60%)`);
  for (const rule of ['previous', 'proportional']) {
    const row = simulate({ accuracy: 0.6, games, seed, rule, startDistance: EDGE_START_DISTANCE });
    console.log(
      label(rule).padEnd(14),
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
