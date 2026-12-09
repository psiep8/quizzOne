import { describe, expect, it } from 'vitest';

import { findLoopWindow } from './loop-window';

function channel(length: number, from: number, to: number): Float32Array {
  const data = new Float32Array(length);
  for (let index = from; index < to; index += 1) data[index] = 0.5;
  return data;
}

describe('findLoopWindow', () => {
  it('toglie il silenzio di testa e di coda', () => {
    const data = channel(4000, 1000, 3000);
    const window = findLoopWindow([data], 1000, { guardSeconds: 0 });

    expect(window).toEqual({ start: 1, end: 3, duration: 2 });
  });

  it('non riaggiunge silenzio con la guardia di 20 ms', () => {
    const data = channel(4000, 1000, 3000);
    const window = findLoopWindow([data], 1000, { guardSeconds: 0.02 });

    expect(window).toEqual({ start: 1, end: 3, duration: 2 });
  });

  it('sceglie punti sul segnale con il salto di giunzione minore', () => {
    const data = channel(600, 100, 500);
    data[100] = 0.2;
    data[499] = 0.8;
    const window = findLoopWindow([data], 1000, { guardSeconds: 0.02 });
    const start = Math.round(window.start * 1000);
    const end = Math.round(window.end * 1000) - 1;

    expect(window.start).toBeGreaterThanOrEqual(0.1);
    expect(window.end).toBeLessThanOrEqual(0.5);
    expect(Math.abs(data[start])).toBeGreaterThan(0);
    expect(Math.abs(data[end])).toBeGreaterThan(0);
    expect(Math.abs(data[start] - data[end])).toBeLessThan(
      Math.abs(data[100] - data[499]),
    );
  });

  it('guarda tutti i canali: basta il destro per tenere il loop acceso', () => {
    const left = channel(2000, 0, 0);
    const right = channel(2000, 500, 1500);
    const window = findLoopWindow([left, right], 1000, { guardSeconds: 0 });

    expect(window).toEqual({ start: 0.5, end: 1.5, duration: 1 });
  });

  it('un file tutto muto resta intero, senza una finestra vuota', () => {
    const window = findLoopWindow([channel(1000, 0, 0)], 1000);

    expect(window).toEqual({ start: 0, end: 1, duration: 1 });
  });

  it('taglia anche una coda molto bassa, non solo i campioni a zero', () => {
    const data = channel(2000, 0, 1000);
    data.fill(0.005, 1000, 2000);
    const window = findLoopWindow([data], 1000, { guardSeconds: 0 });

    expect(window).toEqual({ start: 0, end: 1, duration: 1 });
  });

  it('un segnale troppo corto non crea un loop microscopico', () => {
    const window = findLoopWindow([channel(1000, 400, 500)], 1000, { minSeconds: 0.25 });

    expect(window).toEqual({ start: 0, end: 1, duration: 1 });
  });
});
