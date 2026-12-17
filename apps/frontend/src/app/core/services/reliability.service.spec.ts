import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ReliabilityService } from './reliability.service';
import { WebSocketService } from '../websocket/web-socket.service';

describe('ReliabilityService — checkpoint TV', () => {
  let service: ReliabilityService;
  let http: HttpTestingController;

  const isTvState = (url: string): boolean => url.endsWith('/tv-state');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: WebSocketService, useValue: {} },
      ],
    });
    service = TestBed.inject(ReliabilityService);
    http = TestBed.inject(HttpTestingController);

    // Solo la TV scrive checkpoint: ruolo, partita e token sono quelli di una
    // sessione già avviata.
    const tv = service as unknown as { role: string; gameId: number };
    tv.role = 'TV';
    tv.gameId = 1;
    service.sessionToken.set('token-tv');
  });

  afterEach(() => {
    localStorage.removeItem('quizzone.session.1.ADMIN');
    http.verify();
  });

  it('in sviluppo una TV lobby usa la sessione ADMIN dello stesso origin per le REST', () => {
    localStorage.setItem('quizzone.session.1.ADMIN', 'token-admin');

    // La TV non ha il segreto: la sua sessione è lobby, ma il banco di prova ha
    // aperto la regia nella stessa origine. I round devono poter partire.
    expect(service.token()).toBe('token-admin');

    // Una TV già regia continua a usare il proprio token.
    service.regia.set(true);
    expect(service.token()).toBe('token-tv');

    // Senza una regia abbinata non si prende nulla in prestito.
    service.regia.set(false);
    localStorage.removeItem('quizzone.session.1.ADMIN');
    expect(service.token()).toBe('token-tv');
  });

  it('dopo un 409 non ritenta lo stesso round e riprende col successivo', () => {
    service.saveTvCheckpoint({ mode: 'QUIZ', roundIndex: 3, revision: 1, state: {} });
    http.expectOne((req) => isTvState(req.url))
      .flush({ error: 'stale-checkpoint' }, { status: 409, statusText: 'Conflict' });

    // Il server ha già chiuso quel round: ogni altro invio sarebbe un altro 409.
    service.saveTvCheckpoint({ mode: 'QUIZ', roundIndex: 3, revision: 2, state: {} });
    http.expectNone((req) => isTvState(req.url));

    // Il round nuovo torna a salvarsi normalmente.
    service.saveTvCheckpoint({ mode: 'MUSIC', roundIndex: 4, revision: 3, state: {} });
    http.expectOne((req) => isTvState(req.url)).flush({ saved: true });
  });

  it('un errore diverso dal 409 non blocca i salvataggi dello stesso round', () => {
    service.saveTvCheckpoint({ mode: 'ARENA', roundIndex: 2, revision: 1, state: {} });
    http.expectOne((req) => isTvState(req.url))
      .flush({ error: 'offline' }, { status: 500, statusText: 'Server Error' });

    service.saveTvCheckpoint({ mode: 'ARENA', roundIndex: 2, revision: 2, state: {} });
    http.expectOne((req) => isTvState(req.url)).flush({ saved: true });
  });

  it('salva la sessione bonus con revisione contata dal servizio, non dall\'orologio', () => {
    const isBonusState = (url: string): boolean => url.endsWith('/bonus-state');
    // La revisione del server è molto avanti rispetto all'orologio locale:
    // se il servizio usasse Date.now(), il primo invio sarebbe nel passato.
    const serverRevision = Date.now() + 1_000_000;
    service.observeBonusRevision(serverRevision);
    service.saveBonusSession({
      act: 0, type: 'CASINO', status: 'STARTED',
      state: { manche: 1 }, scores: [{ playerName: 'Anna', score: 100 }], paused: false,
    });
    const first = http.expectOne((req) => isBonusState(req.url));
    expect(first.request.headers.get('X-Session-Token')).toBe('token-tv');
    expect(first.request.body.revision).toBe(serverRevision + 1);
    first.flush({ saved: true, revision: serverRevision + 1 });

    // Ogni checkpoint cresce di uno, senza saltare all'orologio.
    service.saveBonusSession({
      act: 0, type: 'CASINO', status: 'STARTED', state: { manche: 2 }, scores: [], paused: false,
    });
    const second = http.expectOne((req) => isBonusState(req.url));
    expect(second.request.body.revision).toBe(serverRevision + 2);
    second.flush({ saved: true, revision: serverRevision + 2 });
  });

  it('su 409 si allinea alla revisione del server e il checkpoint dopo passa', () => {
    const isBonusState = (url: string): boolean => url.endsWith('/bonus-state');
    service.saveBonusSession({
      act: 0, type: 'CAVALLO', status: 'STARTED', state: { phase: 'QUESTION' }, scores: [], paused: false,
    });
    const stale = http.expectOne((req) => isBonusState(req.url));
    expect(stale.request.body.revision).toBe(1);
    stale.flush({ error: 'stale-bonus-state', revision: 500 }, { status: 409, statusText: 'Conflict' });

    // Non si rimanda il payload vecchio: il prossimo parte dalla revisione server.
    service.saveBonusSession({
      act: 0, type: 'CAVALLO', status: 'STARTED', state: { phase: 'FINALE' }, scores: [], paused: false,
    });
    const fresh = http.expectOne((req) => isBonusState(req.url));
    expect(fresh.request.body.revision).toBe(501);
    fresh.flush({ saved: true, revision: 501 });
  });

  it('RIAVVIA manda la revisione raggiunta e il server riparte da quella', () => {
    const isBonusState = (url: string): boolean => url.endsWith('/bonus-state');
    service.observeBonusRevision(8);
    service.saveBonusSession({
      act: 0, type: 'CASINO', status: 'STARTED', state: { manche: 1 }, scores: [], paused: false,
    });
    const before = http.expectOne((req) => isBonusState(req.url));
    expect(before.request.body.revision).toBe(9);
    before.flush({ saved: true, revision: 9 });

    service.saveBonusSession({ act: 0, type: 'CASINO', status: 'STARTED', reset: true });
    const reset = http.expectOne((req) => isBonusState(req.url));
    expect(reset.request.body.reset).toBe(true);
    expect(reset.request.body.revision).toBe(9);
    reset.flush({ saved: true, revision: 10 });

    service.saveBonusSession({
      act: 0, type: 'CASINO', status: 'STARTED', state: { manche: 1 }, scores: [], paused: false,
    });
    const after = http.expectOne((req) => isBonusState(req.url));
    expect(after.request.body.revision).toBe(11);
    after.flush({ saved: true, revision: 11 });
  });

  it('RIAVVIA senza revisione vista fa ripartire il contatore dal nuovo 1', () => {
    const isBonusState = (url: string): boolean => url.endsWith('/bonus-state');
    service.saveBonusSession({ act: 0, type: 'CASINO', status: 'STARTED', reset: true });
    const reset = http.expectOne((req) => isBonusState(req.url));
    expect(reset.request.body.revision).toBeUndefined();
    reset.flush({ saved: true, revision: 1 });

    // Il segno d'avvio che segue deve superare la revisione del reset.
    service.saveBonusAct({ act: 0, type: 'CASINO', status: 'STARTED' });
    const marker = http.expectOne((req) => isBonusState(req.url));
    expect(marker.request.body.revision).toBe(2);
    marker.flush({ saved: true, revision: 2 });

    service.saveBonusSession({ act: 0, type: 'CASINO', status: 'STARTED', paused: true });
    const paused = http.expectOne((req) => isBonusState(req.url));
    expect(paused.request.body.revision).toBe(3);
    paused.flush({ saved: true, revision: 3 });
  });

  it('segno d’avvio, chiusura e pausa crescono di revisione e si allineano al 409', () => {
    const isBonusState = (url: string): boolean => url.endsWith('/bonus-state');
    service.saveBonusAct({ act: 0, type: 'CAVALLO', status: 'STARTED' });
    const start = http.expectOne((req) => isBonusState(req.url));
    expect(start.request.body).toMatchObject({ status: 'STARTED', revision: 1 });
    start.flush({ saved: true });

    service.saveBonusAct({ act: 0, type: 'CAVALLO', status: 'CLOSED' });
    const close = http.expectOne((req) => isBonusState(req.url));
    expect(close.request.body).toMatchObject({ status: 'CLOSED', revision: 2 });
    // Chiusura rifiutata come vecchia: il contatore resta e il prossimo invio cresce.
    close.flush({ saved: false });

    service.saveBonusAct({ act: 1, type: 'KARAOKE', status: 'STARTED' });
    const stale = http.expectOne((req) => isBonusState(req.url));
    expect(stale.request.body.revision).toBe(3);
    stale.flush({ error: 'stale-bonus-state', revision: 20 }, { status: 409, statusText: 'Conflict' });

    service.saveBonusSession({
      act: 1, type: 'KARAOKE', status: 'STARTED', state: { manche: 1 }, scores: [], paused: false,
    });
    const next = http.expectOne((req) => isBonusState(req.url));
    expect(next.request.body.revision).toBe(21);
    next.flush({ saved: true, revision: 21 });
  });
});
