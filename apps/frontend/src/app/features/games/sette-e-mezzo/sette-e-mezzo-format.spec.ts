import { TestBed } from '@angular/core/testing';
import { formatSetteEMezzo } from './sette-e-mezzo-format';
import { SetteEMezzoTavolo } from '../sette-e-mezzo-tavolo/sette-e-mezzo-tavolo.component';

/**
 * M-01 — un solo formattatore del totale.
 *
 * Il totale del Sette e Mezzo si legge sempre a parole. Il telefono stampava
 * `handTotal` grezzo («5.5») e ovunque la cifra con la virgola si confondeva
 * con un punteggio.
 */
describe('formatSetteEMezzo — il totale si legge a parole [M-01]', () => {
  const HALVES: Array<[number, string]> = [
    [0, 'ZERO'],
    [0.5, 'MEZZO'],
    [1, 'UNO'],
    [1.5, 'UNO E MEZZO'],
    [2, 'DUE'],
    [3.5, 'TRE E MEZZO'],
    [5, 'CINQUE'],
    [5.5, 'CINQUE E MEZZO'],
    [6, 'SEI'],
    [6.5, 'SEI E MEZZO'],
    [7, 'SETTE'],
    [7.5, 'SETTE E MEZZO'],
  ];

  it.each(HALVES)('il totale %s si legge «%s»', (value, expected) => {
    expect(formatSetteEMezzo(value)).toBe(expected);
  });

  it('sopra il traguardo il timbro è SBALLATO con il totale nello stesso formato', () => {
    expect(formatSetteEMezzo(8)).toBe('SBALLATO · OTTO');
    expect(formatSetteEMezzo(8.5)).toBe('SBALLATO · OTTO E MEZZO');
    expect(formatSetteEMezzo(12.5)).toBe('SBALLATO · DODICI E MEZZO');
    expect(formatSetteEMezzo(21)).toBe('SBALLATO · VENTUNO');
  });

  it('un valore assente non inventa un totale', () => {
    expect(formatSetteEMezzo(undefined)).toBe('—');
    expect(formatSetteEMezzo(null)).toBe('—');
    expect(formatSetteEMezzo(Number.NaN)).toBe('—');
  });

  it('nessun totale possibile contiene «.5», «,5» o ½', () => {
    const totals: number[] = [];
    for (let half = 1; half <= 60; half += 1) totals.push(half / 2);

    for (const total of totals) {
      const text = formatSetteEMezzo(total);
      expect(text, `totale ${total}`).not.toMatch(/\d[.,]5/);
      expect(text, `totale ${total}`).not.toContain('½');
      expect(text, `totale ${total}`).not.toMatch(/[.,]/);
    }
  });

  it('anche le decine perdono la vocale davanti a uno e otto', () => {
    expect(formatSetteEMezzo(11.5)).toBe('SBALLATO · UNDICI E MEZZO');
    expect(formatSetteEMezzo(18)).toBe('SBALLATO · DICIOTTO');
    expect(formatSetteEMezzo(28.5)).toBe('SBALLATO · VENTOTTO E MEZZO');
    expect(formatSetteEMezzo(31.5)).toBe('SBALLATO · TRENTUNO E MEZZO');
  });

  describe('la TV', () => {
    beforeEach(async () => {
      await TestBed.configureTestingModule({ imports: [SetteEMezzoTavolo] }).compileComponents();
    });

    function render(total: number): string {
      const fixture = TestBed.createComponent(SetteEMezzoTavolo);
      fixture.componentInstance.displayData = {
        type: 'SETTE_E_MEZZO',
        phase: 'REVEAL',
        index: 1,
        total: 2,
        currentTable: 'Anna',
        cards: ['5-COPPE', 'RE-DENARI'],
        handTotal: total,
        bank: { cards: ['4-BASTONI', 'RE-COPPE'], total, hidden: false },
        rows: [{ playerName: 'Anna', status: 'ACTIVE', points: 0 }],
        result: { outcome: 'WIN', points: 0, handTotal: total, bankTotal: total },
      };
      fixture.detectChanges();
      const text = String(fixture.nativeElement.textContent);
      fixture.destroy();
      return text;
    }

    it('non stampa mai un totale con la virgola, per nessun totale possibile', () => {
      for (let half = 1; half <= 32; half += 1) {
        const text = render(half / 2);
        expect(text, `totale ${half / 2}`).not.toMatch(/\d[.,]5/);
        expect(text, `totale ${half / 2}`).not.toContain('½');
      }
    });

    it('cinque e mezzo si legge in lettere, non «5.5»', () => {
      const text = render(5.5);
      expect(text).toContain('CINQUE E MEZZO');
      expect(text).not.toContain('5.5');
    });
  });
});
