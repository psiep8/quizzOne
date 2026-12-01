import { arenaMovement, ARENA_BACKWARD_STEP, ARENA_FORWARD_STEP } from './arena-motion';

describe('Arena — salti proporzionali (N-47)', () => {
  it('al centro avanza di 3 e arretra di 8,4; al bordo avanza di 7 e arretra di 3,6', () => {
    expect(ARENA_FORWARD_STEP).toBe(5);
    expect(ARENA_BACKWARD_STEP).toBe(6);
    expect(arenaMovement(0, true).delta).toBeCloseTo(-3, 6);
    expect(arenaMovement(0, false).delta).toBeCloseTo(8.4, 6);
    expect(arenaMovement(100, true).delta).toBeCloseTo(-7, 6);
    expect(arenaMovement(100, false).delta).toBeCloseTo(3.6, 6);
    expect(arenaMovement(100, true).after).toBeCloseTo(93, 6);
  });

  it('più si è lontani, più lungo è l’avanti e più corto l’indietro', () => {
    const forward = [0, 25, 50, 75, 100].map((distance) => -arenaMovement(distance, true).delta);
    const backward = [0, 25, 50, 75, 100].map((distance) => arenaMovement(distance, false).delta);
    expect(forward).toEqual([...forward].sort((a, b) => a - b));
    expect(backward).toEqual([...backward].sort((a, b) => b - a));
    // Il vantaggio di chi è al bordo: avanti più lungo e indietro più corto.
    expect(forward.at(-1)).toBeGreaterThan(forward[0]);
    expect(backward.at(-1)).toBeLessThan(backward[0]);
  });

  it('non esce mai dall’intervallo 0–100', () => {
    expect(arenaMovement(1, true).after).toBe(0);
    expect(arenaMovement(99, false).after).toBe(100);
    expect(arenaMovement(Number.NaN, true).delta).toBeCloseTo(-3, 6);
  });
});
