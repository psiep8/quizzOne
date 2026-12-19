import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { KaraokeBonus } from './karaoke-bonus.component';
import { KaraokeManche, KaraokeService } from './karaoke.service';
import { WebSocketService } from '../../../core/websocket/web-socket.service';
import { AudioService } from '../../../core/services/audio.service';
import { FakeAudioService, FakeWebSocketService } from '../../../shared/testing/test-doubles';
import { BONUS_KARAOKE_BUZZ_SECONDS } from '../../../shared/models/scoring-rules';

const MANCHE: KaraokeManche = {
  manche: 1,
  punti: 100,
  titolo: 'La solitudine',
  artista: 'Laura Pausini',
  anno: 1993,
  file: '',
  offsetMs: 47250,
  testiPronti: true,
  righe: [
    { indice: 1, inizioMs: 0, testo: 'Chissà se tu mi penserai' },
    { indice: 2, inizioMs: 3940, testo: 'Se con i tuoi non parli mai' },
    { indice: 3, inizioMs: 7680, testo: 'Se ti nascondi come me' },
    { indice: 4, inizioMs: 11670, testo: 'Sfuggi gli sguardi e te ne stai' },
    { indice: 5, inizioMs: 15620, testo: 'Rinchiuso in camera e non vuoi mangiare' },
    { indice: 6, inizioMs: 20870, testo: 'Stringi forte al te il cuscino e' },
  ],
  risposte: [],
};

describe('KaraokeBonus — microfono conteso', () => {
  const richieste: number[] = [];

  beforeEach(async () => {
    richieste.length = 0;
    await TestBed.configureTestingModule({
      imports: [KaraokeBonus],
      providers: [
        { provide: WebSocketService, useClass: FakeWebSocketService },
        { provide: AudioService, useClass: FakeAudioService },
        {
          provide: KaraokeService,
          useValue: {
            getManches: (gameId: number) => {
              richieste.push(gameId);
              return of([MANCHE]);
            },
          },
        },
      ],
    }).compileComponents();
  });

  const STEAL_RESUME = {
    manche: 1,
    phase: 'STEAL',
    secondsLeft: 12,
    stopIndex: 3,
    stopAtMs: 9000,
    buzzAttempt: 1,
    micPlayer: null,
    blocked: [],
    scores: [],
  };

  function mount(gameId = 1, resume: any = STEAL_RESUME) {
    const fixture = TestBed.createComponent(KaraokeBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', gameId);
    fixture.componentRef.setInput('players', ['Anna', 'Bruno']);
    fixture.componentRef.setInput('preview', true);
    fixture.componentRef.setInput('resume', resume);

    const results: Array<{ playerName: string; score: number }> = [];
    component.result.subscribe((result) => results.push(result));
    fixture.detectChanges();
    return { fixture, component, results };
  }

  it('PP-06: la manche mostra la copertina con il fallback condiviso', () => {
    const { fixture, component } = mount();
    const song = component.song();
    expect(song).toBeTruthy();
    const cover = fixture.nativeElement.querySelector('.karaoke-cover .track-cover-fallback') as HTMLElement;
    expect(cover).toBeTruthy();
    expect(cover.textContent).toContain(song!.titolo);
    expect(cover.getAttribute('aria-label')).toContain('Copertina non disponibile');
    fixture.destroy();
  });

  it('il primo che prenota prende il microfono e la regia assegna i punti', () => {
    const { fixture, component, results } = mount();
    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;

    expect(component.phase()).toBe('STEAL');
    ws.status$.next({ action: 'KARAOKE_ACTION', playerName: 'Anna', manche: 1 });
    fixture.detectChanges();

    expect(component.phase()).toBe('JUDGE');
    expect(component.micPlayer()).toBe('Anna');
    expect(component.answerLines().map((line) => line.testo)).toEqual([
      'Rinchiuso in camera e non vuoi mangiare',
      'Stringi forte al te il cuscino e',
    ]);

    ws.status$.next({
      action: 'ADMIN_KARAOKE_RESULT',
      manche: 1,
      playerName: 'Anna',
      result: 'CORRECT',
    });
    fixture.detectChanges();

    expect(component.phase()).toBe('REVEAL');
    expect(results).toEqual([{ playerName: 'Anna', score: 100 }]);

    fixture.destroy();
  });

  it('dopo un CORRETTO il cronometro del verdetto non riapre la manche', () => {
    vi.useFakeTimers();
    const { fixture, component } = mount(1, { ...STEAL_RESUME, secondsLeft: 60 });
    // Serata vera: il cronometro del giudizio è quello che scadeva un secondo
    // dopo il CORRETTO e faceva saltare la manche successiva.
    fixture.componentRef.setInput('preview', false);
    fixture.detectChanges();
    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;

    ws.status$.next({ action: 'KARAOKE_ACTION', playerName: 'Anna', manche: 1 });
    fixture.detectChanges();
    expect(component.phase()).toBe('JUDGE');

    ws.status$.next({
      action: 'ADMIN_KARAOKE_RESULT',
      manche: 1,
      playerName: 'Anna',
      result: 'CORRECT',
    });
    fixture.detectChanges();
    expect(component.phase()).toBe('REVEAL');
    expect(component.reveal()?.heading).toContain('CORRETTO');

    // Il vecchio tick del giudizio arrivava qui e sovrascriveva il reveal.
    vi.advanceTimersByTime(1500);
    fixture.detectChanges();
    expect(component.phase()).toBe('REVEAL');
    expect(component.reveal()?.heading).toContain('CORRETTO');

    fixture.destroy();
    vi.useRealTimers();
  });

  it('quando nessun tavolo indovina, il cronometro non riapre il reveal', () => {
    vi.useFakeTimers();
    const { fixture, component } = mount(1, { ...STEAL_RESUME, secondsLeft: 60 });
    fixture.componentRef.setInput('preview', false);
    fixture.detectChanges();
    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;

    ws.status$.next({ action: 'KARAOKE_ACTION', playerName: 'Anna', manche: 1 });
    fixture.detectChanges();
    component.judge('WRONG');
    fixture.detectChanges();
    expect(component.phase()).toBe('STEAL');

    ws.status$.next({ action: 'KARAOKE_ACTION', playerName: 'Bruno', manche: 1 });
    fixture.detectChanges();
    component.judge('WRONG');
    fixture.detectChanges();
    expect(component.reveal()?.heading).toContain('NESSUN TAVOLO');

    vi.advanceTimersByTime(1500);
    fixture.detectChanges();
    expect(component.phase()).toBe('REVEAL');
    expect(component.reveal()?.heading).toContain('NESSUN TAVOLO');

    fixture.destroy();
    vi.useRealTimers();
  });

  it('chi sbaglia non perde punti, resta fuori e il microfono torna libero', () => {
    const { fixture, component, results } = mount();
    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;

    ws.status$.next({ action: 'KARAOKE_ACTION', playerName: 'Anna', manche: 1 });
    fixture.detectChanges();
    component.judge('WRONG');

    expect(component.phase()).toBe('STEAL');
    expect(component.micPlayer()).toBeNull();
    expect(component.blocked()).toEqual(['Anna']);
    expect(results).toEqual([]);

    // Un secondo tocco di Anna non riapre il microfono.
    ws.status$.next({ action: 'KARAOKE_ACTION', playerName: 'Anna', manche: 1 });
    fixture.detectChanges();
    expect(component.phase()).toBe('STEAL');

    // Tocca a Bruno: il telefono si riarma perché la prenotazione è nuova.
    ws.status$.next({ action: 'KARAOKE_ACTION', playerName: 'Bruno', manche: 1 });
    fixture.detectChanges();
    expect(component.phase()).toBe('JUDGE');
    expect(component.micPlayer()).toBe('Bruno');

    component.judge('WRONG');
    expect(component.phase()).toBe('REVEAL');
    expect(component.reveal()?.heading).toContain('NESSUN TAVOLO');

    fixture.destroy();
  });

  it('in prova il banco prenota da solo e la regia assegna i punti', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(KaraokeBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', ['Anna', 'Bruno']);
    fixture.componentRef.setInput('preview', true);
    fixture.componentRef.setInput('regia', true);
    fixture.componentRef.setInput('resume', { ...STEAL_RESUME });
    const results: Array<{ playerName: string; score: number }> = [];
    component.result.subscribe((result) => results.push(result));
    fixture.detectChanges();

    // Senza telefoni la demo si fermava su «TEMPO SCADUTO»: il banco prenota.
    vi.advanceTimersByTime(1300);
    fixture.detectChanges();
    expect(component.phase()).toBe('JUDGE');
    expect(component.micPlayer()).toBe('Anna');

    const good = fixture.nativeElement.querySelector('.karaoke-good') as HTMLButtonElement | null;
    expect(good).not.toBeNull();
    good!.click();
    fixture.detectChanges();

    expect(component.phase()).toBe('REVEAL');
    expect(results).toEqual([{ playerName: 'Anna', score: 100 }]);

    fixture.destroy();
    vi.useRealTimers();
  });

  it('in prova dopo uno sbagliato prenota l’altro tavolo', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(KaraokeBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', []);
    fixture.componentRef.setInput('preview', true);
    fixture.componentRef.setInput('resume', { ...STEAL_RESUME });
    fixture.detectChanges();

    vi.advanceTimersByTime(1300);
    fixture.detectChanges();
    expect(component.micPlayer()).toBe('TAVOLO DEMO 1');

    component.judge('WRONG');
    fixture.detectChanges();
    expect(component.phase()).toBe('STEAL');

    vi.advanceTimersByTime(1300);
    fixture.detectChanges();
    expect(component.phase()).toBe('JUDGE');
    expect(component.micPlayer()).toBe('TAVOLO DEMO 2');

    fixture.destroy();
    vi.useRealTimers();
  });

  it('in prova senza telefoni prenota un tavolo finto', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(KaraokeBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', []);
    fixture.componentRef.setInput('preview', true);
    fixture.componentRef.setInput('resume', { ...STEAL_RESUME });
    fixture.detectChanges();

    vi.advanceTimersByTime(1300);
    fixture.detectChanges();

    expect(component.phase()).toBe('JUDGE');
    expect(component.micPlayer()).toBe('TAVOLO DEMO 1');

    fixture.destroy();
    vi.useRealTimers();
  });

  it('la scadenza della prenotazione chiude la manche senza punti e passa alla successiva', () => {
    vi.useFakeTimers();
    const { fixture, component } = mount(1, { ...STEAL_RESUME, secondsLeft: 1 });

    vi.advanceTimersByTime(1000);
    fixture.detectChanges();
    expect(component.phase()).toBe('REVEAL');
    expect(component.reveal()?.heading).toContain('TEMPO SCADUTO');

    // Una sola manche nel banco: il reveal chiude il karaoke.
    vi.advanceTimersByTime(1400);
    fixture.detectChanges();
    expect(component.phase()).toBe('FINALE');

    fixture.destroy();
    vi.useRealTimers();
  });

  it('la pausa ferma il conto alla rovescia e la ripresa lo riarma', () => {
    vi.useFakeTimers();
    const { fixture, component } = mount(1, { ...STEAL_RESUME, secondsLeft: 2 });
    // Serata vera, senza banco di prova: qui conta la scadenza della prenotazione.
    fixture.componentRef.setInput('preview', false);
    fixture.detectChanges();

    component.paused = true;
    vi.advanceTimersByTime(5000);
    fixture.detectChanges();
    expect(component.phase()).toBe('STEAL');
    expect(component.secondsLeft()).toBe(2);

    component.paused = false;
    vi.advanceTimersByTime(1000);
    fixture.detectChanges();
    expect(component.secondsLeft()).toBe(1);

    vi.advanceTimersByTime(1000);
    fixture.detectChanges();
    expect(component.phase()).toBe('REVEAL');

    fixture.destroy();
    vi.useRealTimers();
  });

  it('la ripresa da un checkpoint di giudizio riapre il microfono', () => {
    const { fixture, component } = mount(1, {
      ...STEAL_RESUME,
      phase: 'JUDGE',
      secondsLeft: 10,
      micPlayer: 'Anna',
    });

    expect(component.phase()).toBe('JUDGE');
    expect(component.micPlayer()).toBe('Anna');
    expect(component.answerLines().length).toBeGreaterThan(0);

    fixture.destroy();
  });

  it('chiede le manche al server con il gameId della partita', () => {
    const { fixture } = mount(77);

    expect(richieste).toEqual([77]);

    fixture.destroy();
  });

  it('pubblica un tentativo nuovo a ogni riapertura delle prenotazioni', () => {
    const { fixture, component } = mount();
    const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;

    ws.status$.next({ action: 'KARAOKE_ACTION', playerName: 'Anna', manche: 1 });
    fixture.detectChanges();
    component.judge('WRONG');

    const state = ws.broadcasted
      .map((entry) => entry.body)
      .filter((body) => body.action === 'KARAOKE_STATE')
      .at(-1)?.state;
    expect(state.phase).toBe('STEAL');
    expect(state.buzzAttempt).toBe(2);
    expect(state.micPlayer).toBeNull();

    fixture.destroy();
  });

  it('in prova la clip usa lo stop vero, non un punto fisso', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(KaraokeBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', []);
    fixture.componentRef.setInput('preview', true);
    fixture.componentRef.setInput('resume', null);
    fixture.detectChanges();

    // Il banco parte dopo 200 ms: qui si controlla subito il punto scelto.
    vi.advanceTimersByTime(250);
    fixture.detectChanges();
    const song = component.songs[0];
    const stop = (component as any).chooseStop(song);
    expect((component as any).stopAtMs).toBe(stop);
    expect(component.stopIndex()).toBe((component as any).lineIndexAt(stop - 50));
    // Lo stop vero cade nella finestra 10–20 s della nuova regola, non a un
    // punto fisso scelto dal banco di prova.
    expect(stop).toBeGreaterThanOrEqual(10000);
    expect(stop).toBeLessThanOrEqual(20000);

    // E la clip si ferma davvero lì: dopo lo stop apre la prenotazione.
    vi.advanceTimersByTime(stop + 200);
    fixture.detectChanges();
    expect(component.phase()).toBe('STEAL');
    expect(component.clipTime()).toBe(stop);
    expect(component.activeLine()).toBe(component.stopIndex());

    fixture.destroy();
    vi.useRealTimers();
  });

  it('in prova la pausa ferma la clip e la ripresa non la fa saltare', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(KaraokeBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', []);
    fixture.componentRef.setInput('preview', true);
    fixture.componentRef.setInput('resume', null);
    fixture.detectChanges();

    vi.advanceTimersByTime(250);
    vi.advanceTimersByTime(2000);
    const before = component.clipTime();
    expect(before).toBeGreaterThan(1900);

    component.paused = true;
    vi.advanceTimersByTime(10000);
    expect(component.clipTime()).toBe(before);

    component.paused = false;
    vi.advanceTimersByTime(1000);
    expect(component.clipTime()).toBeGreaterThan(2900);
    expect(component.clipTime()).toBeLessThan(3100);
    expect(component.phase()).toBe('PLAYING');

    fixture.destroy();
    vi.useRealTimers();
  });

  it('clip mancante: salta la manche con un avviso e non resta bloccata', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(KaraokeBonus);
    const component = fixture.componentInstance;
    fixture.componentRef.setInput('gameId', 1);
    fixture.componentRef.setInput('players', ['Anna']);
    fixture.componentRef.setInput('preview', true);
    fixture.componentRef.setInput('resume', null);
    fixture.detectChanges();

    vi.advanceTimersByTime(250);
    fixture.detectChanges();
    expect(component.phase()).toBe('PLAYING');

    (component as any).skipMissingClip();
    fixture.detectChanges();
    expect(component.phase()).toBe('REVEAL');
    expect(component.reveal()?.heading).toContain('CLIP NON DISPONIBILE');
    expect(component.errore()).toContain('saltata');

    // Con una sola canzone in banca, saltata l'unica manche si va alla finale.
    vi.advanceTimersByTime(1500);
    fixture.detectChanges();
    expect(component.phase()).toBe('FINALE');

    fixture.destroy();
    vi.useRealTimers();
  });

  it('sceglie il fine riga più vicino al 50% della clip fra 10 e 20 secondi', () => {
    const { fixture, component } = mount();
    const tempi = [0, 2500, 5000, 7500, 10000, 12500, 15000, 17500, 20000, 22500, 25000, 27500];
    const lunga: KaraokeManche = {
      ...MANCHE,
      righe: tempi.map((inizioMs, index) => ({ indice: index + 1, inizioMs, testo: `Riga ${index + 1}` })),
    };

    const stop = (component as any).chooseStop(lunga);

    // Il fine riga della quinta riga (prima della sesta a 15,0 s) è a 14,88 s:
    // è il più vicino al bersaglio di 15 s, con 4 righe prima e 2 dopo.
    expect(stop).toBe(15000 - 120);
    expect(stop).toBeGreaterThanOrEqual(10000);
    expect(stop).toBeLessThanOrEqual(20000);
    fixture.destroy();
  });

  it('ignora i fine riga con meno di 4 righe prima e sceglie il più vicino a metà clip', () => {
    const { fixture, component } = mount();
    const tempi = [0, 7000, 14000, 15000, 16000, 17500, 20000, 23000, 26000];
    const song: KaraokeManche = {
      ...MANCHE,
      righe: tempi.map((inizioMs, index) => ({ indice: index + 1, inizioMs, testo: `Riga ${index + 1}` })),
    };

    const stop = (component as any).chooseStop(song);

    // 14,88 s sarebbe vicino al bersaglio, ma ha solo 3 righe prima; il primo
    // fine riga valido è dopo la quarta riga (15,88 s), ancora dentro 10–20 s.
    expect(stop).toBeGreaterThanOrEqual(10000);
    expect(stop).toBeLessThanOrEqual(20000);
    expect(stop).toBe(16000 - 120);
    fixture.destroy();
  });

  it('non sceglie un fine riga oltre 20 secondi se ce n’è uno valido fra 10 e 20', () => {
    const { fixture, component } = mount();
    const tempi = [0, 3000, 6000, 9000, 12000, 15000, 18000, 24000, 27000, 29500];
    const song: KaraokeManche = {
      ...MANCHE,
      righe: tempi.map((inizioMs, index) => ({ indice: index + 1, inizioMs, testo: `Riga ${index + 1}` })),
    };

    const stop = (component as any).chooseStop(song);

    expect(stop).toBeGreaterThanOrEqual(10000);
    expect(stop).toBeLessThanOrEqual(20000);
    expect(stop).toBeLessThan(song.righe[6].inizioMs);
    fixture.destroy();
  });

  it('il cronometro del verdetto usa gli stessi secondi del manuale', () => {
    vi.useFakeTimers();
    try {
      const { fixture, component } = mount(1, { ...STEAL_RESUME, secondsLeft: 12 });
      fixture.componentRef.setInput('preview', false);
      fixture.detectChanges();
      const ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;

      ws.status$.next({ action: 'KARAOKE_ACTION', playerName: 'Anna', manche: 1 });
      fixture.detectChanges();

      expect(component.phase()).toBe('JUDGE');
      expect(component.secondsLeft()).toBe(BONUS_KARAOKE_BUZZ_SECONDS);
      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('la ripresa durante la clip riparte dal punto salvato e si ferma allo stop', () => {
    vi.useFakeTimers();
    try {
      const fixture = TestBed.createComponent(KaraokeBonus);
      const component = fixture.componentInstance;
      fixture.componentRef.setInput('gameId', 1);
      fixture.componentRef.setInput('players', ['Anna', 'Bruno']);
      fixture.componentRef.setInput('preview', true);
      fixture.componentRef.setInput('resume', {
        ...STEAL_RESUME,
        phase: 'PLAYING',
        secondsLeft: 0,
        clipTime: 4000,
        stopAtMs: 9000,
        stopIndex: 3,
        savedAt: Date.now(),
      });
      const checkpoints: any[] = [];
      component.checkpoint.subscribe((value) => checkpoints.push(value));
      fixture.detectChanges();

      expect(component.phase()).toBe('PLAYING');
      expect(component.clipTime()).toBeGreaterThanOrEqual(4000);
      expect(component.activeLine()).toBeGreaterThanOrEqual(0);

      vi.advanceTimersByTime(5100);
      fixture.detectChanges();
      expect(component.phase()).toBe('STEAL');
      expect(component.clipTime()).toBe(9000);
      // Il punto della clip è arrivato al server col checkpoint.
      expect(checkpoints.some((checkpoint) => checkpoint.clipTime > 0)).toBe(true);
      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('la ripresa dalla finale chiude il karaoke senza rigiocare le manche', () => {
    vi.useFakeTimers();
    try {
      const fixture = TestBed.createComponent(KaraokeBonus);
      const component = fixture.componentInstance;
      fixture.componentRef.setInput('gameId', 1);
      fixture.componentRef.setInput('players', ['Anna']);
      fixture.componentRef.setInput('preview', true);
      fixture.componentRef.setInput('resume', {
        ...STEAL_RESUME,
        phase: 'FINALE',
        secondsLeft: 0,
        scores: [{ playerName: 'Anna', score: 100 }],
      });
      const finished: number[] = [];
      component.finished.subscribe(() => finished.push(1));
      fixture.detectChanges();

      expect(component.phase()).toBe('FINALE');
      expect(component.totals()).toEqual([{ playerName: 'Anna', score: 100 }]);
      vi.advanceTimersByTime(3100);
      expect(finished).toHaveLength(1);
      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('la finale salva la durata e riprende col tempo rimasto', () => {
    vi.useFakeTimers();
    try {
      const first = mount(1, { ...STEAL_RESUME });
      const checkpoints: any[] = [];
      first.component.checkpoint.subscribe((checkpoint) => checkpoints.push(checkpoint));
      (first.component as any).finale();
      const saved = checkpoints.at(-1);
      expect(saved.finaleDelayMs).toBe(3000);
      first.fixture.destroy();

      const fixture = TestBed.createComponent(KaraokeBonus);
      const component = fixture.componentInstance;
      fixture.componentRef.setInput('gameId', 1);
      fixture.componentRef.setInput('players', ['Anna']);
      fixture.componentRef.setInput('preview', true);
      fixture.componentRef.setInput('resume', {
        ...saved,
        savedAt: Date.now() - 2000,
      });
      const finished: number[] = [];
      component.finished.subscribe(() => finished.push(1));
      fixture.detectChanges();

      vi.advanceTimersByTime(900);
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
      const first = mount(1, { ...STEAL_RESUME });
      const checkpoints: any[] = [];
      first.component.checkpoint.subscribe((checkpoint) => checkpoints.push(checkpoint));
      (first.component as any).finale();
      vi.advanceTimersByTime(1000);
      first.fixture.componentRef.setInput('paused', true);
      first.fixture.detectChanges();
      const saved = checkpoints.at(-1);
      expect(saved.paused).toBe(true);
      expect(saved.finaleDelayMs).toBe(2000);
      first.fixture.destroy();

      // La TV si ricarica dopo un minuto, ancora in pausa: il tempo fermo non conta.
      vi.advanceTimersByTime(60000);
      const fixture = TestBed.createComponent(KaraokeBonus);
      const component = fixture.componentInstance;
      fixture.componentRef.setInput('gameId', 1);
      fixture.componentRef.setInput('players', ['Anna']);
      fixture.componentRef.setInput('preview', true);
      fixture.componentRef.setInput('resume', saved);
      fixture.componentRef.setInput('paused', true);
      const finished: number[] = [];
      component.finished.subscribe(() => finished.push(1));
      fixture.detectChanges();

      expect(component.phase()).toBe('FINALE');
      vi.advanceTimersByTime(10000);
      expect(finished).toHaveLength(0);

      fixture.componentRef.setInput('paused', false);
      fixture.detectChanges();
      vi.advanceTimersByTime(1900);
      expect(finished).toHaveLength(0);
      vi.advanceTimersByTime(200);
      expect(finished).toHaveLength(1);
      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });
});
