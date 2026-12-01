import { WHEEL_MANCHE_POINTS, wheelManchePoints } from './wheel-scoring';

const MANCHE_MS = 35_000;

describe('wheelManchePoints', () => {
  it('rispondere al tempo zero vale il tetto della manche', () => {
    expect(wheelManchePoints(true, 0, MANCHE_MS)).toBe(WHEEL_MANCHE_POINTS);
    expect(wheelManchePoints(false, 0, MANCHE_MS)).toBe(-WHEEL_MANCHE_POINTS);
  });

  it('scala con il tempo rimasto, in entrambi i segni', () => {
    expect(wheelManchePoints(true, MANCHE_MS / 2, MANCHE_MS)).toBe(250);
    expect(wheelManchePoints(false, MANCHE_MS / 2, MANCHE_MS)).toBe(-250);
    expect(wheelManchePoints(true, MANCHE_MS, MANCHE_MS)).toBe(0);
    expect(wheelManchePoints(false, MANCHE_MS, MANCHE_MS)).toBe(0);
  });

  it('non esce mai dai limiti della manche', () => {
    expect(wheelManchePoints(true, -5000, MANCHE_MS)).toBe(WHEEL_MANCHE_POINTS);
    expect(wheelManchePoints(true, 10 * MANCHE_MS, MANCHE_MS)).toBe(0);
    expect(wheelManchePoints(true, 0, 0)).toBe(0);
  });

  it('due manche piene valgono +1000 o −1000: il round resta in quell\'intervallo', () => {
    const round = [0, 0].reduce(
      (sum, elapsed) => sum + wheelManchePoints(true, elapsed, MANCHE_MS),
      0,
    );
    const worst = [0, 0].reduce(
      (sum, elapsed) => sum + wheelManchePoints(false, elapsed, MANCHE_MS),
      0,
    );
    expect(round).toBe(1000);
    expect(worst).toBe(-1000);
  });
});
