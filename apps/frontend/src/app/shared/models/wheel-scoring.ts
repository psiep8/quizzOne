/**
 * Ruota della fortuna — punteggio di una manche.
 *
 * N-26: due manche per round, due proverbi. Ogni manche vale ±500 scalati dal
 * tempo rimasto, quindi il round intero sta fra −1000 e +1000. La formula è
 * qui, pura, perché la usino insieme il modo di gioco, la TV e i test.
 */

export const WHEEL_MANCHE_POINTS = 500;

export function wheelManchePoints(isCorrect: boolean, elapsedMs: number, mancheMs: number): number {
  if (!Number.isFinite(mancheMs) || mancheMs <= 0) return 0;
  const elapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : mancheMs;
  const ratio = Math.max(0, Math.min(1, 1 - elapsed / mancheMs));
  const points = Math.round((isCorrect ? WHEEL_MANCHE_POINTS : -WHEEL_MANCHE_POINTS) * ratio);
  // `-0` non è uno zero: la TV lo stamparebbe come "-0" fra i punti.
  return points === 0 ? 0 : points;
}
