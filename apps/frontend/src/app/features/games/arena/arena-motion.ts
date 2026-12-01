/**
 * Movimento delle squadre nell'Arena.
 *
 * La distanza è 0 al centro e 100 al bordo. Il salto dipende da dove sei:
 * verso il centro `F × (0,6 + 0,8d)`, verso il bordo `B × (1,4 − 0,8d)`.
 * Chi è al bordo avanza di più e arretra di meno; chi è al centro avanza di
 * poco e, sbagliando, viene spinto fuori con decisione. Con i valori attuali
 * (F = 5, B = 6) al centro l'avanti vale 3 e l'indietro 8,4; al bordo l'avanti
 * vale 7 e l'indietro 3,6.
 */
export const ARENA_FORWARD_STEP = 5;
export const ARENA_BACKWARD_STEP = 6;

export interface ArenaMovement {
  before: number;
  delta: number;
  after: number;
}

export function arenaMovement(distance: number, isCorrect: boolean): ArenaMovement {
  const before = Math.max(0, Math.min(100, Number(distance) || 0));
  const d = before / 100;
  const step = isCorrect
    ? ARENA_FORWARD_STEP * (0.6 + 0.8 * d)
    : ARENA_BACKWARD_STEP * (1.4 - 0.8 * d);
  const delta = isCorrect ? -step : step;
  return { before, delta, after: Math.max(0, Math.min(100, before + delta)) };
}
