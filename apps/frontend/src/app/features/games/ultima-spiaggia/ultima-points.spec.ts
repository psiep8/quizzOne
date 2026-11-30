import { describe, expect, it } from 'vitest';

import { ultimaPoints } from './ultima-points';

describe('Ultima spiaggia — premio e penalità', () => {
  it('la risposta giusta paga il livello intero', () => {
    expect(ultimaPoints(true, 100)).toBe(100);
    expect(ultimaPoints(true, 500)).toBe(500);
  });

  it('la sbagliata toglie il livello intero, non la metà', () => {
    expect(ultimaPoints(false, 100)).toBe(-100);
    expect(ultimaPoints(false, 500)).toBe(-500);
  });

  it('senza livello scelto non c’è penalità', () => {
    expect(ultimaPoints(false, null)).toBe(0);
    expect(ultimaPoints(true, undefined)).toBe(0);
  });
});
