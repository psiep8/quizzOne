import { arenaMovement } from './arena-motion';

/**
 * Simulazione headless dell'Arena (N-47, aggiornata da NF-05).
 *
 * La distanza è 0 al centro e 100 al bordo. Ogni squadra risponde ogni 1,5 s
 * (86 turni in 130 s). Il cerchio resta a 100 per i primi 20 secondi e scende
 * a 14 alla fine; chi esce dal cerchio (tolleranza 2) è eliminato.
 *
 * Regole a confronto: `fixed` (±5/+6), `previous` (N-47: avanti
 * `5·(0,6+0,8d)`, indietro `6·(1,4−0,8d)`) e `proportional` (NF-05, la formula
 * di `arena-motion.ts`). La partita a 4 squadre parte alle distanze reali
 * dell'Arena (30, 46,7, 63,3, 80) e, senza arrivi al centro, si classifica per
 * distanza dal centro.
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
export type ArenaRule = 'fixed' | 'previous' | 'proportional';

export interface ArenaSimulationInput {
  accuracy: number;
  games?: number;
  seed?: number;
  rule?: ArenaRule;
  startDistance?: number;
}

export interface ArenaSimulationResult {
  accuracy: number;
  rule: ArenaRule;
  games: number;
  centerRate: number;
  survivalRate: number;
  averageSurvivalSeconds: number;
  averageCenterSeconds: number;
  medianTurnsToCenter: number | null;
}

export interface ArenaMatchInput {
  accuracy: number;
  games?: number;
  seed?: number;
  rule?: ArenaRule;
  teams?: number;
}

export interface ArenaMatchResult {
  accuracy: number;
  rule: ArenaRule;
  games: number;
  teams: number;
  /** Partite con almeno una squadra arrivata al centro. */
  centerRate: number;
  /** Turno del primo arrivo al centro, mediana sulle partite con arrivo. */
  medianTurnsToCenter: number | null;
  /** Squadre arrivate al centro sul totale delle squadre scese in campo. */
  teamCenterRate: number;
  survivalRate: number;
  noArrivalRate: number;
}

export interface ArenaDistanceEntry {
  playerName: string;
  distance: number;
}

export interface ArenaDistanceStanding extends ArenaDistanceEntry {
  position: number;
}

export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Raggio del cerchio dopo `seconds` secondi dall'inizio del round. */
export function radiusAt(seconds: number): number {
  if (seconds <= SHRINK_GRACE_SECONDS) return 100;
  const progress = Math.min(
    1,
    (seconds - SHRINK_GRACE_SECONDS) / (ARENA_SECONDS - SHRINK_GRACE_SECONDS),
  );
  return 100 - (100 - MIN_RADIUS) * progress;
}

/** Distanze iniziali delle squadre, come `ArenaMode.initializeTeams`. */
export function teamStartDistances(teams: number = DEFAULT_TEAMS): number[] {
  const count = Math.max(1, Math.floor(Number(teams) || DEFAULT_TEAMS));
  return Array.from({ length: count }, (_, index) => {
    const rankRatio = count > 1 ? index / (count - 1) : 0.5;
    return TEAM_START_MIN + rankRatio * TEAM_START_SPAN;
  });
}

export function movementFor(distance: number, isCorrect: boolean, rule: ArenaRule): number {
  if (rule === 'fixed') return isCorrect ? -5 : 6;
  if (rule === 'previous') {
    const d = Math.max(0, Math.min(100, Number(distance) || 0)) / 100;
    const step = isCorrect ? 5 * (0.6 + 0.8 * d) : 6 * (1.4 - 0.8 * d);
    return isCorrect ? -step : step;
  }
  return arenaMovement(distance, isCorrect).delta;
}

function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

export function simulateArena(input: ArenaSimulationInput): ArenaSimulationResult {
  const accuracy = Math.max(0, Math.min(1, Number(input.accuracy) || 0));
  const games = Math.max(1, Math.floor(Number(input.games) || DEFAULT_GAMES));
  const seed = Math.floor(Number(input.seed) || DEFAULT_SEED);
  const rule: ArenaRule = input.rule ?? 'proportional';
  const startDistance = Math.max(0, Math.min(100, Number(input.startDistance ?? START_DISTANCE)));
  const random = seededRandom(seed);
  let center = 0;
  let survived = 0;
  let totalSurvival = 0;
  let totalCenter = 0;
  const centerTurns: number[] = [];

  for (let game = 0; game < games; game += 1) {
    let distance = startDistance;
    let eliminatedAt: number | null = null;
    let centerTurn: number | null = null;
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

/** Partita a più squadre (4 di default): tutte rispondono a ogni turno. */
export function simulateArenaMatch(input: ArenaMatchInput): ArenaMatchResult {
  const accuracy = Math.max(0, Math.min(1, Number(input.accuracy) || 0));
  const games = Math.max(1, Math.floor(Number(input.games) || DEFAULT_GAMES));
  const seed = Math.floor(Number(input.seed) || DEFAULT_SEED);
  const rule: ArenaRule = input.rule ?? 'proportional';
  const teams = Math.max(1, Math.floor(Number(input.teams) || DEFAULT_TEAMS));
  const starts = teamStartDistances(teams);
  const random = seededRandom(seed);
  let gamesWithCenter = 0;
  let teamCenters = 0;
  let survivedTeams = 0;
  const firstCenterTurns: number[] = [];

  for (let game = 0; game < games; game += 1) {
    const distances = [...starts];
    const alive = starts.map(() => true);
    const reached = starts.map(() => false);
    let firstTurn: number | null = null;
    for (let turn = 1; turn <= TURNS_PER_ROUND; turn += 1) {
      const limit = radiusAt(turn * ANSWER_SECONDS) + 2;
      for (let index = 0; index < teams; index += 1) {
        if (!alive[index]) continue;
        const correct = random() < accuracy;
        distances[index] = Math.max(
          0,
          Math.min(100, distances[index] + movementFor(distances[index], correct, rule)),
        );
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

/**
 * Piazzamento senza arrivi: il più vicino al centro è primo. Stessa distanza
 * esatta = stesso posto (pari merito dovuto); distanze diverse non pareggiano.
 */
export function rankArenaByDistance(
  teams: ReadonlyArray<ArenaDistanceEntry>,
): ArenaDistanceStanding[] {
  const sorted = teams
    .map((team, order) => ({ ...team, order }))
    .sort((a, b) => a.distance - b.distance || a.order - b.order);
  let previousDistance: number | null = null;
  let previousPosition = 0;
  return sorted.map((team, index) => {
    const position = previousDistance !== null && team.distance === previousDistance
      ? previousPosition
      : index + 1;
    previousDistance = team.distance;
    previousPosition = position;
    return { playerName: team.playerName, distance: team.distance, position };
  });
}
