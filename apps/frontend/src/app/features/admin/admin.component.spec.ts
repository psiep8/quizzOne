import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { Admin } from './admin.component';
import { WebSocketService } from '../../core/websocket/web-socket.service';
import { FakeWebSocketService } from '../../shared/testing/test-doubles';
import { FakeReliabilityService } from '../../shared/testing/test-doubles';
import { ReliabilityService } from '../../core/services/reliability.service';
import { GameService } from '../../core/services/game.service';
import { MediaAdminService } from '../../core/services/media-admin.service';
import { ButtonTestService } from '../../core/services/button-test.service';
import { FakeButtonTestService } from '../../shared/testing/fake-button-test.service';
import { of } from 'rxjs';

/** Doppio minimo: al pannello bastano le categorie, il resto non viene usato. */
const gameServiceDouble = {
  adminCategories: () => of([]),
  createCategory: () => of({}),
  updateCategory: () => of({}),
  setCategoryTimeline: () => of({}),
  deactivateCategory: () => of({}),
  activateCategory: () => of({}),
  resetGame: () => of({}),
};

/** Tab MEDIA: stato vuoto e lavori spenti, senza chiamate reali. */
const mediaAdminDouble = {
  check: () => of({
    status: 'IDLE', checkedAt: 0, deep: false, total: 0, present: 0, missingCount: 0,
    light: 'giallo', ready: false, categories: [], verdictIssues: [], missing: [],
    orphans: [], commands: [], metrics: {},
  }),
  jobs: () => of({
    available: false, profileAllowed: false, toolsAvailable: false, activeJob: null,
    state: 'IDLE', exitCode: null, jobs: [], log: [],
  }),
  startJob: () => of({}),
  cancelJob: () => of({}),
};

describe('Admin', () => {
  let component: Admin;
  let fixture: ComponentFixture<Admin>;
  let ws: FakeWebSocketService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Admin],
      providers: [{ provide: WebSocketService, useClass: FakeWebSocketService },
        { provide: ReliabilityService, useClass: FakeReliabilityService as any },
        { provide: ButtonTestService, useClass: FakeButtonTestService },
        { provide: GameService, useValue: gameServiceDouble },
        { provide: MediaAdminService, useValue: mediaAdminDouble }],
    }).compileComponents();

    fixture = TestBed.createComponent(Admin);
    component = fixture.componentInstance;
    ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('mostra nella lobby della regia la riga di riepilogo PRIMA DELLA SERATA', async () => {
    const original = mediaAdminDouble.check;
    mediaAdminDouble.check = () => of({
      status: 'DONE', checkedAt: 1, deep: false, total: 1, present: 1, missingCount: 0,
      light: 'verde', ready: true, categories: [], verdictIssues: [], missing: [],
      orphans: [], commands: [], metrics: {},
      summary: 'Media: PRONTO · 386/386 brani · 249/249 volti · 80/80 audio · 0 anomalie di categoria',
    });
    try {
      fixture.destroy();
      fixture = TestBed.createComponent(Admin);
      component = fixture.componentInstance;
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      const line = fixture.nativeElement.querySelector('[data-testid="media-lobby-summary"]') as HTMLElement;
      expect(line).not.toBeNull();
      expect(line.textContent).toContain('Media: PRONTO · 386/386 brani · 249/249 volti · 80/80 audio · 0 anomalie di categoria');
    } finally {
      mediaAdminDouble.check = original;
    }
  });

  it('should show the round 1-based like the TV', () => {
    expect(component.roundLabel({ roundIndex: 0, roundType: 'QUIZ' })).toBe(1);
    expect(component.roundLabel({ roundIndex: 5, roundType: 'TIMELINE' })).toBe(6);
    expect(component.roundLabel({ roundIndex: 0, roundType: null })).toBe('—');
  });

  it('should label a legacy player session as remote', () => {
    expect(component.displayRole({ role: 'TV', playerName: 'Anna' })).toBe('REMOTE');
    expect(component.displayRole({ role: 'TV', playerName: null })).toBe('TV');
    expect(component.displayRole({ role: 'REMOTE', playerName: 'Bruno' })).toBe('REMOTE');
  });

  it('Q-TRASV-01: QUIZ_ANSWER è un\'azione nota e non sporca la console', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      ws.status$.next({
        action: 'QUIZ_ANSWER', playerName: 'Anna', manche: 0,
        isCorrect: true, points: 300, optionIndex: 1,
      });
      await fixture.whenStable();
      const avvisi = warn.mock.calls.map((call) => call.join(' ')).join(' | ');
      expect(avvisi).not.toContain('Azione sconosciuta');
    } finally {
      warn.mockRestore();
    }
  });

  it('should expose the proverb when voting starts on a buzz game', async () => {
    ws.status$.next({
      action: 'START_VOTING',
      type: 'WHEEL_OF_FORTUNE',
      rawPayload: JSON.stringify({ proverb: 'Chi va piano va sano e va lontano' }),
    });
    await fixture.whenStable();

    expect(component.gameState()).toBe('ACTIVE');
    expect(component.correctAnswer()).toBe('Chi va piano va sano e va lontano');
    expect(component.showAdminControls()).toBe(true);
  });

  it('should expose the solution before anyone buzzes on a buzz game', async () => {
    ws.status$.next({
      action: 'START_VOTING',
      type: 'IMAGE_BLUR',
      payload: JSON.stringify({ correctAnswer: 'Sophia Loren' }),
    });
    await fixture.whenStable();

    expect(component.solution()).toBe('Sophia Loren');
    expect(component.correctAnswer()).toBe('Sophia Loren');
    expect(component.showAdminControls()).toBe(true);
  });

  it('N-03: una nuova manche di Indovina chi tiene aperti i controlli della regia', async () => {
    ws.status$.next({
      action: 'PLAYER_PRENOTATO', name: 'Anna',
      correctPoints: 300, wrongPoints: -300, solution: 'Pablo Picasso',
    });
    await fixture.whenStable();
    // La regia conferma il buzz della prima manche, come in serata.
    component.confirmCorrect();

    ws.status$.next({
      action: 'START_VOTING', type: 'IMAGE_BLUR', round: 7, manche: 2,
      payload: JSON.stringify({ manche: 2, correctAnswer: null }),
      solution: 'Frida Kahlo',
    });
    await fixture.whenStable();

    // Dalla seconda manche il buzz deve restare confermabile: senza ACTIVE e
    // i controlli il presentatore non poteva più giudicare.
    expect(component.gameState()).toBe('ACTIVE');
    expect(component.showAdminControls()).toBe(true);
    expect(component.buzzedPlayer()).toBeNull();
    expect(component.solution()).toBe('Frida Kahlo');
  });

  it('N-03: una nuova manche scarta il buzz rimasto senza conferma', async () => {
    ws.status$.next({
      action: 'PLAYER_PRENOTATO', name: 'Anna',
      correctPoints: 300, wrongPoints: -300, solution: 'Pablo Picasso',
    });
    await fixture.whenStable();
    expect(component.buzzedPlayer()).toBe('Anna');
    expect(component.correctPoints()).toBe(300);

    // La manche successiva parte senza che la regia abbia confermato: il buzz
    // vecchio non deve restare selezionato né pagabile.
    ws.status$.next({
      action: 'START_VOTING', type: 'IMAGE_BLUR', round: 7, manche: 2,
      payload: JSON.stringify({ manche: 2, correctAnswer: null }),
      solution: 'Frida Kahlo',
    });
    await fixture.whenStable();

    expect(component.buzzedPlayer()).toBeNull();
    expect(component.correctPoints()).toBeNull();
    expect(component.wrongPoints()).toBeNull();
  });

  it('N-03: anche SHOW_QUESTION di una manche buzz tiene la regia attiva', async () => {
    ws.status$.next({
      action: 'SHOW_QUESTION', type: 'IMAGE_BLUR', round: 7, manche: 3,
      payload: JSON.stringify({ manche: 3, correctAnswer: null }),
      solution: 'Vincent van Gogh',
    });
    await fixture.whenStable();

    expect(component.gameState()).toBe('ACTIVE');
    expect(component.showAdminControls()).toBe(true);
    expect(component.solution()).toBe('Vincent van Gogh');
  });

  it('should not show the confirm controls for a voting game', async () => {
    ws.status$.next({
      action: 'START_VOTING',
      type: 'QUIZ',
      payload: JSON.stringify({ correctAnswer: 'Roma' }),
    });
    await fixture.whenStable();

    expect(component.correctAnswer()).toBe('Roma');
    expect(component.showAdminControls()).toBe(false);
  });

  it('should track the player who buzzed', async () => {
    ws.status$.next({ action: 'PLAYER_PRENOTATO', name: 'Anna' });
    await fixture.whenStable();

    expect(component.buzzedPlayer()).toBe('Anna');
  });

  it('should broadcast the confirmation for the buzzed player', async () => {
    ws.status$.next({ action: 'PLAYER_PRENOTATO', name: 'Anna' });
    await fixture.whenStable();

    component.confirmCorrect();

    expect(ws.broadcasted.at(-1)?.body).toEqual({
      action: 'ADMIN_CONFIRM_CORRECT',
      playerName: 'Anna',
    });
    expect(component.buzzedPlayer()).toBeNull();
  });

  it('Q-01: RIAVVIA BONUS manda il tipo salvato senza toccare la partita', () => {
    component.diagnostics.set({ bonusAct: { act: 3, type: 'CAVALLO', status: 'STARTED' } });

    component.restartBonus();

    expect(ws.broadcasted.at(-1)?.body).toEqual({
      action: 'ADMIN_RESTART_BONUS',
      type: 'CAVALLO',
    });
  });

  it('RIGIOCA ROUND chiede conferma e manda il comando alla TV', () => {
    ws.broadcasted.length = 0;
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      component.replayRound();
      expect(confirm).toHaveBeenCalledWith('Rigiocare il round corrente? I punti di questo round vengono azzerati.');
    } finally {
      confirm.mockRestore();
    }
    expect(ws.broadcasted.at(-1)?.body).toEqual({ action: 'ADMIN_REPLAY_ROUND' });
  });

  it('ROUND INDIETRO chiede conferma e manda il comando alla TV', () => {
    ws.broadcasted.length = 0;
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      component.previousRound();
      expect(confirm).toHaveBeenCalledWith('Tornare al round precedente? I punti del round precedente e di quello corrente vengono azzerati.');
    } finally {
      confirm.mockRestore();
    }
    expect(ws.broadcasted.at(-1)?.body).toEqual({ action: 'ADMIN_PREVIOUS_ROUND' });
  });

  it('se la conferma viene annullata, RIGIOCA ROUND non manda comandi', () => {
    ws.broadcasted.length = 0;
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    try {
      component.replayRound();
    } finally {
      confirm.mockRestore();
    }
    expect(ws.broadcasted).toHaveLength(0);
  });

  it('N-01: il codice a sei cifre si invia da solo, senza premere ABBINA', async () => {
    const reliability = TestBed.inject(ReliabilityService) as unknown as FakeReliabilityService;
    const target = { value: '123' } as HTMLInputElement;
    component.setPairingCode({ target } as unknown as Event);
    expect(reliability.paired).toHaveLength(0);

    target.value = '123456';
    component.setPairingCode({ target } as unknown as Event);
    await new Promise((resolve) => setTimeout(resolve, 60));

    expect(reliability.paired).toEqual([{ gameId: 1, code: '123456' }]);
  });

  it('TEST LOCALE: 13 giochi e 5 bonus partono con test=true', () => {
    expect(component.localTest).toBe(true);
    expect(component.testGames).toHaveLength(13);
    expect(component.testBonuses).toHaveLength(5);

    component.startTestGame('BIGLIE');
    expect(ws.broadcasted.at(-1)?.body).toEqual({
      action: 'ADMIN_START_ROUND',
      type: 'BIGLIE',
      test: true,
    });

    component.startBonus('KARAOKE', true);
    expect(ws.broadcasted.at(-1)?.body).toEqual({
      action: 'ADMIN_START_BONUS',
      type: 'KARAOKE',
      test: true,
    });
  });

  it('prima del primo round mostra la modalità della scaletta e poi quella successiva', () => {
    component.diagnostics.set({ roundIndex: 0, roundType: null, status: 'CREATED' });
    expect(component.hasPlayedRound()).toBe(false);
    expect(component.currentQuestionType()).toBe('MUSIC');
    expect(component.primaryAction().label).toBe('AVVIA ROUND 1 · MUSIC');

    component.diagnostics.set({ roundIndex: 0, roundType: 'MUSIC', status: 'RUNNING' });
    expect(component.primaryAction().label).toBe('AVVIA ROUND 2 · QUIZ');
  });

  it('tiene i remoti in testa e cambia scheda', () => {
    component.diagnostics.set({
      presence: [
        { role: 'REMOTE', playerName: 'Anna', connected: true, deviceId: 'a', reconnections: 0 },
        { role: 'ADMIN', playerName: '', connected: true, deviceId: 'b', reconnections: 0 },
        { role: 'TV', playerName: null, connected: true, deviceId: 'c', reconnections: 0 },
      ],
    });

    expect(component.adminTab()).toBe('remoti');
    expect(component.remoteCount()).toBe(1);
    expect(component.adminTabs.map((tab) => tab.id)).toEqual([
      'remoti', 'giudizio', 'serata', 'caccia', 'foto', 'media', 'statistiche', 'categorie', 'demo', 'karaokesync', 'test', 'licenze',
    ]);
    expect(component.adminTabs.at(-1)?.label).toBe('LICENZE');
    component.selectAdminTab('giudizio');
    expect(component.adminTab()).toBe('giudizio');
    component.selectAdminTab('serata');
    expect(component.adminTab()).toBe('serata');
  });

  it('N-02: il pulsante unico dice cosa farà, fase per fase', async () => {
    component.diagnostics.set({ roundIndex: 3, roundType: 'QUIZ' });
    ws.status$.next({ action: 'START_VOTING', type: 'QUIZ' });
    await fixture.whenStable();
    expect(component.primaryAction().label).toBe('PROSSIMA MANCHE · QUIZ');

    ws.status$.next({ action: 'ROUND_ENDED' });
    await fixture.whenStable();
    expect(component.primaryAction().label).toBe('CHIUDI RIEPILOGO · ROUND 4');

    ws.status$.next({ action: 'GAME_PAUSED' });
    await fixture.whenStable();
    expect(component.primaryAction().label).toBe('RIPRENDI');
  });

  it('la regia manda lo stato desiderato, non un toggle cieco', () => {
    component.paused.set(false);
    ws.broadcasted.length = 0;
    component.toggleGamePause();
    expect(ws.broadcasted.at(-1)?.body).toMatchObject({
      action: 'ADMIN_TOGGLE_PAUSE',
      paused: true,
    });

    component.paused.set(true);
    ws.broadcasted.length = 0;
    component.toggleGamePause();
    expect(ws.broadcasted.at(-1)?.body).toMatchObject({
      action: 'ADMIN_TOGGLE_PAUSE',
      paused: false,
    });
  });

  it('RIPRENDI SALA scioglie la pausa anche senza un round attivo', () => {
    component.paused.set(true);
    ws.broadcasted.length = 0;
    component.resumeGame();
    expect(ws.broadcasted.at(-1)?.body).toMatchObject({
      action: 'ADMIN_TOGGLE_PAUSE',
      paused: false,
    });
  });

  it('i comandi rapidi mandano le azioni di flusso giuste', () => {
    component.pairingNeeded.set(false);
    ws.broadcasted.length = 0;

    component.advanceRound();
    expect(ws.broadcasted.at(-1)?.body).toEqual({ action: 'ADMIN_NEXT_ROUND' });

    component.nextRound();
    expect(ws.broadcasted.at(-1)?.body).toEqual({ action: 'ADMIN_START_ROUND' });

    component.closeLeaderboard();
    expect(ws.broadcasted.at(-1)?.body).toEqual({ action: 'ADMIN_CLOSE_LEADERBOARD' });
  });

  it('RICARICA chiede conferma e chiama il reset del server dalla regia', () => {
    component.pairingNeeded.set(false);
    const games = TestBed.inject(GameService);
    const reset = vi.spyOn(games, 'resetGame');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    ws.broadcasted.length = 0;

    component.resetGame();
    expect(confirm).toHaveBeenCalledOnce();
    expect(reset).not.toHaveBeenCalled();
    expect(ws.broadcasted).toHaveLength(0);

    confirm.mockReturnValue(true);
    component.gameIdInput.set(7);
    component.resetGame();
    expect(reset).toHaveBeenCalledWith(7);
    expect(component.paused()).toBe(false);
    expect(ws.broadcasted).toHaveLength(0);
    confirm.mockRestore();
    reset.mockRestore();
  });

  it('GAME_RESET azzera la pausa e torna allo stato iniziale', () => {
    component.paused.set(true);
    component.gameState.set('ROUND_ENDED');
    component.correctAnswer.set('42');

    ws.status$.next({ action: 'GAME_RESET' });

    expect(component.paused()).toBe(false);
    expect(component.gameState()).toBe('WAITING');
    expect(component.correctAnswer()).toBeNull();
  });

  it('la pausa del server riporta RIPRENDI dopo un refresh della regia', async () => {
    const reliability = TestBed.inject(ReliabilityService) as unknown as FakeReliabilityService;
    reliability.diagnosticsResult = { paused: true, roundIndex: 0, roundType: 'MUSIC' };
    await component.refreshDiagnostics();
    expect(component.paused()).toBe(true);
    expect(component.primaryAction().label).toBe('RIPRENDI');
  });

  it('L-01: la checklist licenze parte da «da fare» e ruota di stato', () => {
    component.licenseStates.set({});
    expect(component.licenseSummary()).toEqual({ ok: 0, warn: 0, todo: 6 });

    component.cycleLicense('siae');
    expect(component.licenseState('siae')).toBe('ok');
    component.cycleLicense('siae');
    expect(component.licenseState('siae')).toBe('warn');
    component.cycleLicense('siae');
    expect(component.licenseState('siae')).toBe('todo');

    expect(component.licenseSummary()).toEqual({ ok: 0, warn: 0, todo: 6 });
  });

  it('should clear the question state when the round ends', async () => {
    ws.status$.next({ action: 'PLAYER_PRENOTATO', name: 'Anna' });
    ws.status$.next({ action: 'ROUND_ENDED' });
    await fixture.whenStable();

    expect(component.gameState()).toBe('ROUND_ENDED');
    expect(component.buzzedPlayer()).toBeNull();
    expect(component.correctAnswer()).toBeNull();
  });

  it('PP-08: mostra Audio TV ATTIVO / BLOCCATO in base allo stato reale dell’AudioContext', async () => {
    const banner = () => fixture.nativeElement.querySelector('.tv-audio-banner') as HTMLElement | null;

    // Contesto sospeso: la TV non sta riproducendo, anche se il browser non ha
    // lanciato un errore di play().
    ws.status$.next({ action: 'AUDIO_STATE', unlocked: true, blocked: false, reason: null, state: 'suspended' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(component.tvAudioBlocked()).toBe(true);
    expect(banner()?.getAttribute('role')).toBe('alert');
    expect(banner()?.textContent?.trim()).toBe('Audio TV: BLOCCATO (tocca la TV)');

    // Contesto interrotto (es. chiamata di sistema): ancora bloccato.
    ws.status$.next({ action: 'AUDIO_STATE', unlocked: true, blocked: false, reason: null, state: 'interrupted' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(component.tvAudioBlocked()).toBe(true);
    expect(banner()?.textContent?.trim()).toBe('Audio TV: BLOCCATO (tocca la TV)');

    // Contesto in esecuzione: audio TV attivo.
    ws.status$.next({ action: 'AUDIO_STATE', unlocked: true, blocked: false, reason: null, state: 'running' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(component.tvAudioBlocked()).toBe(false);
    expect(banner()?.getAttribute('role')).toBe('status');
    expect(banner()?.textContent?.trim()).toBe('Audio TV: ATTIVO');
    expect(banner()?.classList.contains('active')).toBe(true);

    // Contesto attivo ma play() rifiutato: l'audio resta bloccato.
    ws.status$.next({ action: 'AUDIO_STATE', unlocked: true, blocked: true, reason: 'NotAllowedError', state: 'running' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(component.tvAudioBlocked()).toBe(true);
    expect(banner()?.textContent?.trim()).toBe('Audio TV: BLOCCATO (tocca la TV)');

    // Messaggio vecchio senza `state`: valgono unlocked/blocked.
    ws.status$.next({ action: 'AUDIO_STATE', unlocked: false, blocked: true, reason: 'NotAllowedError' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(component.tvAudioBlocked()).toBe(true);
    expect(banner()?.textContent?.trim()).toBe('Audio TV: BLOCCATO (tocca la TV)');
    expect(banner()?.getAttribute('role')).toBe('alert');
  });

  it('NF-07: mostra il poolWarning del round e lo toglie alla chiusura', async () => {
    const warning = 'Pool insufficiente per «Storia»: completato con la categoria affine «Geografia e Viaggi».';
    ws.status$.next({
      action: 'SHOW_QUESTION',
      type: 'QUIZ',
      payload: JSON.stringify({ correctAnswer: 'Roma', poolWarning: warning }),
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.poolWarning()).toBe(warning);
    const banner = fixture.nativeElement.querySelector('.pool-warning-banner') as HTMLElement;
    expect(banner).toBeTruthy();
    expect(banner.getAttribute('role')).toBe('alert');
    expect(banner.textContent).toContain(warning);

    ws.status$.next({ action: 'ROUND_ENDED' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.poolWarning()).toBeNull();
    expect(fixture.nativeElement.querySelector('.pool-warning-banner')).toBeNull();
  });
});
