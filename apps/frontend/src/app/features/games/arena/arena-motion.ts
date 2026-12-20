/**
 * Movimento delle squadre nell'Arena (NF-05).
 *
 * La distanza è 0 al centro e 100 al bordo; d = distanza / 100.
 * Verso il centro (risposta giusta): `F × (0,25 + 1,15·d^0,7)`.
 * Verso il bordo (errore): `B × (1,5 − 0,7·d)`.
 * Gli estremi restano quelli della proposta: al centro avanti 1,25 e indietro
 * 9; al bordo avanti 7 e indietro 4,8. La curva `d^0,7` è stata tarata con
 * `scripts/sim/arena.mjs`: con `d^1,3` il centro risultava quasi irraggiungibile
 * (4,8% di partite a 4 squadre con almeno un arrivo). `after` resta sempre
 * nell'intervallo 0–100 (tetto al bordo); `delta` è il salto della formula.
 */
export const ARENA_FORWARD_STEP = 5;
export const ARENA_BACKWARD_STEP = 6;
export const ARENA_FORWARD_CENTER = 0.25;
export const ARENA_FORWARD_EDGE = 1.4;
export const ARENA_FORWARD_CURVE = 0.7;
export const ARENA_BACKWARD_CENTER = 1.5;
export const ARENA_BACKWARD_EDGE = 0.8;

export interface ArenaMovement {
  before: number;
  delta: number;
  after: number;
}

export function arenaMovement(distance: number, isCorrect: boolean): ArenaMovement {
  const before = Math.max(0, Math.min(100, Number(distance) || 0));
  const d = before / 100;
  const step = isCorrect
    ? ARENA_FORWARD_STEP
      * (ARENA_FORWARD_CENTER + (ARENA_FORWARD_EDGE - ARENA_FORWARD_CENTER) * Math.pow(d, ARENA_FORWARD_CURVE))
    : ARENA_BACKWARD_STEP
      * (ARENA_BACKWARD_CENTER + (ARENA_BACKWARD_EDGE - ARENA_BACKWARD_CENTER) * d);
  const delta = isCorrect ? -step : step;
  return { before, delta, after: Math.max(0, Math.min(100, before + delta)) };
}
