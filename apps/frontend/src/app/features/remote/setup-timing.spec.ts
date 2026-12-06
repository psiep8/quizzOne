import { describe, expect, it } from 'vitest';
import { SetupTiming } from './setup-timing';

describe('SetupTiming — ?diag=1', () => {
  it('spento non registra niente e non scrive su window', () => {
    const timing = new SetupTiming(false, () => 100);
    timing.mark('nome');
    expect(timing.snapshot()).toEqual([]);
    expect((window as any).__quizzoneSetup).toBeUndefined();
  });

  it('acceso misura i quattro passi senza dati personali', () => {
    let now = 1_000;
    const timing = new SetupTiming(true, () => now);
    timing.mark('nome');
    now += 4_000;
    timing.mark('colore');
    now += 6_000;
    timing.mark('prova');
    now += 10_000;
    timing.mark('pronto');

    expect(timing.snapshot()).toEqual([
      { step: 'nome', ms: 0 },
      { step: 'colore', ms: 4_000 },
      { step: 'prova', ms: 10_000 },
      { step: 'pronto', ms: 20_000 },
    ]);
    const exposed = (window as any).__quizzoneSetup;
    expect(exposed).toHaveLength(4);
    expect(JSON.stringify(exposed)).not.toContain('Anna');
    expect(Object.keys(exposed[0]).sort()).toEqual(['ms', 'step']);
  });
});
