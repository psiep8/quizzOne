/**
 * Cadenza del rullo da slot (T-6).
 *
 * Il nastro non gira a velocità costante: parte veloce e rallenta fino allo
 * stop, come una slot vera. Qui c'è solo la matematica del ritmo, così la TV
 * suona **un tick per ogni cambio di nome** e il numero di tick si può provare
 * senza browser. Il suono (`slotSpin`) è un tick secco: la cadenza la dà questa
 * tabella, non il file.
 */

/** Primo passo: 22 tick al secondo, la raffica dell'avvio. */
export const SLOT_TICK_FAST_MS = 45;
/** Ultimo passo: poco più di tre tick al secondo, il nastro che si ferma. */
export const SLOT_TICK_SLOW_MS = 320;
/** Tetto di sicurezza: oltre non si suona più, per non saturare il canale. */
export const SLOT_TICK_MAX = 90;

export interface SlotTick {
  /** Quando parte, in millisecondi dall'inizio del rullo. */
  readonly atMs: number;
  /** Passo che porta al tick successivo: cresce, il nastro rallenta. */
  readonly stepMs: number;
}

/**
 * Distanza fra due tick: costante all'inizio e sempre più lunga, con
 * l'accelerazione del rallentamento (quadratica nel tempo, come un attrito).
 */
export function slotTickStep(progress: number): number {
  const p = Math.max(0, Math.min(1, progress));
  return SLOT_TICK_FAST_MS + (SLOT_TICK_SLOW_MS - SLOT_TICK_FAST_MS) * p * p;
}

/** Tutti i tick di un rullo di `durationMs`: istanti crescenti, dentro il rullo. */
export function slotTickSchedule(durationMs: number): SlotTick[] {
  const duration = Math.max(0, Number.isFinite(durationMs) ? durationMs : 0);
  const ticks: SlotTick[] = [];
  let at = 0;
  while (at < duration && ticks.length < SLOT_TICK_MAX) {
    const stepMs = slotTickStep(duration > 0 ? at / duration : 1);
    ticks.push({ atMs: Math.round(at), stepMs: Math.round(stepMs) });
    at += stepMs;
  }
  return ticks;
}
