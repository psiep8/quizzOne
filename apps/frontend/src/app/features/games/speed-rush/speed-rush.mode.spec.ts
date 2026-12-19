import { vi } from 'vitest';
import { GameModeConfig } from '../../../shared/models/game-mode-type';
import { SpeedRushMode } from './speed-rush.mode';

function setup(overrides: Partial<GameModeConfig> = {}) {
  const saved: any[] = [];
  const received: any[] = [];
  const startSpeedRush = vi.fn().mockResolvedValue({ players: [] });
  const finishSpeedRush = vi.fn().mockResolvedValue([{ playerName: 'Anna', points: 40 }]);
  const mode = new SpeedRushMode();
  const config: GameModeConfig = {
    type: 'SPEED_RUSH',
    payload: { question: 'Speed Rush!' },
    gameId: 1,
    activePlayers: ['Anna', 'Bruno'],
    onAnswerReceived: (result) => received.push(result),
    onTvCheckpoint: (checkpoint) => saved.push(checkpoint),
    startSpeedRush,
    finishSpeedRush,
    ...overrides,
  };

  mode.initialize(config.payload);
  mode.setConfig(config);

  return { mode, saved, received, startSpeedRush, finishSpeedRush };
}

const summary = (players: any[]) => ({ active: true, startedAt: 1, deadlineAt: 90_001, players });

describe('SpeedRushMode — entrata in griglia (N-33)', () => {
  it('la griglia resta finché non arriva la prima risposta', () => {
    const { mode } = setup();

    expect(mode.getDisplayData().started).toBe(false);
    mode.handlePartyEvent({
      action: 'SPEED_RUSH_PROGRESS',
      playerName: 'Anna',
      progress: 5,
      streak: 1,
      multiplier: 1,
    });
    expect(mode.getDisplayData().started).toBe(true);
    mode.cleanup();
  });
});

describe('SpeedRushMode — ripresa dopo un refresh della TV', () => {
  it('rilegge le corsie dal server e riparte dal tempo che resta', async () => {
    const startSpeedRush = vi.fn().mockResolvedValue(summary([
      { playerName: 'Anna', progress: 60, streak: 2, multiplier: 2, finished: false, position: null, finishedAt: null },
      { playerName: 'Bruno', progress: 100, streak: 3, multiplier: 2, finished: true, position: 1, finishedAt: 12_000 },
    ]));
    const { mode, saved } = setup({ startSpeedRush });

    mode.restore(42);

    expect(mode.getTimerValue()).toBe(42);
    expect(saved).toHaveLength(0);
    expect(mode.getDisplayData().revealed).toBe(false);
    await vi.waitFor(() => expect(mode.getDisplayData().lanes).toHaveLength(2));

    const lanes = mode.getDisplayData().lanes;
    expect(lanes.map((lane: any) => lane.playerName)).toEqual(['Bruno', 'Anna']);
    expect(lanes[0]).toMatchObject({ progress: 100, position: 1, finished: true });
    expect(lanes[1]).toMatchObject({ progress: 60, streak: 2, multiplier: 2 });
    expect(startSpeedRush).toHaveBeenCalledWith(['Anna', 'Bruno']);
    mode.cleanup();
  });

  it('non scrive checkpoint: gli avanzamenti restano sul server', () => {
    const { mode, saved } = setup();
    mode.restore(30);

    mode.handlePartyEvent({ action: 'SPEED_RUSH_PROGRESS', playerName: 'Anna', progress: 20, streak: 1, multiplier: 1 });
    mode.handlePartyEvent({ action: 'SPEED_RUSH_PROGRESS', playerName: 'Bruno', progress: 10, streak: 0, multiplier: 1 });

    expect(saved).toHaveLength(0);
    expect(mode.getDisplayData().lanes[0]).toMatchObject({ playerName: 'Anna', progress: 20 });
    mode.cleanup();
  });

  it('mostra le corsie attive anche se il server non risponde', async () => {
    const startSpeedRush = vi.fn().mockRejectedValue(new Error('offline'));
    const { mode } = setup({ startSpeedRush });

    mode.restore(30);
    await new Promise((resolve) => setTimeout(resolve, 0));

    const lanes = mode.getDisplayData().lanes;
    expect(lanes.map((lane: any) => lane.playerName).sort()).toEqual(['Anna', 'Bruno']);
    expect(lanes.every((lane: any) => lane.progress === 0)).toBe(true);
    mode.cleanup();
  });

  it('chiede i punti al server quando il tempo scade dopo il refresh', async () => {
    vi.useFakeTimers();
    const { mode, finishSpeedRush, received } = setup();

    mode.restore(2);
    await vi.advanceTimersByTimeAsync(3000);

    expect(finishSpeedRush).toHaveBeenCalledTimes(1);
    expect(received).toEqual([{ playerName: 'Anna', points: 40, isCorrect: true }]);
    mode.cleanup();
    vi.useRealTimers();
  });
});

describe('SpeedRushMode — F-31 e F-32', () => {
  it('F-31: mostra il riepilogo quando il server chiude la corsa', () => {
    const { mode } = setup();
    mode.handlePartyEvent({
      action: 'SPEED_RUSH_RESULT',
      results: [
        { playerName: 'Anna', points: 800, progress: 100, finished: true },
        { playerName: 'Bruno', points: -400, progress: 40, finished: false },
      ],
    });

    const data = mode.getDisplayData();
    expect(data.revealed).toBe(true);
    expect(data.results).toHaveLength(2);
    expect(data.results[0]).toMatchObject({ playerName: 'Anna', points: 800 });
    mode.cleanup();
  });

  it('F-32: il cronometro non scende prima della prima risposta', async () => {
    vi.useFakeTimers();
    const { mode } = setup();

    const started = mode.start();
    await vi.advanceTimersByTimeAsync(3000);
    await started;
    await vi.advanceTimersByTimeAsync(5000);
    expect(mode.getTimerValue()).toBe(150);

    mode.handlePartyEvent({ action: 'SPEED_RUSH_PROGRESS', playerName: 'Anna', progress: 2, streak: 1, multiplier: 1 });
    await vi.advanceTimersByTimeAsync(2000);
    expect(mode.getTimerValue()).toBe(148);

    mode.cleanup();
    vi.useRealTimers();
  });
});

describe('SpeedRushMode — NF-03 tempi e chiusura dal server', () => {
  it('usa la rete di sicurezza da 150 s e il conto alla rovescia da 20 s del server', async () => {
    vi.useFakeTimers();
    const { mode, finishSpeedRush } = setup({ serverNow: () => Date.now() });

    mode.handlePartyEvent({
      action: 'SPEED_RUSH_PROGRESS', playerName: 'Anna', progress: 2, streak: 1, multiplier: 1,
      clockStarted: true, deadlineAt: Date.now() + 150_000, countdownActive: false,
      countdownEndsAt: 0, serverNow: Date.now(), remainingMs: 150_000,
    });
    expect(mode.getTimerValue()).toBe(150);
    await vi.advanceTimersByTimeAsync(1000);
    expect(mode.getTimerValue()).toBe(149);

    const countdownEnd = Date.now() + 20_000;
    mode.handlePartyEvent({
      action: 'SPEED_RUSH_PROGRESS', playerName: 'Anna', progress: 100, finished: true, position: 1,
      clockStarted: true, deadlineAt: countdownEnd, countdownActive: true,
      countdownEndsAt: countdownEnd, serverNow: Date.now(), remainingMs: 20_000,
    });
    expect(mode.getTimerValue()).toBe(20);
    expect((mode.getDisplayData() as any).countdownActive).toBe(true);

    await vi.advanceTimersByTimeAsync(5000);
    expect(mode.getTimerValue()).toBe(15);
    mode.handlePartyEvent({
      action: 'SPEED_RUSH_PROGRESS', playerName: 'Bruno', progress: 100, finished: true, position: 2,
      clockStarted: true, deadlineAt: countdownEnd, countdownActive: true,
      countdownEndsAt: countdownEnd, serverNow: Date.now(), remainingMs: 15_000,
    });
    expect(mode.getTimerValue()).toBe(15);

    await vi.advanceTimersByTimeAsync(15_100);
    expect(finishSpeedRush).toHaveBeenCalledTimes(1);
    mode.cleanup();
    vi.useRealTimers();
  });

  it('chiude subito il round TV quando il server dichiara finita la corsa', () => {
    const onRoundEnded = vi.fn();
    const { mode, finishSpeedRush } = setup({ onRoundEnded });
    mode.handlePartyEvent({
      action: 'SPEED_RUSH_RESULT',
      results: [
        { playerName: 'Anna', rank: 1, points: 800, finished: true },
        { playerName: 'Bruno', rank: 2, points: -400, finished: true },
      ],
    });

    expect(mode.getDisplayData().revealed).toBe(true);
    expect(onRoundEnded).toHaveBeenCalledTimes(1);
    expect(finishSpeedRush).not.toHaveBeenCalled();
    mode.cleanup();
  });

  it('in pausa il conto si ferma e alla ripresa riparte dal secondo rimasto', async () => {
    vi.useFakeTimers();
    const { mode } = setup({ serverNow: () => Date.now() });
    const end = Date.now() + 20_000;
    mode.handlePartyEvent({
      action: 'SPEED_RUSH_PROGRESS', playerName: 'Anna', progress: 100, finished: true, position: 1,
      clockStarted: true, deadlineAt: end, countdownActive: true,
      countdownEndsAt: end, serverNow: Date.now(), remainingMs: 20_000,
    });
    await vi.advanceTimersByTimeAsync(2000);
    expect(mode.getTimerValue()).toBe(18);

    mode.pause();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(mode.getTimerValue()).toBe(18);

    mode.resume();
    await vi.advanceTimersByTimeAsync(1000);
    expect(mode.getTimerValue()).toBe(17);
    mode.cleanup();
    vi.useRealTimers();
  });

  it('dopo un refresh a meta conto riprende il countdown dal server', async () => {
    vi.useFakeTimers();
    const now = Date.now();
    const startSpeedRush = vi.fn().mockResolvedValue({
      active: true, startedAt: now, deadlineAt: now + 15_000, clockStarted: true,
      countdownActive: true, countdownEndsAt: now + 15_000,
      serverNow: now, remainingMs: 15_000, countdownRemainingMs: 15_000,
      finishedCount: 1, total: 2,
      players: [
        { playerName: 'Anna', progress: 100, streak: 2, multiplier: 2, finished: true, position: 1, finishedAt: 4000 },
        { playerName: 'Bruno', progress: 40, streak: 1, multiplier: 1, finished: false, position: null, finishedAt: null },
      ],
    });
    const { mode } = setup({ startSpeedRush, serverNow: () => Date.now() });

    mode.restore(120);
    await vi.advanceTimersByTimeAsync(0);

    expect((mode.getDisplayData() as any).countdownActive).toBe(true);
    expect(mode.getTimerValue()).toBe(15);
    await vi.advanceTimersByTimeAsync(1000);
    expect(mode.getTimerValue()).toBe(14);
    mode.cleanup();
    vi.useRealTimers();
  });
});
