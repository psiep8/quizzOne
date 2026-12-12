import { vi } from 'vitest';
import { GAME_TIMINGS } from '../../../shared/models/game-timings';
import { TIMELINE_REVEAL_MAX_WAIT_MS, TimelineMode } from './timeline.mode';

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
    // FF-07: dopo il reveal la linea del tempo resta da sola per sei secondi.
    expect(mode.getDisplayData().recapReady).toBe(false);
    expect(mode.getDisplayData().results).toEqual([]);
    // I punti sono già stati versati al server, ma la TV non li mostra:
    // prima la linea del tempo, poi il riepilogo.
    expect(events).toEqual(['punti', 'punti']);
    await vi.advanceTimersByTimeAsync(GAME_TIMINGS.TIMELINE.orderSeconds * 1000);

    // Prima il reveal versa i punti, poi la TV chiude il round: il riepilogo
    // non può più nascere con tutti i delta a zero.
    expect(events).toEqual(['punti', 'punti', 'fine']);
    expect(mode.getDisplayData().recapReady).toBe(true);
    expect(points.map((row) => [row.playerName, row.points])).toEqual([
      ['Anna', 120],
      ['Bruno', -40],
    ]);

    mode.cleanup();
  });

  it('chiude il round al tetto di attesa se il server non risponde', async () => {
    vi.useFakeTimers();
    // Un server muto: la fetch resta appesa e non rispetta nemmeno l'abort.
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    const { mode, events, points } = setup();

    await mode.start();
    // Scadenza del round, poi i 600 ms di margine del reveal.
    await vi.advanceTimersByTimeAsync(mode.timerDuration * 1000 + 1000);
    await vi.advanceTimersByTimeAsync(700);
    expect(events).toEqual([]);

    // A metà tetto il round aspetta ancora il server.
    await vi.advanceTimersByTimeAsync(TIMELINE_REVEAL_MAX_WAIT_MS / 2);
    expect(events).toEqual([]);

    // Al tetto il reveal si arrende, ma la chiusura del round arriva comunque:
    // prima la pausa di lettura della linea del tempo, poi il riepilogo.
    await vi.advanceTimersByTimeAsync(TIMELINE_REVEAL_MAX_WAIT_MS);
    expect(events).toEqual([]);
    await vi.advanceTimersByTimeAsync(GAME_TIMINGS.TIMELINE.orderSeconds * 1000);
    expect(events).toEqual(['fine']);
    expect(points).toEqual([]);

    mode.cleanup();
  });
});