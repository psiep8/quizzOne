import { TestBed } from '@angular/core/testing';
import { CavalloBonus } from './cavallo-bonus.component';
import { WebSocketService } from '../../../core/websocket/web-socket.service';
import { GameService } from '../../../core/services/game.service';
import { FakeGameService, FakeWebSocketService } from '../../../shared/testing/test-doubles';

const QUESTIONS = [
  { question: 'Capitale del Giappone?', options: ['Pechino', 'Tokyo'], correctIndex: 1, category: 'GEOGRAFIA' },
  { question: 'Chi ha dipinto la Gioconda?', options: ['Leonardo', 'Raffaello'], correctIndex: 0, category: 'ARTE' },
];

describe('CavalloBonus — ripresa dopo un refresh della TV', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CavalloBonus],
      providers: [
        { provide: WebSocketService, useClass: FakeWebSocketService },
        { provide: GameService, useClass: FakeGameService },
      ],
    }).compileComponents();
  });

  function mount(resume: any = null, players: string[] = ['Anna', 'Bruno'], paused = false) {
    const fixture = TestBed.createComponent(CavalloBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', players);
    fixture.componentRef.setInput('categories', [
      { id: 1, name: 'CULTURA GENERALE', active: true },
      { id: 2, name: 'MUSICA', active: true },
    ]);
    if (resume) fixture.componentRef.setInput('resume', resume);
    if (paused) fixture.componentRef.setInput('paused', true);

    const checkpoints: any[] = [];
    const finished: number[] = [];
    component.checkpoint.subscribe((checkpoint) => checkpoints.push(checkpoint));
    component.finished.subscribe(() => finished.push(1));

    fixture.detectChanges();
    return { fixture, component, checkpoints, finished };
  }

  it('N-51: attesa e ingresso dedicati prima della votazione', () => {
    vi.useFakeTimers();
    try {
      const { component, fixture } = mount();
      expect(component.phase()).toBe(component.Phase.INTRO);
      expect(component.secondsLeft()).toBe(4);
      expect(fixture.nativeElement.querySelector('.cav-intro')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('.cav-intro')?.textContent).toContain('IL CAVALLO ENTRA IN PISTA');

      vi.advanceTimersByTime(4100);
      fixture.detectChanges();
      expect(component.phase()).toBe(component.Phase.CATEGORY);
      expect(fixture.nativeElement.querySelector('.cav-intro')).toBeNull();

      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('N-51: la ripresa da INTRO conserva il tempo residuo', () => {
    const { component, fixture } = mount({
      phase: 'INTRO',
      secondsLeft: 4,
      savedAt: Date.now() - 1000,
      chosenCategory: '',
      questions: [],
      index: 0,
      total: 8,
      scores: [],
      votes: [],
      answers: [],
    });

    expect(component.phase()).toBe(component.Phase.INTRO);
    expect(component.secondsLeft()).toBe(3);
    fixture.destroy();
  });

  for (const size of [4, 8, 10, 14, 20]) {
    it(`N-51: il tabellone regge ${size} squadre`, () => {
      const players = Array.from({ length: size }, (_, index) => `Squadra ${index + 1}`);
      const scores = players.map((playerName, index) => ({ playerName, score: index }));
      const { component, fixture } = mount({ phase: 'FINALE', secondsLeft: 0, savedAt: Date.now(), chosenCategory: 'MUSICA', questionsByTeam: {}, index: 0, total: 8, scores, votes: [], answers: [] }, players);

      const rows = fixture.nativeElement.querySelectorAll('.cav-row');
      expect(rows).toHaveLength(size);
      // Ordine crescente: l'ultima riga è la capolista.
      expect(component.totals()[size - 1].playerName).toBe(`Squadra ${size}`);
      expect(rows[size - 1].classList.contains('lead')).toBe(true);
      expect(component.winnerName()).toBe(`Squadra ${size}`);
      // Oltre dieci squadre il tabellone usa due colonne.
      const columns = component.boardColumns();
      expect(columns.length).toBe(size > 10 ? 2 : 1);
      expect(fixture.nativeElement.querySelectorAll('.cav-board').length).toBe(columns.length);

      fixture.destroy();
    });
  }

  it('la finale salva la durata e riprende col tempo rimasto', () => {
    vi.useFakeTimers();
    try {
      const first = mount();
      (first.component as any).finale(false);
      const saved = first.checkpoints.at(-1);
      expect(saved.finaleDelayMs).toBe(7000);
      first.fixture.destroy();

      const savedAt = Date.now() - 5000;
      const { fixture, component, finished } = mount({
        phase: 'FINALE',
        secondsLeft: 0,
        finaleDelayMs: saved.finaleDelayMs,
        savedAt,
        chosenCategory: 'MUSICA',
        questionsByTeam: {},
        index: 0,
        total: 8,
        scores: [],
        votes: [],
        answers: [],
      });

      expect(component.phase()).toBe(component.Phase.FINALE);
      vi.advanceTimersByTime(1900);
      expect(finished).toHaveLength(0);
      vi.advanceTimersByTime(200);
      expect(finished).toHaveLength(1);
      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('la pausa in finale salva il tempo rimasto e il refresh in pausa non lo consuma', () => {
    vi.useFakeTimers();
    try {
      const first = mount();
      (first.component as any).finale(false);
      vi.advanceTimersByTime(2000);
      first.fixture.componentRef.setInput('paused', true);
      first.fixture.detectChanges();
      const saved = first.checkpoints.at(-1);
      expect(saved.paused).toBe(true);
      expect(saved.finaleDelayMs).toBe(5000);
      first.fixture.destroy();

      // La TV si ricarica dopo un minuto, ancora in pausa: il tempo fermo non conta.
      vi.advanceTimersByTime(60000);
      const { fixture, component, finished } = mount(saved, ['Anna', 'Bruno'], true);
      expect(component.phase()).toBe(component.Phase.FINALE);
      vi.advanceTimersByTime(10000);
      expect(finished).toHaveLength(0);

      fixture.componentRef.setInput('paused', false);
      fixture.detectChanges();
      vi.advanceTimersByTime(4900);
      expect(finished).toHaveLength(0);
      vi.advanceTimersByTime(200);
      expect(finished).toHaveLength(1);
      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('riprende la votazione della categoria con i voti già dati', () => {
    const { component, fixture } = mount({
      phase: 'CATEGORY',
      secondsLeft: 15,
      savedAt: Date.now() - 5000,
      chosenCategory: '',
      questions: [],
      index: 0,
      total: 8,
      scores: [{ playerName: 'Anna', score: 0 }, { playerName: 'Bruno', score: 0 }],
      votes: [{ playerName: 'Anna', category: 'MUSICA' }],
      answers: [],
    });

    expect(component.phase()).toBe(component.Phase.CATEGORY);
    expect(component.secondsLeft()).toBe(10);
    expect(component.categoryVoteCounts()['MUSICA']).toBe(1);

    fixture.destroy();
  });

  it('R-01: i voti dei telefoni fanno partire la domanda e chiudono la sfida', () => {
    const { component, fixture, finished } = mount({
      phase: 'CATEGORY',
      secondsLeft: 15,
      savedAt: Date.now(),
      chosenCategory: '',
      questions: [],
      index: 0,
      total: 2,
      scores: [{ playerName: 'Anna', score: 0 }, { playerName: 'Bruno', score: 0 }],
      votes: [],
      answers: [],
    });
    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;

    // I due telefoni votano la stessa categoria: la sfida parte da sola.
    ws.status$.next({ action: 'CAVALLO_ACTION', kind: 'CATEGORY', playerName: 'Anna', value: 'MUSICA' });
    ws.status$.next({ action: 'CAVALLO_ACTION', kind: 'CATEGORY', playerName: 'Bruno', value: 'MUSICA' });
    fixture.detectChanges();

    expect(component.chosenCategory()).toBe('MUSICA');
    expect(component.phase()).toBe(component.Phase.QUESTION);
    expect(component.questionFor('Anna')?.text).toContain('MUSICA');

    // La prima risposta si rivela subito: non aspetta quella dell'altra squadra.
    ws.status$.next({ action: 'CAVALLO_ACTION', kind: 'ANSWER', playerName: 'Anna', value: 0 });
    fixture.detectChanges();
    expect(component.phase()).toBe(component.Phase.QUESTION);
    expect(component.reveals()['Anna']).toBeTruthy();
    expect(component.reveals()['Bruno']).toBeUndefined();

    ws.status$.next({ action: 'CAVALLO_ACTION', kind: 'ANSWER', playerName: 'Bruno', value: 1 });
    fixture.detectChanges();
    expect(component.phase()).toBe(component.Phase.QUESTION);
    expect(component.reveals()['Bruno']).toBeTruthy();
    expect(finished.length).toBe(0);

    fixture.destroy();
  });

  it('R-01: l’ultima domanda chiude la sfida e manda finished alla TV', () => {
    vi.useFakeTimers();
    try {
      const { component, fixture, finished } = mount({
        phase: 'QUESTION',
        secondsLeft: 30,
        savedAt: Date.now(),
        chosenCategory: 'MUSICA',
        questions: [QUESTIONS[0]],
        index: 0,
        total: 1,
        scores: [{ playerName: 'Anna', score: 0 }, { playerName: 'Bruno', score: 0 }],
        votes: [],
        answers: [],
      });
      const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;

      ws.status$.next({ action: 'CAVALLO_ACTION', kind: 'ANSWER', playerName: 'Anna', value: 0 });
      ws.status$.next({ action: 'CAVALLO_ACTION', kind: 'ANSWER', playerName: 'Bruno', value: 1 });
      fixture.detectChanges();
      expect(component.phase()).toBe(component.Phase.QUESTION);
      expect(component.reveals()['Anna']).toBeTruthy();
      expect(component.reveals()['Bruno']).toBeTruthy();

      vi.advanceTimersByTime(1_700);
      expect(component.phase()).toBe(component.Phase.FINALE);

      vi.advanceTimersByTime(8_000);
      expect(finished.length).toBe(1);

      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('riprende la domanda in corso con tabellone e tempo della rush', () => {
    const { component, fixture } = mount({
      phase: 'QUESTION',
      secondsLeft: 42,
      savedAt: Date.now(),
      chosenCategory: 'MUSICA',
      questions: QUESTIONS,
      index: 0,
      total: 2,
      scores: [{ playerName: 'Anna', score: 1 }, { playerName: 'Bruno', score: 0 }],
      votes: [],
      answers: [{ playerName: 'Anna', index: 1 }],
    });

    const question = component.questionFor('Anna');
    expect(component.phase()).toBe(component.Phase.QUESTION);
    expect(question?.text).toBe('Capitale del Giappone?');
    expect(component.secondsLeft()).toBe(42);
    // Il tabellone salvato non viene azzerato dal refresh. La risposta
    // rimasta in sospeso si rivela subito e vale un punto.
    expect(component.totals()).toEqual([
      { playerName: 'Bruno', score: 0 },
      { playerName: 'Anna', score: 2 },
    ]);
    expect(component.reveals()['Anna']).toBeTruthy();

    fixture.destroy();
  });

  it('se tutti avevano risposto calcola l’esito una volta sola', () => {
    const { component, fixture } = mount({
      phase: 'QUESTION',
      secondsLeft: 40,
      savedAt: Date.now(),
      chosenCategory: 'MUSICA',
      questions: QUESTIONS,
      index: 0,
      total: 2,
      scores: [{ playerName: 'Anna', score: 1 }, { playerName: 'Bruno', score: 0 }],
      answers: [{ playerName: 'Anna', index: 1 }, { playerName: 'Bruno', index: 0 }],
    });

    expect(component.phase()).toBe(component.Phase.QUESTION);
    expect(component.reveals()['Anna']).toBeTruthy();
    expect(component.reveals()['Bruno']).toBeTruthy();
    expect(component.totals()).toEqual([
      { playerName: 'Bruno', score: 0 },
      { playerName: 'Anna', score: 2 },
    ]);

    fixture.destroy();
  });

  it('riprende il reveal e passa alla domanda successiva', () => {
    vi.useFakeTimers();
    const { component, fixture } = mount({
      phase: 'REVEAL',
      secondsLeft: 40,
      savedAt: Date.now(),
      chosenCategory: 'MUSICA',
      questions: QUESTIONS,
      index: 0,
      total: 2,
      scores: [{ playerName: 'Anna', score: 1 }],
      answers: [],
      reveal: {
        heading: 'RISPOSTA ESATTA: Tokyo',
        rows: [{ playerName: 'Anna', label: 'Tokyo', points: 1 }],
      },
      deltas: { Anna: 1 },
    });

    expect(component.phase()).toBe(component.Phase.QUESTION);
    expect(component.reveals()['Anna']?.heading).toBe('RISPOSTA ESATTA: Tokyo');

    vi.advanceTimersByTime(1700);

    expect(component.phase()).toBe(component.Phase.QUESTION);
    expect(component.index()).toBe(1);
    expect(component.questionFor('Anna')?.text).toBe('Chi ha dipinto la Gioconda?');

    vi.useRealTimers();
    fixture.destroy();
  });

  it('riprende il finale senza assegnare punti o premi in app', () => {
    vi.useFakeTimers();
    const { component, finished, fixture } = mount({
      phase: 'FINALE',
      secondsLeft: 4,
      savedAt: Date.now(),
      chosenCategory: 'MUSICA',
      questions: QUESTIONS,
      index: 1,
      total: 2,
      scores: [{ playerName: 'Bruno', score: 1 }, { playerName: 'Anna', score: 3 }],
      answers: [],
    });

    expect(component.phase()).toBe(component.Phase.FINALE);

    vi.advanceTimersByTime(4100);
    expect(finished).toHaveLength(1);

    vi.useRealTimers();
    fixture.destroy();
  });

  it('N-04: ogni squadra riceve la propria domanda e il tabellone resta uno', () => {
    const { component, fixture } = mount({
      phase: 'QUESTION',
      secondsLeft: 40,
      savedAt: Date.now(),
      chosenCategory: 'MUSICA',
      questionsByTeam: {
        Anna: [QUESTIONS[0]],
        Bruno: [QUESTIONS[1]],
      },
      index: 0,
      total: 1,
      scores: [{ playerName: 'Anna', score: 0 }, { playerName: 'Bruno', score: 0 }],
      votes: [],
      answers: [],
    });

    expect(component.questionFor('Anna')?.text).toBe('Capitale del Giappone?');
    expect(component.questionFor('Bruno')?.text).toBe('Chi ha dipinto la Gioconda?');
    // Un solo tabellone per tutte le squadre.
    expect(component.totals()).toHaveLength(2);
    expect(component.questionFor('Carla')).toBeNull();

    fixture.destroy();
  });

  it('N-04: ogni squadra risponde alla sua domanda e il tabellone somma le giuste', () => {
    vi.useFakeTimers();
    try {
      const { component, fixture } = mount({
        phase: 'QUESTION',
        secondsLeft: 40,
        savedAt: Date.now(),
        chosenCategory: 'MUSICA',
        questionsByTeam: {
          Anna: [QUESTIONS[0]],
          Bruno: [QUESTIONS[1]],
        },
        index: 0,
        total: 1,
        scores: [{ playerName: 'Anna', score: 0 }, { playerName: 'Bruno', score: 0 }],
        votes: [],
        answers: [],
      });
      const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;

      // Tokyo è la risposta di Anna; Leonardo quella di Bruno.
      ws.status$.next({ action: 'CAVALLO_ACTION', kind: 'ANSWER', playerName: 'Anna', value: 1 });
      ws.status$.next({ action: 'CAVALLO_ACTION', kind: 'ANSWER', playerName: 'Bruno', value: 0 });
      fixture.detectChanges();

      expect(component.phase()).toBe(component.Phase.QUESTION);
      expect(component.totals()).toEqual([
        { playerName: 'Anna', score: 1 },
        { playerName: 'Bruno', score: 1 },
      ]);
      expect(component.reveals()['Anna']?.heading).toContain('Tokyo');
      expect(component.reveals()['Bruno']?.heading).toContain('Leonardo');
      // L'ordine di chiusura si registra già all'ultima risposta, prima del reveal.
      expect(component.finishOrder()).toEqual(['Anna', 'Bruno']);

      const published = ws.broadcasted.at(-1)?.body?.state;
      expect(published.questions.Anna.text).toBe('Capitale del Giappone?');
      expect(published.questions.Bruno.text).toBe('Chi ha dipinto la Gioconda?');

      vi.advanceTimersByTime(1_700);
      expect(component.phase()).toBe(component.Phase.FINALE);
      expect(component.winnerName()).toBe('Anna');

      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('N-56: ogni squadra gioca la categoria scelta da lei', () => {
    const { component, fixture } = mount({
      phase: 'CATEGORY',
      secondsLeft: 15,
      savedAt: Date.now(),
      chosenCategory: '',
      questions: [],
      index: 0,
      total: 8,
      scores: [{ playerName: 'Anna', score: 0 }, { playerName: 'Bruno', score: 0 }],
      votes: [
        { playerName: 'Anna', category: 'MUSICA' },
        { playerName: 'Bruno', category: 'CULTURA GENERALE' },
      ],
      answers: [],
    });

    expect(component.phase()).toBe(component.Phase.QUESTION);
    expect(component.chosenCategory()).toBe('SCELTA LIBERA');
    expect(component.categoriesByTeam()).toEqual({
      Anna: 'MUSICA',
      Bruno: 'CULTURA GENERALE',
    });
    expect(component.questionFor('Anna')?.text).toContain('MUSICA');
    expect(component.questionFor('Bruno')?.text).toContain('CULTURA GENERALE');

    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;
    const published = ws.broadcasted.at(-1)?.body?.state;
    expect(published.questions.Anna.category).toBe('MUSICA');
    expect(published.questions.Bruno.category).toBe('CULTURA GENERALE');

    fixture.destroy();
  });

  it('N-56: chi risponde prima avanza senza aspettare le altre squadre', () => {
    vi.useFakeTimers();
    try {
      const { component, fixture } = mount({
        phase: 'QUESTION',
        secondsLeft: 40,
        savedAt: Date.now(),
        chosenCategory: 'MUSICA',
        questionsByTeam: { Anna: QUESTIONS, Bruno: QUESTIONS },
        index: 0,
        total: 2,
        scores: [{ playerName: 'Anna', score: 0 }, { playerName: 'Bruno', score: 0 }],
        votes: [],
        answers: [],
      });
      const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;

      ws.status$.next({ action: 'CAVALLO_ACTION', kind: 'ANSWER', playerName: 'Anna', value: 0, questionIndex: 0 });
      fixture.detectChanges();

      // Anna vede subito il suo esito; Bruno è ancora sulla prima domanda.
      expect(component.phase()).toBe(component.Phase.QUESTION);
      expect(component.reveals()['Anna']).toBeTruthy();
      expect(component.reveals()['Bruno']).toBeUndefined();
      expect(component.questionFor('Bruno')?.text).toBe('Capitale del Giappone?');

      // Dopo il suo tempo di lettura Anna passa alla seconda domanda, sola.
      vi.advanceTimersByTime(1_700);
      expect(component.questionFor('Anna')?.text).toBe('Chi ha dipinto la Gioconda?');
      expect(component.reveals()['Anna']).toBeUndefined();
      expect(component.questionFor('Bruno')?.text).toBe('Capitale del Giappone?');
      expect(component.reveals()['Bruno']).toBeUndefined();

      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('N-04: il tabellone tiene in fondo il primo posto e lo evidenzia', () => {
    const { component, fixture } = mount({
      phase: 'FINALE',
      secondsLeft: 0,
      savedAt: Date.now(),
      chosenCategory: 'MUSICA',
      questionsByTeam: {},
      index: 0,
      total: 8,
      // Arrivano in ordine inverso: il tabellone deve riordinarli.
      scores: [{ playerName: 'Bruno', score: 1 }, { playerName: 'Anna', score: 3 }],
      votes: [],
      answers: [],
    });

    // Ordine crescente: Bruno (1) in cima, Anna (3) in fondo.
    expect(component.totals().map((row) => row.playerName)).toEqual(['Bruno', 'Anna']);
    const rows = fixture.nativeElement.querySelectorAll('.cav-row');
    expect(rows).toHaveLength(2);
    expect(rows[0].classList.contains('lead')).toBe(false);
    expect(rows[0].querySelector('.cav-pos')?.textContent?.trim()).toBe('2');
    expect(rows[1].classList.contains('lead')).toBe(true);
    expect(rows[1].querySelector('.cav-pos')?.textContent?.trim()).toBe('1');

    fixture.destroy();
  });

  it('N-04: il pari merito evidenzia tutte le prime e usa le posizioni 1, 1, 3', () => {
    const { component, fixture } = mount(
      {
        phase: 'FINALE',
        secondsLeft: 0,
        savedAt: Date.now(),
        chosenCategory: 'MUSICA',
        questionsByTeam: {},
        index: 0,
        total: 8,
        scores: [
          { playerName: 'Anna', score: 3 },
          { playerName: 'Bruno', score: 3 },
          { playerName: 'Carla', score: 1 },
        ],
        votes: [],
        answers: [],
      },
      ['Anna', 'Bruno', 'Carla'],
    );

    // La terza in classifica in cima, le due capoliste in fondo a pari merito.
    expect(component.totals().map((row) => row.playerName)).toEqual(['Carla', 'Anna', 'Bruno']);
    const rows = fixture.nativeElement.querySelectorAll('.cav-row') as NodeListOf<HTMLElement>;
    expect(rows).toHaveLength(3);
    expect(rows[0].classList.contains('lead')).toBe(false);
    expect(rows[0].querySelector('.cav-pos')?.textContent?.trim()).toBe('3');
    expect(rows[1].classList.contains('lead')).toBe(true);
    expect(rows[1].querySelector('.cav-pos')?.textContent?.trim()).toBe('1');
    expect(rows[2].classList.contains('lead')).toBe(true);
    expect(rows[2].querySelector('.cav-pos')?.textContent?.trim()).toBe('1');
    // Senza un ordine di chiusura resta un solo premio: il primo in elenco.
    expect(component.winnerName()).toBe('Anna');
    expect(component.winnerTie()).toBe(true);
    expect(fixture.nativeElement.querySelector('.cav-winner')?.textContent).toContain('VINCITORE: Anna');

    fixture.destroy();
  });

  it('N-56: senza risposte giuste il premio non viene assegnato', () => {
    const { component, fixture } = mount(
      {
        phase: 'FINALE',
        secondsLeft: 0,
        savedAt: Date.now(),
        chosenCategory: 'MUSICA',
        questionsByTeam: {},
        index: 0,
        total: 8,
        scores: [
          { playerName: 'Anna', score: 0 },
          { playerName: 'Bruno', score: 0 },
        ],
        votes: [],
        answers: [],
      },
      ['Anna', 'Bruno'],
    );

    expect(component.winnerName()).toBe('');
    expect(fixture.nativeElement.querySelector('.cav-row.winner')).toBeNull();
    expect(fixture.nativeElement.querySelector('.cav-winner')?.textContent)
      .toContain('Nessuna risposta giusta');

    fixture.destroy();
  });

  it('N-56: a pari punti il premio va a chi ha chiuso prima le otto domande', () => {
    const { component, fixture } = mount(
      {
        phase: 'FINALE',
        secondsLeft: 0,
        savedAt: Date.now(),
        chosenCategory: 'MUSICA',
        questionsByTeam: {},
        index: 0,
        total: 8,
        scores: [
          { playerName: 'Anna', score: 3 },
          { playerName: 'Bruno', score: 3 },
          { playerName: 'Carla', score: 1 },
        ],
        votes: [],
        answers: [],
        finishOrder: ['Bruno', 'Anna'],
      },
      ['Anna', 'Bruno', 'Carla'],
    );

    expect(component.winnerName()).toBe('Bruno');
    expect(component.winnerTie()).toBe(true);
    expect(component.winnerNote()).toContain('chiuso prima');
    const winners = fixture.nativeElement.querySelectorAll('.cav-row.winner');
    expect(winners).toHaveLength(1);
    expect(winners[0].querySelector('.cav-name')?.textContent?.trim()).toBe('Bruno');
    expect(fixture.nativeElement.querySelector('.cav-winner')?.textContent).toContain('VINCITORE: Bruno');

    fixture.destroy();
  });

  it('N-04: un pari merito sotto il primo posto salta comunque la posizione', () => {
    const { component, fixture } = mount(
      {
        phase: 'FINALE',
        secondsLeft: 0,
        savedAt: Date.now(),
        chosenCategory: 'MUSICA',
        questionsByTeam: {},
        index: 0,
        total: 8,
        scores: [
          { playerName: 'Anna', score: 5 },
          { playerName: 'Bruno', score: 2 },
          { playerName: 'Carla', score: 2 },
        ],
        votes: [],
        answers: [],
      },
      ['Anna', 'Bruno', 'Carla'],
    );

    // Bruno e Carla sono seconde a pari merito: dopo di loro si salta a 4.
    const rows = fixture.nativeElement.querySelectorAll('.cav-row') as NodeListOf<HTMLElement>;
    expect(rows).toHaveLength(3);
    expect(rows[0].querySelector('.cav-pos')?.textContent?.trim()).toBe('2');
    expect(rows[1].querySelector('.cav-pos')?.textContent?.trim()).toBe('2');
    expect(rows[2].classList.contains('lead')).toBe(true);
    expect(rows[2].querySelector('.cav-pos')?.textContent?.trim()).toBe('1');

    fixture.destroy();
  });

  it('la pausa della TV ferma la votazione della categoria', () => {
    vi.useFakeTimers();
    const { component, fixture } = mount();
    vi.advanceTimersByTime(4100);
    expect(component.phase()).toBe(component.Phase.CATEGORY);
    const before = component.secondsLeft();

    fixture.componentRef.setInput('paused', true);
    fixture.detectChanges();
    vi.advanceTimersByTime(5000);

    expect(component.secondsLeft()).toBe(before);
    expect(component.phase()).toBe(component.Phase.CATEGORY);

    fixture.componentRef.setInput('paused', false);
    fixture.detectChanges();
    vi.advanceTimersByTime(1000);
    expect(component.secondsLeft()).toBe(before - 1);

    vi.useRealTimers();
    fixture.destroy();
  });

  it('FF-08: la domanda non si rivela da sola, nessuna scadenza', () => {
    vi.useFakeTimers();
    const { component, fixture } = mount({
      phase: 'QUESTION',
      secondsLeft: 42,
      savedAt: Date.now(),
      chosenCategory: 'MUSICA',
      questions: QUESTIONS,
      index: 0,
      total: 2,
      scores: [{ playerName: 'Anna', score: 1 }, { playerName: 'Bruno', score: 0 }],
      votes: [],
      answers: [],
    });

    fixture.componentRef.setInput('paused', true);
    fixture.detectChanges();
    vi.advanceTimersByTime(8000);

    // La domanda resta aperta: l'attesa del reveal è ferma con la pausa.
    expect(component.phase()).toBe(component.Phase.QUESTION);
    expect(component.secondsLeft()).toBe(42);
    expect(component.reveals()['Anna']).toBeUndefined();

    fixture.componentRef.setInput('paused', false);
    fixture.detectChanges();
    // FF-08: senza scadenza la risposta resta aperta anche dopo i vecchi 7 s.
    // La chiude solo la regia (o «tutti hanno risposto»).
    vi.advanceTimersByTime(30000);
    expect(component.phase()).toBe(component.Phase.QUESTION);
    expect(component.reveals()['Anna']).toBeUndefined();

    vi.useRealTimers();
    fixture.destroy();
  });

  it('la pausa durante il finale non chiude il bonus a schermo fermo', () => {
    vi.useFakeTimers();
    const { finished, fixture } = mount({
      phase: 'FINALE',
      secondsLeft: 4,
      savedAt: Date.now(),
      chosenCategory: 'MUSICA',
      questions: QUESTIONS,
      index: 1,
      total: 2,
      scores: [{ playerName: 'Bruno', score: 1 }, { playerName: 'Anna', score: 3 }],
      answers: [],
    });

    fixture.componentRef.setInput('paused', true);
    fixture.detectChanges();
    vi.advanceTimersByTime(10000);
    expect(finished).toEqual([]);

    fixture.componentRef.setInput('paused', false);
    fixture.detectChanges();
    vi.advanceTimersByTime(4100);
    expect(finished).toHaveLength(1);

    vi.useRealTimers();
    fixture.destroy();
  });

  it('la pausa respinge la scelta della categoria arrivata dal telefono', () => {
    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;
    const { component, fixture } = mount({
      phase: 'CATEGORY',
      secondsLeft: 15,
      savedAt: Date.now(),
      chosenCategory: '',
      questions: [],
      index: 0,
      total: 8,
      scores: [{ playerName: 'Anna', score: 0 }, { playerName: 'Bruno', score: 0 }],
      votes: [],
      answers: [],
    });
    expect(component.phase()).toBe(component.Phase.CATEGORY);

    fixture.componentRef.setInput('paused', true);
    fixture.detectChanges();
    ws.status$.next({ action: 'CAVALLO_ACTION', playerName: 'Anna', kind: 'CATEGORY', value: 'MUSICA' });
    fixture.detectChanges();

    // A sala ferma la scelta non entra nelle votazioni della categoria.
    expect(component.categoryVoteCounts()['MUSICA'] ?? 0).toBe(0);

    fixture.componentRef.setInput('paused', false);
    fixture.detectChanges();
    ws.status$.next({ action: 'CAVALLO_ACTION', playerName: 'Anna', kind: 'CATEGORY', value: 'MUSICA' });
    fixture.detectChanges();

    // Alla ripresa la stessa scelta vale come sempre.
    expect(component.categoryVoteCounts()['MUSICA']).toBe(1);

    fixture.destroy();
  });

  it('salva il checkpoint quando parte la votazione', () => {
    vi.useFakeTimers();
    const { checkpoints, fixture } = mount();

    vi.advanceTimersByTime(4100);

    const state = checkpoints.at(-1);
    expect(state.phase).toBe('CATEGORY');
    expect(state.secondsLeft).toBe(15);
    expect(typeof state.savedAt).toBe('number');
    expect(state.votes).toEqual([]);

    vi.useRealTimers();
    fixture.destroy();
  });
});
