import { TestBed } from '@angular/core/testing';
import { SetteEMezzoTavolo } from './sette-e-mezzo-tavolo.component';

describe('Sette e Mezzo — esiti del bonus senza punti', () => {
  function mount(displayData: any) {
    const fixture = TestBed.createComponent(SetteEMezzoTavolo);
    fixture.componentRef.setInput('displayData', displayData);
    fixture.detectChanges();
    return fixture;
  }

  it('prima del primo stato dice SETTE E MEZZO, non il vecchio Black Jack', () => {
    const fixture = mount(null);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

    expect(text).toContain('SETTE E MEZZO');
    expect(text).not.toContain('BLACK JACK');
    expect(text).toContain('TAVOLO IN PREPARAZIONE');

    fixture.destroy();
  });

  it('evidenzia il vincitore nella tabella finale e non stampa lo zero', () => {
    const fixture = mount({
      phase: 'FINALE',
      index: 2,
      total: 2,
      rows: [
        { playerName: 'Anna', status: 'WIN', points: 0 },
        { playerName: 'Bruno', status: 'LOSE', points: 0 },
      ],
    });

    const rows = fixture.nativeElement.querySelectorAll('.bj-final-row');
    expect(rows).toHaveLength(2);
    expect(rows[0].classList).toContain('won');
    expect(rows[0].textContent).toContain('VINCE');
    expect(rows[0].textContent).toContain('PREMIO AL BAR');
    expect(rows[1].classList).not.toContain('won');
    expect(rows[0].textContent).not.toContain('0');

    fixture.destroy();
  });

  it('conta i tavoli solo quando il totale è noto', () => {
    const fixture = mount({ type: 'SETTE_E_MEZZO', phase: 'DECIDE', index: 2, total: 4 });
    const progress = fixture.nativeElement.querySelector('.bj-progress')?.textContent;

    expect(progress).toContain('TAVOLO 2 / 4');

    fixture.destroy();
  });

  it('con la squadra sballata la TV non scopre il banco [M-02]', () => {
    const fixture = mount({
      type: 'SETTE_E_MEZZO',
      phase: 'REVEAL',
      index: 1,
      total: 2,
      currentTable: 'Anna',
      stake: 0,
      cards: ['7♥', '7♠', '2♦'],
      handTotal: 16,
      // Il payload di una mano sballata non porta carte del banco.
      bank: { cards: [], total: null, hidden: true },
      choice: 'HIT',
      result: { outcome: 'BUST', points: 0, round: 1, handTotal: 16, bankTotal: null },
      rows: [{ playerName: 'Anna', status: 'BUST', points: 0 }],
    });

    const bank = fixture.nativeElement.querySelector('.bj-side.bank');
    expect(bank.querySelector('.bj-total').textContent.trim()).toBe('?');
    // Solo un dorso: nessuna carta scoperta del banco.
    expect(bank.querySelectorAll('.bj-card.picture:not(.back)')).toHaveLength(0);
    expect(bank.querySelectorAll('.bj-card.picture.back')).toHaveLength(1);

    fixture.destroy();
  });

  it('a mano aperta il banco mostra un solo dorso e il tavolo una carta scoperta', () => {
    const fixture = mount({
      type: 'SETTE_E_MEZZO',
      phase: 'DECIDE',
      index: 1,
      total: 2,
      currentTable: 'Anna',
      stake: 0,
      cards: ['5♥'],
      handTotal: 5,
      bank: { cards: [], total: null, hidden: true },
      choice: null,
      rows: [{ playerName: 'Anna', status: 'ACTIVE', points: 0 }],
    });

    const bank = fixture.nativeElement.querySelector('.bj-side.bank');
    expect(bank.querySelectorAll('.bj-card.picture.back')).toHaveLength(1);
    const table = fixture.nativeElement.querySelector('.bj-side.table');
    expect(table.querySelectorAll('.bj-card.picture')).toHaveLength(1);
    expect(table.querySelectorAll('.bj-card.picture.back')).toHaveLength(0);

    fixture.destroy();
  });

  it('in mano la prima carta è scoperta e quelle chieste restano coperte in TV', () => {
    const fixture = mount({
      type: 'SETTE_E_MEZZO',
      phase: 'DECIDE',
      index: 1,
      total: 2,
      currentTable: 'Anna',
      stake: 0,
      cards: ['7♥', '7♠', '2♦'],
      handTotal: 16,
      bank: { cards: [], total: null, hidden: true },
      choice: 'HIT',
      rows: [{ playerName: 'Anna', status: 'ACTIVE', points: 0 }],
    });

    const table = fixture.nativeElement.querySelector('.bj-side.table');
    const cards = table.querySelectorAll('.bj-card.picture');
    expect(cards).toHaveLength(3);
    // La prima la vedono tutti; dalla seconda in poi solo il telefono.
    expect(cards[0].classList).not.toContain('back');
    expect(cards[1].classList).toContain('back');
    expect(cards[2].classList).toContain('back');

    fixture.destroy();
  });

  it('evidenzia il tavolo e l’esito vincente nella mano a zero punti', () => {
    const fixture = mount({
      phase: 'REVEAL',
      index: 1,
      total: 2,
      currentTable: 'Anna',
      stake: 0,
      cards: ['J♥', '8♥'],
      handTotal: 18,
      bank: { cards: ['10♠', '9♠'], total: 19, hidden: false },
      choice: 'STAND',
      result: { outcome: 'WIN', points: 0, round: 1, handTotal: 18, bankTotal: 19 },
      rows: [
        { playerName: 'Anna', status: 'WIN', points: 0 },
        { playerName: 'Bruno', status: 'LOSE', points: 0 },
      ],
    });

    const table = fixture.nativeElement.querySelector('.bj-side.table');
    const outcome = fixture.nativeElement.querySelector('.bj-outcome');
    const winnerChip = fixture.nativeElement.querySelector('.bj-chip');

    expect(table.classList).toContain('won');
    expect(outcome.classList).toContain('good');
    expect(winnerChip.classList).toContain('won');
    expect(fixture.nativeElement.querySelector('.bj-points')).toBeNull();
    expect(fixture.nativeElement.querySelector('.bj-token')).toBeNull();

    fixture.destroy();
  });
});
