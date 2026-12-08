/**
 * Lettura del round Timeline per la serata simulata.
 *
 * La TV apre il round solo dopo il reveal del tipo: `/current-round` risponde
 * 404 per i primi secondi. Il client della simulazione deve aspettare il
 * payload vero, non leggere una volta e saltare il round.
 */

/** Dati utili di un round Timeline già aperto. */
export function timelineRoundData(current) {
  const payload = current?.payload || {};
  const items = Array.isArray(payload.items) ? payload.items.length : 0;
  return {
    roundId: String(payload.roundId || ''),
    count: Number(payload.count || items),
    type: current?.round?.type ?? current?.type ?? null,
  };
}

/**
 * Ripete la lettura finché il round non ha `roundId` e almeno due carte.
 * Restituisce l'ultima lettura anche quando il tempo finisce, senza lanciare.
 */
export async function waitForTimelineRound(
  read,
  { attempts = 50, intervalMs = 400, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) } = {},
) {
  let current = null;
  let data = timelineRoundData(null);
  for (let attempt = 0; attempt <= attempts; attempt += 1) {
    current = await read();
    data = timelineRoundData(current);
    if (current?.status === 200 && data.roundId && data.count >= 2) {
      return { current, ...data };
    }
    if (attempt < attempts) await sleep(intervalMs);
  }
  return { current, ...data };
}
