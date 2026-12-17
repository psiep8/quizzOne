import { TestBed } from '@angular/core/testing';
import { EMPTY, Subject, of } from 'rxjs';
import { vi } from 'vitest';

import { CacciaTvComponent } from './caccia-tv.component';
import { CacciaApiService } from '../../../core/services/caccia-api.service';
import { CacciaAudioCues } from '../../../core/services/caccia-audio-cues';
import { ReliabilityService } from '../../../core/services/reliability.service';
import { WebSocketService } from '../../../core/websocket/web-socket.service';

describe('CacciaTvComponent — stato pubblico', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CacciaTvComponent],
      providers: [
        { provide: CacciaApiService, useValue: { saveScoreboard: () => ({ subscribe: () => undefined }) } },
        { provide: CacciaAudioCues, useValue: { handle: vi.fn() } },
        { provide: ReliabilityService, useValue: {} },
        { provide: WebSocketService, useValue: {} },
      ],
    });
  });

  it('mostra classifica, timer e X decise dal server', () => {
    const fixture = TestBed.createComponent(CacciaTvComponent);
    const component = fixture.componentInstance;

    component.applica({
      gameId: 1,
      phase: 'PLAY',
      secondsLeft: 120,
      theme: 'neon-cyberpunk',
      map: {},
      players: [
        { name: 'Bruno', character: 'uomo', x: 10, y: 10, direction: 'giu', points: 50, treasures: 1, joined: true },
        { name: 'Anna', character: 'donna', x: 20, y: 20, direction: 'su', points: 200, treasures: 2, joined: true },
      ],
      found: [
        { id: 3, name: 'Anna', x: 20, y: 20, value: 100, foundAt: 1 },
      ],
      remaining: 2,
    });

    expect(component.classifica()[0].name).toBe('Anna');
    expect(component.classifica()[0].points).toBe(200);
    expect(component.tempoLabel()).toBe('2:00');
    expect(component.tema()).toBe('neon-cyberpunk');
    expect(component.trovati()).toHaveLength(1);
    expect(component.rimasti()).toBe(2);
    expect(component.dueColonne()).toBe(false);
  });

  it('con venti squadre la classifica passa a due colonne', () => {
    const fixture = TestBed.createComponent(CacciaTvComponent);
    const component = fixture.componentInstance;
    const players = Array.from({ length: 20 }, (_, index) => ({
      name: `Squadra ${index + 1}`,
      character: (index % 2 ? 'donna' : 'uomo') as 'uomo' | 'donna',
      x: 0,
      y: 0,
      direction: 'giu',
      points: 20 - index,
      treasures: index % 3,
      joined: true,
    }));

    component.applica({
      gameId: 1,
      phase: 'PLAY',
      secondsLeft: 90,
      map: {},
      players,
      found: [],
      remaining: 3,
    });

    expect(component.classifica()).toHaveLength(20);
    expect(component.dueColonne()).toBe(true);
    expect(component.classifica()[19].name).toBe('Squadra 20');
  });

  it('la cronaca raccoglie gli ultimi eventi, dal più recente', () => {
    const fixture = TestBed.createComponent(CacciaTvComponent);
    const component = fixture.componentInstance;
    component.applica({
      gameId: 1,
      phase: 'PLAY',
      secondsLeft: 90,
      map: {},
      players: [
        { name: 'Anna', character: 'donna', x: 20, y: 20, direction: 'su', points: 0, treasures: 0, joined: true },
      ],
      found: [
        { id: 1, name: 'Anna', x: 20, y: 20, value: 50, foundAt: 1 },
      ],
      remaining: 2,
    });

    component.applica({
      kind: 'TREASURE_FOUND',
      gameId: 1,
      treasureId: 2,
      name: 'Anna',
      x: 20,
      y: 20,
      value: 100,
      points: 100,
      treasures: 1,
      remaining: 1,
    });
    component.applica({
      kind: 'X',
      gameId: 1,
      treasureId: 3,
      name: 'Anna',
      x: 20,
      y: 20,
      value: 200,
    });

    expect(component.cronaca()[0].testo).toContain('X');
    expect(component.cronaca()[1].testo).toContain('+100');
    expect(component.cronaca()[2].testo).toContain('tesoro 50');
    expect(component.cronaca()).toHaveLength(3);
  });

  it('uno snapshot pubblico dopo un evento non azzera la cronaca', () => {
    const fixture = TestBed.createComponent(CacciaTvComponent);
    const component = fixture.componentInstance;
    const snapshot = {
      gameId: 1,
      phase: 'PLAY',
      secondsLeft: 80,
      map: {},
      players: [
        { name: 'Anna', character: 'donna', x: 20, y: 20, direction: 'su', points: 0, treasures: 0, joined: true },
      ],
      found: [],
      remaining: 2,
    };

    // L'evento può arrivare prima del primo snapshot pubblico.
    component.applica({ kind: 'PHASE', gameId: 1, phase: 'PLAY' });
    component.applica({
      kind: 'X',
      gameId: 1,
      treasureId: 3,
      name: 'Anna',
      x: 20,
      y: 20,
      value: 200,
    });

    const dopoEventi = component.cronaca().map((riga) => riga.testo);
    component.applica(snapshot);
    component.applica({ ...snapshot, secondsLeft: 79 });

    expect(component.cronaca().map((riga) => riga.testo)).toEqual(dopoEventi);
    expect(component.cronaca()[0].testo).toContain('X');
    expect(component.cronaca()[1].testo).toBe('Via!');
  });

  it('la cronaca tiene solo gli ultimi cinque eventi', () => {
    const fixture = TestBed.createComponent(CacciaTvComponent);
    const component = fixture.componentInstance;
    for (let i = 1; i <= 6; i++) {
      component.applica({ kind: 'PHASE', gameId: 1, phase: 'PLAY' });
    }

    expect(component.cronaca()).toHaveLength(5);
    expect(component.cronaca()[0].testo).toBe('Via!');
  });

  it('un tesoro trovato aggiorna punti e X senza ricalcolarli in TV', () => {
    const fixture = TestBed.createComponent(CacciaTvComponent);
    const component = fixture.componentInstance;
    component.applica({
      gameId: 1,
      phase: 'PLAY',
      secondsLeft: 90,
      map: {},
      players: [
        { name: 'Anna', character: 'donna', x: 20, y: 20, direction: 'su', points: 0, treasures: 0, joined: true },
      ],
      found: [],
      remaining: 2,
    });

    component.applica({
      kind: 'TREASURE_FOUND',
      gameId: 1,
      treasureId: 2,
      name: 'Anna',
      x: 20,
      y: 20,
      value: 100,
      points: 100,
      treasures: 1,
      remaining: 1,
    });

    expect(component.classifica()[0].points).toBe(100);
    expect(component.classifica()[0].treasures).toBe(1);
    expect(component.trovati()[0].id).toBe(2);
    expect(component.rimasti()).toBe(1);
  });

  it('salva la classifica anche per un tesoro visto solo nello snapshot', () => {
    // C-4 sotto carico: il tesoro arriva prima che lo snapshot sia applicato,
    // quindi l'evento non passa più dal ramo `tesoro()` e la classifica del
    // server restava a zero. Lo snapshot deve salvare gli id non ancora salvati,
    // una volta sola.
    let salvataggi = 0;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [CacciaTvComponent],
      providers: [
        {
          provide: CacciaApiService,
          useValue: {
            saveScoreboard: () => ({
              subscribe: (observer: any) => {
                salvataggi += 1;
                observer.next({ saved: 1, gameId: 1 });
              },
            }),
          },
        },
        { provide: CacciaAudioCues, useValue: { handle: vi.fn() } },
        { provide: ReliabilityService, useValue: {} },
        { provide: WebSocketService, useValue: { connectedAt$: EMPTY, cacciaPublic$: EMPTY } },
      ],
    });
    const component = TestBed.createComponent(CacciaTvComponent).componentInstance;
    const snapshot = {
      gameId: 1,
      phase: 'PLAY',
      secondsLeft: 120,
      map: {},
      players: [{ name: 'Anna', points: 200, treasures: 1 }],
      found: [{ id: 5, name: 'Anna', x: 1, y: 1, value: 200, foundAt: 1 }],
      remaining: 2,
    };

    component.applica({ ...snapshot });
    expect(salvataggi).toBe(1);

    // Lo stesso snapshot che si ripete (riconnessione) non risalva due volte.
    component.applica({ ...snapshot });
    expect(salvataggi).toBe(1);
  });

  it('ritenta il salvataggio della classifica quando la richiesta cade', () => {
    // C-4 sotto carico: un solo POST perso lasciava i punti del tesoro fuori dal
    // tabellone del server. Il salvataggio deve riprovare da solo.
    vi.useFakeTimers();
    try {
      let attempts = 0;
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [CacciaTvComponent],
        providers: [
          {
            provide: CacciaApiService,
            useValue: {
              saveScoreboard: () => ({
                subscribe: (observer: any) => {
                  attempts += 1;
                  if (attempts < 3) observer.error(new Error('rete'));
                  else observer.next({ saved: 1, gameId: 1 });
                },
              }),
            },
          },
          { provide: CacciaAudioCues, useValue: { handle: vi.fn() } },
          { provide: ReliabilityService, useValue: {} },
          // Il cambio di modulo fa partire `ngOnInit`: lo stream deve esistere.
          { provide: WebSocketService, useValue: { connectedAt$: EMPTY, cacciaPublic$: EMPTY } },
        ],
      });
      const component = TestBed.createComponent(CacciaTvComponent).componentInstance;

      (component as any).salvaClassifica(7);
      expect(attempts).toBe(1);
      vi.advanceTimersByTime(500);
      expect(attempts).toBe(2);
      vi.advanceTimersByTime(1_000);
      expect(attempts).toBe(3);

      // Esauriti i ritentativi l'id si libera: il prossimo tesoro risalva.
      (component as any).salvaClassifica(7);
      expect(attempts).toBe(4);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('CacciaTvComponent — mappa dentro il bonus', () => {
  let api: {
    state: ReturnType<typeof vi.fn>;
    pause: ReturnType<typeof vi.fn>;
    resume: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    saveScoreboard: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    const ok = () => ({ subscribe: () => undefined });
    api = {
      state: vi.fn(() => ({ subscribe: () => undefined })),
      pause: vi.fn(ok),
      resume: vi.fn(ok),
      stop: vi.fn(ok),
      saveScoreboard: vi.fn(ok),
    };
    TestBed.configureTestingModule({
      imports: [CacciaTvComponent],
      providers: [
        { provide: CacciaApiService, useValue: api },
        { provide: CacciaAudioCues, useValue: { handle: vi.fn() } },
        { provide: ReliabilityService, useValue: { start: async () => true } },
        {
          provide: WebSocketService,
          useValue: {
            connectedAt$: EMPTY,
            cacciaPublic$: new Subject(),
            subscribeToCaccia: vi.fn(),
          },
        },
      ],
    });
  });

  function mount() {
    const fixture = TestBed.createComponent(CacciaTvComponent);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameIdOverride', 7);
    fixture.componentRef.setInput('embedded', true);
    const finished = vi.fn();
    const points = vi.fn();
    component.finished.subscribe(finished);
    component.points.subscribe(points);
    fixture.detectChanges();
    return { fixture, component, finished, points };
  }

  const snapshot = (overrides: Record<string, unknown> = {}) => ({
    gameId: 7,
    phase: 'PLAY',
    secondsLeft: 120,
    theme: 'neon-cyberpunk',
    map: {},
    players: [
      { name: 'Anna', character: 'donna', x: 20, y: 20, direction: 'su', points: 300, treasures: 2, joined: true },
      { name: 'Bruno', character: 'uomo', x: 10, y: 10, direction: 'giu', points: 100, treasures: 1, joined: true },
    ],
    found: [],
    remaining: 3,
    ...overrides,
  });

  it('alla FINE chiude il bonus con i punti della mappa, una volta sola', () => {
    vi.useFakeTimers();
    try {
      const { component, finished, points } = mount();

      component.applica(snapshot());
      component.applica({ kind: 'PHASE', gameId: 7, phase: 'FINE' });

      // Il reveal della classifica resta in scena prima della chiusura.
      expect(finished).not.toHaveBeenCalled();
      vi.advanceTimersByTime(6000);
      expect(points).toHaveBeenCalledTimes(1);
      expect(points).toHaveBeenCalledWith([
        { playerName: 'Anna', score: 300 },
        { playerName: 'Bruno', score: 100 },
      ]);
      expect(finished).toHaveBeenCalledTimes(1);

      // Un secondo evento di FINE non chiude due volte.
      component.applica({ kind: 'PHASE', gameId: 7, phase: 'FINE' });
      vi.advanceTimersByTime(6000);
      expect(finished).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('se riparte con il server già in FINE paga i punti una volta sola', async () => {
    vi.useFakeTimers();
    try {
      api.state.mockReturnValue(of(snapshot({ phase: 'FINE', secondsLeft: 0, remaining: 0 })));
      const { component, finished, points } = mount();

      // La prima lettura dello stato riattacca la scena alla FINE del server.
      await vi.advanceTimersByTimeAsync(0);
      expect(component.fase()).toBe('FINE');
      expect(points).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(6000);
      expect(points).toHaveBeenCalledTimes(1);
      expect(points).toHaveBeenCalledWith([
        { playerName: 'Anna', score: 300 },
        { playerName: 'Bruno', score: 100 },
      ]);
      expect(finished).toHaveBeenCalledTimes(1);

      // Un secondo stato FINE non ripaga.
      component.applica(snapshot({ phase: 'FINE', secondsLeft: 0, remaining: 0 }));
      await vi.advanceTimersByTimeAsync(6000);
      expect(points).toHaveBeenCalledTimes(1);
      expect(finished).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('uno stato FINE vuoto (nessuna caccia aperta) non chiude il bonus', () => {
    vi.useFakeTimers();
    try {
      const { component, finished } = mount();

      // È il segnaposto che il server restituisce prima dell'avvio: la scena
      // monta, legge questo stato e non deve spegnere il bonus appena aperto.
      component.applica({ gameId: 7, phase: 'FINE', players: [], found: [], remaining: 0 });
      expect(finished).not.toHaveBeenCalled();

      component.applica(snapshot());
      component.applica({ kind: 'PHASE', gameId: 7, phase: 'FINE' });
      expect(finished).not.toHaveBeenCalled();
      vi.advanceTimersByTime(6000);
      expect(finished).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('nel bonus non riscrive la classifica generale', () => {
    const { component, fixture } = mount();

    component.applica(snapshot({
      found: [{ id: 1, name: 'Anna', x: 20, y: 20, value: 100, foundAt: 1 }],
    }));

    expect(api.saveScoreboard).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('la pausa del bonus ferma e riprende la caccia sul server', () => {
    const { component, fixture } = mount();
    component.applica(snapshot());

    fixture.componentRef.setInput('paused', true);
    fixture.detectChanges();
    expect(api.pause).toHaveBeenCalledWith(7);

    // La pausa non si ripete se il valore non cambia.
    fixture.componentRef.setInput('paused', true);
    fixture.detectChanges();
    expect(api.pause).toHaveBeenCalledTimes(1);

    component.applica({ kind: 'PHASE', gameId: 7, phase: 'PAUSA' });
    fixture.componentRef.setInput('paused', false);
    fixture.detectChanges();
    expect(api.resume).toHaveBeenCalledWith(7);
  });

  it('ignora lo stato di un’altra partita', () => {
    const { component, finished } = mount();

    component.applica(snapshot({ gameId: 9, phase: 'FINE' }));
    expect(component.fase()).toBe('LOBBY');
    expect(finished).not.toHaveBeenCalled();
  });
});
