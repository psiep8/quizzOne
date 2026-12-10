import { describe, expect, it } from 'vitest';

import {
  CURVA_PULITA,
  STORPIATURA,
  curvaStorpiatura,
  storpiaturaDaUrl,
} from './musica-storpiatura';

describe('Musica — curva di storpiatura', () => {
  it('rispetta la tabella del §2 a 0, 4, 8, 14, 20 e 28 secondi', () => {
    expect(curvaStorpiatura(0)).toEqual({
      fc: 450,
      q: 1.6,
      shelfDb: 9,
      wet: 0.65,
      wobble: 1,
      drive: 4,
    });
    expect(curvaStorpiatura(4)).toEqual({
      fc: 450,
      q: 1.6,
      shelfDb: 8.5,
      wet: 0.625,
      wobble: 1,
      drive: 3.5,
    });
    expect(curvaStorpiatura(8)).toMatchObject({
      fc: 450,
      q: 1.6,
      shelfDb: 8,
      wet: 0.6,
      wobble: 1,
      drive: 3,
    });
    const a14 = curvaStorpiatura(14);
    expect(a14.fc).toBeCloseTo(1254.99, 1);
    expect(a14.q).toBeCloseTo(1.25);
    expect(a14.shelfDb).toBeCloseTo(5.5);
    expect(a14.wet).toBeCloseTo(0.39);
    expect(a14.wobble).toBeCloseTo(0.5);
    expect(a14.drive).toBeCloseTo(2);
    expect(curvaStorpiatura(20)).toEqual({
      fc: 3500,
      q: 0.9,
      shelfDb: 3,
      wet: 0.18,
      wobble: 0,
      drive: 1,
    });
    expect(curvaStorpiatura(28)).toEqual({
      fc: 18000,
      q: 0.7,
      shelfDb: 0,
      wet: 0,
      wobble: 0,
      drive: 0,
    });
  });

  it('resta pulita dopo i 28 secondi e fuori dai limiti', () => {
    expect(curvaStorpiatura(30)).toEqual(CURVA_PULITA);
    expect(curvaStorpiatura(99)).toEqual(CURVA_PULITA);
    expect(curvaStorpiatura(-3)).toEqual(curvaStorpiatura(0));
    expect(curvaStorpiatura(Number.NaN)).toEqual(curvaStorpiatura(0));
  });

  it('apre il filtro e chiude gli effetti in modo monotono', () => {
    expect(curvaStorpiatura(26).drive).toBe(0);
    const tempi = [0, 4, 8, 14, 20, 26, 28];
    const curve = tempi.map((tempo) => curvaStorpiatura(tempo));
    for (let i = 1; i < curve.length; i += 1) {
      expect(curve[i].fc).toBeGreaterThanOrEqual(curve[i - 1].fc);
      expect(curve[i].q).toBeLessThanOrEqual(curve[i - 1].q);
      expect(curve[i].shelfDb).toBeLessThanOrEqual(curve[i - 1].shelfDb);
      expect(curve[i].wet).toBeLessThanOrEqual(curve[i - 1].wet);
      expect(curve[i].wobble).toBeLessThanOrEqual(curve[i - 1].wobble);
      expect(curve[i].drive).toBeLessThanOrEqual(curve[i - 1].drive);
    }
  });

  it('spegne la storpiatura con ?storpiatura=0 e la tiene attiva senza flag', () => {
    expect(storpiaturaDaUrl('?storpiatura=0')).toBe(false);
    expect(storpiaturaDaUrl('?foo=1&storpiatura=0')).toBe(false);
    expect(storpiaturaDaUrl('?storpiatura=1')).toBe(true);
    expect(storpiaturaDaUrl('')).toBe(true);
    expect(STORPIATURA.FC_START).toBeGreaterThanOrEqual(450);
    expect(STORPIATURA.FC_START).toBeLessThanOrEqual(700);
  });
});
