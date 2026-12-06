/** Soglie del collegamento: le stesse sul telefono, in lobby e in regia. */
export const LATENCY_GOOD_MS = 150;
export const LATENCY_WARN_MS = 400;

export type LatencyTone = 'ok' | 'warn' | 'bad';

/**
 * La latenza diventa un semaforo, non un numero da interpretare.
 *
 * <p>`null` = non ancora misurata. Sotto 150 ms il telefono è pronto; sotto
 * 400 ms si gioca ma il segnale è così così; da 400 ms in su il consiglio è
 * cambiare rete.</p>
 */
export function latencyTone(latencyMs: number | null | undefined): LatencyTone | null {
  if (latencyMs === null || latencyMs === undefined || !Number.isFinite(Number(latencyMs))) return null;
  const value = Number(latencyMs);
  if (value < LATENCY_GOOD_MS) return 'ok';
  if (value < LATENCY_WARN_MS) return 'warn';
  return 'bad';
}
