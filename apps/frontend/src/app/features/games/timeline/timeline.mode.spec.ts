import { vi } from 'vitest';
import { TimelineMode } from './timeline.mode';

function setup() {
  const events: string[] = [];
  const points: any[] = [];
  const mode = new TimelineMode();
  mode.setConfig({
    type: 'TIMELINE',
    payload: { items: [] },
    gameId: 1,
    activePlayers: ['Anna', 'Bruno'],
    onAnswerReceived: (result) => {
      points.push(result);
      events.push('punti');
    },
    onTimerEnd: () => events.push('fine'),
  });
  mode.initialize({ items: [] });
  return { mode, events, points };
}

describe('TimelineMode — N-25 riepilogo del round', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('chiude il round dopo il reveal, così il riepilogo vede i punti', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        items: [],
        results: [
          { playerName: 'Anna', score: 120 },
          { playerName: 'Bruno', score: -40 },
        ],
      }),
    }));
    const { mode, events, points } = setup();

    await mode.start();
    // Un tick in più: il timer scende a zero al secondo N, il timeout arriva
    // al tick successivo; poi il reveal aspetta 600 ms.
    await vi.advanceTimersByTimeAsync(mode.timerDuration * 1000 + 2000);

    // Prima il reveal versa i punti, poi la TV chiude il round: il riepilogo
    // non può più nascere con tutti i delta a zero.
    expect(events).toEqual(['punti', 'punti', 'fine']);
    expect(points.map((row) => [row.playerName, row.points])).toEqual([
      ['Anna', 120],
      ['Bruno', -40],
    ]);

    mode.cleanup();
  });
});