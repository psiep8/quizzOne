import { describe, expect, it } from 'vitest';

import {
  ONDE_BARRE,
  ONDE_BARRE_TELEFONO,
  ONDE_OPACITA_RIPOSO,
  ONDE_RAGGIO_ESTERNO,
  ONDE_RAGGIO_INTERNO,
  ONDE_SCALA_RIPOSO,
  ampiezzaBarra,
  angoloBarra,
  energiaOnde,
  ondeBarre,
  semeOnde,
} from './onde';

describe('Onde radiali del vinile (T-7)', () => {
  it('la corona in TV ha 64 barre, a telefono 32', () => {
    expect(ONDE_BARRE).toBe(64);
    expect(ONDE_BARRE_TELEFONO).toBe(32);
    expect(ondeBarre(ONDE_BARRE, 0, 1, true)).toHaveLength(64);
    expect(ondeBarre(ONDE_BARRE_TELEFONO, 0, 1, true)).toHaveLength(32);
  });

  it('le barre sono equispaziate e la prima sta in cima', () => {
    const angoli = ondeBarre(ONDE_BARRE, 0, 7, true).map((barra) => barra.angolo);
    expect(angoli[0]).toBe(0);
    expect(angoli[1]).toBeCloseTo(360 / 64, 6);
    for (let index = 2; index < angoli.length; index += 1) {
      expect(angoli[index] - angoli[index - 1]).toBeCloseTo(360 / 64, 6);
    }
    // Dopo un giro si torna all'inizio.
    expect(angoloBarra(64, 64)).toBe(0);
  });

  it('la corona sta fra il 52% e il 72% del lato, fuori dal disco', () => {
    expect(ONDE_RAGGIO_INTERNO).toBeCloseTo(0.52, 5);
    expect(ONDE_RAGGIO_ESTERNO).toBeCloseTo(0.72, 5);
    expect(ONDE_RAGGIO_ESTERNO).toBeGreaterThan(ONDE_RAGGIO_INTERNO);
  });

  it('l’ampiezza resta sempre dentro 0–1, in ascolto e in pausa', () => {
    for (const seme of [0, 1, 42, 4294967295]) {
      for (let passo = 0; passo < 40; passo += 1) {
        for (let index = 0; index < 64; index += 7) {
          const valore = ampiezzaBarra(index, 64, passo * 0.37, seme, true);
          expect(valore).toBeGreaterThanOrEqual(0);
          expect(valore).toBeLessThanOrEqual(1);
        }
      }
    }
    for (const barra of ondeBarre(64, 12.5, 3, true)) {
      expect(barra.scala).toBeGreaterThanOrEqual(ONDE_SCALA_RIPOSO);
      expect(barra.scala).toBeLessThanOrEqual(1);
      expect(barra.opacita).toBeGreaterThanOrEqual(0);
      expect(barra.opacita).toBeLessThanOrEqual(1);
    }
  });

  it('stesso seme → stessa onda, seme diverso → forma diversa', () => {
    const seme = semeOnde('Feist — 1234');
    expect(seme).toBe(semeOnde('Feist — 1234'));
    expect(seme).not.toBe(semeOnde('Daft Punk — One More Time'));

    const primo = ondeBarre(64, 4.2, seme, true);
    const secondo = ondeBarre(64, 4.2, semeOnde('Feist — 1234'), true);
    expect(secondo).toEqual(primo);

    const altro = ondeBarre(64, 4.2, semeOnde('Daft Punk — One More Time'), true);
    expect(altro).not.toEqual(primo);
  });

  it('in pausa le barre stanno ferme, corte e spentе', () => {
    const ferme = ondeBarre(64, 9.9, 5, false);
    for (const barra of ferme) {
      expect(barra.scala).toBe(ONDE_SCALA_RIPOSO);
      expect(barra.opacita).toBe(ONDE_OPACITA_RIPOSO);
    }
    // Il tempo non conta: a riposo la forma non cambia.
    expect(ondeBarre(64, 0, 5, false)).toEqual(ferme);
  });

  it('l’energia media è quella che fa respirare gli anelli T-2', () => {
    expect(energiaOnde([])).toBe(0);
    const barre = ondeBarre(64, 2.4, 11, true);
    const energia = energiaOnde(barre);
    expect(energia).toBeGreaterThan(ONDE_SCALA_RIPOSO);
    expect(energia).toBeLessThanOrEqual(1);
  });
});
