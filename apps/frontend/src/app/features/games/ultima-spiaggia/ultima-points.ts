/**
 * Ultima spiaggia — premio e penalità sono lo stesso livello.
 *
 * Chi non sceglie il livello resta a 0; chi lo sceglie e sbaglia (o non
 * risponde) perde tutto il livello, non la metà. La funzione è pura così la
 * tabella dei massimi/minimi e il motore usano la stessa regola.
 */
export function ultimaPoints(correct: boolean, level: number | null | undefined): number {
  if (level === null || level === undefined) return 0;
  const value = Math.max(0, Math.round(Number(level) || 0));
  return correct ? value : -value;
}
