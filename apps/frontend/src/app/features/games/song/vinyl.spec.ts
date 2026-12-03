import { describe, expect, it } from 'vitest';

import {
  DISC_DEGREES_PER_SECOND,
  DISC_STOP_SECONDS,
  SECONDS_PER_TURN,
  TONEARM_END_DEG,
  TONEARM_REST_DEG,
  TONEARM_START_DEG,
  discAngleAfter,
  discStopAngle,
  tonearmAngle,
} from './vinyl';

describe('Giradischi della Musica (T-2)', () => {
  it('gira a 33 giri: un giro in 1,82 s', () => {
    expect(SECONDS_PER_TURN).toBeCloseTo(1.818, 3);
    expect(discAngleAfter(0, DISC_DEGREES_PER_SECOND * SECONDS_PER_TURN)).toBeCloseTo(0, 5);
    expect(discAngleAfter(0, DISC_DEGREES_PER_SECOND)).toBeCloseTo(198, 1);
  });

  it('l’angolo resta dentro 0–360 anche dopo molti giri', () => {
    const angle = discAngleAfter(359, 720);
    expect(angle).toBeGreaterThanOrEqual(0);
    expect(angle).toBeLessThan(360);
    expect(angle).toBeCloseTo(359, 5);
  });

  it('si ferma rallentando in 0,6 s, senza tornare indietro', () => {
    const start = 100;
    const quarter = discStopAngle(start, DISC_STOP_SECONDS / 4, DISC_DEGREES_PER_SECOND);
    const half = discStopAngle(start, DISC_STOP_SECONDS / 2, DISC_DEGREES_PER_SECOND);
    const end = discStopAngle(start, DISC_STOP_SECONDS, DISC_DEGREES_PER_SECOND);
    expect(quarter).toBeGreaterThan(start);
    expect(half).toBeGreaterThan(quarter);
    expect(end).toBeGreaterThan(half);
    // Metà del giro percorso rispetto a un disco che non rallenta.
    const linear = DISC_DEGREES_PER_SECOND * DISC_STOP_SECONDS;
    expect(end - start).toBeCloseTo(linear / 2, 5);
    // Oltre il tempo di fermo non si muove più.
    expect(discStopAngle(start, DISC_STOP_SECONDS + 1, DISC_DEGREES_PER_SECOND)).toBeCloseTo(end, 5);
  });

  it('il braccio parte dal bordo, va verso il centro e a riposo torna fuori', () => {
    expect(tonearmAngle(0, true)).toBe(TONEARM_START_DEG);
    expect(tonearmAngle(0.5, true)).toBeCloseTo((TONEARM_START_DEG + TONEARM_END_DEG) / 2, 5);
    expect(tonearmAngle(1, true)).toBe(TONEARM_END_DEG);
    expect(tonearmAngle(0.5, false)).toBe(TONEARM_REST_DEG);
    // Oltre gli estremi resta fermo: nessuna rotazione a vuoto.
    expect(tonearmAngle(-3, true)).toBe(TONEARM_START_DEG);
    expect(tonearmAngle(9, true)).toBe(TONEARM_END_DEG);
  });
});
