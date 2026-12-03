import { describe, expect, it } from 'vitest';

import {
  SLOT_TICK_FAST_MS,
  SLOT_TICK_MAX,
  SLOT_TICK_SLOW_MS,
  slotTickSchedule,
  slotTickStep,
} from './slot-roll';

describe('Cadenza del rullo da slot', () => {
  it('parte veloce e rallenta fino allo stop', () => {
    expect(slotTickStep(0)).toBe(SLOT_TICK_FAST_MS);
    expect(slotTickStep(1)).toBe(SLOT_TICK_SLOW_MS);
    expect(slotTickStep(0.5)).toBeGreaterThan(SLOT_TICK_FAST_MS);
    expect(slotTickStep(0.5)).toBeLessThan(SLOT_TICK_SLOW_MS);
  });

  it('un rullo da 5 s suona un tick ogni cambio di nome, sempre più radi', () => {
    const ticks = slotTickSchedule(5000);
    // Il numero è quello che si sente: abbastanza per il nastro, non una raffica.
    expect(ticks.length).toBeGreaterThanOrEqual(35);
    expect(ticks.length).toBeLessThanOrEqual(60);
    // Gli istanti crescono e restano dentro il rullo.
    for (let index = 1; index < ticks.length; index += 1) {
      expect(ticks[index].atMs).toBeGreaterThan(ticks[index - 1].atMs);
    }
    expect(ticks[ticks.length - 1].atMs).toBeLessThan(5000);
    // Il passo non torna mai indietro.
    for (let index = 1; index < ticks.length; index += 1) {
      expect(ticks[index].stepMs).toBeGreaterThanOrEqual(ticks[index - 1].stepMs);
    }
  });

  it('rulli più corti suonano meno tick', () => {
    expect(slotTickSchedule(2000).length).toBeLessThan(slotTickSchedule(5000).length);
    expect(slotTickSchedule(0)).toEqual([]);
  });

  it('il tetto ferma la raffica su un rullo lunghissimo', () => {
    const ticks = slotTickSchedule(60_000);
    expect(ticks.length).toBeLessThanOrEqual(SLOT_TICK_MAX);
  });
});
