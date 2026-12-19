import { vi } from 'vitest';
import { REVEAL_DELAY_MS } from '../../../shared/models/scoring-rules';
import { GAME_TIMINGS, quizReadingMs } from '../../../shared/models/game-timings';
import { QuizMode } from './quiz.mode';

/**
 * NF-01: in tutte e quattro le manche, prima compresa, TV e telefoni leggono
 * domanda e risposte con il timer fermo. Il server apre la manche ma rifiuta i
 * voti fino allo sblocco; TV e telefoni usano la stessa scadenza del server.
 */

const quattro = {
  category: 'Storia',
  questions: [
    { question: 'Q1', options: ['A', 'B'], correctAnswer: 'A', difficulty: 'facile' },
    { question: 'Q2', options: ['A', 'B'], correctAnswer: 'A', difficulty: 'facile' },
    { question: 'Q3', options: ['A', 'B'], correctAnswer: 'A', difficulty: 'facile' },
    { question: 'Q4', options: ['A', 'B'], correctAnswer: 'A', difficulty: 'medio' },
  ],
};

function announceMock() {
  return vi.fn().mockImplementation((manche: number, secondsLeft?: number, readingMs?: number) => {
    const now = Date.now();
    if (readingMs != null) {
      return Promise.resolve({
        mancheIndex: manche,
        readingMs,
        unlockAt: now + readingMs,
        deadlineAt: now + readingMs + GAME_TIMINGS.QUIZ.mancheSeconds * 1000,
      });
    }
    if (secondsLeft != null) {
      return Promise.resolve({
        mancheIndex: manche,
        startedAt: now - (GAME_TIMINGS.QUIZ.mancheSeconds - secondsLeft) * 1000,
        unlockAt: now - (GAME_TIMINGS.QUIZ.mancheSeconds - secondsLeft) * 1000,
        deadlineAt: now + secondsLeft * 1000,
      });
    }
    return Promise.resolve({
      mancheIndex: manche,
      startedAt: now,
      unlockAt: now,
      deadlineAt: now + GAME_TIMINGS.QUIZ.mancheSeconds * 1000,
    });
  });
}

function setup(payload: any = quattro) {
  const startQuizManche = announceMock();
  const saved: any[] = [];
  const mode = new QuizMode();
  mode.setConfig({
    type: 'QUIZ',
    payload,
    gameId: 1,
    startQuizManche,
    serverNow: () => Date.now(),
    onTvCheckpoint: (checkpoint) => saved.push(checkpoint),
  });
  mode.initialize(payload);
  return { mode, startQuizManche, saved };
}

describe('NF-01 — QuizMode: lettura prima del timer in ogni manche', () => {
  it('prima manche: mostra domanda e risposte con il timer fermo e usa lo sblocco del server', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(1_000_000);
      const { mode, startQuizManche } = setup();

      await mode.start();

      // Q1 + A + B = 4 caratteri: la lettura minima è 2,5 s.
      expect(startQuizManche).toHaveBeenCalledWith(0, undefined, 2500);
      const data = mode.getDisplayData();
      expect(data.isReading).toBe(true);
      expect(data.question).toBe('Q1');
      expect(data.options).toEqual(['A', 'B']);
      expect(data.unlockAt).toBe(1_002_500);
      expect(data.deadlineAt).toBe(1_017_500);
      expect(mode.getTimerValue()).toBe(GAME_TIMINGS.QUIZ.mancheSeconds);

      await vi.advanceTimersByTimeAsync(2400);
      expect(mode.getDisplayData().isReading).toBe(true);
      expect(mode.getTimerValue()).toBe(GAME_TIMINGS.QUIZ.mancheSeconds);

      await vi.advanceTimersByTimeAsync(200);
      expect(mode.getDisplayData().isReading).toBe(false);
      expect(mode.getTimerValue()).toBe(GAME_TIMINGS.QUIZ.mancheSeconds);
      expect(mode.getDisplayData().deadlineAt).toBe(1_017_500);

      await vi.advanceTimersByTimeAsync(1000);
      expect(mode.getTimerValue()).toBe(GAME_TIMINGS.QUIZ.mancheSeconds - 1);

      mode.cleanup();
    } finally {
      vi.useRealTimers();
    }
  });

  it('la lettura vale in tutte e quattro le manche, compresa la prima', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(2_000_000);
      const { mode, startQuizManche } = setup();

      await mode.start();

      for (let index = 0; index < 4; index += 1) {
        expect(mode.getDisplayData().isReading, `manche ${index + 1}`).toBe(true);
        expect(mode.getDisplayData().question).toBe(`Q${index + 1}`);
        expect(mode.getTimerValue()).toBe(GAME_TIMINGS.QUIZ.mancheSeconds);
        expect(startQuizManche).toHaveBeenCalledWith(index, undefined, 2500);

        await vi.advanceTimersByTimeAsync(2500);
        expect(mode.getDisplayData().isReading, `sblocco ${index + 1}`).toBe(false);

        if (index < 3) {
          await vi.advanceTimersByTimeAsync(
            GAME_TIMINGS.QUIZ.mancheSeconds * 1000 + REVEAL_DELAY_MS + 3000,
          );
        }
      }

      mode.cleanup();
    } finally {
      vi.useRealTimers();
    }
  });

  it('domanda lunga: la lettura sale fino al tetto di 5 s', async () => {
    vi.useFakeTimers();
    try {
      const lunga = {
        category: 'Storia',
        questions: [{
          question: 'Q'.repeat(120),
          options: ['A', 'B'],
          correctAnswer: 'A',
          difficulty: 'facile',
        }],
      };
      const { mode, startQuizManche } = setup(lunga);

      await mode.start();

      expect(quizReadingMs('Q'.repeat(120), ['A', 'B'])).toBe(GAME_TIMINGS.QUIZ.readingMaxMs);
      expect(startQuizManche).toHaveBeenCalledWith(0, undefined, 5000);
      expect(mode.getDisplayData().isReading).toBe(true);
      expect(mode.getTimerValue()).toBe(GAME_TIMINGS.QUIZ.mancheSeconds);

      mode.cleanup();
    } finally {
      vi.useRealTimers();
    }
  });

  it('pausa durante la lettura: il conto si ferma e la manche non si apre prima', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(3_000_000);
      const { mode } = setup();

      await mode.start();
      await vi.advanceTimersByTimeAsync(1000);
      mode.pause();
      await vi.advanceTimersByTimeAsync(10_000);

      expect(mode.getDisplayData().isReading).toBe(true);
      expect(mode.getTimerValue()).toBe(GAME_TIMINGS.QUIZ.mancheSeconds);

      mode.resume();
      await vi.advanceTimersByTimeAsync(1400);
      expect(mode.getDisplayData().isReading).toBe(true);

      await vi.advanceTimersByTimeAsync(200);
      expect(mode.getDisplayData().isReading).toBe(false);

      mode.cleanup();
    } finally {
      vi.useRealTimers();
    }
  });

  it('refresh durante la lettura: riprende dalla scadenza del server senza aprire prima', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(4_000_000);
      const { mode, startQuizManche } = setup();

      mode.restore(20, {
        revision: 3,
        state: {
          mancheIndex: 1,
          secondsLeft: 20,
          stage: 'reading',
          readingLeftMs: 3000,
          unlockAt: 4_003_000,
          deadlineAt: 4_018_000,
          savedAt: 4_000_000,
        },
      });

      expect(mode.getDisplayData().isReading).toBe(true);
      expect(mode.getDisplayData().question).toBe('Q2');
      expect(startQuizManche).toHaveBeenCalledWith(1, undefined, 3000);

      await vi.advanceTimersByTimeAsync(2900);
      expect(mode.getDisplayData().isReading).toBe(true);
      expect(mode.getTimerValue()).toBe(GAME_TIMINGS.QUIZ.mancheSeconds);

      await vi.advanceTimersByTimeAsync(200);
      expect(mode.getDisplayData().isReading).toBe(false);
      expect(mode.getDisplayData().deadlineAt).toBe(4_018_000);

      mode.cleanup();
    } finally {
      vi.useRealTimers();
    }
  });
});
