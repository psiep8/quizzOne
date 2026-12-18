import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { vi } from 'vitest';

import { CacciaPlayComponent } from './caccia-play.component';
import { CacciaApiService } from '../../../core/services/caccia-api.service';
import { CacciaAudioCues } from '../../../core/services/caccia-audio-cues';
import { ReliabilityService } from '../../../core/services/reliability.service';
import { WebSocketService } from '../../../core/websocket/web-socket.service';

describe('CacciaPlayComponent — vista privata', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CacciaPlayComponent],
      providers: [
        { provide: CacciaApiService, useValue: {} },
        { provide: CacciaAudioCues, useValue: { handle: vi.fn() } },
        { provide: ReliabilityService, useValue: {} },
        {
          provide: WebSocketService,
          useValue: {
            cacciaPrivate$: new Subject<any>(),
            connectedAt$: new Subject<number>(),
            sendCacciaJoin: vi.fn(() => true),
          },
        },
        { provide: Router, useValue: { navigateByUrl: vi.fn() } },
      ],
    });
  });

  it('prende punti e tesori dal server, non dal movimento locale', () => {
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance;

    component.applica({
      gameId: 1,
      type: 'CACCIA',
      action: 'CACCIA_POSITION',
      phase: 'PLAY',
      secondsLeft: 100,
      theme: 'sunset-pop',
      character: 'donna',
      points: 150,
      treasures: 2,
      x: 50,
      y: 50,
      direction: 'destra',
      corrected: false,
    });

    expect(component.punti()).toBe(150);
    expect(component.tesori()).toBe(2);
    expect(component.fase()).toBe('PLAY');
    expect(component.secondi()).toBe(100);
    expect(component.tema()).toBe('sunset-pop');
    expect(component.personaggio()).toBe('donna');
  });

  it('C-4b: dopo un refresh riprende dalla posizione del server e resta dentro', () => {
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance as any;

    // La vista privata di `GET /caccia/state` dopo un reload: nessun elenco
    // pubblico, ma posizione, `joined` e `lastSeq` del server. Prima del fix
    // `entrato` restava false, il joystick non mandava posizioni e
    // `posizioneDalServer` non diventava mai true.
    component.applica({
      gameId: 1,
      type: 'CACCIA',
      action: 'CACCIA_POSITION',
      phase: 'PLAY',
      secondsLeft: 90,
      points: 250,
      treasures: 1,
      joined: true,
      x: 123.5,
      y: 45.5,
      direction: 'destra',
      corrected: false,
      lastSeq: 87,
    });

    expect(component.entrato()).toBe(true);
    expect(component.posizioneDalServer).toBe(true);
    expect(component.body.x).toBe(123.5);
    expect(component.body.y).toBe(45.5);
    expect(component.body.direction).toBe('destra');
    // Il contatore riparte dall'ultimo `seq` del server: altrimenti il primo
    // movimento verrebbe rifiutato come «stale» finché non lo supera.
    expect(component.seq).toBe(87);
  });

  it('prima dell’AVVIA mostra l’attesa, non una partita finita; la LOBBY porta il tempo', () => {
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance;

    component.applica({
      gameId: 1, type: 'CACCIA', action: 'CACCIA_STATE', phase: 'FINE', active: false,
      players: [], found: [], remaining: 0, secondsLeft: 0,
    });
    expect(component.fase()).toBe('LOBBY');
    expect(component.inAttesa()).toBe(true);

    component.applica({
      gameId: 1, type: 'CACCIA', action: 'CACCIA_EVENT', kind: 'PHASE',
      phase: 'LOBBY', secondsLeft: 180, durationSeconds: 180, theme: 'neon-cyberpunk',
    });
    expect(component.inAttesa()).toBe(false);
    expect(component.secondi()).toBe(180);
    expect(component.tema()).toBe('neon-cyberpunk');
  });

  it('il caldo/freddo del server diventa la banda della targhetta e un bip', () => {
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance;
    const audio = TestBed.inject(CacciaAudioCues) as any;

    component.applica({
      gameId: 1,
      type: 'CACCIA',
      action: 'CACCIA_POSITION',
      phase: 'PLAY',
      secondsLeft: 100,
      points: 0,
      treasures: 0,
      x: 50,
      y: 50,
      direction: 'giu',
      corrected: false,
      hint: { hotCold: 'hot', compass: 'E' },
    });

    expect(component.caldoFreddo()).toBe('hot');
    expect(component.caldoLabel()).toBe('CALDO');
    expect(audio.handle).toHaveBeenCalledWith({ sound: 'cacciaCaldo' });
  });

  it('la targhetta del nome copre tutte le bande caldo/freddo e ignora la bussola', () => {
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance as any;
    const bande: Array<[string, string]> = [
      ['ice', 'GHIACCIO'],
      ['cold', 'FREDDO'],
      ['warm', 'TIEPIDO'],
      ['hot', 'CALDO'],
      ['here', 'QUI!'],
    ];
    for (const [banda, etichetta] of bande) {
      component.applica({
        gameId: 1,
        type: 'CACCIA',
        action: 'CACCIA_POSITION',
        phase: 'PLAY',
        secondsLeft: 100,
        points: 0,
        treasures: 0,
        x: 50,
        y: 50,
        direction: 'giu',
        corrected: false,
        hint: { hotCold: banda, compass: 'NO' },
      });
      expect(component.caldoFreddo()).toBe(banda);
      expect(component.caldoLabel()).toBe(etichetta);
    }
    expect('bussola' in component).toBe(false);
  });

  it('BUG-CACCIA-04: il join fallito si ritenta e l’errore sparisce al successo', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance;
    const ws = TestBed.inject(WebSocketService) as any;
    ws.sendCacciaJoin.mockReturnValueOnce(false).mockReturnValue(true);

    component.entra();
    expect(component.entrato()).toBe(false);
    expect(component.errore()).toBe('Join non inviato: attendi la connessione.');

    // Il socket si apre dopo il tocco: il retry entra da solo.
    vi.advanceTimersByTime(700);
    expect(component.entrato()).toBe(true);
    expect(component.errore()).toBeNull();

    fixture.destroy();
    vi.useRealTimers();
  });

  it('BUG-CACCIA-04: uno stato joined del server toglie l’avviso rimasto', () => {
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance;

    component.errore.set('Join non inviato: attendi la connessione.');
    component.applica({
      gameId: 1, type: 'CACCIA', action: 'CACCIA_POSITION', phase: 'PLAY',
      secondsLeft: 90, points: 100, treasures: 0, joined: true,
      x: 50, y: 50, direction: 'giu', corrected: false,
    });

    expect(component.entrato()).toBe(true);
    expect(component.errore()).toBeNull();
  });

  it('FF-11: disegna la vista camera da 90×42 m, non la mappa intera', () => {
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance as any;
    const draw = vi.fn();
    const ctx = {
      canvas: { width: 480, height: 224 },
      fillRect: vi.fn(), fillText: vi.fn(),
      save: vi.fn(), restore: vi.fn(), translate: vi.fn(), scale: vi.fn(),
      beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(), stroke: vi.fn(),
      moveTo: vi.fn(), lineTo: vi.fn(), closePath: vi.fn(), rect: vi.fn(),
      ellipse: vi.fn(), measureText: vi.fn(() => ({ width: 10 })),
    };

    component.ctx = ctx;
    component.chunks = { draw };
    component.body = { x: 70, y: 30, direction: 'giu' };
    component.camera = { x: 70, y: 30 };
    component.render({ widthM: 120, heightM: 60, slug: 'palata' });

    // La camera si aggancia al pixel logico: 70 m × 5,33 px/m → 69,9375 m.
    expect(draw).toHaveBeenCalledWith(ctx, 24.9375, 9, 480 / 90);
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 480, 224);
  });

  it('FF-11: in verticale il canvas da 240×400 dà una vista 45×75 m, non stirata', () => {
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance as any;
    const draw = vi.fn();
    const ctx = {
      canvas: { width: 240, height: 400 },
      fillRect: vi.fn(), fillText: vi.fn(),
      save: vi.fn(), restore: vi.fn(), translate: vi.fn(), scale: vi.fn(),
      beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(), stroke: vi.fn(),
      moveTo: vi.fn(), lineTo: vi.fn(), closePath: vi.fn(), rect: vi.fn(),
      ellipse: vi.fn(), measureText: vi.fn(() => ({ width: 10 })),
    };

    component.ctx = ctx;
    component.chunks = { draw };
    component.body = { x: 70, y: 30, direction: 'giu' };
    component.camera = { x: 70, y: 30 };
    component.render({ widthM: 120, heightM: 60, slug: 'palata' });

    // 240 px = 45 m, 400 px = 75 m: la camera si ferma al bordo alto della
    // mappa (metà vista = 37,5 m), quindi topM = 0 e la mappa non si allunga.
    expect(draw).toHaveBeenCalledWith(ctx, 47.4375, 0, 480 / 90);
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 240, 400);
  });

  it('una correzione del server sposta il corpo, non aggiunge punti', () => {
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance;

    component.applica({
      gameId: 1,
      type: 'CACCIA',
      action: 'CACCIA_POSITION',
      phase: 'PLAY',
      secondsLeft: 100,
      points: 150,
      treasures: 2,
      x: 52.5,
      y: 49.5,
      direction: 'sinistra',
      corrected: true,
      reason: 'wall',
    });

    expect(component.punti()).toBe(150);
    expect(component.tesori()).toBe(2);
  });

  it('la vista CACCIA_POSITION porta i forzieri visibili e le X già trovate', () => {
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance as any;

    // Fino al 10 dicembre questi due campi si leggevano solo nello snapshot
    // con `found`: nella vista privata il forziere non compariva e la X della
    // squadra restava invisibile.
    component.applica({
      gameId: 1,
      type: 'CACCIA',
      action: 'CACCIA_POSITION',
      phase: 'PLAY',
      secondsLeft: 90,
      points: 50,
      treasures: 1,
      joined: true,
      x: 60,
      y: 60,
      direction: 'giu',
      corrected: false,
      visibleTreasures: [{ id: 7, x: 72, y: 64, value: 100 }],
      found: [{ x: 55, y: 58 }, { y: 58 }],
    });

    expect(component.tesoriVisibili()).toEqual([{ id: 7, x: 72, y: 64, value: 100 }]);
    // La riga senza coordinate si scarta: non deve finire sul canvas.
    expect(component.tesoriTrovati()).toEqual([{ x: 55, y: 58 }]);
  });

  it('il forziere e la X della vista CACCIA_POSITION finiscono sul canvas', () => {
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance as any;
    component.applica({
      gameId: 1,
      type: 'CACCIA',
      action: 'CACCIA_POSITION',
      phase: 'PLAY',
      secondsLeft: 90,
      points: 50,
      treasures: 1,
      joined: true,
      x: 20,
      y: 20,
      direction: 'giu',
      corrected: false,
      visibleTreasures: [{ id: 7, x: 20, y: 20, value: 100 }],
      found: [{ x: 21, y: 19 }],
    });

    const canvas = { width: 480, height: 224 };
    const forziere = { canvas, fillRect: vi.fn(), strokeRect: vi.fn(), fillText: vi.fn(), measureText: vi.fn(() => ({ width: 10 })) };
    component.disegnaTesori(forziere, 0, 0);
    expect(forziere.fillRect).toHaveBeenCalled();

    const croce = { canvas, fillRect: vi.fn(), strokeRect: vi.fn() };
    component.disegnaTrovati(croce, 0, 0);
    expect(croce.strokeRect).toHaveBeenCalledWith(expect.any(Number), expect.any(Number), 12, 12);
  });

  it('la push del socket non riazzera il punto del server mentre la mappa carica', () => {
    const fixture = TestBed.createComponent(CacciaPlayComponent);
    const component = fixture.componentInstance as any;
    // Dopo un refresh: il server ha già dettato la posizione (x = 50) e la
    // mappa sta ancora caricando (map ancora null, slug in corso).
    component.posizioneDalServer = true;
    component.mappaInCorso = 'palata';

    // La push del socket arriva senza correzione: non chiama correggi, quindi
    // senza guardia la mappa ripartita dal via avrebbe sovrascritto il corpo.
    component.applica({
      gameId: 1, type: 'CACCIA', action: 'CACCIA_POSITION', phase: 'PLAY',
      secondsLeft: 100, points: 200, treasures: 1, x: 50, y: 50,
      direction: 'destra', corrected: false, lastSeq: 9, map: { slug: 'palata' },
    });

    expect(component.posizioneDalServer).toBe(true);
    expect(component.mappaInCorso).toBe('palata');
  });
});
