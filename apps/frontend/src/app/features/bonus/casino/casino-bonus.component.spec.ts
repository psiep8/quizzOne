import { TestBed } from '@angular/core/testing';
import { CasinoBonus } from './casino-bonus.component';
import { WebSocketService } from '../../../core/websocket/web-socket.service';
import { AudioService } from '../../../core/services/audio.service';
import { FakeAudioService, FakeWebSocketService } from '../../../shared/testing/test-doubles';

describe('CasinoBonus — ripresa dopo un refresh della TV', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CasinoBonus],
      providers: [
        { provide: WebSocketService, useClass: FakeWebSocketService },
        { provide: AudioService, useClass: FakeAudioService },
      ],
    }).compileComponents();
  });

  function mount(resume: any, paused = false) {
    const fixture = TestBed.createComponent(CasinoBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', ['Anna', 'Bruno']);
    fixture.componentRef.setInput('variant', 'COLOR');
    fixture.componentRef.setInput('resume', resume);
    if (paused) fixture.componentRef.setInput('paused', true);

    const results: any[] = [];
    const finished: number[] = [];
    component.result.subscribe((result) => results.push(result));
    component.finished.subscribe(() => finished.push(1));

    fixture.detectChanges();
    return { fixture, component, results, finished };
  }

  it('riapre il voto con i voti già dati e il tempo che resta', () => {
    const { fixture, component } = mount({
      votes: [{ playerName: 'Anna', choice: 'ROSSO' }],
      scores: [{ playerName: 'Anna', score: 100 }],
      secondsLeft: 8,
      savedAt: Date.now() - 3000,
      winner: null,
    });

    expect(component.phase()).toBe(component.Phase.PICK);
    expect(component.secondsLeft()).toBe(5);
    expect(component.options()).toEqual(['NERO', 'ROSSO']);
    expect(component.votesView()).toEqual([{ playerName: 'Anna', choice: 'ROSSO' }]);
    expect(component.totals()).toEqual([{ playerName: 'Anna', score: 100 }]);

    fixture.destroy();
  });

  it('scarta i voti di chi non gioca o su opzioni che non esistono', () => {
    const { fixture, component } = mount({
      votes: [
        { playerName: 'Carla', choice: 'ROSSO' },
        { playerName: 'Bruno', choice: 'VERDE' },
      ],
      scores: [],
      secondsLeft: 10,
      savedAt: Date.now(),
      winner: null,
    });

    expect(component.votesView()).toEqual([]);
    fixture.destroy();
  });

  it('la pausa della TV ferma il voto e non chiude la manche', () => {
    vi.useFakeTimers();
    const { component, fixture } = mount(null);
    vi.advanceTimersByTime(2600);
    expect(component.phase()).toBe(component.Phase.PICK);
    const before = component.secondsLeft();

    fixture.componentRef.setInput('paused', true);
    fixture.detectChanges();
    vi.advanceTimersByTime(5000);

    // La sala aspetta: il voto non scende e la ruota non parte.
    expect(component.secondsLeft()).toBe(before);
    expect(component.phase()).toBe(component.Phase.PICK);

    fixture.componentRef.setInput('paused', false);
    fixture.detectChanges();
    vi.advanceTimersByTime(1000);

    // Alla ripresa riparte da dove era, un secondo alla volta.
    expect(component.secondsLeft()).toBe(before - 1);

    vi.useRealTimers();
    fixture.destroy();
  });

  it('la pausa respinge la puntata arrivata dal telefono', () => {
    vi.useFakeTimers();
    const { component, fixture } = mount(null);
    vi.advanceTimersByTime(2600);
    expect(component.phase()).toBe(component.Phase.PICK);
    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;

    fixture.componentRef.setInput('paused', true);
    fixture.detectChanges();
    ws.status$.next({ action: 'CASINO_ACTION', playerName: 'Anna', manche: 1, choice: 'ROSSO' });
    fixture.detectChanges();
    // A sala ferma la puntata non entra nel tabellone.
    expect(component.votesView()).toEqual([]);

    fixture.componentRef.setInput('paused', false);
    fixture.detectChanges();
    ws.status$.next({ action: 'CASINO_ACTION', playerName: 'Anna', manche: 1, choice: 'ROSSO' });
    fixture.detectChanges();
    // Alla ripresa la stessa puntata vale come sempre.
    expect(component.votesView()).toEqual([{ playerName: 'Anna', choice: 'ROSSO' }]);

    vi.useRealTimers();
    fixture.destroy();
  });

  it('la pausa durante la finale non chiude il bonus a schermo fermo', () => {
    vi.useFakeTimers();
    const { component, finished, fixture } = mount(null);
    const checkpoints: any[] = [];
    component.checkpoint.subscribe((checkpoint) => checkpoints.push(checkpoint));

    (component as any).finale();
    expect(checkpoints.at(-1)?.finaleDelayMs).toBe(7000);
    fixture.componentRef.setInput('paused', true);
    fixture.detectChanges();
    vi.advanceTimersByTime(10000);
    expect(finished).toEqual([]);

    fixture.componentRef.setInput('paused', false);
    fixture.detectChanges();
    vi.advanceTimersByTime(7100);
    expect(finished).toHaveLength(1);

    vi.useRealTimers();
    fixture.destroy();
  });

  it('la pausa durante la finale salva il tempo rimasto e il refresh in pausa non lo consuma', () => {
    vi.useFakeTimers();
    try {
      const first = mount(null);
      const checkpoints: any[] = [];
      first.component.checkpoint.subscribe((checkpoint) => checkpoints.push(checkpoint));
      (first.component as any).finale();
      vi.advanceTimersByTime(2000);
      first.fixture.componentRef.setInput('paused', true);
      first.fixture.detectChanges();
      const saved = checkpoints.at(-1);
      expect(saved.paused).toBe(true);
      expect(saved.finaleDelayMs).toBe(5000);
      first.fixture.destroy();

      // La TV si ricarica dopo un minuto, ancora in pausa: il tempo fermo non conta.
      vi.advanceTimersByTime(60000);
      const second = mount(saved, true);
      expect(second.component.phase()).toBe(second.component.Phase.FINALE);
      vi.advanceTimersByTime(10000);
      expect(second.finished).toEqual([]);

      second.fixture.componentRef.setInput('paused', false);
      second.fixture.detectChanges();
      vi.advanceTimersByTime(4900);
      expect(second.finished).toEqual([]);
      vi.advanceTimersByTime(200);
      expect(second.finished).toHaveLength(1);
      second.fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('la pausa congela il giro della ruota e lo riarma alla ripresa', () => {
    const { component, fixture } = mount(null);
    const cancel = vi.spyOn(globalThis, 'cancelAnimationFrame');
    const resumeSpin = vi.fn();
    const internal = component as any;
    internal.frame = 42;
    internal.spinResume = resumeSpin;

    fixture.componentRef.setInput('paused', true);
    fixture.detectChanges();
    expect(cancel).toHaveBeenCalledWith(42);
    expect(internal.frame).toBeUndefined();

    fixture.componentRef.setInput('paused', false);
    fixture.detectChanges();
    expect(resumeSpin).toHaveBeenCalledTimes(1);

    cancel.mockRestore();
    fixture.destroy();
  });

  it('il numero secco fa tre girate e non conosce la fase di rigiro', () => {
    const fixture = TestBed.createComponent(CasinoBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', ['Anna']);
    fixture.componentRef.setInput('variant', 'NUMBER');
    fixture.componentRef.setInput('resume', {
      votes: [],
      scores: [],
      secondsLeft: 10,
      savedAt: Date.now(),
      winner: null,
    });

    fixture.detectChanges();

    expect(component.manches[0].spins).toBe(3);
    expect(component.rounds).toHaveLength(3);
    expect((component.Phase as any).RESPIN).toBeUndefined();

    fixture.destroy();
  });

  it('il numero secco paga 1000 una volta sola anche se il numero esce due volte', () => {
    const fixture = TestBed.createComponent(CasinoBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', ['Anna']);
    fixture.componentRef.setInput('variant', 'NUMBER');
    fixture.componentRef.setInput('resume', {
      votes: [{ playerName: 'Anna', choice: '17' }],
      scores: [],
      secondsLeft: 10,
      savedAt: Date.now(),
      winner: null,
    });
    fixture.detectChanges();

    const addPoints = vi.spyOn(component as any, 'addPoints');
    (component as any).showReveal(17);
    expect(addPoints).toHaveBeenCalledWith('Anna', 1000);

    // Esce di nuovo in una girata successiva: non paga il doppio.
    (component as any).showReveal(17);
    expect(addPoints).toHaveBeenCalledTimes(1);
    fixture.destroy();
  });

  it('la manche gira una volta sola anche se nessuno becca il numero', async () => {
    const fixture = TestBed.createComponent(CasinoBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', ['Anna']);
    fixture.componentRef.setInput('variant', 'NUMBER');
    fixture.componentRef.setInput('resume', {
      votes: [{ playerName: 'Anna', choice: '17' }],
      scores: [],
      secondsLeft: 10,
      savedAt: Date.now(),
      winner: null,
    });
    fixture.detectChanges();
    const spinOnce = vi.spyOn(component as any, 'spinOnce').mockResolvedValue(undefined);
    vi.spyOn(component as any, 'showReveal').mockImplementation(() => undefined);

    await (component as any).spinManche();

    expect(spinOnce).toHaveBeenCalledTimes(1);
    expect(component.phase()).not.toBe('RESPIN');
    fixture.destroy();
  });

  it('la ripresa durante il reveal non ripaga i punti né rimanda il risultato', () => {
    const { fixture, component, results } = mount({
      phase: 'REVEAL',
      manche: 1,
      votes: [{ playerName: 'Anna', choice: 'ROSSO' }],
      scores: [{ playerName: 'Anna', score: 100 }],
      winner: 1,
      awarded: false,
      secondsLeft: 0,
      savedAt: Date.now(),
      reveal: {
        heading: 'GIRATA 1 · ESCE 1 · ROSSO',
        rows: [{ playerName: 'Anna', label: 'ROSSO', points: 100 }],
      },
    });
    const addPoints = vi.spyOn(component as any, 'addPoints');

    expect(component.phase()).toBe(component.Phase.REVEAL);
    expect(component.totals()).toEqual([{ playerName: 'Anna', score: 100 }]);
    expect(component.reveal()?.heading).toContain('ROSSO');
    expect(addPoints).not.toHaveBeenCalled();
    expect(results).toEqual([]);
    fixture.destroy();
  });

  it('la ripresa durante la finale chiude il bonus senza rigirare', () => {
    vi.useFakeTimers();
    try {
      const { fixture, component, results, finished } = mount({
        phase: 'FINALE',
        manche: 1,
        votes: [],
        scores: [{ playerName: 'Anna', score: 100 }],
        winner: null,
        secondsLeft: 7,
        savedAt: Date.now(),
      });
      const spin = vi.spyOn(component as any, 'spinManche').mockResolvedValue(undefined);

      expect(component.phase()).toBe(component.Phase.FINALE);
      expect(component.totals()).toEqual([{ playerName: 'Anna', score: 100 }]);
      expect(spin).not.toHaveBeenCalled();
      expect(results).toEqual([]);

      vi.advanceTimersByTime(7100);
      expect(finished).toHaveLength(1);
      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('la ripresa durante la finale usa il tempo rimasto, non sette secondi interi', () => {
    vi.useFakeTimers();
    try {
      const savedAt = Date.now() - 5000;
      const { fixture, finished } = mount({
        phase: 'FINALE',
        manche: 1,
        votes: [],
        scores: [{ playerName: 'Anna', score: 100 }],
        winner: null,
        secondsLeft: 0,
        finaleDelayMs: 7000,
        savedAt,
      });

      vi.advanceTimersByTime(1900);
      expect(finished).toHaveLength(0);
      vi.advanceTimersByTime(200);
      expect(finished).toHaveLength(1);
      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('senza tempo rimasto va diretto alla ruota', () => {
    // La ruota vera usa Matter: qui interessa solo che la manche riparta.
    const fixture = TestBed.createComponent(CasinoBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', ['Anna', 'Bruno']);
    fixture.componentRef.setInput('variant', 'COLOR');
    fixture.componentRef.setInput('resume', {
      votes: [{ playerName: 'Anna', choice: 'NERO' }],
      scores: [],
      secondsLeft: 2,
      savedAt: Date.now() - 60_000,
      winner: null,
    });
    const spin = vi.spyOn(component as any, 'spinManche').mockResolvedValue(undefined);

    fixture.detectChanges();

    // Il voto non si riapre: la manche era già scaduta, la ruota riparte.
    expect(spin).toHaveBeenCalled();
    expect(component.votesView()).toEqual([{ playerName: 'Anna', choice: 'NERO' }]);
    fixture.destroy();
  });
});

describe('CasinoBonus — sette manche (atto 5)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CasinoBonus],
      providers: [
        { provide: WebSocketService, useClass: FakeWebSocketService },
        { provide: AudioService, useClass: FakeAudioService },
      ],
    }).compileComponents();
  });

  function mountSeven() {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(CasinoBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', ['Anna', 'Bruno']);
    fixture.componentRef.setInput('variant', 'SEVEN');
    fixture.detectChanges();
    return { fixture, component };
  }

  it('mostra sette manche: quattro puntate e tre girate, il numero paga una volta', () => {
    const { fixture, component } = mountSeven();

    expect(component.spins()).toBe(7);
    expect(component.rounds.map((round) => round.points)).toEqual([100, 200, 100, 100, 1000, 0, 0]);
    expect(component.rounds[0].label).toContain('COLORE');
    expect(component.rounds[4].label).toContain('NUMERO');
    expect(component.title()).toBe('CASINO · 7 MANCHE');

    fixture.destroy();
    vi.useRealTimers();
  });

  it('apre la prima puntata sul colore, non sul numero', () => {
    const { fixture, component } = mountSeven();
    vi.advanceTimersByTime(2600);

    expect(component.manche()).toBe(1);
    expect(component.options()).toEqual(['NERO', 'ROSSO']);
    expect(component.isNumberManche()).toBe(false);

    fixture.destroy();
    vi.useRealTimers();
  });
});

describe('CasinoBonus — ripresa a sette manche durante il numero', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CasinoBonus],
      providers: [
        { provide: WebSocketService, useClass: FakeWebSocketService },
        { provide: AudioService, useClass: FakeAudioService },
      ],
    }).compileComponents();
  });

  it('alla sesta manche non riapre il voto del numero e rigira', () => {
    const fixture = TestBed.createComponent(CasinoBonus);
    const component = fixture.componentInstance;
    const spin = vi.spyOn(component as any, 'spinManche').mockResolvedValue(undefined);
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', ['Anna', 'Bruno']);
    fixture.componentRef.setInput('variant', 'SEVEN');
    fixture.componentRef.setInput('resume', {
      manche: 6,
      votes: [{ playerName: 'Anna', choice: '17' }],
      scores: [],
      secondsLeft: 10,
      savedAt: Date.now(),
      winner: null,
    });

    fixture.detectChanges();

    // Girata 2 del numero: il voto non si riapre, la ruota riparte.
    expect(spin).toHaveBeenCalledTimes(1);
    expect(component.manche()).toBe(6);
    expect(component.phase()).toBe('SPIN');
    expect(component.votesView()).toEqual([{ playerName: 'Anna', choice: '17' }]);

    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;
    ws.status$.next({ action: 'CASINO_ACTION', playerName: 'Bruno', manche: 6, choice: '17' });
    fixture.detectChanges();
    expect(component.votesView()).toEqual([{ playerName: 'Anna', choice: '17' }]);

    vi.useRealTimers();
    fixture.destroy();
  });

  it('alla settima manche con il numero già uscito non paga due volte', async () => {
    const fixture = TestBed.createComponent(CasinoBonus);
    const component = fixture.componentInstance;
    const spinOnce = vi.spyOn(component as any, 'spinOnce').mockResolvedValue(undefined);
    const addPoints = vi.spyOn(component as any, 'addPoints');
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', ['Anna']);
    fixture.componentRef.setInput('variant', 'SEVEN');
    fixture.componentRef.setInput('resume', {
      manche: 7,
      votes: [{ playerName: 'Anna', choice: '17' }],
      scores: [{ playerName: 'Anna', score: 1000 }],
      secondsLeft: 0,
      savedAt: Date.now(),
      winner: 17,
      awarded: true,
    });

    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.manche()).toBe(7);
    expect(spinOnce).toHaveBeenCalledWith(17, expect.anything());
    // Il premio era già stato pagato: la ripresa non lo somma di nuovo.
    expect(addPoints).not.toHaveBeenCalled();
    expect(component.totals()).toEqual([{ playerName: 'Anna', score: 1000 }]);
    fixture.destroy();
  });
});
