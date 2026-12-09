import { describe, expect, it, beforeEach } from 'vitest';
import {
  CATALOGO,
  DURATA_MAX_MS,
  DURATA_MIN_MS,
  contestoSenzaGiocattolo,
  dimenticaAttese,
  dispositivoDebole,
  durataAttesa,
  generatoreSeme,
  giocattoloDaQuery,
  ricordaAttesa,
  scegliGiocattolo,
  taglioPerContesto,
  ultimeAttese,
} from './attesa-catalogo';

describe('attese — catalogo e selezione', () => {
  beforeEach(() => dimenticaAttese());

  it('non ripete mai gli ultimi tre', () => {
    const storia = ['timbro', 'plinko', 'tabellone'] as const;
    for (let i = 0; i < 200; i++) {
      const scelto = scegliGiocattolo({ storia: [...storia], random: Math.random });
      expect(storia).not.toContain(scelto.id);
    }
  });

  it('se restano solo i tre esclusi, ne sceglie comunque uno', () => {
    const tutti = CATALOGO.map((g) => g.id);
    const scelto = scegliGiocattolo({ storia: tutti, random: () => 0 });
    expect(tutti).toContain(scelto.id);
  });

  it('lo stesso seme dà la stessa scelta', () => {
    const a = scegliGiocattolo({ seme: 'serata-42', storia: [] });
    const b = scegliGiocattolo({ seme: 'serata-42', storia: [] });
    expect(a.id).toBe(b.id);
  });

  it('il generatore è deterministico', () => {
    const a = generatoreSeme(1234);
    const b = generatoreSeme(1234);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('i pesi favoriscono i giocattoli leggeri', () => {
    const primo = scegliGiocattolo({ random: () => 0 });
    expect(primo.id).toBe('timbro');
  });

  it('sui telefoni deboli restano solo i giocattoli CSS', () => {
    for (let i = 0; i < 100; i++) {
      const scelto = scegliGiocattolo({ debole: true, random: Math.random, storia: [] });
      expect(['timbro', 'tabellone', 'macchina']).toContain(scelto.id);
    }
  });

  it('riconosce un telefono debole da memoria e core', () => {
    const nav = (v: object) => v as unknown as Navigator;
    expect(dispositivoDebole(nav({ deviceMemory: 2, hardwareConcurrency: 8 }))).toBe(true);
    expect(dispositivoDebole(nav({ hardwareConcurrency: 4 }))).toBe(true);
    expect(dispositivoDebole(nav({ deviceMemory: 8, hardwareConcurrency: 8 }))).toBe(false);
  });

  it('prenotato ed errori non hanno giocattolo', () => {
    expect(contestoSenzaGiocattolo('prenotato')).toBe(true);
    expect(contestoSenzaGiocattolo('errore')).toBe(true);
    expect(contestoSenzaGiocattolo('gioco')).toBe(false);
    expect(contestoSenzaGiocattolo('classifica')).toBe(false);
  });

  it('il taglio segue il contesto', () => {
    expect(taglioPerContesto('gioco')).toBe('grande');
    expect(taglioPerContesto('bonus')).toBe('grande');
    expect(taglioPerContesto('risposte')).toBe('compatto');
    expect(taglioPerContesto('classifica')).toBe('compatto');
  });

  it('la durata resta fra 15 e 25 secondi', () => {
    for (let i = 0; i < 50; i++) {
      const d = durataAttesa(`seme-${i}`);
      expect(d).toBeGreaterThanOrEqual(DURATA_MIN_MS);
      expect(d).toBeLessThanOrEqual(DURATA_MAX_MS);
    }
  });

  it('?attesa=<id> fissa il giocattolo, un id falso no', () => {
    expect(giocattoloDaQuery('?attesa=domino')?.id).toBe('domino');
    expect(giocattoloDaQuery('?attesa=non-esiste')).toBeNull();
    expect(giocattoloDaQuery('')).toBeNull();
  });

  it('la memoria tiene solo le ultime dodici attese', () => {
    for (let i = 0; i < 20; i++) ricordaAttesa('timbro');
    expect(ultimeAttese().length).toBe(12);
  });
});
