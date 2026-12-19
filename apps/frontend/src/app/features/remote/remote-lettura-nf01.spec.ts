import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SwUpdate } from '@angular/service-worker';
import { vi } from 'vitest';

import { RemoteComponent } from './remote.component';
import { GameService } from '../../core/services/game.service';
import { WebSocketService } from '../../core/websocket/web-socket.service';
import { AudioService } from '../../core/services/audio.service';
import { FakeAudioService, FakeGameService, FakeSwUpdate, FakeWebSocketService, FakeReliabilityService } from '../../shared/testing/test-doubles';
import { ReliabilityService } from '../../core/services/reliability.service';
import { ButtonTestService } from '../../core/services/button-test.service';
import { FakeButtonTestService } from '../../shared/testing/fake-button-test.service';

/**
 * NF-01: il telefono legge la manche con i tasti spenti, conta «LEGGI… Ns»
 * fino allo sblocco del server e si sblocca da solo alla stessa scadenza.
 */
describe('RemoteComponent — NF-01 lettura della manche Quiz', () => {
  let component: RemoteComponent;
  let fixture: ComponentFixture<RemoteComponent>;
  let ws: FakeWebSocketService;
  let reliability: FakeReliabilityService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [RemoteComponent],
      providers: [
        { provide: WebSocketService, useClass: FakeWebSocketService },
        { provide: ReliabilityService, useClass: FakeReliabilityService as any },
        { provide: GameService, useClass: FakeGameService },
        { provide: AudioService, useClass: FakeAudioService },
        { provide: SwUpdate, useClass: FakeSwUpdate },
        { provide: ButtonTestService, useClass: FakeButtonTestService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RemoteComponent);
    component = fixture.componentInstance;
    ws = TestBed.inject(WebSocketService) as unknown as FakeWebSocketService;
    reliability = TestBed.inject(ReliabilityService) as unknown as FakeReliabilityService;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('mostra «LEGGI… Ns» e si sblocca allo scadere del tempo del server', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(500_000);
      component.tempNickname = 'Anna';
      await component.setNickname();
      const game = TestBed.inject(GameService) as unknown as FakeGameService;
      const send = vi.spyOn(game, 'submitQuizAnswer');

      ws.status$.next({
        action: 'QUIZ_STATE',
        roundStartId: 'quiz-r1',
        state: {
          manche: 1,
          isReading: true,
          unlockAt: 503_000,
          deadlineAt: 518_000,
          readingLeftMs: 3000,
        },
      });
      fixture.detectChanges();

      expect(component.quizReading()).toBe(true);
      expect(component.quizReadingLeft()).toBe(3);
      expect(component.inputBlockReason()).toBe('reading');
      expect(component.inputReady()).toBe(false);
      expect(String(fixture.nativeElement.textContent)).toContain('LEGGI… 3s');
      expect(String(fixture.nativeElement.textContent)).toContain('La manche sta per aprirsi');
      component.sendVote(0);
      expect(send).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(2900);
      fixture.detectChanges();
      expect(component.quizReading()).toBe(true);
      expect(component.quizReadingLeft()).toBe(1);

      await vi.advanceTimersByTimeAsync(200);
      fixture.detectChanges();
      expect(component.quizReading()).toBe(false);
      expect(component.inputReady()).toBe(true);
      const aperti = Array.from(fixture.nativeElement.querySelectorAll('.quiz-grid button')) as HTMLButtonElement[];
      expect(aperti.every((button) => !button.disabled)).toBe(true);
      expect(component.quizBarPercent()).toBeGreaterThan(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('ricarica durante la lettura: riprende dallo sblocco della TV senza mandare voti', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(600_000);
      component.tempNickname = 'Anna';
      await component.setNickname();
      const game = TestBed.inject(GameService) as unknown as FakeGameService;
      const send = vi.spyOn(game, 'submitQuizAnswer');

      reliability.syncState$.next({
        hasState: true,
        status: 'RUNNING',
        roundType: 'QUIZ',
        roundKey: 'quiz-r2',
        roundDeadlineAt: 620_000,
        announced: true,
        currentRound: { type: 'QUIZ', roundKey: 'quiz-r2' },
        tvCheckpoint: {
          mode: 'QUIZ',
          revision: 2,
          state: {
            mancheIndex: 1,
            secondsLeft: 15,
            stage: 'reading',
            unlockAt: 603_000,
            deadlineAt: 618_000,
            readingLeftMs: 3000,
          },
        },
      });
      fixture.detectChanges();

      expect(component.quizReading()).toBe(true);
      expect(component.quizManche()).toBe(2);
      expect(component.quizReadingLeft()).toBe(3);
      expect(component.inputBlockReason()).toBe('reading');
      expect(send).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(3100);
      fixture.detectChanges();
      expect(component.quizReading()).toBe(false);
      expect(component.inputReady()).toBe(true);
      expect(send).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('la pausa durante la lettura ferma il conto e non sblocca i tasti', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(700_000);
      component.tempNickname = 'Anna';
      await component.setNickname();

      ws.status$.next({
        action: 'QUIZ_STATE',
        roundStartId: 'quiz-r1',
        state: {
          manche: 1,
          isReading: true,
          unlockAt: 703_000,
          deadlineAt: 718_000,
        },
      });
      await vi.advanceTimersByTimeAsync(1000);
      ws.status$.next({ action: 'GAME_PAUSED' });
      await vi.advanceTimersByTimeAsync(10_000);
      fixture.detectChanges();
      expect(component.quizReading()).toBe(true);
      expect(component.quizReadingLeft()).toBe(2);

      ws.status$.next({ action: 'GAME_RESUMED' });
      fixture.detectChanges();
      expect(component.quizReading()).toBe(true);
      await vi.advanceTimersByTimeAsync(1900);
      expect(component.quizReading()).toBe(true);
      await vi.advanceTimersByTimeAsync(200);
      expect(component.quizReading()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
