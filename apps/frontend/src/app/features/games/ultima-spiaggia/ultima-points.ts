/**
 * Ultima spiaggia — premio e penalità sono lo stesso livello.
 *
 * Chi sbaglia (o non risponde) perde tutto il livello, non la metà. La
 * funzione è pura e non assegna il livello: con `null` restituisce 0, mentre
 * il motore assegna d'ufficio il più basso rimasto e poi applica la penalità.
 * Così la tabella dei massimi/minimi e il motore usano la stessa regola.
 */
export function ultimaPoints(correct: boolean, level: number | null | undefined): number {
  if (level === null || level === undefined) return 0;
  const value = Math.max(0, Math.round(Number(level) || 0));
  return correct ? value : -value;
}
