import { TestBed } from '@angular/core/testing';
import { afterEach, vi } from 'vitest';
import { SetteEMezzoBonus } from './sette-e-mezzo-bonus.component';
import { isNatural } from '../../games/sette-e-mezzo/sette-e-mezzo-rules';
import { WebSocketService } from '../../../core/websocket/web-socket.service';
import { FakeWebSocketService } from '../../../shared/testing/test-doubles';

describe('SetteEMezzoBonus — mano, telefono e ripresa TV', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SetteEMezzoBonus],
      providers: [{ provide: WebSocketService, useClass: FakeWebSocketService }],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function mount(resume: any = null, manual = false) {
    const fixture = TestBed.createComponent(SetteEMezzoBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', ['Anna', 'Bruno']);
    fixture.componentRef.setInput('manual', manual);
    if (resume) fixture.componentRef.setInput('resume', resume);

    const checkpoints: any[] = [];
    const finished: number[] = [];
    component.checkpoint.subscribe((checkpoint) => checkpoints.push(checkpoint));
    component.finished.subscribe(() => finished.push(finished.length));

    fixture.detectChanges();
    return { fixture, component, checkpoints, finished };
  }

  it('riprende la mano con le carte napoletane e il banco coperto', () => {
    const { component, fixture } = mount({
      order: ['Bruno', 'Anna'],
      index: 0,
      deck: ['2-SPADE', '3-SPADE'],
      hand: ['5-COPPE', '2-DENARI'],
      bank: ['4-BASTONI', '3-COPPE'],
      rows: [
        { playerName: 'Bruno', status: 'ACTIVE', points: 0 },
        { playerName: 'Anna', status: 'WAITING', points: 0 },
      ],
      phase: 'DECIDE',
      choice: null,
      result: null,
      secondsLeft: 10,
      savedAt: Date.now(),
    });

    const display = component.display();
    expect(display.type).toBe('SETTE_E_MEZZO');
    expect(display.phase).toBe('DECIDE');
    expect(display.cards).toEqual(['5-COPPE', '2-DENARI']);
    expect(display.handTotal).toBe(7);
    expect(display.currentTable).toBe('Bruno');
    expect(display.bank.hidden).toBe(true);
    // La TV riceve solo il dorso: la prima carta del banco non viaggia.
    expect(display.bank.cards).toEqual([]);
    // E il tavolo si presenta col suo nome: la veste la sceglie il tipo.
    const title = (fixture.nativeElement.querySelector('.bj-title')?.textContent ?? '').trim();
    expect(title).toBe('IL BANCO DEVE BATTERVI');

    fixture.destroy();
  });

  it('la mano parte con una carta a testa: banco coperto, tavolo scoperto', () => {
    vi.useFakeTimers();
    const { component, fixture } = mount(null, true);
    vi.advanceTimersByTime(600);

    const display = component.display();
    expect(display.cards).toHaveLength(1);
    expect(display.bank.cards).toEqual([]);
    expect(display.bank.hidden).toBe(true);
    expect(display.handTotal).toBeGreaterThan(0);

    fixture.destroy();
  });

  it('il mazzo resta lo stesso tra le mani: niente carte ripetute', () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const { component, checkpoints, fixture } = mount(null, false);
    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;

    vi.advanceTimersByTime(500);
    const first = checkpoints[checkpoints.length - 1];
    expect(first.hand).toHaveLength(1);
    expect(first.bank).toHaveLength(1);
    const firstCards = [...first.hand, ...first.bank];

    ws.status$.next({
      action: 'SETTE_MEZZO_ACTION',
      playerName: component.display().currentTable,
      kind: 'STAND',
    });
    const revealed = checkpoints[checkpoints.length - 1];
    expect(revealed.phase).toBe('REVEAL');

    vi.advanceTimersByTime(4_000);
    const second = checkpoints[checkpoints.length - 1];
    expect(second.phase).toBe('DECIDE');
    expect(second.hand).toHaveLength(1);
    expect(second.bank).toHaveLength(1);
    expect(second.deck.length).toBe(revealed.deck.length - 2);
    for (const card of [...second.hand, ...second.bank]) {
      expect(firstCards).not.toContain(card);
    }

    fixture.destroy();
  });

  it('la mano porta un identificativo di scena e la ripresa lo conserva', () => {
    const saved = {
      order: ['Bruno', 'Anna'],
      index: 0,
      deck: ['2-SPADE', '3-SPADE'],
      hand: ['5-COPPE', '2-DENARI'],
      bank: ['4-BASTONI', '3-COPPE'],
      rows: [
        { playerName: 'Bruno', status: 'ACTIVE', points: 0 },
        { playerName: 'Anna', status: 'WAITING', points: 0 },
      ],
      phase: 'DECIDE',
      choice: null,
      result: null,
      secondsLeft: 10,
      savedAt: Date.now(),
    };

    // Scena nuova: l'id nasce con la mano e viaggia verso TV e telefoni.
    const fresh = mount(saved);
    const id = fresh.component.display()?.sceneStartedAt;
    expect(typeof id).toBe('number');
    expect(id).toBeGreaterThan(0);
    fresh.fixture.destroy();

    // Ripresa dopo un refresh della TV: la scena è la stessa, e l'id pure.
    const resumed = mount({ ...saved, sceneStartedAt: 1700000000123 });
    expect(resumed.component.display()?.sceneStartedAt).toBe(1700000000123);
    resumed.fixture.destroy();
  });

  it('con la mano pilotata nessun timer chiude la sfida', () => {
    vi.useFakeTimers();
    const { component, fixture } = mount(null, true);

    // Un minuto di orologio: senza timer la mano resta in DECIDE.
    vi.advanceTimersByTime(60_000);
    expect(component.display().phase).toBe('DECIDE');

    // La chiude il tavolo.
    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;
    ws.status$.next({ action: 'SETTE_MEZZO_ACTION', playerName: component.display().currentTable, kind: 'STAND' });
    expect(component.display().phase).toBe('REVEAL');
    // E l'esito resta a schermo: la scaletta non avanza da sola.
    vi.advanceTimersByTime(60_000);
    expect(component.display().phase).toBe('REVEAL');

    fixture.destroy();
  });

  it('B3: senza mano pilotata il timer chiude la sfida in 15 secondi (sotto i 45 per squadra)', () => {
    vi.useFakeTimers();
    // Mazzo fissato: con le carte a caso la prima mano può essere un naturale,
    // che si chiude mezzo secondo dopo l'apertura e sposta il timer più avanti.
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { component, fixture } = mount(null, false);

    // La mano parte dopo mezzo secondo, poi ha 15 secondi di decisione.
    vi.advanceTimersByTime(500);
    expect(component.display().phase).toBe('DECIDE');
    expect(isNatural(component.display().cards)).toBe(false);

    vi.advanceTimersByTime(13_500);
    expect(component.display().phase).toBe('DECIDE');

    vi.advanceTimersByTime(2_000);
    expect(component.display().phase).toBe('REVEAL');

    fixture.destroy();
  });

  it('B4: parla SETTE_MEZZO_STATE in uscita e ascolta SETTE_MEZZO_ACTION in entrata', () => {
    vi.useFakeTimers();
    const { component, fixture } = mount(null, true);
    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;
    vi.advanceTimersByTime(600);

    expect(ws.broadcasted.some((entry) => entry.body.action === 'SETTE_MEZZO_STATE')).toBe(true);

    ws.status$.next({
      action: 'SETTE_MEZZO_ACTION',
      playerName: component.display().currentTable,
      kind: 'STAND',
    });
    expect(component.display().phase).toBe('REVEAL');

    fixture.destroy();
  });

  it('lo STAND del tavolo chiamato apre il banco e non assegna punti bonus', () => {
    const { fixture, component } = mount({
      order: ['Bruno', 'Anna'],
      index: 0,
      deck: ['2-SPADE', '3-SPADE', '4-COPPE'],
      hand: ['5-COPPE', '2-DENARI'],
      bank: ['4-BASTONI', '3-COPPE'],
      rows: [
        { playerName: 'Bruno', status: 'ACTIVE', points: 0 },
        { playerName: 'Anna', status: 'WAITING', points: 0 },
      ],
      phase: 'DECIDE',
      choice: null,
      result: null,
      secondsLeft: 10,
      savedAt: Date.now(),
    });
    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;

    ws.status$.next({ action: 'SETTE_MEZZO_ACTION', playerName: 'Bruno', kind: 'STAND' });

    const display = component.display();
    expect(display.phase).toBe('REVEAL');
    expect(display.bank.hidden).toBe(false);
    expect(display.result.points).toBe(0);
    expect(['WIN', 'NATURAL', 'BUST', 'LOSE']).toContain(display.result.outcome);

    fixture.destroy();
  });

  it('se la squadra sballa il banco resta coperto e non viaggia [M-02]', () => {
    const { fixture, component } = mount({
      order: ['Bruno', 'Anna'],
      index: 0,
      deck: ['2-SPADE'],
      // 7 + 7: qualunque carta fa sballare.
      hand: ['7-COPPE', '7-DENARI'],
      bank: ['4-BASTONI', '3-COPPE'],
      rows: [
        { playerName: 'Bruno', status: 'ACTIVE', points: 0 },
        { playerName: 'Anna', status: 'WAITING', points: 0 },
      ],
      phase: 'DECIDE',
      choice: null,
      result: null,
      secondsLeft: 10,
      savedAt: Date.now(),
    });
    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;

    ws.status$.next({ action: 'SETTE_MEZZO_ACTION', playerName: 'Bruno', kind: 'HIT' });

    const display = component.display();
    expect(display.phase).toBe('REVEAL');
    expect(display.result.outcome).toBe('BUST');
    // La regola: il banco incassa senza scoprirsi.
    expect(display.bank.hidden).toBe(true);
    expect(display.bank.cards).toEqual([]);
    expect(display.bank.total).toBeNull();
    expect(display.result.bankTotal).toBeNull();

    fixture.destroy();
  });

  it('un esito salvato non si rigioca', () => {
    const { component, fixture } = mount({
      order: ['Bruno', 'Anna'],
      index: 0,
      deck: [],
      hand: ['7-DENARI', 'RE-DENARI'],
      bank: ['4-COPPE', '2-SPADE'],
      rows: [
        { playerName: 'Bruno', status: 'NATURAL', points: 0 },
        { playerName: 'Anna', status: 'WAITING', points: 0 },
      ],
      phase: 'REVEAL',
      choice: 'STAND',
      result: { outcome: 'NATURAL', points: 0, handTotal: 7.5, bankTotal: 6 },
      secondsLeft: 4,
      savedAt: Date.now(),
    });

    const display = component.display();
    expect(display.phase).toBe('REVEAL');
    expect(display.bank.hidden).toBe(false);
    expect(display.result).toMatchObject({ outcome: 'NATURAL', points: 0 });

    fixture.destroy();
  });
});
