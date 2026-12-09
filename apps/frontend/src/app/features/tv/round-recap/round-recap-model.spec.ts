import { describe, expect, it } from 'vitest';

import {
  RECAP_MIN_MS,
  RECAP_PAGE_MS,
  recapDurationMs,
  recapPages,
  recapRows,
  shouldRecap,
  type RecapRow,
} from './round-recap-model';

function entry(playerName: string, totalPoints: number) {
  return { playerName, totalPoints };
}

function row(playerName: string, delta: number, total: number, position: number): RecapRow {
  return { playerName, delta, total, position };
}

describe('round recap model (N-11)', () => {
  it('ordina dal primo all’ultimo posto del round e conta i punti fatti', () => {
    const start = new Map([
      ['Anna', 100],
      ['Bea', 50],
      ['Carla', 70],
    ]);

    const rows = recapRows([entry('Anna', 130), entry('Bea', 40), entry('Carla', 160)], start);

    expect(rows.map((r) => [r.playerName, r.delta, r.total, r.position])).toEqual([
      ['Carla', 90, 160, 1],
      ['Anna', 30, 130, 2],
      ['Bea', -10, 40, 3],
    ]);
  });

  it('a pari punti del round la posizione è la stessa', () => {
    const rows = recapRows(
      [entry('Anna', 130), entry('Bea', 80)],
      new Map([
        ['Anna', 100],
        ['Bea', 50],
      ]),
    );

    expect(rows.map((r) => [r.playerName, r.delta, r.total, r.position])).toEqual([
      ['Anna', 30, 130, 1],
      ['Bea', 30, 80, 1],
    ]);
  });

  it('dà la stessa posizione alle squadre con lo stesso delta', () => {
    const rows = recapRows(
      [entry('Anna', 200), entry('Bea', 200), entry('Carla', 50)],
      new Map([
        ['Anna', 0],
        ['Bea', 0],
        ['Carla', 0],
      ]),
    );

    expect(rows.map((r) => [r.playerName, r.position])).toEqual([
      ['Anna', 1],
      ['Bea', 1],
      ['Carla', 3],
    ]);
  });

  it('tiene una pagina sola fino a ventiquattro squadre', () => {
    const rows = Array.from({ length: 24 }, (_, i) => row(`Squadra ${i}`, i, i, 24 - i));

    expect(recapPages(rows)).toHaveLength(1);
    expect(recapPages(rows)[0]).toHaveLength(24);
  });

  it('regge 4, 8, 10, 14 e 20 squadre in una pagina sola', () => {
    const rowsFor = (count: number) =>
      Array.from({ length: count }, (_, i) => row(`Squadra ${i}`, i, i, count - i));
    const sizes = [4, 8, 10, 14, 20];

    expect(sizes.map((size) => recapPages(rowsFor(size)).length)).toEqual([1, 1, 1, 1, 1]);
    expect(sizes.map((size) => recapDurationMs(rowsFor(size)))).toEqual([
      15000, 15000, 15000, 15000, 15000,
    ]);
  });

  it('oltre ventiquattro squadre pagina a ventiquattro righe', () => {
    const twentySix = Array.from({ length: 26 }, (_, i) => row(`Squadra ${i}`, i, i, 26 - i));
    const thirty = Array.from({ length: 30 }, (_, i) => row(`Squadra ${i}`, i, i, 30 - i));

    expect(recapPages(twentySix).map((page) => page.length)).toEqual([24, 2]);
    expect(recapPages(thirty).map((page) => page.length)).toEqual([24, 6]);
  });

  it('dura almeno quindici secondi e cresce di una pagina alla volta', () => {
    expect(recapDurationMs([])).toBe(0);
    expect(recapDurationMs([row('Anna', 10, 10, 1), row('Bea', 0, 0, 2)])).toBe(RECAP_MIN_MS);

    const twenty = Array.from({ length: 20 }, (_, i) => row(`Squadra ${i}`, i, i, 20 - i));
    expect(recapDurationMs(twenty)).toBe(RECAP_MIN_MS);

    const fifty = Array.from({ length: 50 }, (_, i) => row(`Squadra ${i}`, i, i, 50 - i));
    expect(recapDurationMs(fifty)).toBe(3 * RECAP_PAGE_MS);
  });

  it('apre il riepilogo a ogni fine round della scaletta, anche senza punti mossi', () => {
    const moved = [row('Anna', 10, 10, 1), row('Bea', -5, 5, 2)];
    const still = [row('Anna', 0, 10, 1), row('Bea', 0, 5, 2)];

    expect(shouldRecap('QUIZ', moved)).toBe(true);
    expect(shouldRecap('QUIZ', still)).toBe(true);
    expect(shouldRecap('QUIZ', [row('Anna', 0, 10, 1)])).toBe(true);
    expect(shouldRecap('QUIZ', [])).toBe(false);
    expect(shouldRecap('BONUS', moved)).toBe(false);
  });
});