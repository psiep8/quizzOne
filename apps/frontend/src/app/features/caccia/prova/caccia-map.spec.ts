import { unpackWalk } from './caccia-map';

describe('Caccia — maschera calpestabile', () => {
  it('legge i bit row-major con il MSB a sinistra', () => {
    // 3×2: 101 / 110 → 0b10100000, 0b11000000
    const mask = unpackWalk(new Uint8Array([0b10100000, 0b11000000]), 3, 2);
    expect([...mask]).toEqual([1, 0, 1, 1, 1, 0]);
  });

  it('rifiuta un walk.bin che non combacia con la griglia', () => {
    expect(() => unpackWalk(new Uint8Array([1]), 10, 2)).toThrow(/walk\.bin/);
  });
});
