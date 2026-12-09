import { describe, expect, it, vi } from 'vitest';
import { BombaMode } from './bomba.mode';

/** Tabellone come lo manda il server: qui serve solo la forma minima. */
function board(overrides: any = {}): any {
  return {
    type: 'BOMBA',
    active: true,
    phase: 'TURN',
    prompt: 'Quale non è vera?',
    cells: [{ id: 1, label: 'Roma', used: false }],
    players: ['Anna', 'Bruno'],
    eliminated: [],
    penalties: {},
    turn: 'Anna',
    turnSeconds: 20,
    secondsLeft: 18,
    lastEvent: null,
    ...overrides,
  };
}

function fakeApi(current: () => any) {
  return {
    start: vi.fn(async () => current()),
    state: vi.fn(async () => current()),
    pick: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    reset: vi.fn(),
  };
}

describe('BombaMode — ripresa dopo un refresh della TV', () => {
  it('riprende dal checkpoint senza riapplicare la bomba già contata', async () => {
    vi.useFakeTimers();
    let current = board({ lastEvent: { seq: 4, kind: 'bomb', player: 'Anna' } });
    const api = fakeApi(() => current);
    const penalty = vi.fn();
    const saved: Array<{ type: string; revision: number; state: any }> = [];
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, activePlayers: ['Anna', 'Bruno'], bomba: api,
      onAnswerReceived: penalty,
      onTvCheckpoint: (checkpoint) => saved.push(checkpoint),
    });
    mode.initialize({ act: 1 });

    mode.restore(18, { revision: 3, state: { lastEventSeq: 4 } });
    await vi.advanceTimersByTimeAsync(500);

    expect(api.start).not.toHaveBeenCalled();
    expect(penalty).not.toHaveBeenCalled();
    expect(saved).toHaveLength(0);
    expect(mode.getDisplayData().cells).toHaveLength(1);

    // Una bomba arrivata durante il refresh: si applica una volta sola.
    current = board({ lastEvent: { seq: 5, kind: 'bomb', player: 'Bruno' } });
    await vi.advanceTimersByTimeAsync(500);

    expect(penalty).toHaveBeenCalledTimes(1);
    expect(penalty).toHaveBeenCalledWith({ playerName: 'Bruno', points: -500, isCorrect: false });
    expect(saved).toHaveLength(1);
    expect(saved[0].revision).toBe(4);
    expect(saved[0].state).toEqual({ lastEventSeq: 5 });

    // Lo stesso evento ai poll successivi non conta di nuovo.
    await vi.advanceTimersByTimeAsync(800);
    expect(penalty).toHaveBeenCalledTimes(1);

    mode.cleanup();
    vi.useRealTimers();
  });

  it('rifiuta un checkpoint con revisione o sequenza non valide', () => {
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, activePlayers: ['Anna'], bomba: fakeApi(() => board()),
    });
    mode.initialize({ act: 1 });

    expect(() => mode.restore(10, { revision: 0, state: { lastEventSeq: 0 } }))
      .toThrow('Stato Bomba non ripristinabile');
    expect(() => mode.restore(10, { revision: 1, state: { lastEventSeq: -1 } }))
      .toThrow('Stato Bomba non ripristinabile');
    expect(() => mode.restore(10, { revision: 'x', state: { lastEventSeq: 1 } }))
      .toThrow('Stato Bomba non ripristinabile');
  });

  it('chiude il round se il server lo dà già finito', async () => {
    vi.useFakeTimers();
    const ended = board({
      active: false,
      secondsLeft: 0,
      cells: [{ id: 1, label: 'Roma', used: true, bomb: true }],
    });
    const onTimerEnd = vi.fn();
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, activePlayers: ['Anna', 'Bruno'],
      bomba: fakeApi(() => ended), onTimerEnd,
    });
    mode.initialize({ act: 1 });

    mode.restore(0, { revision: 1, state: { lastEventSeq: 2 } });
    await vi.advanceTimersByTimeAsync(500);

    expect(onTimerEnd).toHaveBeenCalledTimes(1);
    expect(mode.getDisplayData().revealed).toBe(true);

    mode.cleanup();
    vi.useRealTimers();
  });

  it('prepara il tabellone durante l’intro e riprende la lettura al via', async () => {
    vi.useFakeTimers();
    const api = fakeApi(() => board());
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, roundIndex: 7,
      activePlayers: ['Anna', 'Bruno'], bomba: api,
    });
    mode.initialize({ act: 1 });

    await mode.preload();

    expect(api.start).toHaveBeenCalledTimes(1);
    expect(api.start).toHaveBeenCalledWith(['Anna', 'Bruno'], 1, 7);
    expect(api.pause).toHaveBeenCalledTimes(1);
    expect(mode.getDisplayData().cells).toHaveLength(1);

    await mode.start();

    // Il tabellone preparato non si ricrea: si riprende lo stesso round.
    expect(api.start).toHaveBeenCalledTimes(1);
    expect(api.resume).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(500);
    expect(api.state).toHaveBeenCalled();

    mode.cleanup();
    vi.useRealTimers();
  });

  it('non lancia un reset asincrono se l’apertura si annulla dopo il preload', async () => {
    vi.useFakeTimers();
    const api = fakeApi(() => board());
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, activePlayers: ['Anna', 'Bruno'], bomba: api,
    });
    mode.initialize({ act: 1 });

    await mode.preload();
    mode.stop();

    // Il reset potrebbe arrivare dopo il round successivo: non parte da qui.
    expect(api.reset).not.toHaveBeenCalled();
    mode.cleanup();
    vi.useRealTimers();
  });

  it('non resetta il round se l’apertura si annulla mentre il preload è in volo', async () => {
    let release!: (value: any) => void;
    const api = fakeApi(() => board());
    api.start = vi.fn(() => new Promise<any>((resolve) => { release = resolve; }));
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, activePlayers: ['Anna', 'Bruno'], bomba: api,
    });
    mode.initialize({ act: 1 });

    const pending = mode.preload();
    mode.stop();
    release(board());
    await pending;

    // Anche un preload lento non deve cancellare il round successivo.
    expect(api.reset).not.toHaveBeenCalled();
    expect(api.pause).not.toHaveBeenCalled();
    mode.cleanup();
  });

  it('riprova il resume al via se la rete cade una volta', async () => {
    vi.useFakeTimers();
    const api = fakeApi(() => board());
    let attempts = 0;
    api.resume = vi.fn(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('rete giù');
    });
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, activePlayers: ['Anna', 'Bruno'], bomba: api,
    });
    mode.initialize({ act: 1 });

    await mode.preload();
    const running = mode.start();
    await vi.advanceTimersByTimeAsync(300);
    await running;

    expect(api.resume).toHaveBeenCalledTimes(2);
    // Il tabellone preparato resta: non si ricrea un secondo round.
    expect(api.start).toHaveBeenCalledTimes(1);
    expect(mode.getDisplayData().cells).toHaveLength(1);

    mode.cleanup();
    vi.useRealTimers();
  });

  it('riparte da un tabellone nuovo se il resume fallisce tre volte', async () => {
    vi.useFakeTimers();
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const api = fakeApi(() => board());
    api.resume = vi.fn(async () => { throw new Error('rete giù'); });
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, activePlayers: ['Anna', 'Bruno'], bomba: api,
    });
    mode.initialize({ act: 1 });

    await mode.preload();
    const running = mode.start();
    await vi.advanceTimersByTimeAsync(1000);
    await running;

    expect(api.resume).toHaveBeenCalledTimes(3);
    // Il round preparato non resta in pausa: start lo sostituisce.
    expect(api.start).toHaveBeenCalledTimes(2);
    expect(mode.getDisplayData().cells).toHaveLength(1);

    errorLog.mockRestore();
    mode.cleanup();
    vi.useRealTimers();
  });

  it('ignora il preload se la modalità viene chiusa', async () => {
    let release!: (value: any) => void;
    const api = fakeApi(() => board());
    api.start = vi.fn(() => new Promise<any>((resolve) => { release = resolve; }));
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, activePlayers: ['Anna', 'Bruno'], bomba: api,
    });
    mode.initialize({ act: 1 });

    const pending = mode.preload();
    mode.cleanup();
    release(board());
    await pending;

    expect(api.pause).not.toHaveBeenCalled();
    expect(mode.getDisplayData().cells).toHaveLength(0);
    await mode.preload();
    expect(api.start).toHaveBeenCalledTimes(1);
  });

  it('non riparte se l’apertura si annulla durante il retry del resume', async () => {
    vi.useFakeTimers();
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const api = fakeApi(() => board());
    api.resume = vi.fn(async () => { throw new Error('rete giù'); });
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, activePlayers: ['Anna', 'Bruno'], bomba: api,
    });
    mode.initialize({ act: 1 });

    await mode.preload();
    const running = mode.start();
    await vi.advanceTimersByTimeAsync(300);
    mode.stop();
    await vi.advanceTimersByTimeAsync(1000);
    await running;

    expect(api.resume).toHaveBeenCalledTimes(2);
    // Dopo lo stop non parte il fallback con un tabellone nuovo.
    expect(api.start).toHaveBeenCalledTimes(1);

    errorLog.mockRestore();
    mode.cleanup();
    vi.useRealTimers();
  });

  it('non avvia il polling se lo stop arriva durante il resume', async () => {
    let release!: () => void;
    const api = fakeApi(() => board());
    api.resume = vi.fn(() => new Promise<void>((resolve) => { release = resolve; }));
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, activePlayers: ['Anna', 'Bruno'], bomba: api,
    });
    mode.initialize({ act: 1 });

    await mode.preload();
    const running = mode.start();
    await Promise.resolve();
    expect(api.resume).toHaveBeenCalledTimes(1);
    mode.stop();
    release();
    await running;

    expect(api.state).not.toHaveBeenCalled();
    expect(api.start).toHaveBeenCalledTimes(1);
    mode.cleanup();
  });

  it('ferma il server se la pausa arriva mentre il resume è in volo', async () => {
    let release!: () => void;
    const api = fakeApi(() => board());
    api.resume = vi.fn(() => new Promise<void>((resolve) => { release = resolve; }));
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, activePlayers: ['Anna', 'Bruno'], bomba: api,
    });
    mode.initialize({ act: 1 });

    await mode.preload();
    const running = mode.start();
    await Promise.resolve();
    mode.pause();
    release();
    await running;

    // Preload, pausa della sala e pausa dopo il resume riuscito.
    expect(api.pause).toHaveBeenCalledTimes(3);
    expect(api.state).not.toHaveBeenCalled();
    mode.cleanup();
  });

  it('aspetta la pausa della sala se arriva durante il retry del resume', async () => {
    vi.useFakeTimers();
    const api = fakeApi(() => board());
    api.resume = vi.fn(async () => { throw new Error('rete giù'); });
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, activePlayers: ['Anna', 'Bruno'], bomba: api,
    });
    mode.initialize({ act: 1 });

    await mode.preload();
    const running = mode.start();
    await vi.advanceTimersByTimeAsync(100);
    mode.pause();
    await vi.advanceTimersByTimeAsync(1000);
    await running;

    // La pausa vince sul retry: niente resume finché la sala non riparte.
    expect(api.resume).toHaveBeenCalledTimes(1);
    expect(api.start).toHaveBeenCalledTimes(1);
    expect(api.pause).toHaveBeenCalledTimes(2);

    mode.cleanup();
    vi.useRealTimers();
  });

  it('salva subito un checkpoint quando il round parte da zero', async () => {
    vi.useFakeTimers();
    const api = fakeApi(() => board());
    const saved: Array<{ type: string; revision: number; state: any }> = [];
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, activePlayers: ['Anna', 'Bruno'], bomba: api,
      onTvCheckpoint: (checkpoint) => saved.push(checkpoint),
    });
    mode.initialize({ act: 1 });

    await mode.start();
    await vi.advanceTimersByTimeAsync(500);

    expect(saved[0].revision).toBe(1);
    expect(saved[0].type).toBe('BOMBA');
    expect(saved[0].state).toEqual({ lastEventSeq: 0 });

    mode.cleanup();
    vi.useRealTimers();
  });

describe('BombaMode — scoppio in TV (N-30)', () => {
  function scoppio(boardState: any) {
    const sound = vi.fn();
    const mode = new BombaMode();
    mode.setConfig({
      type: 'BOMBA', payload: { act: 1 }, gameId: 1, activePlayers: ['Anna', 'Bruno'],
      bomba: fakeApi(() => boardState), playBombExplosion: sound,
    });
    mode.initialize({ act: 1 });
    mode.restore(18, { revision: 1, state: { lastEventSeq: 0 } });
    return { mode, sound };
  }

  it('accende lo scoppio anche se l’orologio del server è indietro di ore', async () => {
    vi.useFakeTimers();
    // La TV non usa `at`: qui il server sembra aver registrato la bomba tre ore
    // fa, ma lo scoppio parte quando l'evento arriva e dura 1,6 s.
    const { mode, sound } = scoppio(board({
      lastEvent: { seq: 1, kind: 'bomb', player: 'Anna', label: 'Roma', at: Date.now() - 3 * 60 * 60 * 1000 },
    }));
    await vi.advanceTimersByTimeAsync(500);

    expect(sound).toHaveBeenCalledTimes(1);
    expect(mode.getDisplayData().boom).toEqual({ player: 'Anna', label: 'Roma' });

    // Lo stesso evento ripassato dal poll non riarma il tempo.
    await vi.advanceTimersByTimeAsync(1000);
    expect(mode.getDisplayData().boom).toEqual({ player: 'Anna', label: 'Roma' });

    await vi.advanceTimersByTimeAsync(700);
    expect(mode.getDisplayData().boom).toBeNull();
    // Il suono resta uno solo per evento.
    expect(sound).toHaveBeenCalledTimes(1);

    mode.cleanup();
    vi.useRealTimers();
  });

  it('spegne lo scoppio anche se l’istante del server è nel futuro', async () => {
    vi.useFakeTimers();
    // Con l'orologio della TV indietro il vecchio confronto non scadeva mai.
    const { mode } = scoppio(board({
      lastEvent: { seq: 1, kind: 'bomb', player: 'Bruno', label: 'Milano', at: Date.now() + 24 * 60 * 60 * 1000 },
    }));
    await vi.advanceTimersByTimeAsync(500);
    expect(mode.getDisplayData().boom).toEqual({ player: 'Bruno', label: 'Milano' });

    await vi.advanceTimersByTimeAsync(1200);
    expect(mode.getDisplayData().boom).toBeNull();

    mode.cleanup();
    vi.useRealTimers();
  });
});
});
