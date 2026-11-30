import { coinCountFor, pickCoins } from './caccia-coins';

const GRID = [
  'BBBBBBBBBBBB',
  'BRRRRRRRRRRB',
  'BRGGGGGGGGRB',
  'BRGGGGGGGGRB',
  'BRGGGGGGGGRB',
  'BRGGGGGGGGRB',
  'BRRRRRRRRRRB',
  'BBBBBBBBBBBB',
];

function tileAt(grid: readonly string[], x: number, y: number): string {
  return grid[y]?.[x] ?? '.';
}

describe('monete della caccia', () => {
  it('sono tre quarti dei partecipanti, almeno una', () => {
    expect(coinCountFor(4)).toBe(3);
    expect(coinCountFor(5)).toBe(4);
    expect(coinCountFor(8)).toBe(6);
    expect(coinCountFor(1)).toBe(1);
    expect(coinCountFor(0)).toBe(0);
  });

  it('stanno solo su celle calpestabili, mai su un tetto', () => {
    const coins = pickCoins(GRID, 100, () => 0.5);
    expect(coins.length).toBeGreaterThan(0);
    for (const [x, y] of coins) {
      for (const [dx, dy] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ]) {
        expect(['R', 'G'], `moneta su ${tileAt(GRID, x * 2 + dx, y * 2 + dy)}`).toContain(
          tileAt(GRID, x * 2 + dx, y * 2 + dy),
        );
      }
    }
  });

  it('non mette due monete nella stessa cella e non ne inventa', () => {
    const coins = pickCoins(GRID, 4, () => 0.25);
    expect(coins).toHaveLength(4);
    expect(new Set(coins.map(([x, y]) => `${x},${y}`)).size).toBe(4);
    expect(pickCoins(GRID, 100, () => 0.5).length).toBeLessThanOrEqual(100);
  });
});
