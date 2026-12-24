import { readFileSync } from 'node:fs';
import { By } from '@angular/platform-browser';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { NEVER, of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';

import { GameComponent } from './game.component';
import { AiGeneratorService } from '../../core/services/ai-generator-service';
import { AudioService } from '../../core/services/audio.service';
import { GameService } from '../../core/services/game.service';
import { LeaderboardService } from '../../core/services/leaderboard.service';
import { PlayerAvatarService } from '../../core/services/player-avatar.service';
import { WebSocketService } from '../../core/websocket/web-socket.service';
import {
  FakeAiGeneratorService,
  FakeAudioService,
  FakeGameService,
  FakeWebSocketService,
} from '../../shared/testing/test-doubles';
import { FakeReliabilityService } from '../../shared/testing/test-doubles';
import { ReliabilityService } from '../../core/services/reliability.service';
import { DiagnosticLog } from '../../core/services/diagnostic-log';
import { RoundManagerService } from '../../core/services/round-manager.service';
import { GameModeService } from '../../core/services/game-mode-factory.service';
import { ButtonTestService } from '../../core/services/button-test.service';
import { FakeButtonTestService } from '../../shared/testing/fake-button-test.service';
import { FakeKaraokeService } from '../../shared/testing/fake-karaoke.service';
import { KaraokeService } from '../bonus/karaoke/karaoke.service';
import { CacciaApiService } from '../../core/services/caccia-api.service';
import { CacciaRegiaService } from '../../core/services/caccia-regia.service';
import { GamePhase } from '../../shared/enums/game-phase';
import { WsAction } from '../../shared/enums/ws-action';
import { bonusEntranceFor } from '../../shared/bonus-entrances';
import { BonusEntrance } from '../bonus/bonus-entrance/bonus-entrance.component';
import { GAME_TIMINGS, quizReadingMs } from '../../shared/models/game-timings';
import { QuizMode } from '../games/quiz/quiz.mode';
import { MusicMode } from '../games/song/music.mode';
import { ImageBlurMode } from '../games/image-blur/image-blur.mode';
import { WheelOfFortuneMode } from '../games/wheel-fortune/wheel-fortune.mode';
import { AzzardoMode } from '../games/azzardo/azzardo.mode';
import { UltimaSpiaggiaMode } from '../games/ultima-spiaggia/ultima-spiaggia.mode';
import { TennisBattleMode } from '../games/tennis-battle/tennis-battle.mode';

describe('GameComponent', () => {
  let component: GameComponent;
  let fixture: ComponentFixture<GameComponent>;
  let ws: FakeWebSocketService;
  let leaderboard: LeaderboardService;
  let reliability: FakeReliabilityService;

  beforeEach(async () => {
    localStorage.clear();
    // Ogni test è una scheda nuova: l'ingresso già visto non si trascina.
    sessionStorage.clear();

    await TestBed.configureTestingModule({
      imports: [GameComponent],
      providers: [
        provideNoopAnimations(),
        { provide: WebSocketService, useClass: FakeWebSocketService },
        { provide: ReliabilityService, useClass: FakeReliabilityService as any },
        { provide: GameService, useClass: FakeGameService },
        { provide: AiGeneratorService, useClass: FakeAiGeneratorService },
        { provide: AudioService, useClass: FakeAudioService },
        { provide: ButtonTestService, useClass: FakeButtonTestService },
        { provide: KaraokeService, useClass: FakeKaraokeService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GameComponent);
    component = fixture.componentInstance;
    ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;
    leaderboard = TestBed.inject(LeaderboardService);
    reliability = TestBed.inject(ReliabilityService) as unknown as FakeReliabilityService;

    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('Q-TRASV-07: il 3-2-1 suona tre tick e il bong del via', () => {
    const audio = TestBed.inject(AudioService) as unknown as FakeAudioService;
    audio.played.length = 0;
    vi.useFakeTimers();
    try {
      const stage = component as unknown as {
        stagePhase: { set(phase: string): void };
        onStagePhase(phase: string): void;
      };
      stage.stagePhase.set('breath');
      stage.onStagePhase('countdown');
      expect(audio.played.filter((evento) => evento === 'countdown-tick')).toHaveLength(1);
      vi.advanceTimersByTime(1000);
      expect(audio.played.filter((evento) => evento === 'countdown-tick')).toHaveLength(2);
      vi.advanceTimersByTime(1000);
      expect(audio.played.filter((evento) => evento === 'countdown-tick')).toHaveLength(3);
      stage.onStagePhase('live');
      expect(audio.played).toContain('countdown-bong');
    } finally {
      vi.useRealTimers();
    }
  });

  it('PP-08: il 3-2-1 recupera il tempo reale se il timer della pagina rallenta', () => {
    vi.useFakeTimers();
    try {
      const stage = component as unknown as {
        stagePhase: { set(phase: string): void };
        onStagePhase(phase: string): void;
      };
      stage.stagePhase.set('breath');
      stage.onStagePhase('countdown');
      expect(component.stageCountdown()).toBe(3);

      // Passano 1,5 s reali e arriva un tick da 1 s: la TV salta al numero giusto
      // (2,5 s totali → 1) invece di contare un tick alla volta (2).
      vi.setSystemTime(Date.now() + 1_500);
      vi.advanceTimersByTime(1_000);
      expect(component.stageCountdown()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('PP-08: l’attesa automatica recupera il tempo reale se i tick rallentano', async () => {
    vi.useFakeTimers();
    try {
      const tv = component as unknown as { startAutoAdvance(): void };
      const next = vi.spyOn(component, 'adminNextRound').mockImplementation(() => {});
      tv.startAutoAdvance();
      expect(component.autoAdvanceSeconds()).toBe(30);

      vi.setSystemTime(Date.now() + 10_500);
      await vi.advanceTimersByTimeAsync(1_000);
      expect(component.autoAdvanceSeconds()).toBeLessThanOrEqual(20);

      vi.setSystemTime(Date.now() + 25_000);
      await vi.advanceTimersByTimeAsync(1_000);
      expect(next).toHaveBeenCalled();
      expect(component.autoAdvanceSeconds()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('PP-08: il timer della pausa d’atto recupera il tempo reale e non conta i tick', () => {
    vi.useFakeTimers();
    try {
      component.currentGameId.set(1);
      component.setActPauseSeconds(180);
      (component as any).startActPause();
      expect(component.actPauseLeft()).toBe(180);

      vi.setSystemTime(Date.now() + 10_500);
      vi.advanceTimersByTime(1_000);
      expect(component.actPauseLeft()).toBeLessThanOrEqual(170);
      component.resumeAct();
    } finally {
      vi.useRealTimers();
    }
  });

  it('Timeline senza ticchettio: la TV non accende il clock del timer', () => {
    const tv = component as unknown as {
      roundClockApplies(mode: any): boolean;
    };
    component.timer.set(30);
    const timeline = { type: 'TIMELINE', timerDuration: 30, isRevealed: () => false };
    const quiz = { type: 'QUIZ', timerDuration: 30, isRevealed: () => false };

    // Il sottofondo «Orologeria» ha già il suo battito: niente doppio tic.
    expect(tv.roundClockApplies(timeline)).toBe(false);
    expect(tv.roundClockApplies(quiz)).toBe(true);
  });

  it('non accende il battito prima che la partita cominci', async () => {
    const audio = TestBed.inject(AudioService) as unknown as FakeAudioService;
    expect(audio.played).not.toContain('heartbeat');
    expect(audio.played.some((evento) => evento.startsWith('suspense-'))).toBe(false);
  });

  it('N-01: la lobby genera il codice da sola e mostra il QR della regia', async () => {
    component.phase.set('IDLE');
    component.currentGameId.set(7);
    reliability.pairingStatusResult = { code: null, expiresAt: 0, ttlSeconds: 300 };
    reliability.requestPairingCodeResult = {
      code: '654321',
      ttlSeconds: 300,
      expiresAt: Date.now() + 300_000,
    };

    await component.ensurePairingCode();

    expect(component.pairingCode()).toBe('654321');
    expect(component.adminPairUrl()).toContain('/admin?pair=654321');
    expect(component.pairingCountdown()).toBeGreaterThan(290);
  });

  it('N-01: la TV riprova la sessione iniziale senza reload', async () => {
    vi.useFakeTimers();
    try {
      reliability.startFailures = 2;
      reliability.started.length = 0;

      void (component as any).openTvSession(3);
      await vi.advanceTimersByTimeAsync(10_000);

      expect(reliability.started.map((entry) => entry.gameId)).toEqual([3, 3, 3]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('N-01: se il backend resta giù la sessione si riapre da sola', async () => {
    vi.useFakeTimers();
    try {
      reliability.startFailures = 100;
      void (component as any).openTvSession(4);
      await vi.advanceTimersByTimeAsync(20_000);

      // Dopo i primi tentativi rapidi il recupero continua a ogni giro.
      expect(reliability.started.length).toBeGreaterThan(3);

      const ensure = vi.spyOn(component, 'ensurePairingCode').mockResolvedValue(undefined);
      reliability.startFailures = 0;
      await vi.advanceTimersByTimeAsync(5_000);

      // Sessione arrivata in ritardo: la lobby chiede il codice senza reload.
      expect(ensure).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('N-01: il segreto di regia è applicato prima di aprire la sessione', async () => {
    localStorage.setItem('quizzone.regia', 'segreto-di-prova');
    reliability.controlSecrets.length = 0;
    reliability.secretAtStart.length = 0;
    reliability.startFailures = 0;

    const second = TestBed.createComponent(GameComponent);
    second.detectChanges();
    // La prima attesa della lobby è getActiveGame: al tick dopo la sessione parte.
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(reliability.controlSecrets).toContain('segreto-di-prova');
    // La sessione nasce già regia: il segreto non arriva dopo la prima attesa.
    expect(reliability.secretAtStart.at(-1)).toBe('segreto-di-prova');

    second.destroy();
  });

  it('la lobby non mostra URL, QR regia né contatore del round', () => {
    component.phase.set('IDLE');
    component.currentGameId.set(7);
    // La partita è già alla prima apertura: il contatore non deve comparire in home.
    component.roundManager.restoreRound(1);
    fixture.detectChanges();

    const lobby = fixture.nativeElement as HTMLElement;
    expect(lobby.querySelector('.lobby-url')).toBeNull();
    expect(lobby.querySelector('.pairing-card')).toBeNull();
    expect(lobby.querySelector('.round-info')).toBeNull();
  });

  it('N-02: la barra comandi in TV non c’è senza ?debug=1', () => {
    component.phase.set('IDLE');
    fixture.detectChanges();

    expect(component.commandsVisible()).toBe(false);
    expect(fixture.nativeElement.querySelector('.tv-dock')).toBeNull();
  });

  /** `document.hidden` è in sola lettura: la visibilità si finge qui. */
  function setHidden(hidden: boolean): void {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  }

  it('PP-08: la scheda nascosta non ferma il round né l’audio della TV', () => {
    const audio = TestBed.inject(AudioService) as unknown as FakeAudioService;
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    const pause = vi.fn();
    const resume = vi.fn();
    component.currentMode.set({ type: 'QUIZ', pause, resume } as any);
    component.currentGameId.set(1);
    audio.played.length = 0;

    setHidden(true);
    document.dispatchEvent(new Event('visibilitychange'));

    // La TV continua a giocare e a suonare anche quando l'admin è in primo piano.
    expect(component.isPaused()).toBe(false);
    expect(pause).not.toHaveBeenCalled();
    expect(game.pauseCalls).toEqual([]);
    expect(audio.played).not.toContain('pause-beds');
    expect(audio.played).not.toContain('resume-beds');

    setHidden(false);
    document.dispatchEvent(new Event('visibilitychange'));

    expect(component.isPaused()).toBe(false);
    expect(resume).not.toHaveBeenCalled();
    expect(game.resumeCalls).toEqual([]);
    expect(audio.played).not.toContain('resume-beds');

    delete (document as any).hidden;
  });

  it('PP-08: nemmeno senza round né bonus la scheda nascosta tocca la pausa', () => {
    component.currentGameId.set(1);
    component.currentMode.set(null);
    component.bonusActive.set(false);

    setHidden(true);
    document.dispatchEvent(new Event('visibilitychange'));

    // In lobby non c'è niente da fermare: nessun cartello a sorpresa.
    expect(component.isPaused()).toBe(false);

    delete (document as any).hidden;
  });

  it('la pausa del presentatore resta quando la scheda torna visibile', () => {
    const pause = vi.fn();
    const resume = vi.fn();
    component.currentMode.set({ type: 'QUIZ', pause, resume } as any);
    component.currentGameId.set(1);
    component.togglePause();
    expect(component.isPaused()).toBe(true);

    setHidden(true);
    document.dispatchEvent(new Event('visibilitychange'));
    setHidden(false);
    document.dispatchEvent(new Event('visibilitychange'));

    // Senza una pausa nata dalla scheda, al ritorno non si riprende da soli.
    expect(component.isPaused()).toBe(true);
    expect(resume).not.toHaveBeenCalled();

    delete (document as any).hidden;
  });

  it('la pausa funziona anche durante un bonus, che non ha una modalità di round', () => {
    const audio = TestBed.inject(AudioService) as unknown as FakeAudioService;
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    component.currentGameId.set(1);
    component.currentMode.set(null);
    component.bonusActive.set(true);

    component.togglePause();
    expect(component.isPaused()).toBe(true);
    expect(audio.played).toContain('pause-beds');
    // Nessun round aperto: il server non viene toccato.
    expect(game.pauseCalls).toEqual([]);

    component.togglePause();
    expect(component.isPaused()).toBe(false);
    expect(audio.played).toContain('resume-beds');
    expect(game.resumeCalls).toEqual([]);

    // Fuori da round e bonus la pausa resta spenta.
    component.bonusActive.set(false);
    component.togglePause();
    expect(component.isPaused()).toBe(false);
  });

  it('si riprende anche se il bonus si chiude mentre la TV è in pausa', () => {
    const audio = TestBed.inject(AudioService) as unknown as FakeAudioService;
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    component.currentGameId.set(1);
    component.currentMode.set(null);
    component.bonusActive.set(true);

    component.togglePause();
    expect(component.isPaused()).toBe(true);

    // Il bonus finisce per un'altra strada (regia, reset) mentre la sala è ferma.
    component.bonusActive.set(false);
    component.togglePause();

    // L'overlay si chiude e il sottofondo torna: la pausa non resta appesa.
    expect(component.isPaused()).toBe(false);
    expect(audio.played).toContain('resume-beds');
    // Non c'era un round aperto: il server non viene toccato.
    expect(game.resumeCalls).toEqual([]);

    // E il tasto torna al suo mestiere: fuori da round e bonus non apre una pausa.
    component.togglePause();
    expect(component.isPaused()).toBe(false);
  });

  it('la chiusura del round durante l\'apertura in pausa non lascia il rullo acceso', () => {
    const pause = vi.fn();
    const resume = vi.fn();
    const stop = vi.fn();
    component.currentGameId.set(3);
    component.currentMode.set({
      type: 'TIMELINE',
      pause,
      resume,
      stop,
      isRevealed: () => false,
      getDisplayData: () => ({}),
    } as any);
    component.isSpinning.set(true);
    component.phase.set('SPINNING');
    component.timer.set(0);

    // Pausa della TV mentre il round sta aprendo.
    component.togglePause();
    expect(component.isPaused()).toBe(true);

    // Il round viene chiuso dal server/regia mentre è fermo.
    ws.status$.next({ action: WsAction.ROUND_ENDED, reason: 'round-closed' });

    // L'apertura è annullata: niente rullo acceso né timer a zero bloccato.
    expect(component.isSpinning()).toBe(false);
    expect(component.timer()).toBe(0);
    expect((component as any).stage.isRunning).toBe(false);
    expect(stop).toHaveBeenCalled();

    // La ripresa non riapre l'apertura: AVANTI resta disponibile.
    component.togglePause();
    expect(component.isPaused()).toBe(false);
    expect(resume).toHaveBeenCalled();
    expect(component.isSpinning()).toBe(false);
  });

  it('riapre un bonus in pausa dopo un refresh della TV', () => {
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    component.currentGameId.set(1);

    tv.applyAuthoritativeState({
      hasState: true,
      status: 'CREATED',
      roundIndex: 0,
      tvCheckpoint: {
        mode: 'BONUS_KARAOKE',
        roundIndex: -1,
        revision: Date.now(),
        state: { phase: 'PICK', manche: 1, secondsLeft: 9, savedAt: Date.now(), paused: true },
      },
    });

    // La sala era ferma quando la TV si è ricaricata: si torna in pausa.
    expect(component.isPaused()).toBe(true);
    expect(component.bonusResume()?.paused).toBe(true);
  });

  it('la pausa non si spegne quando il bonus riparte dopo il refresh', async () => {
    const audio = TestBed.inject(AudioService) as unknown as FakeAudioService;
    component.currentGameId.set(1);
    component.isPaused.set(true);

    const tv = component as unknown as { beginBonus(type: string): Promise<void> };
    await tv.beginBonus('KARAOKE');

    // Il reset del bonus non deve riaccendere la sala: pausa e silenzio restano.
    expect(component.isPaused()).toBe(true);
    expect(audio.played.at(-1)).toBe('pause-beds');
  });

  it('annuncia la pausa al telefono che rientra', () => {
    component.currentGameId.set(1);
    component.bonusActive.set(true);
    component.togglePause();
    ws.broadcasted.length = 0;

    // Il telefono rimanda JOIN_GAME a ogni riconnessione: la TV gli ridice
    // che la sala è ferma, anche se l'annuncio originale è andato perso.
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Bruno' });

    expect(ws.broadcasted.at(-1)?.body.action).toBe('GAME_PAUSED');
  });

  it('alla ripresa ripubblica lo stato del round per chi si è ricollegato', () => {
    component.currentGameId.set(1);
    component.currentMode.set({ type: 'AZZARDO', pause: vi.fn(), resume: vi.fn() } as any);
    component.showQuestion.set(true);
    ws.broadcastStatus(1, { action: 'AZZARDO_STATE', state: { phase: 'BET', secondsLeft: 9 } });

    component.togglePause();
    ws.broadcasted.length = 0;
    component.togglePause();

    const actions = ws.broadcasted.map((entry) => entry.body.action);
    expect(actions).toContain('GAME_RESUMED');
    expect(actions).toContain('AZZARDO_STATE');
    // Lo stato segue il via: il telefono lo applica a sala già aperta.
    expect(actions.indexOf('GAME_RESUMED')).toBeLessThan(actions.indexOf('AZZARDO_STATE'));
    expect(ws.broadcasted.find((entry) => entry.body.action === 'AZZARDO_STATE')?.body.state)
      .toEqual({ phase: 'BET', secondsLeft: 9 });
  });

  it('al rientro di un telefono ripubblica lo stato del round', () => {
    component.currentGameId.set(1);
    component.currentMode.set({ type: 'BIGLIE' } as any);
    component.showQuestion.set(true);
    ws.broadcastStatus(1, { action: 'BIGLIE_STATE', state: { phase: 'RACE', secondsLeft: 4 } });
    ws.broadcasted.length = 0;

    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Bruno' });

    expect(ws.broadcasted.some((entry) => entry.body.action === 'BIGLIE_STATE')).toBe(true);
  });

  it('salva lo stato nello storage alla pausa, non a ogni tick', () => {
    component.currentGameId.set(1);
    component.currentMode.set({ type: 'BIGLIE', pause: vi.fn(), resume: vi.fn() } as any);
    component.showQuestion.set(true);
    // Due tick di fila come nelle Biglie: nessuno deve toccare lo storage.
    ws.broadcastStatus(1, { action: 'BIGLIE_STATE', state: { phase: 'RACE', secondsLeft: 3 } });
    ws.broadcastStatus(1, { action: 'BIGLIE_STATE', state: { phase: 'RACE', secondsLeft: 2 } });
    expect(ws.persistCalls).toBe(0);

    component.togglePause();

    // Alla pausa si salva l'ultimo tick, quello che i telefoni devono vedere.
    expect(ws.persistCalls).toBe(1);
    expect(ws.lastStateFor(1, 'BIGLIE_STATE')).toEqual({
      action: 'BIGLIE_STATE',
      state: { phase: 'RACE', secondsLeft: 2 },
    });
  });

  it('dopo un refresh in pausa ripete lo stato del round non ancora a schermo', () => {
    component.currentGameId.set(1);
    component.isPaused.set(true);
    // La TV è appena ripartita: il round è solo nel pannello di ripristino.
    component.recoveredRound.set({
      type: 'AZZARDO', label: 'Azzardo', secondsLeft: 12, resumable: true, paused: true,
    });
    ws.broadcastStatus(1, { action: 'AZZARDO_STATE', state: { phase: 'BET', secondsLeft: 12 } });
    ws.broadcasted.length = 0;

    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Carla' });

    expect(ws.broadcasted.find((entry) => entry.body.action === 'AZZARDO_STATE')?.body.state)
      .toEqual({ phase: 'BET', secondsLeft: 12 });
  });

  it('al rientro di un telefono in pausa ripubblica lo stato del bonus', () => {
    component.currentGameId.set(1);
    component.bonusActive.set(true);
    component.bonusType.set('CAVALLO');
    ws.broadcastStatus(1, { action: 'CAVALLO_STATE', state: { phase: 'PICK', secondsLeft: 7 } });

    component.togglePause();
    ws.broadcasted.length = 0;
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna' });

    const actions = ws.broadcasted.map((entry) => entry.body.action);
    expect(actions).toContain('GAME_PAUSED');
    expect(actions).toContain('CAVALLO_STATE');
  });

  it('se il socket torna, la TV ripete ai telefoni la mano del bonus aperta', () => {
    component.currentGameId.set(1);
    component.bonusActive.set(true);
    component.bonusType.set('SETTE_E_MEZZO');
    ws.broadcastStatus(1, {
      action: 'SETTE_MEZZO_STATE',
      state: { type: 'SETTE_E_MEZZO', phase: 'DECIDE', currentTable: 'Quattro', cards: ['3S', '5D'] },
    });
    ws.broadcasted.length = 0;

    // La riconnessione riparte da zero: chi non ha visto l'annuncio (o l'ha
    // perso mentre il socket era giù) deve ritrovare il tavolo al banco.
    ws.connectedAt$.next(Date.now());

    const hand = ws.broadcasted.find((entry) => entry.body.action === 'SETTE_MEZZO_STATE');
    expect(hand?.body.state.currentTable).toBe('Quattro');
    expect(hand?.body.state.phase).toBe('DECIDE');
  });

  it('mette il loop della classifica e chiude sul gioco, o sulla lobby a serata finita', () => {
    const audio = TestBed.inject(AudioService) as unknown as FakeAudioService;
    const rounds = TestBed.inject(RoundManagerService);
    component.currentGameId.set(1);
    component.currentMode.set({ type: 'QUIZ' } as any);

    // Q-05: la flash di metà serata suona la base dell'atto, poi torna il gioco.
    component.pendingLeaderboardType.set('QUICK');
    component.showPendingLeaderboard();
    expect(audio.played.at(-1)).toBe('bed-lobby');
    expect(ws.broadcasted.some((entry) => entry.body?.action === 'LEADERBOARD_SHOWN')).toBe(true);
    component.closeLeaderboard();
    expect(audio.played.at(-1)).toBe('bed-QUIZ');
    expect(ws.broadcasted.some((entry) => entry.body?.action === 'LEADERBOARD_CLOSED')).toBe(true);

    // Classifica finale, con l'ultimo gioco ancora in memoria: il finale ha il
    // suo loop, e alla chiusura si va in lobby.
    rounds.restoreRound(40);
    component.pendingLeaderboardType.set('DETAILED');
    component.showPendingLeaderboard();
    expect(audio.played.at(-1)).toBe('bed-loop-gioco-casino-finale');
    component.closeLeaderboard();
    expect(audio.played.at(-1)).toBe('bed-lobby');

    // Anche forzata dalla regia, l'ultima classifica suona il finale.
    rounds.restoreRound(40);
    audio.played.length = 0;
    component.adminShowLeaderboard();
    expect(audio.played).toContain('bed-loop-gioco-casino-finale');
  });

  it('Q-05: dopo la dettagliata di fine atto apre la pausa, poi la flash e il round nuovo', async () => {
    vi.useFakeTimers();
    try {
      const audio = TestBed.inject(AudioService) as unknown as FakeAudioService;
      const rounds = TestBed.inject(RoundManagerService);
      component.currentGameId.set(1);
      rounds.restoreRound(8);
      component.showLeaderboardDetailed.set(true);

      component.onLeaderboardComplete();

      expect(component.actPause()).toBe(true);
      expect(component.isPaused()).toBe(true);
      expect(component.actPauseLeft()).toBe(180);
      expect(audio.played).toContain('pause-beds');

      // Il timer si può cambiare dalla regia anche a pausa aperta.
      component.setActPauseSeconds(120);
      expect(component.actPauseLeft()).toBe(120);

      component.resumeAct();
      expect(component.actPause()).toBe(false);
      expect(component.isPaused()).toBe(false);
      expect(component.showLeaderboardQuick()).toBe(true);
      expect(audio.played).toContain('resume-beds');

      component.onLeaderboardComplete();
      await vi.advanceTimersByTimeAsync(10);
      expect(component.showLeaderboardQuick()).toBe(false);
      expect(rounds.getCurrentRound()).toBeGreaterThan(8);
    } finally {
      vi.useRealTimers();
    }
  });

  it('in pausa tace anche il sottofondo e riparte al ritorno', () => {
    const audio = TestBed.inject(AudioService) as unknown as FakeAudioService;
    const pause = vi.fn();
    const resume = vi.fn();
    component.currentMode.set({ type: 'QUIZ', pause, resume } as any);
    component.currentGameId.set(1);

    component.togglePause();
    expect(pause).toHaveBeenCalled();
    expect(component.isPaused()).toBe(true);
    expect(audio.played).toContain('pause-beds');

    component.togglePause();
    expect(resume).toHaveBeenCalled();
    expect(component.isPaused()).toBe(false);
    expect(audio.played).toContain('resume-beds');
  });

  it('applica una sola volta l\'esito Quiz arrivato dal server', () => {
    const applyServerAnswer = vi.fn().mockReturnValueOnce(true).mockReturnValueOnce(false);
    component.currentMode.set({ type: 'QUIZ', applyServerAnswer } as any);
    const addPoints = vi.spyOn(leaderboard, 'addPoints');

    // L'evento del server porta anche l'opzione scelta: serve alla TV per
    // accendere la risposta sbagliata in pomodoro.
    ws.status$.next({ action: 'QUIZ_ANSWER', playerName: 'Anna', manche: 0, isCorrect: true, points: 300, optionIndex: 1 });
    ws.status$.next({ action: 'QUIZ_ANSWER', playerName: 'Anna', manche: 0, isCorrect: true, points: 300, optionIndex: 1 });

    expect(applyServerAnswer).toHaveBeenCalledTimes(2);
    expect(applyServerAnswer).toHaveBeenCalledWith(expect.objectContaining({ optionIndex: 1, manche: 0 }));
    expect(addPoints).toHaveBeenCalledTimes(1);
    expect(addPoints).toHaveBeenCalledWith('Anna', 300, true);
  });

  it('salva la sessione completa del bonus e la riapre dopo un refresh', () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(8);
    component.currentGameId.set(1);
    component.onBonusResult({ playerName: 'Anna', score: 100 });
    const state = { votes: [{ playerName: 'Anna', choice: 'ROSSO' }], scores: [], winner: null };
    component.onBonusCheckpoint('KARAOKE', state);

    expect(reliability.bonusSessions.at(-1)).toMatchObject({
      act: 0,
      type: 'KARAOKE',
      status: 'STARTED',
      state,
      scores: [{ playerName: 'Anna', score: 100 }],
    });
    // La revisione è del servizio, non del componente.
    expect(reliability.bonusSessions.at(-1)).not.toHaveProperty('revision');

    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    tv.applyAuthoritativeState({
      hasState: true, status: 'CREATED', roundIndex: 8,
      bonusAct: { act: 0, type: 'KARAOKE', status: 'STARTED' },
      bonusSession: {
        act: 0, type: 'KARAOKE', status: 'STARTED', revision: 5, paused: true,
        state,
        scores: [{ playerName: 'Anna', score: 100 }],
      },
    });

    expect(component.bonusResume()).toEqual(state);
    expect(component.bonusEntrance()).toBe('KARAOKE');
    expect(component.isPaused()).toBe(true);
    expect((component as any).pendingBonusScores).toEqual([{ playerName: 'Anna', score: 100 }]);
    // La revisione vista sul server allinea il contatore del servizio.
    expect(reliability.observedBonusRevisions).toContain(5);
  });

  it('bonus fuori scaletta: salva il checkpoint TV quando manca l\'atto', () => {
    component.currentGameId.set(1);
    const state = { manche: 6, phase: 'REVEAL' };
    component.onBonusCheckpoint('CASINO', state);

    expect(reliability.bonusSessions).toHaveLength(0);
    expect(reliability.tvCheckpoints.at(-1)).toMatchObject({
      mode: 'BONUS_CASINO',
      roundIndex: -1,
      state,
    });

    component.onSetteEMezzoBonusCheckpoint({ cards: [1, 2] });
    expect(reliability.setteMezzoStates.at(-1)).toEqual({ cards: [1, 2] });
  });

  it('non riapre la sessione se il server dice che il bonus è già chiuso', () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(8);
    component.currentGameId.set(1);
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    component.bonusResume.set(null);
    tv.applyAuthoritativeState({
      hasState: true, status: 'CREATED', roundIndex: 8,
      bonusAct: { act: 0, type: 'KARAOKE', status: 'CLOSED', revision: 12 },
      bonusSession: {
        act: 0, type: 'KARAOKE', status: 'STARTED', revision: 4,
        state: { phase: 'STEAL' }, scores: [],
      },
    });

    // Anche se una sessione vecchia è rimasta nello snapshot, il segno chiuso vince.
    expect(component.bonusResume()).toBeNull();
    expect(component.bonusEntrance()).toBeNull();
    // Anche senza sessione il contatore si allinea alla revisione del segno,
    // così il prossimo bonus non arriva con una revisione vecchia.
    expect(reliability.observedBonusRevisions).toContain(12);
  });

  it('alla ripresa i punti del bonus salvati sul server tornano e si pagano una volta', async () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(8);
    component.currentGameId.set(1);
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void; beginBonus(type: string): Promise<void> };
    tv.applyAuthoritativeState({
      hasState: true, status: 'CREATED', roundIndex: 8,
      bonusAct: { act: 0, type: 'CASINO', status: 'STARTED' },
      bonusSession: {
        act: 0, type: 'CASINO', status: 'STARTED', revision: 7, paused: false,
        state: { phase: 'PICK', manche: 2 },
        scores: [{ playerName: 'Anna', score: 300 }, { playerName: 'Bruno', score: 100 }],
      },
    });

    // Il componente riparte dallo stato e la TV ritrova i punti già maturati.
    component.bonusEntrance.set(null);
    await tv.beginBonus('CASINO');
    expect((component as any).bonusScoresMap.get('Anna')).toBe(300);
    expect((component as any).bonusScoresMap.get('Bruno')).toBe(100);

    component.bonusActive.set(true);
    component.bonusType.set('CASINO');
    const leaderboard = TestBed.inject(LeaderboardService);
    const addPoints = vi.spyOn(leaderboard, 'addPoints');
    (component as unknown as { finishBonus(): void }).finishBonus();

    expect(addPoints).toHaveBeenCalledWith('Anna', 300, true);
    expect(addPoints).toHaveBeenCalledWith('Bruno', 100, true);
  });

  it('la sessione del bonus accetta anche lo stato senza il vecchio segno bonusAct', () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(8);
    component.currentGameId.set(1);
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    const state = { phase: 'QUESTION', secondsLeft: 30 };
    tv.applyAuthoritativeState({
      hasState: true, status: 'CREATED', roundIndex: 8,
      bonusSession: {
        act: 0, type: 'CAVALLO', status: 'STARTED', revision: 3,
        state, scores: [],
      },
    });

    expect(component.bonusResume()).toEqual(state);
    expect(component.bonusEntrance()).toBe('CAVALLO');
    expect((component as any).serverBonus).toEqual({ act: 0, type: 'CAVALLO', status: 'STARTED' });
  });

  it('l’ingresso del bonus arriva dal seme della partita, non dal caso', async () => {
    component.currentGameId.set(1);
    (component as unknown as { bonusSeedByGame: Map<number, number> }).bonusSeedByGame.set(1, 99);
    const audio = TestBed.inject(AudioService) as unknown as FakeAudioService;

    await component.startBonus('KARAOKE');

    const entry = component.bonusEntranceEntry();
    expect(entry?.type).toBe('KARAOKE');
    expect(entry?.id).toBe(bonusEntranceFor('KARAOKE', 99).id);
    expect(audio.played).toContain(`play-${entry!.sound}`);
  });

  it('un bonus ripreso dopo un refresh non rigioca l’ingresso', async () => {
    component.currentGameId.set(1);
    sessionStorage.setItem('bonusEntrance:1:CAVALLO', 'cavallo-cancelli');

    await component.startBonus('CAVALLO', { votes: [], scores: [] });

    expect(component.bonusEntrance()).toBeNull();
    expect(component.bonusEntranceEntry()).toBeNull();
    sessionStorage.removeItem('bonusEntrance:1:CAVALLO');
  });

  it('la pausa ferma l’ingresso a metà scena', async () => {
    component.currentGameId.set(1);
    await component.startBonus('SETTE_E_MEZZO');
    expect(component.bonusEntrance()).toBe('SETTE_E_MEZZO');

    component.isPaused.set(true);
    fixture.detectChanges();

    // La pausa arriva all'ingresso: le animazioni vanno in `animation-play-state`.
    const entrance = fixture.debugElement.query(By.directive(BonusEntrance)).componentInstance as BonusEntrance;
    expect(entrance.paused).toBe(true);
    expect(entrance.entry?.type).toBe('SETTE_E_MEZZO');
    const html = readFileSync('src/app/features/tv/game.component.html', 'utf8');
    expect(html).toContain('[paused]="isPaused()"');
  });

  it('riapre il Sette e Mezzo bonus dalla mano salvata sul server', () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(8);
    component.currentGameId.set(1);
    const hand = {
      type: 'SETTE_E_MEZZO',
      order: ['Anna', 'Bruno'],
      index: 1,
      hand: ['A♥', 'K♥'],
      bank: ['9♠', '7♠'],
      rows: [{ playerName: 'Anna', status: 'WIN', points: 150 }],
      phase: 'DECIDE',
      secondsLeft: 9,
    };

    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    tv.applyAuthoritativeState({
      hasState: true, status: 'CREATED', roundIndex: 8,
      bonusAct: { act: 0, type: 'SETTE_E_MEZZO', status: 'STARTED' },
      setteMezzoState: hand,
    });

    expect(component.bonusResume()).toEqual(hand);
    expect(component.bonusEntrance()).toBe('SETTE_E_MEZZO');
  });

  it('B3: la mano senza timer vale solo in simulazione, mai in produzione', () => {
    const tv = component as unknown as { manualHandFromSearch(search: string): boolean };

    expect(tv.manualHandFromSearch('?sim=1&mano=telefono')).toBe(true);
    expect(tv.manualHandFromSearch('?mano=telefono&sim=1')).toBe(true);
    // Una TV vera non può restare con una mano che nessuno chiude.
    expect(tv.manualHandFromSearch('?mano=telefono')).toBe(false);
    expect(tv.manualHandFromSearch('?sim=1')).toBe(false);
    expect(tv.manualHandFromSearch('?sim=0&mano=telefono')).toBe(false);
    expect(tv.manualHandFromSearch('?sim=2&mano=telefono')).toBe(false);
    expect(tv.manualHandFromSearch('?mano=TELEFONO&sim=1')).toBe(false);
    expect(tv.manualHandFromSearch('?sim=1&mano=telefono&debug=1')).toBe(true);
    expect(tv.manualHandFromSearch('')).toBe(false);
  });

  it('riapre il bonus Cavallo dal checkpoint salvato', () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(8);
    component.currentGameId.set(1);
    const state = {
      phase: 'QUESTION',
      secondsLeft: 40,
      chosenCategory: 'MUSICA',
      questions: [{ question: 'Capitale del Giappone?', options: ['Pechino', 'Tokyo'], correctIndex: 1 }],
      scores: [{ playerName: 'Anna', score: 2 }],
    };

    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    tv.applyAuthoritativeState({
      hasState: true, status: 'CREATED', roundIndex: 8,
      bonusAct: { act: 0, type: 'CAVALLO', status: 'STARTED' },
      tvCheckpoint: { mode: 'BONUS_CAVALLO', bonus: true, revision: 5, state },
    });

    expect(component.bonusResume()).toEqual(state);
    expect(component.bonusEntrance()).toBe('CAVALLO');
  });

  it('salva la mano del Sette e Mezzo nella sessione bonus e la cancella alla chiusura', () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(8);
    component.currentGameId.set(1);
    const hand = { order: ['Anna'], index: 0, hand: ['7-DENARI', 'RE-COPPE'], phase: 'DECIDE' };
    component.onSetteEMezzoBonusCheckpoint(hand);
    expect(reliability.bonusSessions.at(-1)).toMatchObject({
      act: 0,
      type: 'SETTE_E_MEZZO',
      status: 'STARTED',
      state: hand,
    });

    component.bonusEntrance.set(null);
    component.bonusActive.set(true);
    component.bonusType.set('SETTE_E_MEZZO');
    (component as unknown as { finishBonus(): void }).finishBonus();

    // Il server cancella sessione e vecchio blob alla chiusura; la TV chiude
    // anche il vecchio canale per pulizia.
    expect(reliability.bonusActs.at(-1)).toMatchObject({ status: 'CLOSED' });
    expect(reliability.setteMezzoStates.at(-1)).toBeNull();
  });

  it('non riapre un bonus che non sa riprendere', () => {
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    tv.applyAuthoritativeState({
      hasState: true, status: 'CREATED', roundIndex: 0,
      tvCheckpoint: { mode: 'BONUS_CAVALLO', bonus: true, revision: 5, state: { phase: 'QUESTION' } },
    });

    expect(component.bonusResume()).toBeNull();
    expect(component.bonusEntrance()).toBeNull();
  });

  it('segna sul server il bonus dell’atto, avviato e chiuso', async () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(8);
    component.currentGameId.set(1);

    await component.startBonus('CAVALLO');
    expect(reliability.bonusActs.at(-1)).toEqual({ act: 0, type: 'CAVALLO', status: 'STARTED' });

    // Fine ingresso e bonus in corso: la chiusura è quella che paga i punti.
    component.bonusEntrance.set(null);
    component.bonusActive.set(true);
    component.bonusType.set('CAVALLO');
    (component as unknown as { finishBonus(): void }).finishBonus();

    expect(reliability.bonusActs.at(-1)).toEqual({ act: 0, type: 'CAVALLO', status: 'CLOSED' });
  });

  it('riapre dopo un refresh il bonus dell’atto che il server dice avviato', () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(8);
    component.currentGameId.set(1);
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };

    tv.applyAuthoritativeState({
      hasState: true, status: 'CREATED', roundIndex: 8,
      bonusAct: { act: 0, type: 'CAVALLO', status: 'STARTED' },
    });

    expect(component.bonusEntrance()).toBe('CAVALLO');
    expect(reliability.bonusActs.at(-1)).toEqual({ act: 0, type: 'CAVALLO', status: 'STARTED' });
  });

  it('non riapre un bonus già pagato se lo snapshot dice ancora avviato', () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(8);
    component.currentGameId.set(1);

    // Bonus chiuso davvero: i punti sono già stati accreditati.
    component.bonusEntrance.set(null);
    component.bonusActive.set(true);
    component.bonusType.set('CAVALLO');
    (component as unknown as { finishBonus(): void }).finishBonus();
    // Il pannello successivo azzera il bonus aperto.
    component.bonusActive.set(false);
    expect(reliability.bonusActs.at(-1)).toEqual({ act: 0, type: 'CAVALLO', status: 'CLOSED' });

    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    tv.applyAuthoritativeState({
      hasState: true, status: 'CREATED', roundIndex: 8,
      bonusAct: { act: 0, type: 'CAVALLO', status: 'STARTED' },
    });

    expect(component.bonusEntrance()).toBeNull();
  });

  it('non riapre un bonus dell’atto già chiuso', () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(8);
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };

    tv.applyAuthoritativeState({
      hasState: true, status: 'CREATED', roundIndex: 8,
      bonusAct: { act: 0, type: 'CAVALLO', status: 'CLOSED' },
    });

    expect(component.bonusEntrance()).toBeNull();
  });

  it('sincronizza pausa e ripresa con il server', () => {
    const pause = vi.fn();
    const resume = vi.fn();
    component.currentMode.set({ type: 'QUIZ', pause, resume } as any);
    const game = TestBed.inject(GameService) as unknown as FakeGameService;

    component.togglePause();
    expect(pause).toHaveBeenCalledTimes(1);
    expect(game.pauseCalls).toEqual([1]);

    component.togglePause();
    expect(resume).toHaveBeenCalledTimes(1);
    expect(game.resumeCalls).toEqual([1]);
  });

  it('la ripresa esplicita della regia scioglie una pausa senza round attivo', () => {
    component.currentGameId.set(1);
    component.currentMode.set(null);
    component.isPaused.set(false);
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    ws.broadcasted.length = 0;

    ws.status$.next({ action: WsAction.ADMIN_TOGGLE_PAUSE, paused: false });

    expect(game.resumeCalls).toEqual([1]);
    expect(component.isPaused()).toBe(false);
    expect(ws.broadcasted.at(-1)?.body).toMatchObject({ action: WsAction.GAME_RESUMED });
  });

  it('la regia chiude la classifica da remoto', () => {
    component.showLeaderboardQuick.set(true);
    component.showLeaderboardDetailed.set(true);
    component.isShowingLeaderboard.set(true);

    ws.status$.next({ action: WsAction.ADMIN_CLOSE_LEADERBOARD });

    expect(component.showLeaderboardQuick()).toBe(false);
    expect(component.showLeaderboardDetailed()).toBe(false);
    expect(component.isShowingLeaderboard()).toBe(false);
  });

  it('la regia può ricaricare la partita da remoto', () => {
    const reset = vi.spyOn(component, 'confirmReset').mockImplementation(() => undefined);

    ws.status$.next({ action: WsAction.ADMIN_RESET_GAME });

    expect(reset).toHaveBeenCalledOnce();
    reset.mockRestore();
  });

  it('GAME_RESET dal server pulisce lo stato locale e ricarica la TV', () => {
    const tv = component as unknown as { reloadPage(): void };
    const reload = vi.spyOn(tv, 'reloadPage').mockImplementation(() => undefined);
    const theme = component.theme;
    component.currentGameId.set(1);
    theme.setTeamTheme('Anna', 'kpop-aesthetic');

    ws.status$.next({ action: 'GAME_RESET' });

    expect(reload).toHaveBeenCalledOnce();
    expect(theme.themeForTeam('Anna')).toBe('editorial-acid');
    reload.mockRestore();
  });

  it('un TEST LOCALE sblocca anche un’apertura rimasta appesa', () => {
    component.currentGameId.set(1);
    component.isSpinning.set(true);
    const start = vi.spyOn(component, 'startNewRound').mockResolvedValue(undefined);

    ws.status$.next({ action: WsAction.ADMIN_START_ROUND, type: 'QUIZ', test: true });

    expect(component.isSpinning()).toBe(false);
    expect(start).toHaveBeenCalledWith('QUIZ');
  });

  it('ricostruisce un round in pausa con il tempo fermo', () => {
    const pausedAt = Date.now() - 30_000;
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };

    tv.applyAuthoritativeState({
      hasState: true,
      status: 'RUNNING',
      roundType: 'TIMELINE',
      roundDeadlineAt: pausedAt + 12_000,
      paused: true,
      pausedAt,
      currentRound: { payload: { items: [{ id: 1, label: 'Carta' }] } },
    });

    // La deadline è già passata, ma la pausa la tiene ferma: restano i 12 s
    // che c'erano al momento dello stop.
    expect(component.recoveredRound()?.paused).toBe(true);
    expect(component.recoveredRound()?.secondsLeft).toBe(12);
  });

  it('riprende un round Musica anche quando il payload arriva serializzato', () => {
    // Lo snapshot del server manda `payload` come testo JSON: senza il parse il
    // mode ripartiva con songs[] vuoto, quindi audio e reveal muti dalla manche
    // successiva al refresh.
    const songs = [1, 2, 3, 4, 5].map((n) => ({
      title: `Brano ${n}`,
      artist: `Artista ${n}`,
      year: 1990 + n,
      previewUrl: `/media/music/brano-${n}.m4a`,
      albumCover: `/media/covers/brano-${n}.jpg`,
    }));
    const tv = component as unknown as {
      applyAuthoritativeState(snapshot: any): void;
      recoveredPayload: any;
    };

    tv.applyAuthoritativeState({
      hasState: true,
      status: 'RUNNING',
      roundType: 'MUSIC',
      roundDeadlineAt: Date.now() + 60_000,
      paused: true,
      pausedAt: Date.now(),
      currentRound: {
        type: 'MUSIC',
        payload: JSON.stringify({ type: 'MUSIC', theme: 'Pop', manches: 5, songs }),
      },
      tvCheckpoint: {
        mode: 'MUSIC',
        revision: 1,
        state: { manche: 3, listen: 1, phase: 'LISTEN', secondsLeft: 3 },
      },
    });

    expect(component.recoveredRound()).not.toBeNull();
    expect(tv.recoveredPayload?.theme).toBe('Pop');
    expect(tv.recoveredPayload?.songs).toHaveLength(5);
    expect(tv.recoveredPayload?.songs?.[2]?.previewUrl).toBe('/media/music/brano-3.m4a');
  });

  it('riprende un round Musica quando il payload è serializzato due volte', () => {
    // La colonna `json` del round restituisce il testo JSON di un testo JSON:
    // con un solo parse il mode ripartiva con songs[] vuoto, quindi niente
    // audio né titolo dopo RIPRENDI (visto in demo a metà round).
    const songs = [1, 2, 3, 4, 5].map((n) => ({
      title: `Brano ${n}`,
      artist: `Artista ${n}`,
      year: 1990 + n,
      previewUrl: `/media/music/brano-${n}.m4a`,
      albumCover: `/media/covers/brano-${n}.jpg`,
    }));
    const payload = { type: 'MUSIC', theme: 'Pop', manches: 5, songs };
    const tv = component as unknown as {
      applyAuthoritativeState(snapshot: any): void;
      recoveredPayload: any;
    };

    tv.applyAuthoritativeState({
      hasState: true,
      status: 'RUNNING',
      roundType: 'MUSIC',
      roundDeadlineAt: Date.now() + 60_000,
      paused: true,
      pausedAt: Date.now(),
      currentRound: { type: 'MUSIC', payload: JSON.stringify(JSON.stringify(payload)) },
      tvCheckpoint: {
        mode: 'MUSIC',
        revision: 1,
        state: { manche: 3, listen: 1, phase: 'LISTEN', secondsLeft: 3 },
      },
    });

    expect(component.recoveredRound()).not.toBeNull();
    expect(tv.recoveredPayload?.songs).toHaveLength(5);
    expect(tv.recoveredPayload?.songs?.[4]?.title).toBe('Brano 5');
  });

  it('toglie la pausa sul server prima di riaprire il round recuperato', async () => {
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    const modes = TestBed.inject(GameModeService);
    vi.spyOn(modes, 'createMode').mockReturnValue({
      type: 'TIMELINE', restore: vi.fn(), getDisplayData: () => ({}), isRevealed: () => false,
    } as any);
    component.recoveredRound.set({
      type: 'TIMELINE', label: 'Timeline', secondsLeft: 12, resumable: true, paused: true,
    });
    (component as unknown as { recoveredPayload: any }).recoveredPayload = {
      items: [{ id: 1, label: 'Carta' }],
    };

    await component.resumeRecoveredRound();

    expect(game.resumeCalls).toEqual([1]);
    expect(component.recoveredRound()).toBeNull();
    expect(ws.broadcasted.some((entry) => entry.body.action === WsAction.GAME_RESUMED)).toBe(true);
  });

  it('non annuncia la ripresa quando il server non la conferma', async () => {
    const game = TestBed.inject(GameService);
    vi.spyOn(game, 'resumeRound').mockReturnValue(throwError(() => new Error('offline')));
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    component.recoveredRound.set({
      type: 'TIMELINE', label: 'Timeline', secondsLeft: 12, resumable: true, paused: true,
    });
    (component as unknown as { recoveredPayload: any }).recoveredPayload = { items: [] };
    await component.resumeRecoveredRound();
    expect(component.recoveredRound()).not.toBeNull();
    expect(ws.broadcasted.some((entry) => entry.body.action === WsAction.GAME_RESUMED)).toBe(false);
    alertSpy.mockRestore();
  });

  it('non riprende né toglie la pausa a un Quiz legacy con voti non verificabili', async () => {
    const game = TestBed.inject(GameService);
    vi.spyOn(game, 'quizAnswers').mockReturnValue(of({ recoveryBlocked: 'legacy-quiz-state', answers: [] }));
    const resume = vi.spyOn(game, 'resumeRound');
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const modes = TestBed.inject(GameModeService);
    const create = vi.spyOn(modes, 'createMode');
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    tv.applyAuthoritativeState({
      hasState: true, status: 'RUNNING', roundType: 'QUIZ', roundIndex: 1, roundKey: 'g1-r1',
      roundStartId: 'round-1', roundDeadlineAt: Date.now() + 60000, paused: true, pausedAt: Date.now(),
      payload: { question: 'Q', options: ['A', 'B'], correctAnswer: 'A' },
      tvCheckpoint: { mode: 'QUIZ', revision: 1, state: { mancheIndex: 0, secondsLeft: 10 } },
    });
    await component.resumeRecoveredRound();
    expect(component.recoveredRound()).not.toBeNull();
    expect(component.currentMode()).toBeNull();
    expect(create).not.toHaveBeenCalled();
    expect(resume).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('voti salvati sono conservati'));
    expect(ws.broadcasted.some((entry) => entry.body.action === WsAction.GAME_RESUMED)).toBe(false);
    alertSpy.mockRestore();
  });

  it('non riprende un Quiz se non può verificare lo stato dei voti', async () => {
    const game = TestBed.inject(GameService);
    vi.spyOn(game, 'quizAnswers').mockReturnValue(throwError(() => new Error('offline')));
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    component.recoveredRound.set({ type: 'QUIZ', label: 'Quiz', secondsLeft: 10, resumable: true, paused: false });
    await component.resumeRecoveredRound();
    expect(component.recoveredRound()).not.toBeNull();
    expect(component.currentMode()).toBeNull();
    expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('non verificata'));
    alertSpy.mockRestore();
  });

  it('salva il checkpoint Arena con l indice della scaletta, non con il round vecchio', () => {
    // Scaletta: 6 round chiusi, quindi il round aperto è l'indice 5.
    TestBed.inject(RoundManagerService).restoreRound(6);
    // `round()` è ancora la fotografia del round precedente.
    component.round.set({ roundIndex: 3 } as any);
    component.currentMode.set({ type: 'ARENA' } as any);
    const config = (component as unknown as {
      buildModeConfig(type: string, payload: any, players: string[]): any;
    }).buildModeConfig('ARENA', {}, ['Anna']);
    const state = { teams: [{ playerName: 'Anna', distance: 20 }] };
    config.onTvCheckpoint({ type: 'ARENA', revision: 2, state });
    expect(reliability.tvCheckpoints).toEqual([
      { mode: 'ARENA', revision: 2, state, roundIndex: 5 },
    ]);
  });

  it('non salva il checkpoint di una modalità che non è più quella aperta', () => {
    TestBed.inject(RoundManagerService).restoreRound(6);
    component.currentMode.set({ type: 'QUIZ' } as any);
    const config = (component as unknown as {
      buildModeConfig(type: string, payload: any, players: string[]): any;
    }).buildModeConfig('ARENA', {}, ['Anna']);

    // Il tabellone di un'Arena già chiusa non deve salvarsi sopra il round
    // Quiz: il server risponderebbe 409 a ogni invio.
    config.onTvCheckpoint({ type: 'ARENA', revision: 2, state: {} });
    expect(reliability.tvCheckpoints).toEqual([]);

    config.onTvCheckpoint({ type: 'QUIZ', revision: 3, state: {} });
    expect(reliability.tvCheckpoints).toHaveLength(1);
  });

  it('N-10b: la scena Musica si monta durante il rullo e si accende al reveal', () => {
    component.currentMode.set({
      type: 'MUSIC',
      getDisplayData: () => ({ type: 'MUSIC', question: 'Prova', options: [] }),
      isRevealed: () => false,
    } as any);

    // Prima del reveal la scena esiste già, ma è spenta e non prende i click.
    component.showQuestion.set(false);
    fixture.detectChanges();
    const gate = fixture.nativeElement.querySelector('.scene-gate') as HTMLElement | null;
    expect(gate, 'la scena Musica non è montata prima del reveal').toBeTruthy();
    expect(gate!.classList.contains('is-live')).toBe(false);
    expect(gate!.getAttribute('aria-hidden')).toBe('true');

    component.showQuestion.set(true);
    fixture.detectChanges();
    expect(gate!.classList.contains('is-live')).toBe(true);
    expect(gate!.getAttribute('aria-hidden')).toBeNull();
  });

  it('ignora timer, checkpoint, broadcast e chiusura della modalità precedente dopo PARTI', async () => {
    vi.useFakeTimers();
    try {
      const rounds = TestBed.inject(RoundManagerService);
      rounds.restoreRound(1);
      component.currentGameId.set(1);
      component.round.set({ roundIndex: 1, status: GamePhase.PLAYING } as any);
      component.currentMode.set({ type: 'MUSIC' } as any);
      const oldConfig = (component as unknown as {
        buildModeConfig(type: string, payload: any, players: string[]): any;
      }).buildModeConfig('MUSIC', {}, ['Anna']);

      // La regia ha già risposto al click di PARTI: nuova modalità e nuovo token.
      component.currentMode.set({ type: 'MUSIC' } as any);
      component.round.set({ roundIndex: 2, status: GamePhase.PLAYING } as any);
      const newConfig = (component as unknown as {
        buildModeConfig(type: string, payload: any, players: string[]): any;
      }).buildModeConfig('MUSIC', {}, ['Anna']);
      const complete = vi.spyOn(rounds, 'completeRound');
      const before = ws.broadcasted.length;

      // La vecchia modalità si chiude in ritardo: niente deve arrivare sul nuovo round.
      oldConfig.onTimerEnd();
      expect(component.revealPending()).toBe(false);
      oldConfig.onTvCheckpoint({ type: 'MUSIC', revision: 1, state: { manche: 5 } });
      oldConfig.onBroadcast({ action: 'MUSIC_PHASE', state: { manche: 5 } });
      oldConfig.onRoundEnded();

      await vi.advanceTimersByTimeAsync(2_000);

      expect(complete).not.toHaveBeenCalled();
      expect(reliability.tvCheckpoints).toEqual([]);
      expect(ws.broadcasted.slice(before)).toEqual([]);
      expect(component.autoAdvanceSeconds()).toBe(0);
      expect((component.round() as any)?.roundIndex).toBe(2);
      expect((component.round() as any)?.status).toBe(GamePhase.PLAYING);

      // La modalità nuova, invece, continua a salvare e trasmettere.
      newConfig.onTvCheckpoint({ type: 'MUSIC', revision: 2, state: { manche: 1 } });
      expect(reliability.tvCheckpoints).toHaveLength(1);
      newConfig.onBroadcast({ action: 'MUSIC_PHASE', state: { manche: 1 } });
      expect(ws.broadcasted).toHaveLength(before + 1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('PP-01: la manche 2 della Ruota rinnova la scadenza sul server e la TV la conosce', () => {
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    const deadline = Date.now() + 90_000;
    game.openMancheDeadline = deadline;
    component.currentGameId.set(1);
    TestBed.inject(RoundManagerService).restoreRound(1);
    component.round.set({ roundIndex: 1, status: GamePhase.PLAYING } as any);
    const wheel = new WheelOfFortuneMode();
    component.currentMode.set(wheel as any);
    const payload = { proverb: 'Chi va piano va sano', nextProverb: 'Meglio tardi che mai' };
    const config = (component as unknown as {
      buildModeConfig(type: string, payload: any, players: string[]): any;
    }).buildModeConfig('WHEEL_OF_FORTUNE', payload, ['Anna', 'Bruno']);
    wheel.setConfig(config);
    wheel.initialize(payload);
    wheel.restore(60, { revision: 1, state: { manche: 0 } });
    ws.broadcasted.length = 0;

    wheel.nextManche();

    expect(game.openMancheCalls).toEqual([{ gameId: 1, type: 'WHEEL_OF_FORTUNE' }]);
    expect((component as any).roundDeadlineAtMs).toBe(deadline);
    const start = ws.broadcasted.find((entry) => entry.body.action === WsAction.START_VOTING);
    expect(start, 'START_VOTING della manche 2 non trasmesso').toBeTruthy();
    expect(start?.body.type).toBe('WHEEL_OF_FORTUNE');
    expect(start?.body.roundDeadlineAt).toBe(deadline);
    wheel.cleanup();
  });

  it('PP-06: Azzardo, Ultima Spiaggia e Tennis chiedono il rinnovo della manche al server', async () => {
    vi.useFakeTimers();
    try {
      const game = TestBed.inject(GameService) as unknown as FakeGameService;
      component.currentGameId.set(1);
      TestBed.inject(RoundManagerService).restoreRound(1);
      component.round.set({ roundIndex: 1, status: GamePhase.PLAYING } as any);

      const attach = (type: string, mode: any, payload: any, players = ['Anna', 'Bruno']) => {
        component.currentMode.set(mode);
        const config = (component as unknown as {
          buildModeConfig(type: string, payload: any, players: string[]): any;
        }).buildModeConfig(type, payload, players);
        mode.setConfig(config);
        mode.initialize(payload);
        return config;
      };

      const azzardo = new AzzardoMode();
      const azzardoPayload = {
        level: 2,
        questions: [
          { question: 'Prima?', category: 'Storia', unit: 'anni', value: 50, options: [10, 20, 50, 90], answerIndex: 2 },
          { question: 'Seconda?', category: 'Storia', unit: 'anni', value: 60, options: [10, 20, 60, 90], answerIndex: 2 },
        ],
      };
      attach('AZZARDO', azzardo, azzardoPayload);
      const azzardoStart = azzardo.start();
      await vi.advanceTimersByTimeAsync(1300);
      await azzardoStart;
      expect(game.openMancheCalls.filter((c) => c.type === 'AZZARDO')).toHaveLength(1);
      (azzardo as any).startBet();
      expect(game.openMancheCalls.filter((c) => c.type === 'AZZARDO')).toHaveLength(2);
      azzardo.cleanup();

      const ultima = new UltimaSpiaggiaMode();
      const ultimaPayload = {
        category: 'Storia',
        questions: [
          { level: 100, question: 'Quando?', options: ['1900', '1910'], correctAnswer: '1900', category: 'Storia' },
          { level: 200, question: 'Chi?', options: ['Anna', 'Bruno'], correctAnswer: 'Anna', category: 'Storia' },
        ],
      };
      attach('ULTIMA_SPIAGGIA', ultima, ultimaPayload);
      const ultimaStart = ultima.start();
      await vi.advanceTimersByTimeAsync(1300);
      await ultimaStart;
      expect(game.openMancheCalls.filter((c) => c.type === 'ULTIMA_SPIAGGIA')).toHaveLength(1);
      (ultima as any).startQuestion();
      expect(game.openMancheCalls.filter((c) => c.type === 'ULTIMA_SPIAGGIA')).toHaveLength(2);
      ultima.cleanup();

      const tennis = new TennisBattleMode();
      attach('TENNIS_BATTLE', tennis, {}, ['Anna', 'Bruno', 'Carla', 'Dario', 'Elena', 'Fabio', 'Gina', 'Ivan', 'Luca', 'Marta']);
      const tennisStart = tennis.start();
      await vi.advanceTimersByTimeAsync(3100);
      await tennisStart;
      expect(game.openMancheCalls.filter((c) => c.type === 'TENNIS_BATTLE').length).toBeGreaterThanOrEqual(1);
      (tennis as any).startNextMatch();
      expect(game.openMancheCalls.filter((c) => c.type === 'TENNIS_BATTLE').length).toBeGreaterThanOrEqual(2);
      tennis.cleanup();
    } finally {
      vi.useRealTimers();
    }
  });

  describe('avanzamento manche: Musica e Indovina chi', () => {
    function attachMode(mode: { setConfig(config: any): void }, type: 'MUSIC' | 'IMAGE_BLUR', payload: any): any {
      component.currentGameId.set(1);
      TestBed.inject(RoundManagerService).restoreRound(1);
      component.round.set({ roundIndex: 1, status: GamePhase.PLAYING } as any);
      component.currentMode.set(mode as any);
      const config = (component as unknown as {
        buildModeConfig(type: string, payload: any, players: string[]): any;
      }).buildModeConfig(type, payload, ['Anna', 'Bruno']);
      mode.setConfig(config);
      return config;
    }

    const musicPayload = {
      type: 'MUSIC',
      round: 1,
      theme: 'Rock',
      themes: ['Rock'],
      songs: [
        { title: 'Prima', artist: 'Artista A', year: '1990', previewUrl: '/a.m4a', albumCover: '/a.jpg' },
        { title: 'Seconda', artist: 'Artista B', year: '1995', previewUrl: '/b.m4a', albumCover: '/b.jpg' },
        { title: 'Terza', artist: 'Artista C', year: '2000', previewUrl: '/c.m4a', albumCover: '/c.jpg' },
      ],
    };

    const blurPayload = {
      type: 'IMAGE_BLUR',
      manches: [1, 2, 3].map((manche) => ({
        manche,
        imageUrl: `/${manche}.jpg`,
        correctAnswer: `Soluzione ${manche}`,
        clues: ['indizio'],
        points: 500,
      })),
    };

    it('Musica: un solo avanzamento dopo reveal, fade e respiro, con riallineamento locale senza eco WebSocket', async () => {
      vi.useFakeTimers();
      try {
        const mode = new MusicMode();
        attachMode(mode, 'MUSIC', musicPayload);
        mode.initialize(musicPayload);
        await mode.start();
        mode.handleBuzz('Anna');
        ws.broadcasted.length = 0;

        component.confirmCorrect();
        expect(mode.getDisplayData()).toMatchObject({ manche: 1, phase: 'REVEAL' });
        expect(component.round()?.status).toBe(GamePhase.REVEAL);

        // Il vecchio timer TV da 3 s non deve più aprire la manche in anticipo.
        await vi.advanceTimersByTimeAsync(3_000);
        expect(mode.getDisplayData()).toMatchObject({ manche: 1, phase: 'REVEAL' });
        await vi.advanceTimersByTimeAsync(5_000);
        expect(mode.getDisplayData()).toMatchObject({ manche: 1, phase: 'REVEAL' });

        // NF-02: finiti i 16 s di reveal il brano sfuma per 1,8 s...
        await vi.advanceTimersByTimeAsync(8_000);
        expect(mode.getDisplayData()).toMatchObject({ manche: 1, phase: 'FADE', revealed: true });
        // ...poi 1,5 s di respiro col letto d'atto...
        await vi.advanceTimersByTimeAsync(1_800);
        expect(mode.getDisplayData()).toMatchObject({ manche: 1, phase: 'BREATH', revealed: true });
        // ...e solo allora la modalità apre la manche 2; il callback locale
        // riallinea round, timer e regia senza eco WebSocket.
        await vi.advanceTimersByTimeAsync(1_500);
        expect(mode.getDisplayData()).toMatchObject({ manche: 2, phase: 'LISTEN' });
        expect(component.round()?.status).toBe(GamePhase.PLAYING);
        expect(component.timer()).toBe(30);
        expect(ws.broadcasted.some((entry) => {
          const body = entry.body;
          return body.action === WsAction.START_VOTING
            && body.type === 'MUSIC'
            && Number(body.manche) === 2;
        })).toBe(true);

        // L'eco MUSIC_PHASE in arrivo dopo non apre una terza manche.
        ws.status$.next({ action: 'MUSIC_PHASE', state: { manche: 2, phase: 'LISTEN' } });
        await vi.advanceTimersByTimeAsync(1_000);
        expect(mode.getDisplayData()).toMatchObject({ manche: 2, phase: 'LISTEN' });
        mode.cleanup();
      } finally {
        vi.useRealTimers();
      }
    });

    it('Indovina chi: la conferma giusta mostra il reveal per 8 s e apre una sola volta la manche dopo', async () => {
      vi.useFakeTimers();
      try {
        const mode = new ImageBlurMode();
        attachMode(mode, 'IMAGE_BLUR', blurPayload);
        mode.initialize(blurPayload);
        await mode.start();
        mode.handleBuzz('Anna');
        ws.broadcasted.length = 0;

        component.confirmCorrect();
        expect(component.round()?.status).toBe(GamePhase.REVEAL);
        expect(component.showResultPopup()).toBe(false);
        expect(component.revealPending()).toBe(false);
        expect(mode.getDisplayData()).toMatchObject({
          manche: 1, correctAnswer: 'Soluzione 1', revealedBy: 'Anna', blurAmount: 0,
        });
        const reveal = ws.broadcasted.find((entry) => entry.body.action === 'IMAGE_BLUR_REVEAL');
        expect(reveal?.body).toMatchObject({ winner: 'Anna', revealedAnswer: 'Soluzione 1', manche: 1 });

        await vi.advanceTimersByTimeAsync(3_000);
        expect(mode.getDisplayData().manche).toBe(1);
        expect(mode.getDisplayData().correctAnswer).toBe('Soluzione 1');
        await vi.advanceTimersByTimeAsync(4_000);
        expect(mode.getDisplayData().manche).toBe(1);
        await vi.advanceTimersByTimeAsync(1_000);
        expect(mode.getDisplayData().manche).toBe(2);
        expect(component.round()?.status).toBe(GamePhase.PLAYING);

        await vi.advanceTimersByTimeAsync(8_000);
        expect(mode.getDisplayData().manche).toBe(2);
        mode.cleanup();
      } finally {
        vi.useRealTimers();
      }
    });

    it('Indovina chi: un AVANTI manuale annulla il timer di conferma e non salta la manche', async () => {
      vi.useFakeTimers();
      try {
        const mode = new ImageBlurMode();
        attachMode(mode, 'IMAGE_BLUR', blurPayload);
        mode.initialize(blurPayload);
        await mode.start();
        mode.handleBuzz('Anna');
        ws.broadcasted.length = 0;

        component.confirmCorrect();
        await vi.advanceTimersByTimeAsync(1_000);
        ws.status$.next({ action: WsAction.ADMIN_NEXT_MANCHE });
        expect(mode.getDisplayData().manche).toBe(2);
        expect(ws.broadcasted.filter((entry) => entry.body.action === WsAction.START_VOTING)).toHaveLength(1);

        await vi.advanceTimersByTimeAsync(9_000);
        expect(mode.getDisplayData().manche).toBe(2);
        expect(ws.broadcasted.filter((entry) => entry.body.action === WsAction.START_VOTING)).toHaveLength(1);
        mode.cleanup();
      } finally {
        vi.useRealTimers();
      }
    });

    it('Indovina chi: AVANTI durante il reveal di scadenza riapre la manche senza popup né attesa', async () => {
      vi.useFakeTimers();
      try {
        const mode = new ImageBlurMode();
        attachMode(mode, 'IMAGE_BLUR', blurPayload);
        mode.initialize(blurPayload);
        await mode.start();
        component.stagePhase.set('live');
        ws.broadcasted.length = 0;

        // Scadenza della manche: il reveal parte subito con il timer spento.
        await vi.advanceTimersByTimeAsync(GAME_TIMINGS.IMAGE_BLUR.seconds * 1000 + 1_000);
        expect(component.revealPending()).toBe(false);
        expect(component.showResultPopup()).toBe(false);
        expect(component.timerVisible()).toBe(false);
        expect(mode.getDisplayData()).toMatchObject({
          manche: 1, correctAnswer: 'Soluzione 1', revealedBy: null, blurAmount: 0,
        });
        expect(ws.broadcasted.some((entry) =>
          entry.body.action === 'IMAGE_BLUR_REVEAL'
          && entry.body.winner == null
          && entry.body.revealedAnswer === 'Soluzione 1')).toBe(true);

        ws.status$.next({ action: WsAction.ADMIN_NEXT_MANCHE });

        expect(mode.getDisplayData().manche).toBe(2);
        expect(component.revealPending()).toBe(false);
        expect(component.showResultPopup()).toBe(false);
        expect(component.round()?.status).toBe(GamePhase.PLAYING);
        expect(component.timer()).toBe(45);
        expect(component.timerVisible()).toBe(true);

        // Il vecchio timer di scadenza, annullato, non salta alla manche 3.
        await vi.advanceTimersByTimeAsync(9_000);
        expect(mode.getDisplayData().manche).toBe(2);
        mode.cleanup();
      } finally {
        vi.useRealTimers();
      }
    });

    it('Indovina chi: la scadenza mostra il reveal con NESSUNO per 8 s e poi apre la manche dopo', async () => {
      vi.useFakeTimers();
      try {
        const mode = new ImageBlurMode();
        attachMode(mode, 'IMAGE_BLUR', blurPayload);
        mode.initialize(blurPayload);
        await mode.start();
        ws.broadcasted.length = 0;

        await vi.advanceTimersByTimeAsync(GAME_TIMINGS.IMAGE_BLUR.seconds * 1000 + 1_000);
        expect(component.revealPending()).toBe(false);
        expect(component.showResultPopup()).toBe(false);
        expect(component.timerVisible()).toBe(false);
        expect(mode.getDisplayData()).toMatchObject({
          manche: 1, correctAnswer: 'Soluzione 1', revealedBy: null, blurAmount: 0,
        });
        expect(ws.broadcasted.find((entry) => entry.body.action === 'IMAGE_BLUR_REVEAL')?.body)
          .toMatchObject({ winner: null, revealedAnswer: 'Soluzione 1', manche: 1 });

        await vi.advanceTimersByTimeAsync(7_000);
        expect(mode.getDisplayData().manche).toBe(1);
        expect(mode.getDisplayData().correctAnswer).toBe('Soluzione 1');
        await vi.advanceTimersByTimeAsync(1_000);
        expect(mode.getDisplayData().manche).toBe(2);
        expect(component.revealPending()).toBe(false);
        expect(component.round()?.status).toBe(GamePhase.PLAYING);
        mode.cleanup();
      } finally {
        vi.useRealTimers();
      }
    });

    it('Indovina chi: ultima manche, il round resta in reveal 8 s con foto e nome, poi chiude', async () => {
      vi.useFakeTimers();
      try {
        const single = { type: 'IMAGE_BLUR', manches: [blurPayload.manches[0]] };
        const mode = new ImageBlurMode();
        attachMode(mode, 'IMAGE_BLUR', single);
        mode.initialize(single);
        await mode.start();
        mode.handleBuzz('Anna');
        ws.broadcasted.length = 0;
        const leaderboardSpy = vi.spyOn(component as any, 'checkLeaderboardDisplay').mockImplementation(() => undefined);

        component.confirmCorrect();
        expect(mode.isRevealed()).toBe(true);
        expect(component.showResultPopup()).toBe(false);
        expect(component.revealPending()).toBe(false);
        expect(component.round()?.status).toBe(GamePhase.REVEAL);
        expect(ws.broadcasted.some((entry) => entry.body.action === 'IMAGE_BLUR_REVEAL')).toBe(true);
        expect(ws.broadcasted.some((entry) => entry.body.action === WsAction.ROUND_ENDED)).toBe(false);

        await vi.advanceTimersByTimeAsync(7_000);
        expect(ws.broadcasted.some((entry) => entry.body.action === WsAction.ROUND_ENDED)).toBe(false);
        expect(component.showResultPopup()).toBe(false);
        await vi.advanceTimersByTimeAsync(1_500);
        expect(ws.broadcasted.some((entry) => entry.body.action === WsAction.ROUND_ENDED)).toBe(true);
        expect(leaderboardSpy).toHaveBeenCalled();
        leaderboardSpy.mockRestore();
        mode.cleanup();
      } finally {
        vi.useRealTimers();
      }
    });

    it('Indovina chi: all’ultima manche a tempo scaduto nessuno vince e il reveal resta 8 s', async () => {
      vi.useFakeTimers();
      try {
        const single = { type: 'IMAGE_BLUR', manches: [blurPayload.manches[0]] };
        const mode = new ImageBlurMode();
        attachMode(mode, 'IMAGE_BLUR', single);
        mode.initialize(single);
        await mode.start();
        ws.broadcasted.length = 0;
        const leaderboardSpy = vi.spyOn(component as any, 'checkLeaderboardDisplay').mockImplementation(() => undefined);
        const addPoints = vi.spyOn(leaderboard, 'addPoints');

        await vi.advanceTimersByTimeAsync(GAME_TIMINGS.IMAGE_BLUR.seconds * 1000 + 1_000);
        expect(component.showResultPopup()).toBe(false);
        expect(component.revealPending()).toBe(false);
        expect(component.round()?.status).toBe(GamePhase.REVEAL);
        expect(mode.getDisplayData()).toMatchObject({
          correctAnswer: 'Soluzione 1', revealedBy: null, blurAmount: 0,
        });
        expect(ws.broadcasted.find((entry) => entry.body.action === 'IMAGE_BLUR_REVEAL')?.body)
          .toMatchObject({ winner: null, revealedAnswer: 'Soluzione 1' });
        expect(ws.broadcasted.some((entry) => entry.body.action === WsAction.ROUND_ENDED)).toBe(false);
        expect(addPoints).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(7_000);
        expect(ws.broadcasted.some((entry) => entry.body.action === WsAction.ROUND_ENDED)).toBe(false);
        await vi.advanceTimersByTimeAsync(1_500);
        expect(ws.broadcasted.some((entry) => entry.body.action === WsAction.ROUND_ENDED)).toBe(true);
        expect(leaderboardSpy).toHaveBeenCalled();
        leaderboardSpy.mockRestore();
        mode.cleanup();
      } finally {
        vi.useRealTimers();
      }
    });

    it('Indovina chi: la pausa nel reveal ferma il conto e la ripresa rimostra foto e nome', async () => {
      vi.useFakeTimers();
      try {
        const mode = new ImageBlurMode();
        attachMode(mode, 'IMAGE_BLUR', blurPayload);
        mode.initialize(blurPayload);
        await mode.start();
        mode.handleBuzz('Anna');
        ws.broadcasted.length = 0;

        component.confirmCorrect();
        await vi.advanceTimersByTimeAsync(2_000);
        component.togglePause();
        expect(component.isPaused()).toBe(true);
        await vi.advanceTimersByTimeAsync(10_000);
        expect(mode.getDisplayData()).toMatchObject({
          manche: 1, correctAnswer: 'Soluzione 1', revealedBy: 'Anna', blurAmount: 0,
        });
        expect(ws.broadcasted.filter((entry) => entry.body.action === WsAction.START_VOTING)).toHaveLength(0);

        component.togglePause();
        expect(component.isPaused()).toBe(false);
        await vi.advanceTimersByTimeAsync(5_900);
        expect(mode.getDisplayData().manche).toBe(1);
        expect(mode.getDisplayData().correctAnswer).toBe('Soluzione 1');
        await vi.advanceTimersByTimeAsync(200);
        expect(mode.getDisplayData().manche).toBe(2);
        expect(ws.broadcasted.filter((entry) => entry.body.action === WsAction.START_VOTING)).toHaveLength(1);
        mode.cleanup();
      } finally {
        vi.useRealTimers();
      }
    });

    it('Indovina chi: la ripresa dopo un refresh nel reveal rimostra foto e nome e programma la manche dopo', async () => {
      vi.useFakeTimers();
      try {
        TestBed.inject(RoundManagerService).restoreRound(5);
        component.currentGameId.set(1);
        component.recoveredRound.set({
          type: 'IMAGE_BLUR', label: 'Indovina chi', secondsLeft: 12, resumable: true, paused: false,
        });
        (component as any).recoveredPayload = blurPayload;
        (component as any).recoveredTvCheckpoint = {
          type: 'IMAGE_BLUR',
          value: {
            mode: 'IMAGE_BLUR', revision: 1,
            state: {
              phase: 'reveal', revealedBy: 'Anna', mancheIndex: 0,
              blurElapsedSeconds: 45, clueIndex: 0, savedAt: Date.now(),
            },
          },
        };
        ws.broadcasted.length = 0;

        await component.resumeRecoveredRound();

        const mode = component.currentMode() as any;
        expect(mode?.type).toBe('IMAGE_BLUR');
        expect(mode?.isRevealed()).toBe(true);
        expect(mode?.getDisplayData()).toMatchObject({
          manche: 1, correctAnswer: 'Soluzione 1', revealedBy: 'Anna', blurAmount: 0,
        });
        expect(component.round()?.status).toBe(GamePhase.REVEAL);
        expect(component.showResultPopup()).toBe(false);
        expect(component.revealPending()).toBe(false);
        expect(ws.broadcasted.find((entry) => entry.body.action === 'IMAGE_BLUR_REVEAL')?.body)
          .toMatchObject({ winner: 'Anna', revealedAnswer: 'Soluzione 1', manche: 1 });

        await vi.advanceTimersByTimeAsync(7_000);
        expect(mode?.getDisplayData().manche).toBe(1);
        expect(mode?.getDisplayData().correctAnswer).toBe('Soluzione 1');
        await vi.advanceTimersByTimeAsync(1_000);
        expect(mode?.getDisplayData().manche).toBe(2);
        expect(component.round()?.status).toBe(GamePhase.PLAYING);
        mode?.cleanup();
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it('libera AVANTI se il server non conferma la chiusura del round', async () => {
    vi.useFakeTimers();
    try {
      const game = TestBed.inject(GameService) as unknown as FakeGameService;
      const close = vi.spyOn(game, 'closeRound').mockReturnValue(NEVER);
      const start = vi.spyOn(component, 'startNewRound').mockResolvedValue(undefined);
      component.currentGameId.set(1);
      component.currentMode.set({ type: 'QUIZ', isRevealed: () => false } as any);

      component.adminNextRound();
      expect(close).toHaveBeenCalledTimes(1);
      expect(start).not.toHaveBeenCalled();

      // Nessuna risposta: passato il tempo massimo la regia può riprovare
      // invece di restare bloccata per tutta la serata.
      await vi.advanceTimersByTimeAsync(8_000);
      component.adminNextRound();
      expect(close).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('non apre un secondo round se la chiusura risponde dopo il tempo massimo', async () => {
    vi.useFakeTimers();
    try {
      const game = TestBed.inject(GameService) as unknown as FakeGameService;
      const response = new Subject<any>();
      vi.spyOn(game, 'closeRound').mockReturnValue(response.asObservable());
      const start = vi.spyOn(component, 'startNewRound').mockResolvedValue(undefined);
      component.currentGameId.set(1);
      component.currentMode.set({ type: 'QUIZ', isRevealed: () => false } as any);

      component.adminNextRound();
      await vi.advanceTimersByTimeAsync(8_000);
      response.next({ closed: true });
      response.complete();

      // La regia ha già ripreso il pulsante: la risposta in ritardo non avanza.
      expect(start).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('N-03: uno snapshot senza round durante la chiusura non riparte dal Quiz', () => {
    const rounds = TestBed.inject(RoundManagerService);
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    rounds.enableSimulation();
    expect(rounds.startNewRound()).toBe('QUIZ');
    component.currentGameId.set(1);
    component.currentMode.set({ type: 'QUIZ', isRevealed: () => false } as any);
    const response = new Subject<any>();
    vi.spyOn(game, 'closeRound').mockReturnValue(response.asObservable());
    const start = vi.spyOn(component, 'startNewRound').mockResolvedValue(undefined);

    component.adminNextRound();
    // Snapshot del server scattato dopo closeRound, prima del round nuovo.
    (component as any).applyAuthoritativeState({
      hasState: false, gameId: 1, version: 9, status: 'CREATED',
    });

    // La scaletta resta sul round chiuso: il prossimo gioco è Musica, non Quiz.
    expect(rounds.getCurrentRound()).toBe(1);
    expect(rounds.extractGameType()).toBe('MUSIC');

    response.next({ closed: true });
    response.complete();
    expect(start).toHaveBeenCalled();
  });

  it('N-03: uno snapshot senza round mentre la scena esce non riavvolge la scaletta', async () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.enableSimulation();
    expect(rounds.startNewRound()).toBe('QUIZ');
    component.currentGameId.set(1);
    // Uscita di scena ancora aperta: il server non ha ancora il round nuovo.
    vi.spyOn(component as any, 'playExit').mockReturnValue(new Promise<void>(() => undefined));

    void component.startNewRound();
    await Promise.resolve();

    (component as any).applyAuthoritativeState({
      hasState: false, gameId: 1, version: 9, status: 'CREATED',
    });

    expect(rounds.getCurrentRound()).toBe(1);
    expect(rounds.extractGameType()).toBe('MUSIC');
  });

  it('con la classifica aperta la X e AVANTI restano nella dock e la chiudono', () => {
    // La dock in serata è nascosta: qui si prova con `?debug=1`.
    component.commandsVisible.set(true);
    component.currentGameId.set(1);
    component.currentMode.set({ type: 'QUIZ', isRevealed: () => true } as any);
    component.showLeaderboardQuick.set(true);
    component.isShowingLeaderboard.set(true);
    const start = vi.spyOn(component, 'startNewRound').mockResolvedValue(undefined);
    fixture.detectChanges();

    // La X sta nella dock: un click la chiude, invece di finire sotto la scena
    // o sopra AVANTI.
    const close = fixture.debugElement.query(By.css('.tv-dock .dock-btn.close'));
    expect(close).toBeTruthy();
    close.nativeElement.click();
    expect(component.showLeaderboardQuick()).toBe(false);
    expect(component.isShowingLeaderboard()).toBe(false);
    expect(start).not.toHaveBeenCalled();

    // AVANTI arriva anche con la classifica a schermo e apre il round dopo.
    component.showLeaderboardQuick.set(true);
    component.isShowingLeaderboard.set(true);
    fixture.detectChanges();
    const advance = fixture.debugElement.queryAll(By.css('.tv-dock .dock-btn'))
      .find((el) => el.nativeElement.getAttribute('aria-label') === 'Prossimo round')!;
    advance.nativeElement.click();
    expect(component.showLeaderboardQuick()).toBe(false);
    expect(component.isShowingLeaderboard()).toBe(false);
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('tiene la dock sopra la classifica invece di nasconderle i pulsanti', () => {
    const html = readFileSync('src/app/features/tv/game.component.html', 'utf8');
    const restyle = readFileSync('src/app/features/tv/restyle.css', 'utf8');
    const overlay = Number(readFileSync(
      'src/app/features/tv/leaderboard/leaderboard-quick-component/restyle.css', 'utf8',
    ).match(/z-index:\s*(\d+)/)?.[1]);
    const dockLayer = Number(
      restyle.slice(restyle.indexOf('.tv-dock.above-leaderboard')).match(/z-index:\s*(\d+)/)?.[1],
    );

    expect(overlay).toBeGreaterThan(0);
    // La classifica è a schermo intero: una dock sotto il suo livello non
    // riceve il click su AVANTI.
    expect(dockLayer).toBeGreaterThan(overlay);
    expect(html).toContain('[class.above-leaderboard]="isShowingLeaderboard()"');
  });

  it('N-11: la dock della regia resta sopra il riepilogo e gli lascia la fascia', () => {
    const html = readFileSync('src/app/features/tv/game.component.html', 'utf8');
    const tv = readFileSync('src/app/features/tv/game.component.ts', 'utf8');
    const restyle = readFileSync('src/app/features/tv/restyle.css', 'utf8');
    const recap = readFileSync('src/app/features/tv/round-recap/round-recap.component.css', 'utf8');

    const recapLayer = Number(recap.match(/z-index:\s*(\d+)/)?.[1]);
    const dockLayer = Number(
      restyle.slice(restyle.indexOf('.tv-dock.above-recap')).match(/z-index:\s*(\d+)/)?.[1],
    );

    // Misurato a 1280×720: senza questa soglia il foglio copre la dock e il
    // click su pausa/AVANTI finisce sulla scena.
    expect(recapLayer).toBeGreaterThan(0);
    expect(dockLayer).toBeGreaterThan(recapLayer);
    expect(html).toContain('[class.above-recap]="roundRecapOpen()"');
    // Con la dock a schermo la testata le lascia la fascia in alto.
    expect(tv).toContain("'[class.commands-open]': 'commandsVisible()'");
    expect(recap).toContain(':host-context(.commands-open) .recap');
    // `.game-container` centra il testo: il nome torna a filo del badge.
    expect(recap).toMatch(/\.recap-name\s*\{[^}]*text-align:\s*left/);
  });

  it('BUG-TRASV-02: la badge sta nella fascia alta, fuori dall’HUD dei giochi', () => {
    const css = readFileSync('src/app/features/tv/game.component.css', 'utf8');
    const restyle = readFileSync('src/app/features/tv/restyle.css', 'utf8');

    // A 88px iniziano gli HUD di Timeline, Tennis, Speed Rush e Caccia: la
    // badge resta nella fascia alta riservata alla regia, come round-info.
    expect(css).toMatch(/\.conn-shell\s*\{[^}]*top:\s*16px/);
    expect(css).not.toMatch(/\.conn-shell\s*\{[^}]*top:\s*88px/);
    // La dock le lascia il posto invece di finirle sopra o sotto.
    expect(restyle).toContain('right: calc(16px + 168px + 12px) !important');
  });

  it('un solo pulsante di chiusura, con la scritta, chiude la classifica', () => {
    component.commandsVisible.set(true);
    component.showLeaderboardDetailed.set(true);
    component.isShowingLeaderboard.set(true);
    fixture.detectChanges();

    // Un solo comando di chiusura a schermo, e si legge: non è più una X muta
    // in un angolo.
    const closes = fixture.debugElement.queryAll(By.css('[aria-label="Chiudi la classifica"]'));
    expect(closes).toHaveLength(1);
    expect(closes[0].nativeElement.textContent).toContain('CHIUDI CLASSIFICA');

    closes[0].nativeElement.click();
    expect(component.showLeaderboardDetailed()).toBe(false);
    expect(component.isShowingLeaderboard()).toBe(false);
  });

  it('a fine partita mostra il pannello in scena invece di un alert che blocca la TV', async () => {
    const rounds = TestBed.inject(RoundManagerService);
    vi.spyOn(rounds, 'isGameOver').mockReturnValue(true);
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});

    await component.startNewRound();
    fixture.detectChanges();

    const panel = fixture.nativeElement.querySelector('.game-over-panel') as HTMLElement | null;
    expect(panel?.textContent).toContain('PARTITA COMPLETATA');
    expect(alertSpy).not.toHaveBeenCalled();

    // Torna al palco: si chiude senza resettare la partita.
    (panel!.querySelector('.game-over-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.gameOverNotice()).toBe(false);
    alertSpy.mockRestore();
  });

  it('N-13: il primo round aspetta che le presenze si stabilizzino', async () => {
    vi.useFakeTimers();
    try {
      const rounds = TestBed.inject(RoundManagerService);
      rounds.restoreRound(0);
      component.presencePlayers.set(['Anna']);
      const tv = component as unknown as { waitForFirstRoundPlayers(): Promise<void> };

      let done = false;
      const wait = tv.waitForFirstRoundPlayers().then(() => { done = true; });
      await vi.advanceTimersByTimeAsync(600);
      expect(done).toBe(false);

      // Un telefono entra durante l'attesa: il conteggio riparte da capo.
      component.presencePlayers.set(['Anna', 'Bruno']);
      await vi.advanceTimersByTimeAsync(700);
      expect(done).toBe(false);

      await vi.advanceTimersByTimeAsync(1300);
      expect(done).toBe(true);
      await wait;
    } finally {
      vi.useRealTimers();
    }
  });

  it('N-13: senza telefoni il primo round non aspetta', async () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(0);
    component.presencePlayers.set([]);
    const tv = component as unknown as { waitForFirstRoundPlayers(): Promise<void> };
    await expect(tv.waitForFirstRoundPlayers()).resolves.toBeUndefined();
  });

  it('la lobby dichiara la TV non abbinata invece di sembrare pronta', () => {
    component.phase.set('IDLE');
    component.currentGameId.set(1);
    component.reliability.sessionToken.set(null);
    fixture.detectChanges();

    const stamp = fixture.nativeElement.querySelector('.lobby-unpaired') as HTMLElement | null;
    expect(stamp?.textContent).toContain('TV NON IN LINEA');
  });

  it('fa ripartire la serata da sola anche dopo il riepilogo di un round', () => {
    vi.useFakeTimers();
    try {
      const rounds = TestBed.inject(RoundManagerService);
      rounds.restoreRound(3);
      vi.spyOn(rounds, 'bonusAfterRound').mockReturnValue(null);
      vi.spyOn(rounds, 'shouldShowLeaderboard').mockReturnValue(null);
      vi.spyOn(rounds, 'isGameOver').mockReturnValue(false);

      (component as unknown as { checkLeaderboardDisplay(): void }).checkLeaderboardDisplay();
      fixture.detectChanges();

      expect(component.autoAdvanceSeconds()).toBe(30);
      expect(fixture.nativeElement.querySelector('.auto-advance')).toBeTruthy();
    } finally {
      (component as unknown as { cancelAutoAdvance(): void }).cancelAutoAdvance();
      vi.useRealTimers();
    }
  });

  // Il cursore torna a 0, ma il contatore resta «1/40»: il round 1 è quello
  // che sta per aprire, e il telefono mostra lo stesso numero.
  it('riporta il contatore al primo round quando la partita è nuova o resettata', () => {
    const rounds = TestBed.inject(RoundManagerService);
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };

    rounds.restoreRound(9);
    tv.applyAuthoritativeState({ hasState: false });
    expect(rounds.getCurrentRound()).toBe(0);
    expect(component.roundInfo()).toBe('1/40');

    rounds.restoreRound(9);
    tv.applyAuthoritativeState({
      hasState: true, status: 'CREATED', roundType: null, roundIndex: 0, roundKey: null,
    });
    expect(rounds.getCurrentRound()).toBe(0);
    expect(component.roundInfo()).toBe('1/40');
  });

  it('mostra 1/40 quando il server apre il primo round', () => {
    const rounds = TestBed.inject(RoundManagerService);
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };

    rounds.restoreRound(9);
    tv.applyAuthoritativeState({
      hasState: true, status: 'RUNNING', roundType: 'QUIZ', roundIndex: 0,
      roundKey: 'g1-r1', roundDeadlineAt: Date.now() + 60_000,
    });

    expect(rounds.getCurrentRound()).toBe(1);
    expect(component.roundInfo()).toBe('1/40');
  });

  it('salva il checkpoint col round del server quando la scaletta è avanti', () => {
    // Avanzamento locale avanti: round aperto 8, il server è fermo al 6.
    TestBed.inject(RoundManagerService).restoreRound(9);
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    tv.applyAuthoritativeState({
      hasState: true, status: 'RUNNING', roundType: 'BOMBA', roundIndex: 6, roundKey: 'g1-r6',
      roundDeadlineAt: Date.now() + 60_000, currentRound: { payload: {} },
    });
    component.currentMode.set({ type: 'BOMBA' } as any);

    const config = (component as unknown as {
      buildModeConfig(type: string, payload: any, players: string[]): any;
    }).buildModeConfig('BOMBA', {}, ['Anna']);
    config.onTvCheckpoint({ type: 'BOMBA', revision: 4, state: { lastEventSeq: 2 } });

    // Il server rifiuterebbe un checkpoint con indice diverso dal suo.
    expect(reliability.tvCheckpoints.at(-1)).toMatchObject({
      mode: 'BOMBA',
      roundIndex: 6,
    });
  });

  it('salva il checkpoint Bomba con indice del round e sequenza eventi', () => {
    TestBed.inject(RoundManagerService).restoreRound(8);
    component.round.set({ roundIndex: 4 } as any);
    component.currentMode.set({ type: 'BOMBA' } as any);
    const config = (component as unknown as {
      buildModeConfig(type: string, payload: any, players: string[]): any;
    }).buildModeConfig('BOMBA', {}, ['Anna']);
    config.onTvCheckpoint({ type: 'BOMBA', revision: 3, state: { lastEventSeq: 9 } });
    expect(reliability.tvCheckpoints).toEqual([
      { mode: 'BOMBA', revision: 3, state: { lastEventSeq: 9 }, roundIndex: 7 },
    ]);
  });

  it('propone di riprendere Bomba quando il server ha la sequenza eventi', () => {
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    tv.applyAuthoritativeState({
      hasState: true, status: 'RUNNING', roundType: 'BOMBA', roundIndex: 6, roundKey: 'g1-r6',
      roundDeadlineAt: Date.now() + 60_000, currentRound: { payload: {} },
      tvCheckpoint: { mode: 'BOMBA', roundKey: 'g1-r6', startedAt: 1, revision: 2, state: { lastEventSeq: 5 } },
    });
    expect(component.recoveredRound()?.resumable).toBe(true);
  });

  it('riapre Bomba dal checkpoint senza riavviare il round', async () => {
    const modes = TestBed.inject(GameModeService);
    const restore = vi.fn();
    const start = vi.fn();
    vi.spyOn(modes, 'createMode').mockReturnValue({
      type: 'BOMBA', restore, start, getDisplayData: () => ({}), isRevealed: () => false,
    } as any);
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    const checkpoint = { mode: 'BOMBA', roundKey: 'g1-r6', startedAt: 1, revision: 2, state: { lastEventSeq: 5 } };
    tv.applyAuthoritativeState({
      hasState: true, status: 'RUNNING', roundType: 'BOMBA', roundIndex: 6, roundKey: 'g1-r6',
      roundDeadlineAt: Date.now() + 60_000, currentRound: { payload: {} },
      tvCheckpoint: checkpoint,
    });
    const seconds = component.recoveredRound()!.secondsLeft;

    await component.resumeRecoveredRound();

    expect(restore).toHaveBeenCalledWith(seconds, checkpoint);
    expect(start).not.toHaveBeenCalled();
    expect(component.recoveredRound()).toBeNull();
  });

  it('propone di riprendere Speed Rush senza checkpoint, perché le corsie sono sul server', () => {
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    tv.applyAuthoritativeState({
      hasState: true, status: 'RUNNING', roundType: 'SPEED_RUSH', roundIndex: 4, roundKey: 'g1-r4',
      roundDeadlineAt: Date.now() + 45_000, currentRound: { payload: {} },
    });
    expect(component.recoveredRound()?.resumable).toBe(true);
    expect(component.recoveredRound()?.secondsLeft).toBeGreaterThan(0);
  });

  it('propone di riprendere Quiz quando il server ha il checkpoint della modalità', () => {
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    tv.applyAuthoritativeState({
      hasState: true, status: 'RUNNING', roundType: 'QUIZ', roundIndex: 9, roundKey: 'g1-r9',
      roundDeadlineAt: Date.now() + 60_000, currentRound: { payload: {} },
      tvCheckpoint: { mode: 'QUIZ', roundKey: 'g1-r9', startedAt: 1, revision: 4, state: { mancheIndex: 1 } },
    });
    expect(component.recoveredRound()?.resumable).toBe(true);
  });

  it('propone di riprendere Biglie e passa la gara salvata al componente', () => {
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    const state = { phase: 'RACE_END', raceIndex: 1, standings: [], raceResult: [] };
    tv.applyAuthoritativeState({
      hasState: true, status: 'RUNNING', roundType: 'BIGLIE', roundIndex: 10, roundKey: 'g1-r10',
      roundDeadlineAt: Date.now() + 60_000, currentRound: { payload: {} },
      tvCheckpoint: { mode: 'BIGLIE', roundKey: 'g1-r10', startedAt: 1, revision: 4, state },
    });

    expect(component.recoveredRound()?.resumable).toBe(true);
    expect(component.biglieResume()).toEqual(state);
  });

  it('non usa un checkpoint di un\'altra modalità', () => {
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    tv.applyAuthoritativeState({
      hasState: true, status: 'RUNNING', roundType: 'QUIZ', roundIndex: 9, roundKey: 'g1-r9',
      roundDeadlineAt: Date.now() + 60_000, currentRound: { payload: {} },
      tvCheckpoint: { mode: 'ARENA', roundKey: 'g1-r9', startedAt: 1, revision: 4, state: { teams: [] } },
    });
    expect(component.recoveredRound()?.resumable).toBe(false);
  });

  it('propone di riprendere Arena quando il server ha il tabellone', () => {
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    const checkpoint = { mode: 'ARENA', roundKey: 'g1-r3', startedAt: 1, revision: 4, state: { teams: [] } };
    tv.applyAuthoritativeState({
      hasState: true, status: 'RUNNING', roundType: 'ARENA', roundIndex: 3, roundKey: 'g1-r3',
      roundDeadlineAt: Date.now() + 60_000, currentRound: { payload: {} },
      tvCheckpoint: checkpoint,
    });
    expect(component.recoveredRound()?.resumable).toBe(true);
  });

  it('riapre Arena dal checkpoint con il tempo residuo', async () => {
    const modes = TestBed.inject(GameModeService);
    const restore = vi.fn();
    vi.spyOn(modes, 'createMode').mockReturnValue({
      type: 'ARENA', restore, getDisplayData: () => ({}), isRevealed: () => false,
    } as any);
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };
    const checkpoint = { mode: 'ARENA', roundKey: 'g1-r3', startedAt: 1, revision: 4, state: { teams: [] } };
    tv.applyAuthoritativeState({
      hasState: true, status: 'RUNNING', roundType: 'ARENA', roundIndex: 3, roundKey: 'g1-r3',
      roundDeadlineAt: Date.now() + 60_000, currentRound: { payload: {} },
      tvCheckpoint: checkpoint,
    });
    const seconds = component.recoveredRound()!.secondsLeft;

    await component.resumeRecoveredRound();

    expect(restore).toHaveBeenCalledWith(seconds, checkpoint);
    expect(component.currentMode()?.type).toBe('ARENA');
    expect(component.recoveredRound()).toBeNull();
  });

  it('non assegna punti Arena per un esito arrivato dopo la chiusura', () => {
    const applyArenaAnswer = vi.fn();
    component.currentMode.set({
      type: 'ARENA', acceptsArenaAnswers: () => false, applyArenaAnswer,
    } as any);
    ws.status$.next({ action: 'ARENA_ANSWER', playerName: 'Anna', isCorrect: true, points: 10, eventSeq: 9 });
    expect(leaderboard.getPlayerStats('Anna')).toBeFalsy();
    expect(applyArenaAnswer).not.toHaveBeenCalled();
  });

  it('passa al round successivo quando finisce la canzone del reveal', () => {
    component.currentMode.set({ type: 'MUSIC' } as any);
    const next = vi.spyOn(component, 'adminNextRound').mockImplementation(() => undefined);

    component.musicPlaybackEnded();

    expect(next).toHaveBeenCalledTimes(1);
    next.mockRestore();
  });

  it('non fa tornare indietro la scaletta dopo un round saltato', () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(30);
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };

    tv.applyAuthoritativeState({ hasState: true, status: 'RUNNING', roundIndex: 24, roundType: 'QUIZ' });

    expect(rounds.getCurrentRound()).toBe(30);
  });

  it('adotta l avanzamento del server su una TV nuova', () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(0);
    const tv = component as unknown as { applyAuthoritativeState(snapshot: any): void };

    tv.applyAuthoritativeState({ hasState: true, status: 'RUNNING', roundIndex: 24, roundType: 'QUIZ' });

    expect(rounds.getCurrentRound()).toBe(25);
  });

  it('distribuisce le categorie prima di ripeterle', () => {
    component.allCategories.set([
      { id: 1, name: 'Storia' },
      { id: 2, name: 'Scienza' },
      { id: 3, name: 'Sport' },
    ]);
    const pick = () => (component as unknown as { pickCategoryName(): string }).pickCategoryName();

    for (let round = 0; round < 3; round++) pick();

    const counts = new Map<string, number>();
    for (let round = 0; round < 6; round++) {
      const name = pick();
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }

    expect(counts.size).toBe(3);
    expect(Math.max(...counts.values()) - Math.min(...counts.values())).toBeLessThanOrEqual(1);
  });

  it('per Timeline pesca solo categorie con eventi', () => {
    component.allCategories.set([
      { id: 1, name: 'Storia', timeline: true },
      { id: 2, name: 'Scienza', timeline: true },
      { id: 3, name: 'Sport', timeline: false },
    ]);
    const seen = new Set<string>();
    for (let round = 0; round < 6; round++) {
      seen.add((component as unknown as { pickTimelineCategoryName(): string }).pickTimelineCategoryName());
    }

    expect([...seen].sort()).toEqual(['Scienza', 'Storia']);
  });

  it('shows the intro once and remembers it after dismissal', () => {
    expect(component.phase()).toBe(GamePhase.INTRO);
    expect(localStorage.getItem('quizzone.intro.seen')).toBe('1');

    component.dismissIntro();

    expect(component.phase()).toBe('IDLE');
  });

  it('replays the intro on the admin command', () => {
    component.dismissIntro();

    ws.status$.next({ action: WsAction.ADMIN_SHOW_INTRO });

    expect(component.phase()).toBe(GamePhase.INTRO);
  });

  it('should place every category with non overlapping coordinates', async () => {
    const categories = component.allCategories();

    expect(categories.length).toBe(3);
    for (const category of categories) {
      expect(category.top).toMatch(/%$/);
      expect(category.left).toMatch(/%$/);
    }
  });

  it('should translate game types into Italian labels', () => {
    expect(component.getModeName('WHEEL_OF_FORTUNE')).toBe('RUOTA DELLA FORTUNA');
    expect(component.getModeName('ARENA')).toBe('ARENA BATTLE ROYALE');
    expect(component.getModeName('UNKNOWN')).toBe('UNKNOWN');
  });

  it('should never leak the correct answer to the remote before the reveal', () => {
    const safe = component.getSafeDisplayData();

    expect(safe.correctAnswer).toBeNull();
    expect(safe.question).toBe('');
    expect(safe.options).toEqual([]);
  });

  it('non manda mai la soluzione della Musica ai telefoni', () => {
    const safe = (component as unknown as { phoneSafeState(state: any): any }).phoneSafeState({
      type: 'MUSIC',
      question: 'Indovina la canzone!',
      theme: 'Rock',
      previewUrl: '/media/music/vasco-sally.m4a',
      nextPreviewUrl: '/media/music/ligabue-certe-notti.m4a',
      albumCover: '/media/covers/sally.jpg',
      songTitle: 'Sally',
      artist: 'Vasco Rossi',
      year: 1996,
      campaign: 'Spot Coca-Cola',
      songs: [{ title: 'Sally', artist: 'Vasco Rossi', previewUrl: '/media/music/vasco-sally.m4a', year: 1996, campaign: 'Spot Coca-Cola' }],
    });

    expect(safe).not.toHaveProperty('previewUrl');
    expect(safe).not.toHaveProperty('nextPreviewUrl');
    expect(safe).not.toHaveProperty('albumCover');
    expect(safe).not.toHaveProperty('songTitle');
    expect(safe).not.toHaveProperty('artist');
    expect(safe).not.toHaveProperty('year');
    expect(safe).not.toHaveProperty('campaign');
    expect(safe.songs[0]).toEqual({});
    expect(JSON.stringify(safe)).not.toContain('/media/music/');
    // Il resto dello stato serve alla scena e resta intatto.
    expect(safe.question).toBe('Indovina la canzone!');
    expect(safe.theme).toBe('Rock');
  });

  it('should award arena points when the remote reports an answer', async () => {
    const arenaMode = {
      type: 'ARENA',
      applyArenaAnswer: vi.fn(),
      getDisplayData: () => ({}),
      isRevealed: () => false,
    };
    component.currentMode.set(arenaMode as any);

    ws.status$.next({ action: 'ARENA_ANSWER', playerName: 'Anna', isCorrect: true });
    await fixture.whenStable();

    expect(leaderboard.getPlayerStats('Anna')?.totalPoints).toBe(10);
    expect(arenaMode.applyArenaAnswer).toHaveBeenCalledWith('Anna', true, 10, undefined);
  });

  it('N-48: la chiusura Arena non versa il piazzamento in classifica', () => {
    const arenaMode = {
      type: 'ARENA',
      acceptsArenaAnswers: () => true,
      applyArenaAnswer: vi.fn(),
      getDisplayData: () => ({
        winners: ['Anna'],
        teams: [
          { playerName: 'Anna', distance: 10, eliminated: false, score: 10, position: 1 },
          { playerName: 'Bruno', distance: 90, eliminated: true, score: -10, position: 2 },
        ],
      }),
    };
    component.currentMode.set(arenaMode as any);
    ws.status$.next({ action: 'ARENA_ANSWER', playerName: 'Anna', isCorrect: true, points: 10, eventSeq: 11 });
    ws.status$.next({ action: 'ARENA_ANSWER', playerName: 'Bruno', isCorrect: false, points: -10, eventSeq: 12 });

    const addPoints = vi.spyOn(leaderboard, 'addPoints');
    (component as any).onArenaEnded();

    // I ±10 sono già in classifica: la chiusura non deve aggiungere altro.
    expect(addPoints).not.toHaveBeenCalled();
    expect(leaderboard.getPlayerStats('Anna')?.totalPoints).toBe(10);
    expect(leaderboard.getPlayerStats('Bruno')?.totalPoints).toBe(-10);
  });

  it('non riassegna punti per un evento Arena duplicato', () => {
    const arenaMode = { type: 'ARENA', hasArenaAnswer: vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true),
      applyArenaAnswer: vi.fn().mockReturnValue(true) };
    component.currentMode.set(arenaMode as any);
    const event = { action: 'ARENA_ANSWER', playerName: 'Anna', isCorrect: true, points: 10, eventSeq: 7 };
    ws.status$.next(event);
    ws.status$.next(event);
    expect(leaderboard.getPlayerStats('Anna')?.totalPoints).toBe(10);
    expect(arenaMode.applyArenaAnswer).toHaveBeenCalledWith('Anna', true, 10, 7);
  });

  it('registra la risposta Arena prima che il movimento possa chiudere il round', () => {
    const applyArenaAnswer = vi.fn(() => {
      expect(leaderboard.getPlayerStats('Anna')?.totalPoints).toBe(10);
      return true;
    });
    component.currentMode.set({ type: 'ARENA', applyArenaAnswer } as any);
    ws.status$.next({ action: 'ARENA_ANSWER', playerName: 'Anna', isCorrect: true, eventSeq: 8 });
    expect(applyArenaAnswer).toHaveBeenCalledTimes(1);
  });

  it('gives the next round the palette of the previous round winner', () => {
    const theme = component.theme;
    const tv = component as unknown as {
      beginRoundScoring(): void;
      settleRoundWinner(): void;
      applyRoundWinnerTheme(): void;
    };
    theme.applyFromRemote('editorial-acid');

    // La palette del telefono non colora subito la TV: resta quella squadra.
    ws.status$.next({ action: WsAction.SELECT_THEME, theme: 'deep-ocean', playerName: 'Anna' });
    expect(theme.theme()).toBe('editorial-acid');
    expect(theme.themeForTeam('Anna')).toBe('deep-ocean');

    // Anna fa punti a round aperto: il round dopo prende il tema della squadra.
    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 100, true);
    tv.settleRoundWinner();
    tv.applyRoundWinnerTheme();
    expect(theme.theme()).toBe('deep-ocean');
    expect(document.documentElement.dataset['theme']).toBe('deep-ocean');

    // Round senza punti (o senza vincitore): la TV torna in acido.
    tv.beginRoundScoring();
    tv.settleRoundWinner();
    tv.applyRoundWinnerTheme();
    expect(theme.theme()).toBe('editorial-acid');
  });

  it('N-15: salva sul server i punti del singolo round per squadra', async () => {
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(1);
    component.currentGameId.set(1);
    component.currentMode.set({ type: 'MUSIC' } as any);
    leaderboard.replaceAll([
      { playerName: 'Anna', totalPoints: 0 },
      { playerName: 'Bruno', totalPoints: 0 },
    ]);
    const tv = component as unknown as {
      beginRoundScoring(): void;
      settleRoundWinner(): void;
    };

    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 100, true);
    tv.settleRoundWinner();
    await Promise.resolve();
    await Promise.resolve();

    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    expect(game.savedRoundScores).toHaveLength(1);
    expect(game.savedRoundScores[0]).toEqual({
      gameId: 1,
      roundIndex: 0,
      type: 'MUSIC',
      entries: [
        { playerName: 'Anna', points: 100, totalPoints: 100 },
        { playerName: 'Bruno', points: 0, totalPoints: 0 },
      ],
    });
  });

  it('N-15: la classifica da film riceve lo storico server', async () => {
    // Una TV viva ha sempre la sessione aperta: senza token lo storico non parte.
    reliability.sessionToken.set('test-token');
    component.currentGameId.set(1);
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    game.savedRoundScores.push({
      gameId: 1,
      roundIndex: 0,
      type: 'MUSIC',
      entries: [
        { playerName: 'Anna', points: 100, totalPoints: 100 },
        { playerName: 'Bruno', points: 0, totalPoints: 0 },
      ],
    });

    component.pendingLeaderboardType.set('DETAILED');
    component.showPendingLeaderboard();
    await Promise.resolve();
    await Promise.resolve();

    expect(component.showLeaderboardDetailed()).toBe(true);
    expect(component.leaderboardHistory()?.rounds).toEqual([
      {
        roundIndex: 0,
        type: 'MUSIC',
        entries: [
          { playerName: 'Anna', points: 100, totalPoints: 100 },
          { playerName: 'Bruno', points: 0, totalPoints: 0 },
        ],
      },
    ]);
  });

  it('libera la palette della squadra espulsa, così un rientro la riusa', () => {
    const theme = component.theme;
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna' });
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Bruno' });
    const anna = theme.themeForTeam('Anna');

    ws.status$.next({ action: WsAction.PLAYER_REMOVED, playerName: 'Anna' });

    expect(theme.themeForTeam('Anna')).toBe('editorial-acid');
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Carla' });
    expect(theme.themeForTeam('Carla')).toBe(anna);
  });

  it('tiene palette e punti al telefono che rientra con un nome diverso', () => {
    const theme = component.theme;
    const audio = TestBed.inject(AudioService) as unknown as FakeAudioService;
    audio.played.length = 0;
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna', deviceId: 'dev-1' });
    const anna = theme.themeForTeam('Anna');
    leaderboard.addPoints('Anna', 60, true);

    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna Sofia', deviceId: 'dev-1' });

    expect(theme.themeForTeam('Anna Sofia')).toBe(anna);
    expect(leaderboard.getPlayerStats('Anna Sofia')?.totalPoints).toBe(60);
    expect(leaderboard.getPlayerStats('Anna')).toBeNull();
    expect(component.presencePlayers()).toContain('Anna Sofia');
    expect(component.presencePlayers()).not.toContain('Anna');
    expect(audio.played.filter((entry) => entry === 'join')).toHaveLength(1);
  });

  it('non porta i punti dell’espulsa se lo stesso telefono rientra con un altro nome', () => {
    const theme = component.theme;
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna', deviceId: 'dev-1' });
    leaderboard.addPoints('Anna', 100, true);
    const anna = theme.themeForTeam('Anna');

    ws.status$.next({ action: WsAction.PLAYER_REMOVED, playerName: 'Anna' });
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Marco', deviceId: 'dev-1' });

    // La riga di Anna resta com'era (ha punti), Marco è una squadra nuova.
    expect(leaderboard.getPlayerStats('Anna')?.totalPoints).toBe(100);
    expect(leaderboard.getPlayerStats('Marco')?.totalPoints).toBe(0);
    expect(theme.themeForTeam('Marco')).not.toBe(anna);
  });

  it('porta con sé l’avatar quando il telefono rientra rinominato', () => {
    const avatars = TestBed.inject(PlayerAvatarService);
    const avatar = `data:image/png;base64,${'A'.repeat(120)}`;
    avatars.setAvatar('Anna', avatar);

    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna', deviceId: 'dev-1' });
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna Sofia', deviceId: 'dev-1' });

    expect(avatars.avatarFor('Anna Sofia')).toBe(avatar);
    expect(avatars.avatarFor('Anna')).toBeNull();
  });

  it('sposta sul nuovo nome anche i punti del round in corso', () => {
    const tv = component as unknown as {
      beginRoundScoring(): void;
      settleRoundWinner(): void;
      applyRoundWinnerTheme(): void;
    };
    const theme = component.theme;
    theme.applyFromRemote('editorial-acid');
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna', deviceId: 'dev-1' });

    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 90, true);
    // Rinomina a round aperto: il verdetto deve tenere i punti di Anna.
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna Sofia', deviceId: 'dev-1' });
    tv.settleRoundWinner();
    tv.applyRoundWinnerTheme();

    expect(theme.theme()).toBe(theme.themeForTeam('Anna Sofia'));
    expect(theme.theme()).not.toBe('editorial-acid');
  });

  it('tratta come squadra nuova il nome nuovo di un altro telefono', () => {
    const theme = component.theme;
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna', deviceId: 'dev-1' });
    const anna = theme.themeForTeam('Anna');

    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna Sofia', deviceId: 'dev-2' });

    expect(theme.themeForTeam('Anna Sofia')).not.toBe(anna);
    expect(theme.themeForTeam('Anna')).toBe(anna);
  });

  it('toglie una squadra a zero punti solo dopo due fotografie senza', async () => {
    const theme = component.theme;
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna', deviceId: 'dev-1' });
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Bruno', deviceId: 'dev-2' });
    const bruno = theme.themeForTeam('Bruno');

    component.currentGameId.set(1);
    // La revisione delle presenze gira solo nella lobby, non durante un round.
    component.phase.set('IDLE');
    const tv = component as unknown as { refreshLobbyPresence(): Promise<void> };

    // Prima fotografia: Bruno c'è, ed è la prova che era collegato.
    reliability.diagnosticsResult = {
      presence: [
        { connected: true, role: 'REMOTE', playerName: 'Anna' },
        { connected: true, role: 'REMOTE', playerName: 'Bruno' },
      ],
    };
    await tv.refreshLobbyPresence();
    expect(leaderboard.getPlayerStats('Bruno')).not.toBeNull();

    // Fotografia in ritardo che non lo vede: non basta, resta.
    reliability.diagnosticsResult = {
      presence: [{ connected: true, role: 'REMOTE', playerName: 'Anna' }],
    };
    await tv.refreshLobbyPresence();
    expect(leaderboard.getPlayerStats('Bruno')).not.toBeNull();

    // Seconda fotografia consecutiva senza: ora sparisce, con la sua palette.
    await tv.refreshLobbyPresence();
    expect(leaderboard.getPlayerStats('Bruno')).toBeNull();
    expect(leaderboard.getPlayerStats('Anna')).not.toBeNull();
    expect(theme.themeForTeam('Bruno')).toBe('editorial-acid');

    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Carla', deviceId: 'dev-3' });
    expect(theme.themeForTeam('Carla')).toBe(bruno);
  });

  it('non toglie una squadra appena entrata che la fotografia non vede ancora', async () => {
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna', deviceId: 'dev-1' });
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Bruno', deviceId: 'dev-2' });

    component.currentGameId.set(1);
    component.phase.set('IDLE');
    // Diagnostica in ritardo: vede solo Anna, perché Bruno è appena entrato.
    reliability.diagnosticsResult = {
      presence: [{ connected: true, role: 'REMOTE', playerName: 'Anna' }],
    };
    const tv = component as unknown as { refreshLobbyPresence(): Promise<void> };
    await tv.refreshLobbyPresence();
    await tv.refreshLobbyPresence();

    // Mai vista in una fotografia: non si può dire che sia andata via.
    expect(leaderboard.getPlayerStats('Bruno')).not.toBeNull();
  });

  it('tratta il rientro con un nome diverso come una squadra nuova', () => {
    const theme = component.theme;
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna' });
    const anna = theme.themeForTeam('Anna');

    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna Sofia' });

    // Il messaggio di ingresso porta solo il nome: per la TV è un'altra squadra.
    expect(theme.themeForTeam('Anna Sofia')).not.toBe(anna);
    expect(theme.themeForTeam('Anna')).toBe(anna);
    expect(leaderboard.getPlayerStats('Anna')?.totalPoints).toBe(0);
    expect(leaderboard.getPlayerStats('Anna Sofia')?.totalPoints).toBe(0);
  });

  it('libera la palette scelta dal telefono e non fa rientrare l’espulsa', () => {
    const theme = component.theme;
    ws.status$.next({ action: WsAction.SELECT_THEME, theme: 'deep-ocean', playerName: 'Anna' });
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna' });
    expect(theme.themeForTeam('Anna')).toBe('deep-ocean');

    ws.status$.next({ action: WsAction.PLAYER_REMOVED, playerName: 'Anna' });
    expect(theme.themeForTeam('Anna')).toBe('editorial-acid');

    // L'espulsa non rientra da sola con un nuovo JOIN: serve un reset.
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna' });
    expect(theme.themeForTeam('Anna')).toBe('editorial-acid');
    expect(component.presencePlayers()).not.toContain('Anna');
  });

  it('non fa rientrare la squadra espulsa con la stessa palette', () => {
    const theme = component.theme;
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna' });
    const anna = theme.themeForTeam('Anna');

    ws.status$.next({ action: WsAction.PLAYER_REMOVED, playerName: 'Anna' });
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna' });

    expect(theme.themeForTeam('Anna')).not.toBe(anna);
    expect(component.presencePlayers()).not.toContain('Anna');
  });

  it('non libera la palette di una squadra espulsa che ha già punti', () => {
    const theme = component.theme;
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna' });
    leaderboard.addPoints('Anna', 40, true);
    const anna = theme.themeForTeam('Anna');

    ws.status$.next({ action: WsAction.PLAYER_REMOVED, playerName: 'Anna' });

    // Anna resta in classifica con i suoi punti: il colore non si libera.
    expect(theme.themeForTeam('Anna')).toBe(anna);
    expect(leaderboard.getPlayerStats('Anna')?.totalPoints).toBe(40);
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Carla' });
    expect(theme.themeForTeam('Carla')).not.toBe(anna);
  });

  it('azzera le palette con il reset confermato', () => {
    const theme = component.theme;
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna' });
    theme.setTeamTheme('Bruno', 'kpop-aesthetic');
    component.currentGameId.set(1);
    // jsdom non naviga: il reload vero non serve al test e sporcherebbe l'output.
    const tv = component as unknown as { reloadPage(): void };
    const reload = vi.spyOn(tv, 'reloadPage').mockImplementation(() => undefined);

    component.confirmReset();

    expect(reload).toHaveBeenCalledTimes(1);
    reload.mockRestore();

    expect(theme.themeForTeam('Anna')).toBe('editorial-acid');
    expect(theme.themeForTeam('Bruno')).toBe('editorial-acid');
    expect(leaderboard.getLeaderboard()).toHaveLength(0);
  });

  it('azzera le palette quando si apre una partita nuova', async () => {
    const theme = component.theme;
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna' });
    expect(theme.themeForTeam('Anna')).not.toBe('editorial-acid');

    // Nessuna partita aperta: `openLobby` ne crea una nuova e riparte da zero.
    component.currentGameId.set(0);
    await component.openLobby();

    expect(theme.themeForTeam('Anna')).toBe('editorial-acid');
  });

  it('dà al round successivo la palette della squadra anche senza scelta', () => {
    const theme = component.theme;
    const tv = component as unknown as {
      beginRoundScoring(): void;
      settleRoundWinner(): void;
      applyRoundWinnerTheme(): void;
    };
    theme.applyFromRemote('editorial-acid');

    // Anna entra senza scegliere: la TV le assegna una palette sua.
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Anna' });
    ws.status$.next({ action: WsAction.JOIN_GAME, playerName: 'Bruno' });
    const anna = theme.themeForTeam('Anna');
    expect(anna).not.toBe('editorial-acid');
    expect(theme.themeForTeam('Bruno')).not.toBe(anna);

    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 100, true);
    tv.settleRoundWinner();
    tv.applyRoundWinnerTheme();

    expect(theme.theme()).toBe(anna);
    expect(document.documentElement.dataset['theme']).toBe(anna);
  });

  it('counts only the points earned while the round was open', () => {
    const theme = component.theme;
    const tv = component as unknown as {
      beginRoundScoring(): void;
      settleRoundWinner(): void;
      applyRoundWinnerTheme(): void;
    };
    theme.applyFromRemote('editorial-acid');
    theme.setTeamTheme('Anna', 'deep-ocean');
    theme.setTeamTheme('Bruno', 'kpop-aesthetic');

    // Anna arriva da una partita precedente con un vantaggio enorme.
    leaderboard.addPoints('Anna', 900, true);

    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 10, true);
    // Bruno entra a metà round e dentro il round fa meglio di lei.
    leaderboard.addPoints('Bruno', 40, true);
    tv.settleRoundWinner();

    // Punti del bonus fra un round e l'altro: non devono ribaltare il verdetto.
    leaderboard.addPoints('Anna', 500, true);
    tv.settleRoundWinner();
    tv.applyRoundWinnerTheme();

    expect(theme.theme()).toBe('kpop-aesthetic');
  });

  it('ritrova i punti del vincitore del round dopo un refresh', () => {
    const theme = component.theme;
    const tv = component as unknown as {
      beginRoundScoring(): void;
      restoreRoundPoints(roundIndex: number | null): void;
      settleRoundWinner(): void;
      applyRoundWinnerTheme(): void;
      roundPoints: Map<string, number>;
      roundScoring: boolean;
    };
    component.currentGameId.set(1);
    // Round aperto = indice 4 (round 1..5 chiusi).
    TestBed.inject(RoundManagerService).restoreRound(5);
    theme.applyFromRemote('editorial-acid');
    theme.setTeamTheme('Anna', 'deep-ocean');
    theme.setTeamTheme('Bruno', 'kpop-aesthetic');

    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 80, true);
    leaderboard.addPoints('Bruno', 30, true);
    expect(localStorage.getItem('roundPoints')).not.toBeNull();

    // Refresh: la TV riparte vuota e ricarica i punti del round aperto.
    tv.roundPoints.clear();
    tv.roundScoring = false;
    tv.restoreRoundPoints(4);

    expect(tv.roundScoring).toBe(true);
    expect(tv.roundPoints.get('Anna')).toBe(80);

    // I punti arrivati dopo il refresh si sommano a quelli di prima.
    leaderboard.addPoints('Anna', 20, true);
    tv.settleRoundWinner();
    tv.applyRoundWinnerTheme();

    expect(theme.theme()).toBe('deep-ocean');
    expect(localStorage.getItem('roundPoints')).toBeNull();
  });

  it('non applica i punti di un altro round', () => {
    const tv = component as unknown as {
      beginRoundScoring(): void;
      restoreRoundPoints(roundIndex: number | null): void;
      roundPoints: Map<string, number>;
      roundScoring: boolean;
    };
    component.currentGameId.set(1);
    TestBed.inject(RoundManagerService).restoreRound(5);
    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 80, true);

    tv.roundPoints.clear();
    tv.roundScoring = false;
    tv.restoreRoundPoints(5);

    expect(tv.roundScoring).toBe(false);
    expect(tv.roundPoints.size).toBe(0);
  });

  it('usa l indice della scaletta, non quello vecchio del round', () => {
    const rounds = TestBed.inject(RoundManagerService);
    const tv = component as unknown as {
      beginRoundScoring(): void;
      restoreRoundPoints(roundIndex: number | null): void;
      roundPoints: Map<string, number>;
      roundScoring: boolean;
    };
    component.currentGameId.set(1);
    // Scaletta: 9 round chiusi, quindi il round aperto è l'indice 8.
    rounds.restoreRound(9);
    // Fotografia vecchia del round arrivata dallo snapshot sbagliato.
    component.round.set({ roundIndex: 3 } as any);

    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 100, true);

    const stored = JSON.parse(localStorage.getItem('roundPoints') ?? 'null');
    expect(stored.roundIndex).toBe(8);

    // La ripresa del round aperto ritrova il conteggio; l'indice vecchio no.
    tv.roundPoints.clear();
    tv.roundScoring = false;
    tv.restoreRoundPoints(8);
    expect(tv.roundPoints.get('Anna')).toBe(100);

    tv.roundPoints.clear();
    tv.roundScoring = false;
    tv.restoreRoundPoints(3);
    expect(tv.roundScoring).toBe(false);
    expect(tv.roundPoints.size).toBe(0);
  });

  it('rimanda al server la classifica rimasta in coda dopo un refresh', async () => {
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    const tv = component as unknown as { restorePendingLeaderboard(): void };
    component.currentGameId.set(1);

    leaderboard.addPoints('Anna', 140, true);
    expect(localStorage.getItem('leaderboardPending')).not.toBeNull();

    // La coda sopravvive al refresh e la TV la rimanda subito.
    tv.restorePendingLeaderboard();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(game.savedLeaderboards.at(-1)).toEqual({
      gameId: 1,
      entries: [{ playerName: 'Anna', totalPoints: 140 }],
    });
    expect(localStorage.getItem('leaderboardPending')).toBeNull();
  });

  it('ritrova i punti del round con la scaletta anche se il server è indietro', async () => {
    const rounds = TestBed.inject(RoundManagerService);
    const modes = TestBed.inject(GameModeService);
    vi.spyOn(modes, 'createMode').mockReturnValue({
      type: 'QUIZ', restore: vi.fn(), getDisplayData: () => ({}), isRevealed: () => false,
    } as any);
    const tv = component as unknown as {
      beginRoundScoring(): void;
      roundPoints: Map<string, number>;
      roundScoring: boolean;
    };
    component.currentGameId.set(1);
    // Avanzamento locale avanti: 9 round chiusi, round aperto = indice 8.
    rounds.restoreRound(9);

    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 70, true);

    // Il server è rimasto indietro (round 6): non deve spostare il conteggio.
    (component as unknown as { applyAuthoritativeState(snapshot: any): void }).applyAuthoritativeState({
      hasState: true, status: 'RUNNING', roundType: 'QUIZ', roundIndex: 6, roundKey: 'g1-r6',
      roundStartId: 'quiz-round-6', roundDeadlineAt: Date.now() + 60_000, currentRound: { payload: {} },
      tvCheckpoint: { mode: 'QUIZ', roundKey: 'g1-r6', startedAt: 1, revision: 2, state: { mancheIndex: 1 } },
    });
    expect(rounds.getCurrentRound()).toBe(9);

    await component.resumeRecoveredRound();

    expect(component.recoveredRound()).toBeNull();
    expect(component.currentMode()?.type).toBe('QUIZ');
    expect(tv.roundScoring).toBe(true);
    expect(tv.roundPoints.get('Anna')).toBe(70);
  });

  it('rimanda la coda di classifica salvata prima di avere la partita', async () => {
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    const tv = component as unknown as { restorePendingLeaderboard(): void };
    component.currentGameId.set(1);
    localStorage.setItem('leaderboardPending', JSON.stringify({
      gameId: null,
      seq: 7,
      entries: [{ playerName: 'Anna', totalPoints: 60, correctAnswers: 2, wrongAnswers: 0, position: 1 }],
    }));

    tv.restorePendingLeaderboard();
    await new Promise((resolve) => setTimeout(resolve, 0));

    // Senza gameId la coda vale per la partita corrente, non va persa.
    expect(game.savedLeaderboards.at(-1)).toEqual({
      gameId: 1,
      entries: [{ playerName: 'Anna', totalPoints: 60 }],
    });
    expect(localStorage.getItem('leaderboardPending')).toBeNull();
  });

  it('non sposta su un tavolo la coda di un’altra partita', async () => {
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    const tv = component as unknown as { restorePendingLeaderboard(): void };
    component.currentGameId.set(1);
    localStorage.setItem('leaderboardPending', JSON.stringify({
      gameId: 2,
      seq: 3,
      entries: [{ playerName: 'Bruno', totalPoints: 40 }],
    }));

    tv.restorePendingLeaderboard();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(game.savedLeaderboards).toHaveLength(0);
    expect(localStorage.getItem('leaderboardPending')).not.toBeNull();
  });

  it('keeps the acid palette when the round is a tie', () => {
    const theme = component.theme;
    const tv = component as unknown as {
      beginRoundScoring(): void;
      settleRoundWinner(): void;
      applyRoundWinnerTheme(): void;
    };
    theme.applyFromRemote('editorial-acid');
    theme.setTeamTheme('Bruno', 'kpop-aesthetic');
    theme.setTeamTheme('Carla', 'premium-gold');

    tv.beginRoundScoring();
    leaderboard.addPoints('Bruno', 50, true);
    leaderboard.addPoints('Carla', 50, true);
    tv.settleRoundWinner();
    tv.applyRoundWinnerTheme();

    expect(theme.theme()).toBe('editorial-acid');
  });

  it('closes the round count when the host skips a round without a leaderboard', () => {
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    vi.spyOn(game, 'closeRound').mockReturnValue(of({}));
    const start = vi.spyOn(component, 'startNewRound').mockResolvedValue(undefined);
    const theme = component.theme;
    const tv = component as unknown as {
      beginRoundScoring(): void;
      applyRoundWinnerTheme(): void;
    };
    theme.applyFromRemote('editorial-acid');
    theme.setTeamTheme('Anna', 'deep-ocean');
    theme.setTeamTheme('Bruno', 'kpop-aesthetic');

    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 10, true);
    leaderboard.addPoints('Bruno', 40, true);

    component.currentGameId.set(1);
    component.currentMode.set({ type: 'QUIZ', isRevealed: () => false } as any);
    component.adminNextRound();

    // Il bonus che parte dopo lo skip non deve entrare nel verdetto.
    leaderboard.addPoints('Anna', 500, true);
    tv.applyRoundWinnerTheme();

    expect(theme.theme()).toBe('kpop-aesthetic');
    start.mockRestore();
  });

  it('closes the round count when the host closes an already revealed round', () => {
    const start = vi.spyOn(component, 'startNewRound').mockResolvedValue(undefined);
    const theme = component.theme;
    const tv = component as unknown as {
      beginRoundScoring(): void;
      applyRoundWinnerTheme(): void;
    };
    theme.applyFromRemote('editorial-acid');
    theme.setTeamTheme('Anna', 'deep-ocean');

    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 30, true);

    component.currentGameId.set(1);
    component.currentMode.set({ type: 'QUIZ', isRevealed: () => true } as any);
    component.adminNextRound();

    leaderboard.addPoints('Anna', 500, true);
    tv.applyRoundWinnerTheme();

    expect(theme.theme()).toBe('deep-ocean');
    start.mockRestore();
  });

  it('N-11: il riepilogo mostra i punti fatti e persi nel round prima della classifica', () => {
    const tv = component as unknown as {
      beginRoundScoring(): void;
      checkLeaderboardDisplay(): void;
      startScheduledBonus(): boolean;
    };
    vi.spyOn(tv, 'startScheduledBonus').mockReturnValue(false);
    component.currentGameId.set(1);
    component.currentMode.set({ type: 'QUIZ' } as any);

    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 30, true);
    leaderboard.addPoints('Bea', -10, false);

    tv.checkLeaderboardDisplay();

    expect(component.roundRecapOpen()).toBe(true);
    expect(component.roundRecapLabel()).toContain('QUIZ');
    expect(component.roundRecapRows().map((row) => [row.playerName, row.delta])).toEqual([
      ['Anna', 30],
      ['Bea', -10],
    ]);
    // Il riepilogo arriva anche ai telefoni, con i punti del round.
    const recap = ws.broadcasted.find((entry) => entry.body?.action === 'ROUND_RECAP');
    expect(recap?.body.rows).toEqual([
      { playerName: 'Anna', delta: 30 },
      { playerName: 'Bea', delta: -10 },
    ]);
    // Sotto il riepilogo l'attesa non parte: i trenta secondi arrivano dopo.
    expect(component.autoAdvanceSeconds()).toBe(0);
  });

  it('N-11: chiuso il riepilogo parte l’attesa di trenta secondi', () => {
    const tv = component as unknown as {
      beginRoundScoring(): void;
      checkLeaderboardDisplay(): void;
      startScheduledBonus(): boolean;
    };
    vi.spyOn(tv, 'startScheduledBonus').mockReturnValue(false);
    vi.spyOn(component.roundManager, 'shouldShowLeaderboard').mockReturnValue(null);
    component.currentGameId.set(1);
    component.currentMode.set({ type: 'QUIZ' } as any);

    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 40, true);
    leaderboard.addPoints('Bea', 10, true);
    tv.checkLeaderboardDisplay();

    expect(component.roundRecapOpen()).toBe(true);
    component.onRoundRecapComplete();

    expect(component.roundRecapOpen()).toBe(false);
    expect(ws.broadcasted.some((entry) => entry.body?.action === 'ROUND_RECAP_END')).toBe(true);
    expect(component.autoAdvanceSeconds()).toBe(30);
    component.stopAutoAdvance();
  });

  it('N-11: AVANTI con il riepilogo aperto lo chiude e passa dalla coda del round', () => {
    const tv = component as unknown as {
      beginRoundScoring(): void;
      checkLeaderboardDisplay(): void;
      startScheduledBonus(): boolean;
    };
    const bonus = vi.spyOn(tv, 'startScheduledBonus').mockReturnValue(true);
    const next = vi.spyOn(component, 'startNewRound').mockResolvedValue(undefined);
    component.currentGameId.set(1);
    component.currentMode.set({ type: 'QUIZ', isRevealed: () => true } as any);

    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 30, true);
    leaderboard.addPoints('Bea', -10, false);
    tv.checkLeaderboardDisplay();
    expect(component.roundRecapOpen()).toBe(true);

    // AVANTI non salta al gioco dopo: chiude il foglio e lascia partire il
    // bonus programmato, l'unica cosa che l'avanzamento diretto perderebbe.
    component.adminNextRound();

    expect(component.roundRecapOpen()).toBe(false);
    expect(bonus).toHaveBeenCalledTimes(1);
    expect(next).not.toHaveBeenCalled();
  });

  it('N-11: ESC sul riepilogo mette la sala in pausa e la riprende dallo stesso punto', () => {
    const tv = component as unknown as {
      beginRoundScoring(): void;
      checkLeaderboardDisplay(): void;
      startScheduledBonus(): boolean;
    };
    vi.spyOn(tv, 'startScheduledBonus').mockReturnValue(false);
    const next = vi.spyOn(component, 'adminNextRound').mockImplementation(() => {});
    component.currentGameId.set(1);
    const mode = { type: 'QUIZ', requiresBuzz: false, pause: vi.fn(), resume: vi.fn() };
    component.currentMode.set(mode as any);

    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 20, true);
    leaderboard.addPoints('Bea', 5, true);
    tv.checkLeaderboardDisplay();
    expect(component.roundRecapOpen()).toBe(true);

    component.onEscapeKey();
    expect(component.isPaused()).toBe(true);
    // Il round è chiuso: la modalità non si riapre e non si salta al gioco dopo.
    expect(mode.pause).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();

    component.onEscapeKey();
    expect(component.isPaused()).toBe(false);
    expect(mode.resume).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
    component.stopAutoAdvance();
  });

  it('N-11: fuori dal riepilogo ESC resta il salto dell’attesa', () => {
    const next = vi.spyOn(component, 'adminNextRound').mockImplementation(() => {});

    component.onEscapeKey();

    expect(next).toHaveBeenCalledTimes(1);
    expect(component.isPaused()).toBe(false);
  });

  it('Q-TRASV-09: la dettagliata si chiude a fine film anche fuori fine atto', () => {
    component.showLeaderboardDetailed.set(true);
    component.isShowingLeaderboard.set(true);

    component.onLeaderboardComplete();

    expect(component.showLeaderboardDetailed()).toBe(false);
    expect(component.isShowingLeaderboard()).toBe(false);
  });

  it('Q-TRASV-09: la flash si chiude a fine film', () => {
    component.showLeaderboardQuick.set(true);
    component.isShowingLeaderboard.set(true);

    component.onLeaderboardComplete();

    expect(component.showLeaderboardQuick()).toBe(false);
    expect(component.isShowingLeaderboard()).toBe(false);
  });

  it.each([
    ['N-25', 'TIMELINE', 'TIMELINE'],
    ['N-32', 'BOMBA', 'BOMBA'],
    ['N-40', 'AZZARDO', 'AZZARDO'],
    ['N-44', 'ULTIMA_SPIAGGIA', 'ULTIMA SPIAGGIA'],
  ])('%s: il riepilogo del round si apre anche per %s a venti squadre', (_, type, label) => {
    const tv = component as unknown as {
      beginRoundScoring(): void;
      checkLeaderboardDisplay(): void;
      startScheduledBonus(): boolean;
    };
    vi.spyOn(tv, 'startScheduledBonus').mockReturnValue(false);
    vi.spyOn(component.roundManager, 'shouldShowLeaderboard').mockReturnValue(null);
    component.currentGameId.set(1);
    component.currentMode.set({ type } as any);

    const teams = Array.from({ length: 20 }, (_, index) => `Squadra ${index + 1}`);
    leaderboard.replaceAll(teams.map((playerName) => ({ playerName, totalPoints: 0 })));
    tv.beginRoundScoring();
    teams.forEach((playerName, index) => {
      leaderboard.addPoints(playerName, (index - 9) * 10, index >= 9);
    });

    tv.checkLeaderboardDisplay();

    expect(component.roundRecapOpen()).toBe(true);
    expect(component.roundRecapLabel()).toContain(label);
    expect(component.roundRecapRows()).toHaveLength(20);
    expect(component.roundRecapRows()[0]).toMatchObject({ playerName: 'Squadra 20', delta: 100 });
    expect(component.roundRecapRows().at(-1)).toMatchObject({ playerName: 'Squadra 1', delta: -90 });
  });

  it('closes the round count when a recovered round is closed after a refresh', () => {
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    vi.spyOn(game, 'closeRound').mockReturnValue(of({}));
    const start = vi.spyOn(component, 'startNewRound').mockResolvedValue(undefined);
    const theme = component.theme;
    const tv = component as unknown as {
      beginRoundScoring(): void;
      applyRoundWinnerTheme(): void;
    };
    theme.applyFromRemote('editorial-acid');
    theme.setTeamTheme('Anna', 'deep-ocean');

    tv.beginRoundScoring();
    leaderboard.addPoints('Anna', 30, true);

    component.recoveredRound.set({
      type: 'QUIZ',
      label: 'Quiz',
      secondsLeft: 12,
      resumable: true,
    } as any);
    component.closeRecoveredRound(true);

    // Punti arrivati dopo la chiusura: fuori dal conteggio.
    leaderboard.addPoints('Anna', 500, true);
    tv.applyRoundWinnerTheme();

    expect(theme.theme()).toBe('deep-ocean');
    start.mockRestore();
  });

  it('adds a joining team to the lobby list without duplicates', async () => {
    ws.status$.next({ action: 'JOIN_GAME', playerName: 'Anna' });
    ws.status$.next({ action: 'JOIN_GAME', playerName: ' Anna ' });
    await fixture.whenStable();

    expect(component.presencePlayers()).toEqual(['Anna']);
  });

  it('non ripete il suono JOIN quando Android/iPhone si riconnettono', async () => {
    const audio = TestBed.inject(AudioService) as unknown as FakeAudioService;
    audio.played.length = 0;

    ws.status$.next({ action: 'JOIN_GAME', playerName: 'Anna', deviceId: 'dev-anna' });
    ws.status$.next({ action: 'JOIN_GAME', playerName: 'Anna', deviceId: 'dev-anna' });
    ws.status$.next({ action: 'JOIN_GAME', playerName: 'Anna', deviceId: 'dev-anna' });
    await fixture.whenStable();

    expect(audio.played.filter((entry) => entry === 'join')).toHaveLength(1);
  });

  it('should register a joining player with zero points', async () => {
    ws.status$.next({ action: 'JOIN_GAME', playerName: '  Bruno  ' });
    await fixture.whenStable();

    expect(leaderboard.getPlayerStats('Bruno')?.totalPoints).toBe(0);
    expect(leaderboard.getPlayerStats('Bruno')?.position).toBe(1);
  });

  it('NF-03: Speed Rush chiude subito il round TV senza passare da ARENA_ENDED', () => {
    vi.useFakeTimers();
    try {
      const rounds = TestBed.inject(RoundManagerService);
      const complete = vi.spyOn(rounds, 'completeRound');
      const stop = vi.fn();
      ws.broadcasted.length = 0;
      component.currentMode.set({
        type: 'SPEED_RUSH',
        stop,
        getDisplayData: () => ({}),
      } as any);

      (component as any).onModeRoundEnded();

      expect(stop).toHaveBeenCalledTimes(1);
      expect(complete).toHaveBeenCalledWith('SPEED_RUSH');
      const actions = ws.broadcasted.map((entry) => entry.body.action);
      expect(actions).toContain(WsAction.ROUND_ENDED);
      expect(actions).not.toContain(WsAction.ARENA_ENDED);
    } finally {
      vi.useRealTimers();
    }
  });

  it('starts Speed Rush with server-verified scoring', async () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    vi.spyOn(game, 'startSpeedRush').mockReturnValue(of({ active: true }));
    const rounds = TestBed.inject(RoundManagerService);
    vi.spyOn(rounds, 'extractGameType').mockReturnValue('SPEED_RUSH');
    const before = rounds.getCurrentRound();
    await component.startNewRound();
    expect(rounds.getCurrentRound()).not.toBe(before);
    expect(alert).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  it('N-33: fra il reveal e la scena la TV mostra la targa, non il vuoto', () => {
    component.openingRoundType.set('SPEED_RUSH');
    fixture.detectChanges();

    const standby = fixture.nativeElement.querySelector('.round-standby') as HTMLElement | null;
    expect(standby).toBeTruthy();
    expect(standby!.textContent).toContain('SPEED RUSH');
    expect(standby!.textContent).toContain('GRIGLIA DI PARTENZA');

    component.openingRoundType.set(null);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.round-standby')).toBeNull();
  });

  it('N-42: la scaletta lascia una traccia datata del round aperto', async () => {
    const diag = TestBed.inject(DiagnosticLog);
    diag.clear();
    const rounds = TestBed.inject(RoundManagerService);
    vi.spyOn(rounds, 'extractGameType').mockReturnValue('SPEED_RUSH');

    await component.startNewRound();

    const entry = diag.entries().find((row) => row.code === 'N-42' && row.message === 'round aperto');
    expect(entry).toBeTruthy();
    expect(entry!.clock).toMatch(/^\d{2}:\d{2}:\d{2}\.\d{3}$/);
    expect(entry!.state['type']).toBe('SPEED_RUSH');
    expect(Number(entry!.state['round'])).toBeGreaterThan(0);
  });

  it('TEST LOCALE: ADMIN_START_ROUND con test e tipo forza il gioco scelto', () => {
    const next = vi.spyOn(component, 'adminNextRound').mockImplementation(() => undefined);

    ws.status$.next({ action: WsAction.ADMIN_START_ROUND, type: 'BIGLIE', test: true });

    expect(next).toHaveBeenCalledWith('BIGLIE');
  });

  it('R-01: il bonus Cavallo si apre da regia e manda le categorie ai telefoni', async () => {
    vi.useFakeTimers();
    try {
      component.currentGameId.set(1);
      component.round.set({ status: 'ACTIVE' } as any);
      ws.status$.next({ action: WsAction.ADMIN_START_BONUS, type: 'CAVALLO' });

      await vi.advanceTimersByTimeAsync(2_700);
      fixture.detectChanges();

      expect(component.bonusActive()).toBe(true);
      expect(component.bonusType()).toBe('CAVALLO');
      expect(fixture.nativeElement.querySelector('app-cavallo-bonus')).toBeTruthy();

      // Dopo l'ingresso la TV pubblica prima l'attesa (N-51), poi la fase
      // delle categorie: è lo stato che i telefoni ricevono per scegliere.
      const intro = ws.broadcasted
        .map((entry) => entry.body)
        .find((body) => body?.action === 'CAVALLO_STATE');
      expect(intro?.state?.phase).toBe('INTRO');

      await vi.advanceTimersByTimeAsync(4_100);
      const states = ws.broadcasted
        .map((entry) => entry.body)
        .filter((body) => body?.action === 'CAVALLO_STATE' && body?.state?.phase === 'CATEGORY');
      expect(states.length).toBeGreaterThan(0);
      const first = states[0]?.state;
      expect(first?.categories?.length ?? 0).toBeGreaterThan(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('Q-01: RIAVVIA BONUS riapre il Cavallo senza perdere la classifica', async () => {
    vi.useFakeTimers();
    try {
      component.currentGameId.set(1);
      component.round.set({ status: 'ACTIVE' } as any);
      leaderboard.addPoints('Anna', 500, true);

      ws.status$.next({ action: WsAction.ADMIN_START_BONUS, type: 'CAVALLO' });
      await vi.advanceTimersByTimeAsync(2_700);
      expect(component.bonusActive()).toBe(true);

      ws.status$.next({ action: WsAction.ADMIN_STOP_BONUS });
      await vi.advanceTimersByTimeAsync(10);
      expect(component.bonusActive()).toBe(false);

      ws.status$.next({ action: WsAction.ADMIN_RESTART_BONUS, type: 'CAVALLO' });
      await vi.advanceTimersByTimeAsync(50);

      expect(component.bonusActive()).toBe(true);
      expect(component.bonusType()).toBe('CAVALLO');
      expect(component.bonusGuardReason()).toBe('libero');
      expect(leaderboard.getPlayerStats('Anna')?.totalPoints).toBe(500);
    } finally {
      vi.useRealTimers();
    }
  });

  it('RIAVVIA BONUS cancella anche le vecchie chiusure senza tipo nell’atto', async () => {
    const rounds = TestBed.inject(RoundManagerService);
    localStorage.setItem('bonusClosed:5', JSON.stringify([0, 1]));
    component.currentGameId.set(5);
    rounds.restoreRound(3);
    const start = vi.spyOn(component, 'startBonus').mockResolvedValue(undefined);

    await (component as any).restartBonus('CAVALLO');

    expect(start).toHaveBeenCalledWith('CAVALLO');
    expect((component as any).isBonusClosed(5, 0, 'CAVALLO')).toBe(false);
    expect((component as any).isBonusClosed(5, 0, 'SETTE_E_MEZZO')).toBe(false);
    // La chiusura degli altri atti resta intatta.
    expect((component as any).isBonusClosed(5, 1, 'CAVALLO')).toBe(true);
  });

  it('RIGIOCA ROUND riapre lo stesso indice e riporta la classifica a prima del round', async () => {
    vi.useFakeTimers();
    try {
      const rounds = TestBed.inject(RoundManagerService);
      component.currentGameId.set(5);
      rounds.restoreRound(4);
      leaderboard.replaceAll([{ playerName: 'Anna', totalPoints: 100, correctAnswers: 1, wrongAnswers: 0 }]);
      (component as any).rememberRoundStartSnapshot(3, [
        { playerName: 'Anna', totalPoints: 100, correctAnswers: 1, wrongAnswers: 0 },
      ]);
      leaderboard.addPoints('Anna', 50, false, false);
      const ai = TestBed.inject(AiGeneratorService);
      const calls: any[][] = [];
      vi.spyOn(ai, 'triggerNewAiRound').mockImplementation((...args: any[]) => {
        calls.push(args);
        return throwError(() => new Error('stop nel test'));
      });

      const replay = component.replayCurrentRound();
      await vi.advanceTimersByTimeAsync(8_000);
      await replay;

      expect(rounds.getCurrentRound()).toBe(4);
      expect(rounds.isCurrentRoundCompleted()).toBe(false);
      expect(leaderboard.getPlayerStats('Anna')?.totalPoints).toBe(100);
      expect(calls).toHaveLength(1);
      expect(calls[0][4]).toBe(4);
      expect(calls[0][5]).toBe(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('RIGIOCA ROUND riapre i bonus dell’atto bersaglio e lascia chiusi gli atti precedenti', async () => {
    vi.useFakeTimers();
    try {
      const rounds = TestBed.inject(RoundManagerService);
      component.currentGameId.set(5);
      rounds.restoreRound(10);
      localStorage.setItem('bonusClosed:5', JSON.stringify(['0:SETTE_E_MEZZO', '1:CACCIA', '2:CAVALLO']));
      (component as any).serverBonus = { act: 1, type: 'CACCIA', status: 'CLOSED' };
      leaderboard.replaceAll([{ playerName: 'Anna', totalPoints: 100, correctAnswers: 1, wrongAnswers: 0 }]);
      (component as any).rememberRoundStartSnapshot(9, [
        { playerName: 'Anna', totalPoints: 100, correctAnswers: 1, wrongAnswers: 0 },
      ]);
      leaderboard.addPoints('Anna', 50, false, false);
      const ai = TestBed.inject(AiGeneratorService);
      vi.spyOn(ai, 'triggerNewAiRound').mockReturnValue(throwError(() => new Error('stop nel test')));

      const replay = component.replayCurrentRound();
      await vi.advanceTimersByTimeAsync(8_000);
      await replay;

      expect(rounds.getCurrentRound()).toBe(10);
      expect(leaderboard.getPlayerStats('Anna')?.totalPoints).toBe(100);
      expect((component as any).isBonusClosed(5, 0, 'SETTE_E_MEZZO')).toBe(true);
      expect((component as any).isBonusClosed(5, 1, 'CACCIA')).toBe(false);
      expect((component as any).isBonusClosed(5, 2, 'CAVALLO')).toBe(false);
      expect((component as any).serverBonus).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('ROUND INDIETRO torna al round precedente, riapre l’indice giusto e azzera i punti da lì in poi', async () => {
    vi.useFakeTimers();
    try {
      const rounds = TestBed.inject(RoundManagerService);
      component.currentGameId.set(5);
      rounds.restoreRound(5);
      (component as any).rememberRoundStartSnapshot(3, [
        { playerName: 'Anna', totalPoints: 100, correctAnswers: 1, wrongAnswers: 0 },
      ]);
      leaderboard.replaceAll([{ playerName: 'Anna', totalPoints: 180, correctAnswers: 2, wrongAnswers: 0 }]);
      const ai = TestBed.inject(AiGeneratorService);
      const calls: any[][] = [];
      vi.spyOn(ai, 'triggerNewAiRound').mockImplementation((...args: any[]) => {
        calls.push(args);
        return throwError(() => new Error('stop nel test'));
      });

      const back = component.goBackOneRound();
      await vi.advanceTimersByTimeAsync(8_000);
      await back;

      expect(rounds.getCurrentRound()).toBe(4);
      expect(rounds.isCurrentRoundCompleted()).toBe(false);
      expect(leaderboard.getPlayerStats('Anna')?.totalPoints).toBe(100);
      expect(calls).toHaveLength(1);
      expect(calls[0][2]).toBe(rounds.currentRoundType());
      expect(calls[0][4]).toBe(4);
      expect(calls[0][5]).toBe(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('Q-01: la diagnostica dice quale guardia ha bloccato il bonus', async () => {
    component.bonusActive.set(true);
    component.bonusType.set('CAVALLO');

    await component.startBonus('CAVALLO');

    expect(component.bonusGuardReason()).toContain('bonus già attivo');
    expect(component.bonusDebugState()['guardia']).toContain('bonus già attivo');
    expect(component.bonusDebugState()['ultimaAzione']).toContain('bloccato');
  });

  it('does not start Basket from an old admin command or directly', async () => {
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    const startBasket = vi.spyOn(game, 'startBasket');
    await component.startBonus('BASKET' as any);
    ws.status$.next({ action: WsAction.ADMIN_START_BONUS, type: 'BASKET' });
    ws.status$.next({ action: WsAction.ADMIN_START_BONUS });
    await fixture.whenStable();

    expect(startBasket).not.toHaveBeenCalled();
    expect(component.bonusActive()).toBe(false);
  });

  it('does not advance when closing the current round is not confirmed', () => {
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    const close = vi.spyOn(game, 'closeRound').mockReturnValue(throwError(() => new Error('offline')));
    const start = vi.spyOn(component, 'startNewRound');
    // L'avviso va in console, non in un alert che bloccherebbe la TV.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    component.currentGameId.set(1);
    component.currentMode.set({ isRevealed: () => false } as any);
    component.showLeaderboardDetailed.set(true);
    component.isShowingLeaderboard.set(true);

    component.adminNextRound();

    expect(close).toHaveBeenCalledOnce();
    expect(start).not.toHaveBeenCalled();
    expect(component.showLeaderboardDetailed()).toBe(true);
    expect(component.isShowingLeaderboard()).toBe(true);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it('preserves the local progress and scores when the server reset fails', () => {
    const rounds = TestBed.inject(RoundManagerService);
    const game = TestBed.inject(GameService) as unknown as FakeGameService;
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.spyOn(game, 'resetGame').mockReturnValue(throwError(() => new Error('offline')));
    component.currentGameId.set(1);
    rounds.startNewRound();
    leaderboard.addPoints('Anna', 50, true);

    component.confirmReset();

    expect(rounds.getCurrentRound()).toBe(1);
    expect(leaderboard.getPlayerStats('Anna')?.totalPoints).toBe(50);
    expect(alert).toHaveBeenCalledOnce();
  });

  it('should not expose a pre-round countdown any more', () => {
    expect((component as any).preStartCountdown).toBeUndefined();
    expect((component as any).getPrestartPreview).toBeUndefined();
  });

  it('il timer resta fermo durante la lettura e il 3-2-1', () => {
    component.currentMode.set({ type: 'QUIZ', isRevealed: () => false } as any);
    component.round.set({ status: 'ACTIVE' } as any);
    component.showQuestion.set(true);

    // La domanda è a schermo senza opzioni e senza conto alla rovescia.
    component.stagePhase.set('reading');
    expect(component.timerVisible()).toBe(false);
    component.stagePhase.set('options');
    expect(component.timerVisible()).toBe(false);
    component.stagePhase.set('countdown');
    expect(component.timerVisible()).toBe(false);

    // Il timer esiste solo quando il round è davvero aperto.
    component.stagePhase.set('live');
    expect(component.timerVisible()).toBe(true);
  });

  it('la domanda non sparisce durante la lettura e il 3-2-1', () => {
    // F-10: l'overlay di lettura a tutto schermo copriva la domanda e la
    // faceva sparire e ricomparire. Ora la scena resta quella del gioco.
    component.currentMode.set({
      type: 'QUIZ',
      isRevealed: () => false,
      getDisplayData: () => ({}),
    } as any);
    component.round.set({ status: 'ACTIVE' } as any);
    component.showQuestion.set(true);

    for (const phase of ['reading', 'options', 'countdown'] as const) {
      component.stagePhase.set(phase);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.question-area')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('.stage-reading')).toBeNull();
    }
  });

  it('un round ripreso dopo un refresh non rifà l’introduzione', async () => {
    const factory = TestBed.inject(GameModeService);
    vi.spyOn(factory, 'createMode').mockReturnValue({
      type: 'BOMBA',
      timerDuration: 60,
      start: vi.fn(),
      restore: vi.fn(),
      getDisplayData: () => ({}),
      isRevealed: () => false,
    } as any);
    component.currentGameId.set(1);
    (component as unknown as { recoveredPayload: unknown }).recoveredPayload = {
      type: 'BOMBA',
      category: 'CULTURA GENERALE',
    };
    component.recoveredRound.set({
      type: 'BOMBA',
      label: 'Bomba',
      secondsLeft: 40,
      resumable: true,
      paused: false,
    });
    component.stagePhase.set('reading');

    await component.resumeRecoveredRound();

    // Si rientra nella fase di gioco, senza ripetere titolo e lettura.
    expect(component.stagePhase()).toBe('live');
    expect(component.stageReading()).toBeNull();
  });

  it('la domanda di Quiz abbassa il sottofondo e la soluzione lo riporta su', async () => {
    const audio = TestBed.inject(AudioService) as unknown as FakeAudioService;
    const config = (component as unknown as {
      buildModeConfig(type: string, payload: any, players: string[]): any;
    }).buildModeConfig('QUIZ', {}, ['Anna']);
    const mode = new QuizMode();
    mode.setConfig(config);
    mode.initialize({
      questions: [{
        question: 'Qual è la capitale d’Italia?',
        options: ['Milano', 'Roma'],
        correctAnswer: 'Roma',
        difficulty: 'facile',
      }],
    });

    vi.useFakeTimers();
    try {
      await mode.start();
      // NF-01: la prima manche nasce in lettura, il timer è fermo e la domanda
      // si apre davvero solo allo sblocco.
      expect(mode.getDisplayData().isReading).toBe(true);
      expect(audio.played).not.toContain('question-open');
      await vi.advanceTimersByTimeAsync(
        quizReadingMs('Qual è la capitale d’Italia?', ['Milano', 'Roma']) + 50,
      );
      expect(audio.played).toContain('question-open');

      // Scaduto il tempo la TV legge la soluzione: la base d'atto torna piena.
      await vi.advanceTimersByTimeAsync(GAME_TIMINGS.QUIZ.mancheSeconds * 1000);
      expect(audio.played).toContain('question-closed');
    } finally {
      mode.cleanup();
      vi.useRealTimers();
    }
  });

  it('la chiusura della demo dalla regia apre il round e svuota lo stato demo', () => {
    // F-04: CHIUDI DEMO dalla regia passava da stopDemo, che non apriva il
    // round rimasto in attesa né azzerava la scena.
    const c = component as unknown as {
      pendingRoundOpen?: () => void;
      demoType: { set(value: string | null): void };
    };
    const open = vi.fn();
    c.pendingRoundOpen = open;
    component.demoType.set('QUIZ');

    ws.status$.next({ action: WsAction.ADMIN_HIDE_DEMO });

    expect(component.demoType()).toBeNull();
    expect(open).toHaveBeenCalledTimes(1);
    expect(c.pendingRoundOpen).toBeUndefined();
  });

  describe('bonus sparsi negli atti', () => {
    /** `startScheduledBonus` è privato: qui interessa la decisione, non il DOM. */
    function scheduled(component: GameComponent): { startScheduledBonus(): boolean } {
      return component as unknown as { startScheduledBonus(): boolean };
    }

    it('apre il bonus solo nel round che lo ospita', () => {
      const rounds = TestBed.inject(RoundManagerService);
      component.currentGameId.set(1);
      const start = vi.spyOn(component, 'startBonus').mockResolvedValue(undefined);
      vi.spyOn(rounds, 'bonusAfterRound').mockReturnValue(null);
      vi.spyOn(rounds, 'bonusActIndex').mockReturnValue(0);

      // Round normale: nessun bonus, la scaletta va avanti.
      expect(scheduled(component).startScheduledBonus()).toBe(false);
      expect(start).not.toHaveBeenCalled();

      // Round dello slot: il bonus parte da solo.
      vi.mocked(rounds.bonusAfterRound).mockReturnValue('SETTE_E_MEZZO');
      expect(scheduled(component).startScheduledBonus()).toBe(true);
      expect(start).toHaveBeenCalledWith('SETTE_E_MEZZO');
    });

    it('non avvia due volte lo stesso bonus', () => {
      vi.useFakeTimers();
      try {
        const rounds = TestBed.inject(RoundManagerService);
        component.currentGameId.set(1);
        vi.spyOn(rounds, 'bonusAfterRound').mockReturnValue('CAVALLO');
        vi.spyOn(rounds, 'bonusActIndex').mockReturnValue(0);

        expect(scheduled(component).startScheduledBonus()).toBe(true);
        expect(component.bonusEntrance()).toBe('CAVALLO');
        // Il bonus è già in scena e il server lo sa: niente secondo ingresso.
        expect(scheduled(component).startScheduledBonus()).toBe(false);
        expect(reliability.bonusActs.filter((act) => act.status === 'STARTED')).toHaveLength(1);
      } finally {
        vi.useRealTimers();
      }
    });

    it('salta il Karaoke quando i testi completi non bastano', () => {
      const rounds = TestBed.inject(RoundManagerService);
      component.currentGameId.set(1);
      const start = vi.spyOn(component, 'startBonus').mockResolvedValue(undefined);
      vi.spyOn(rounds, 'bonusAfterRound').mockReturnValue('KARAOKE');
      vi.spyOn(rounds, 'bonusActIndex').mockReturnValue(0);

      // Solo due canzoni cantabili: il bonus non va in scena e la serata riparte.
      component.karaokeStatus.set({ canzoni: 64, pronte: 2, minimo: 5, ok: false });
      expect(scheduled(component).startScheduledBonus()).toBe(false);
      expect(start).not.toHaveBeenCalled();
      expect(component.lastBonusAction()).toContain('KARAOKE saltato');
    });

    it('con i testi pronti il Karaoke resta in scaletta', () => {
      const rounds = TestBed.inject(RoundManagerService);
      component.currentGameId.set(1);
      const start = vi.spyOn(component, 'startBonus').mockResolvedValue(undefined);
      vi.spyOn(rounds, 'bonusAfterRound').mockReturnValue('KARAOKE');
      vi.spyOn(rounds, 'bonusActIndex').mockReturnValue(0);

      component.karaokeStatus.set({ canzoni: 64, pronte: 29, minimo: 5, ok: true });
      expect(scheduled(component).startScheduledBonus()).toBe(true);
      expect(start).toHaveBeenCalledWith('KARAOKE');
    });

    it('la lobby dichiara quante canzoni del Karaoke sono pronte', () => {
      component.currentGameId.set(1);
      component.phase.set('IDLE');
      component.karaokeStatus.set({ canzoni: 64, pronte: 29, minimo: 5, ok: true });
      fixture.detectChanges();

      const banner = fixture.nativeElement.querySelector('.lobby-karaoke') as HTMLElement | null;
      expect(banner).not.toBeNull();
      expect(banner!.textContent).toContain('29 canzoni pronte su 5');
      expect(banner!.textContent).toContain('BONUS IN SCALETTA');
      expect(banner!.classList.contains('is-off')).toBe(false);

      // Testi incompleti: il banner diventa rosso e dice che il bonus si salta.
      component.karaokeStatus.set({ canzoni: 64, pronte: 2, minimo: 5, ok: false });
      fixture.detectChanges();
      const off = fixture.nativeElement.querySelector('.lobby-karaoke') as HTMLElement;
      expect(off.classList.contains('is-off')).toBe(true);
      expect(off.textContent).toContain('BONUS SALTATO IN AUTOMATICO');
    });

    it('dopo un refresh non riapre un bonus già chiuso', () => {
      const rounds = TestBed.inject(RoundManagerService);
      vi.spyOn(rounds, 'bonusAfterRound').mockReturnValue('SETTE_E_MEZZO');
      vi.spyOn(rounds, 'bonusActIndex').mockReturnValue(0);
      // La TV ricorda su disco i bonus pagati: è questa memoria che un refresh ritrova.
      localStorage.setItem('bonusClosed:1', JSON.stringify([0]));

      const fresh = TestBed.createComponent(GameComponent);
      fresh.componentInstance.currentGameId.set(1);
      fresh.detectChanges();
      const start = vi.spyOn(fresh.componentInstance, 'startBonus').mockResolvedValue(undefined);

      expect(scheduled(fresh.componentInstance).startScheduledBonus()).toBe(false);
      expect(start).not.toHaveBeenCalled();

      // E se il server dice già chiuso, non serve nemmeno la memoria locale.
      localStorage.removeItem('bonusClosed:1');
      (fresh.componentInstance as unknown as { serverBonus: unknown }).serverBonus = {
        act: 0,
        type: 'SETTE_E_MEZZO',
        status: 'CLOSED',
      };
      expect(scheduled(fresh.componentInstance).startScheduledBonus()).toBe(false);
      expect(start).not.toHaveBeenCalled();

      fresh.destroy();
    });

    it('chiuso un bonus, la classifica rapida del round resta in coda [N-13]', async () => {
      vi.useFakeTimers();
      try {
        const rounds = TestBed.inject(RoundManagerService);
        // Round 4 appena chiuso: è uno degli slot della classifica rapida.
        rounds.restoreRound(4);
        component.currentGameId.set(1);
        component.bonusEntrance.set(null);
        component.bonusActive.set(true);
        component.bonusType.set('SETTE_E_MEZZO');
        vi.spyOn(rounds, 'bonusAfterRound').mockReturnValue('SETTE_E_MEZZO');
        vi.spyOn(rounds, 'bonusActIndex').mockReturnValue(0);
        vi.spyOn(rounds, 'shouldShowLeaderboard').mockReturnValue('QUICK');

        (component as unknown as { finishBonus(): void }).finishBonus();
        await vi.advanceTimersByTimeAsync(0);

        // Chiuso il bonus, la coda del round deve mostrare la rapida e non
        // saltare direttamente al round 5.
        expect(component.showLeaderboardQuick()).toBe(true);
        expect(component.isShowingLeaderboard()).toBe(true);
        expect(rounds.getCurrentRound()).toBe(4);
      } finally {
        vi.useRealTimers();
      }
    });

    it('chiuso un bonus di metà atto, la scaletta riparte dal round successivo', async () => {
      vi.useFakeTimers();
      try {
        const rounds = TestBed.inject(RoundManagerService);
        rounds.restoreRound(3);
        component.currentGameId.set(1);
        component.bonusEntrance.set(null);
        component.bonusActive.set(true);
        component.bonusType.set('SETTE_E_MEZZO');

        (component as unknown as { finishBonus(): void }).finishBonus();
        expect(component.bonusActive()).toBe(false);
        expect(component.bonusShowResult()).toBe(false);
        expect(rounds.getCurrentRound()).toBe(3);

        // Il Sette e Mezzo non ha una classifica da mostrare: il conto alla
        // rovescia parte subito, senza gli otto secondi del Casino.
        await vi.advanceTimersByTimeAsync(30_000);

        expect(rounds.getCurrentRound()).toBe(4);
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe('striscia di ripartenza dopo il bonus', () => {
    /** Porta la TV al riepilogo chiuso, quando parte il conto alla rovescia. */
    function closeBonus(type: 'KARAOKE' | 'SETTE_E_MEZZO' | 'CAVALLO' = 'KARAOKE'): void {
      TestBed.inject(RoundManagerService).restoreRound(3);
      component.currentGameId.set(1);
      component.bonusEntrance.set(null);
      component.bonusActive.set(true);
      component.bonusType.set(type);
      // Il Casino ha una classifica da mostrare; Sette e Mezzo e Cavallo no.
      if (type === 'KARAOKE') component.onBonusResult({ playerName: 'Anna', score: 2 });
      (component as unknown as { finishBonus(): void }).finishBonus();
    }

    function strip(): HTMLElement | null {
      return fixture.nativeElement.querySelector('.auto-advance');
    }

    function countdownValue(): string | null {
      return strip()?.querySelector('.auto-advance-count')?.textContent?.trim() ?? null;
    }

    async function waitForCountdown(): Promise<void> {
      await vi.advanceTimersByTimeAsync(8_000);
      fixture.detectChanges();
    }

    it('compare a 30 quando si chiude il riepilogo e scende ogni secondo', async () => {
      vi.useFakeTimers();
      try {
        closeBonus();
        fixture.detectChanges();

        // Negli otto secondi di riepilogo la TV mostra la card, non la striscia.
        expect(component.bonusShowResult()).toBe(true);
        expect(strip()).toBeNull();

        await waitForCountdown();

        expect(component.bonusShowResult()).toBe(false);
        expect(strip()?.textContent).toContain('ATTESA · PROSSIMO ROUND');
        expect(countdownValue()).toBe('30');

        await vi.advanceTimersByTimeAsync(1_000);
        fixture.detectChanges();
        expect(countdownValue()).toBe('29');
      } finally {
        vi.useRealTimers();
      }
    });

    it('SALTA ATTESA è l’unica uscita immediata e porta al round dopo', async () => {
      vi.useFakeTimers();
      try {
        closeBonus();
        await waitForCountdown();
        expect(strip()).toBeTruthy();
        expect(component.autoAdvanceSeconds()).toBe(30);
        const next = vi.spyOn(component, 'adminNextRound').mockImplementation(() => {});

        (strip()!.querySelector('.auto-advance-stop') as HTMLButtonElement).click();
        fixture.detectChanges();

        expect(component.autoAdvanceSeconds()).toBe(0);
        expect(strip()).toBeNull();
        expect(next).toHaveBeenCalledOnce();
      } finally {
        vi.useRealTimers();
      }
    });

    it('anche ESC salta l’attesa', async () => {
      vi.useFakeTimers();
      try {
        closeBonus();
        await waitForCountdown();
        expect(component.autoAdvanceSeconds()).toBeGreaterThan(0);
        const next = vi.spyOn(component, 'adminNextRound').mockImplementation(() => {});

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        fixture.detectChanges();

        expect(component.autoAdvanceSeconds()).toBe(0);
        expect(next).toHaveBeenCalledOnce();
      } finally {
        vi.useRealTimers();
      }
    });

    it.each(['SETTE_E_MEZZO', 'CAVALLO'] as const)(
      'chiude %s senza classifica vuota e riparte subito',
      async (type) => {
        vi.useFakeTimers();
        try {
          closeBonus(type);
          fixture.detectChanges();

          expect(component.bonusShowResult()).toBe(false);
          expect(component.bonusResult()).toEqual([]);
          expect(fixture.nativeElement.querySelector('.bonus-overlay')).toBeNull();
          expect(fixture.nativeElement.textContent).not.toContain('Nessun punto registrato');

          await vi.advanceTimersByTimeAsync(0);
          fixture.detectChanges();
          expect(strip()).not.toBeNull();
          expect(countdownValue()).toBe('30');
        } finally {
          vi.useRealTimers();
        }
      },
    );

    it.each([
      { caso: 'la classifica', interrompi: () => component.adminShowLeaderboard(), roundDopo: 3 },
      { caso: 'l’avanzamento manuale', interrompi: () => component.adminNextRound(), roundDopo: 4 },
    ])('sparisce con $caso e non fa ripartire da sola la scaletta', async ({ interrompi, roundDopo }) => {
      vi.useFakeTimers();
      try {
        const rounds = TestBed.inject(RoundManagerService);
        closeBonus();
        await waitForCountdown();
        expect(strip()).not.toBeNull();

        interrompi();
        fixture.detectChanges();
        expect(strip()).toBeNull();

        // Passati gli altri trenta secondi, il conto chiuso non avanza più nulla.
        await vi.advanceTimersByTimeAsync(30_000);
        expect(rounds.getCurrentRound()).toBe(roundDopo);
      } finally {
        vi.useRealTimers();
      }
    });

    it('la pausa ferma il conto e la ripresa lo fa ripartire', async () => {
      vi.useFakeTimers();
      try {
        closeBonus();
        await waitForCountdown();
        const before = component.autoAdvanceSeconds();

        component.isPaused.set(true);
        await vi.advanceTimersByTimeAsync(5_000);
        expect(component.autoAdvanceSeconds()).toBe(before);

        component.isPaused.set(false);
        await vi.advanceTimersByTimeAsync(1_000);
        expect(component.autoAdvanceSeconds()).toBe(before - 1);
      } finally {
        vi.useRealTimers();
      }
    });
  });
});

describe('GameComponent — la Caccia dentro il bonus', () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [GameComponent],
      providers: [
        provideNoopAnimations(),
        { provide: WebSocketService, useClass: FakeWebSocketService },
        { provide: ReliabilityService, useClass: FakeReliabilityService as any },
        { provide: GameService, useClass: FakeGameService },
        { provide: AiGeneratorService, useClass: FakeAiGeneratorService },
        { provide: AudioService, useClass: FakeAudioService },
        { provide: ButtonTestService, useClass: FakeButtonTestService },
        { provide: KaraokeService, useClass: FakeKaraokeService },
      ],
    }).compileComponents();
  });

  /** Senza detectChanges non parte il boot della lobby: qui serve solo il flusso. */
  function create(): GameComponent {
    const component = TestBed.createComponent(GameComponent).componentInstance;
    component.currentGameId.set(5);
    return component;
  }

  it('avvia la caccia della serata con la mappa e i cinque minuti', async () => {
    const component = create();
    const api = TestBed.inject(CacciaApiService);
    vi.spyOn(api, 'state').mockReturnValue(throwError(() => new Error('non avviata')) as any);
    TestBed.inject(CacciaRegiaService).choose('palata');
    vi.spyOn(component, 'bonusPlayers').mockReturnValue(['Anna', 'Bruno']);
    const start = vi.spyOn(api, 'start').mockReturnValue(of({ phase: 'LOBBY' }) as any);
    const begin = vi.spyOn(api, 'begin').mockReturnValue(of({ phase: 'INTRO' }) as any);

    await (component as any).startCacciaBonus();

    expect(start).toHaveBeenCalledWith(5, expect.objectContaining({
      mapSlug: 'palata',
      durationSeconds: 300,
      assignPoints: true,
      players: ['Anna', 'Bruno'],
    }));
    expect(begin).toHaveBeenCalledWith(5);
  });

  it('dopo un refresh riattacca la caccia in corso senza riavviarla', async () => {
    const component = create();
    const api = TestBed.inject(CacciaApiService);
    vi.spyOn(api, 'state').mockReturnValue(of({
      gameId: 5, phase: 'PLAY', players: [{ name: 'Anna' }],
    }) as any);
    vi.spyOn(component, 'bonusPlayers').mockReturnValue([]);
    const start = vi.spyOn(api, 'start');
    const finish = vi.spyOn(component as any, 'finishBonus').mockImplementation(() => undefined);

    await (component as any).startCacciaBonus();

    // Lo stato del server basta: non servono i tavoli locali già caricati.
    expect(start).not.toHaveBeenCalled();
    expect(finish).not.toHaveBeenCalled();
    expect((component as any).cacciaRunning).toBe(true);
  });

  it('se il server è già in FINE si riattacca e paga i punti una volta sola', async () => {
    vi.useFakeTimers();
    try {
      const component = create();
      const api = TestBed.inject(CacciaApiService);
      vi.spyOn(api, 'state').mockReturnValue(of({
        gameId: 5,
        phase: 'FINE',
        secondsLeft: 0,
        players: [
          { name: 'Anna', points: 300, treasures: 2 },
          { name: 'Bruno', points: 100, treasures: 1 },
        ],
        found: [{ id: 1, name: 'Anna' }],
        remaining: 0,
      }) as any);
      vi.spyOn(component, 'bonusPlayers').mockReturnValue([]);
      const start = vi.spyOn(api, 'start');
      const begin = vi.spyOn(api, 'begin');

      await (component as any).startCacciaBonus();

      // Niente nuova caccia: la TV si aggancia alla FINE già sul server.
      expect(start).not.toHaveBeenCalled();
      expect(begin).not.toHaveBeenCalled();
      expect((component as any).cacciaRunning).toBe(false);
      expect((component as any).cacciaStopped).toBe(true);

      component.bonusActive.set(true);
      component.bonusType.set('CACCIA');
      const addPoints = vi.spyOn(TestBed.inject(LeaderboardService), 'addPoints');
      component.onCacciaPoints([
        { playerName: 'Anna', score: 300 },
        { playerName: 'Bruno', score: 100 },
      ]);
      component.onCacciaFinished();
      component.onCacciaFinished();

      // La FINE può arrivare più volte: in classifica i punti entrano una volta.
      expect(addPoints).toHaveBeenCalledTimes(2);
      expect(addPoints).toHaveBeenCalledWith('Anna', 300, true);
      expect(addPoints).toHaveBeenCalledWith('Bruno', 100, true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('i punti della mappa entrano in classifica e la FINE chiude il bonus', () => {
    const component = create();
    const finish = vi.spyOn(component as any, 'finishBonus').mockImplementation(() => undefined);

    component.onCacciaPoints([
      { playerName: 'Anna', score: 300 },
      { playerName: 'Bruno', score: 0 },
    ]);
    expect((component as any).bonusScoresMap.get('Anna')).toBe(300);
    expect((component as any).bonusScoresMap.get('Bruno')).toBe(0);

    component.onCacciaFinished();
    expect(finish).toHaveBeenCalledTimes(1);
  });

  it('lo STOP della regia ferma la caccia, e una caccia già finita non si ferma due volte', async () => {
    const component = create();
    const api = TestBed.inject(CacciaApiService);
    vi.spyOn(api, 'state').mockReturnValue(of({ gameId: 5, phase: 'PLAY', players: [{ name: 'Anna' }] }) as any);
    vi.spyOn(component, 'bonusPlayers').mockReturnValue(['Anna']);
    TestBed.inject(CacciaRegiaService).choose('palata');
    await (component as any).startCacciaBonus();
    const stop = vi.spyOn(api, 'stop').mockReturnValue(of({ phase: 'FINE' }) as any);

    (component as any).stopCacciaBonus();
    (component as any).stopCacciaBonus();
    expect(stop).toHaveBeenCalledTimes(1);

    (component as any).cacciaStopped = true;
    vi.spyOn(component as any, 'finishBonus').mockImplementation(() => undefined);
    component.onCacciaFinished();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('usa la mappa scelta in regia, non uno slug fisso', async () => {
    const component = create();
    const api = TestBed.inject(CacciaApiService);
    TestBed.inject(CacciaRegiaService).choose('mercato');
    vi.spyOn(api, 'state').mockReturnValue(throwError(() => new Error('non avviata')) as any);
    vi.spyOn(component, 'bonusPlayers').mockReturnValue(['Anna', 'Bruno']);
    const start = vi.spyOn(api, 'start').mockReturnValue(of({ phase: 'LOBBY' }) as any);
    vi.spyOn(api, 'begin').mockReturnValue(of({ phase: 'INTRO' }) as any);

    await (component as any).startCacciaBonus();

    expect(start).toHaveBeenCalledWith(5, expect.objectContaining({
      mapSlug: 'mercato',
      players: ['Anna', 'Bruno'],
    }));
  });

  it('non mette in scena una caccia con zero tavoli', async () => {
    localStorage.clear();
    const component = create();
    const api = TestBed.inject(CacciaApiService);
    vi.spyOn(api, 'state').mockReturnValue(throwError(() => new Error('non avviata')) as any);
    vi.spyOn(component, 'bonusPlayers').mockReturnValue([]);
    const start = vi.spyOn(api, 'start');
    const finish = vi.spyOn(component as any, 'finishBonus').mockImplementation(() => undefined);

    await (component as any).startCacciaBonus();

    expect(start).not.toHaveBeenCalled();
    // La serata riparte: il bonus si chiude come il Karaoke senza testi.
    expect(finish).toHaveBeenCalledTimes(1);
    expect(component.lastBonusAction()).toContain('nessun tavolo');
  });

  it('nel flusso salta la caccia senza tavoli senza perdere il round', () => {
    const component = create();
    const rounds = TestBed.inject(RoundManagerService);
    vi.spyOn(rounds, 'bonusAfterRound').mockReturnValue('CACCIA');
    vi.spyOn(rounds, 'bonusActIndex').mockReturnValue(0);
    vi.spyOn(component, 'bonusPlayers').mockReturnValue([]);
    const finish = vi.spyOn(component as any, 'finishBonus').mockImplementation(() => undefined);

    expect((component as any).startScheduledBonus()).toBe(false);

    expect(finish).not.toHaveBeenCalled();
    expect((component as any).isBonusClosed(5, 0, 'CACCIA')).toBe(true);
    expect(component.lastBonusAction()).toContain('nessun tavolo');
  });

  it('una raffica di ticchettio finisce nel registro (N-07b)', () => {
    const component = create();
    const audio = TestBed.inject(AudioService);
    const diagnostic = TestBed.inject(DiagnosticLog);
    diagnostic.clear();
    const now = Date.now();
    vi.spyOn(audio, 'channelSnapshot').mockReturnValue([]);
    vi.spyOn(audio, 'recentTicks').mockReturnValue(
      [600, 500, 400, 300, 200, 100].map((ago) => now - ago),
    );
    vi.spyOn(component as any, 'showQuestion').mockReturnValue(false);

    (component as any).sampleAudioDiagnostics();

    expect(diagnostic.entries().some((row) => row.code === 'N-07b')).toBe(true);
  });

  it('RIAVVIA BONUS della Caccia azzera la caccia sul server prima di ripartire', async () => {
    const component = create();
    const rounds = TestBed.inject(RoundManagerService);
    rounds.restoreRound(8);
    const api = TestBed.inject(CacciaApiService);
    const calls: string[] = [];
    vi.spyOn(api, 'reset').mockImplementation(() => {
      calls.push('reset');
      return of({ reset: true, gameId: 5 }) as any;
    });
    vi.spyOn(component, 'startBonus').mockImplementation(async () => {
      calls.push('start');
    });

    await (component as any).restartBonus('CACCIA');

    // Senza reset la vecchia FINE verrebbe ripresa e i punti pagati di nuovo.
    expect(calls).toEqual(['reset', 'start']);
  });

  it('la lobby non copre il bonus in scena', () => {
    const local = TestBed.createComponent(GameComponent);
    const instance = local.componentInstance;
    instance.phase.set('IDLE');
    instance.bonusActive.set(false);
    local.detectChanges();
    expect(local.nativeElement.querySelector('.central-action.lobby')).not.toBeNull();

    // Banco di prova: la lobby copriva il Karaoke e i pulsanti della regia.
    instance.bonusActive.set(true);
    local.detectChanges();
    expect(local.nativeElement.querySelector('.central-action.lobby')).toBeNull();
  });
});

describe('GameComponent — stato audio TV per la regia (PP-03)', () => {
  let component: GameComponent;
  let fixture: ComponentFixture<GameComponent>;
  let ws: FakeWebSocketService;
  let audio: FakeAudioService;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [GameComponent],
      providers: [
        provideNoopAnimations(),
        { provide: WebSocketService, useClass: FakeWebSocketService },
        { provide: ReliabilityService, useClass: FakeReliabilityService as any },
        { provide: GameService, useClass: FakeGameService },
        { provide: AiGeneratorService, useClass: FakeAiGeneratorService },
        { provide: AudioService, useClass: FakeAudioService },
        { provide: ButtonTestService, useClass: FakeButtonTestService },
        { provide: KaraokeService, useClass: FakeKaraokeService },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(GameComponent);
    component = fixture.componentInstance;
    ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;
    audio = TestBed.inject(AudioService) as unknown as FakeAudioService;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => fixture.destroy());

  it('activateAudio sblocca l’audio condiviso e annuncia lo stato alla regia', async () => {
    component.currentGameId.set(7);
    ws.connected.set(true);
    ws.broadcasted.length = 0;

    component.activateAudio();
    await fixture.whenStable();

    expect(audio.unlockCalls).toBeGreaterThan(0);
    expect(audio.played).toContain('ambient');
    expect(component.audioArmed()).toBe(true);
    const state = ws.broadcasted
      .map((entry) => entry.body)
      .filter((body) => body?.action === WsAction.AUDIO_STATE)
      .at(-1);
    expect(state).toEqual(expect.objectContaining({
      action: WsAction.AUDIO_STATE,
      unlocked: true,
      blocked: false,
    }));
  });

  it('se l’audio resta bloccato manda AUDIO_STATE e lo ripete su ADMIN_REQUEST_STATE', async () => {
    component.currentGameId.set(7);
    ws.connected.set(true);
    ws.broadcasted.length = 0;

    audio.unlocked.set(false);
    audio.audioBlocked.set(true);
    audio.audioBlockReason.set('NotAllowedError');
    fixture.detectChanges();
    await fixture.whenStable();

    const sent = ws.broadcasted
      .map((entry) => entry.body)
      .filter((body) => body?.action === WsAction.AUDIO_STATE)
      .at(-1);
    expect(sent).toEqual(expect.objectContaining({
      action: WsAction.AUDIO_STATE,
      unlocked: false,
      blocked: true,
      reason: 'NotAllowedError',
    }));

    ws.broadcasted.length = 0;
    ws.status$.next({ action: WsAction.ADMIN_REQUEST_STATE });
    await fixture.whenStable();
    expect(ws.broadcasted.some((entry) =>
      entry.body?.action === WsAction.AUDIO_STATE && entry.body?.blocked === true,
    )).toBe(true);
  });
});
