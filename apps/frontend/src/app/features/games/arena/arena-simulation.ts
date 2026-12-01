import { arenaMovement } from './arena-motion';

/**
 * Simulazione headless dell'Arena (N-47).
 *
 * Una squadra parte al 55% della distanza dal centro (80% nella prova di
 * recupero). Ogni sei secondi risponde con la precisione indicata. Il cerchio
 * resta a 100 per i primi 20 secondi e scende a 14 alla fine dei 130; chi esce
 * dal cerchio (tolleranza 2) è eliminato. Le due regole a confronto sono i
 * salti fissi di prima (±5/+6) e quelli proporzionali alla distanza.
 */
export const ARENA_SECONDS = 130;
export const SHRINK_GRACE_SECONDS = 20;
export const MIN_RADIUS = 14;
export const ANSWER_SECONDS = 6;
export const DEFAULT_GAMES = 10_000;
export const DEFAULT_SEED = 2026;
export const START_DISTANCE = 55;
export const EDGE_START_DISTANCE = 80;
export type ArenaRule = 'fixed' | 'proportional';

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

export function movementFor(distance: number, isCorrect: boolean, rule: ArenaRule): number {
  if (rule === 'fixed') return isCorrect ? -5 : 6;
  return arenaMovement(distance, isCorrect).delta;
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

  for (let game = 0; game < games; game += 1) {
    let distance = startDistance;
    let eliminatedAt: number | null = null;
    let centerAt: number | null = null;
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
