import { vi } from 'vitest';
import { ArenaMode } from './arena.mode';

describe('ArenaMode', () => {
  afterEach(() => vi.useRealTimers());

  it('inizia dopo venti secondi e raggiunge il minimo alla fine', async () => {
    vi.useFakeTimers();
    const mode = new ArenaMode();
    mode.setConfig({ type: 'ARENA', payload: {}, gameId: 1, activePlayers: [] });
    mode.initialize({});
    await mode.start();

    await vi.advanceTimersByTimeAsync(20_000);
    expect(mode.getDisplayData().circleRadius).toBe(100);
    await vi.advanceTimersByTimeAsync(2_000);
    const firstRadius = mode.getDisplayData().circleRadius;
    expect(firstRadius).toBeLessThan(100);
    expect(firstRadius).toBeGreaterThan(99);
    await vi.advanceTimersByTimeAsync(108_000);
    expect(mode.getDisplayData().circleRadius).toBeCloseTo(14 + 86 / 110);
    mode.cleanup();
  });

  it('avanza con passo corto e arretra di più dopo un errore vicino al centro', async () => {
    vi.useFakeTimers();
    const mode = new ArenaMode();
    mode.setConfig({ type: 'ARENA', payload: {}, gameId: 1, activePlayers: ['Anna', 'Bruno'] });
    mode.initialize({});
    await mode.start();

    mode.applyArenaAnswer('Anna', true);
    // NF-05: al 30% del raggio l'avanti vale 5 × (0,25 + 1,15 × 0,3^0,7) = 3,72544.
    expect(mode.getDisplayData().teams[0].distance).toBeCloseTo(26.274558, 6);
    mode.applyArenaAnswer('Anna', false);
    // Al 26,27% l'indietro vale 6 × (1,5 − 0,7 × 0,26274558) = 7,89647.
    expect(mode.getDisplayData().teams[0].distance).toBeCloseTo(34.171027, 6);
    mode.cleanup();
  });

  it('applica solo le penalità di inattività decise dal server', async () => {
    vi.useFakeTimers();
    let checks = 0;
    const seenPlayers: string[][] = [];
    const mode = new ArenaMode();
    mode.setConfig({
      type: 'ARENA', payload: {}, gameId: 1, activePlayers: ['Anna', 'Bruno'],
      onArenaInactivityCheck: async (players) => {
        seenPlayers.push(players);
        checks++;
        return checks < 3 ? [] : [{ playerName: 'Anna', count: 1 }];
      },
    });
    mode.initialize({});
    await mode.start();

    const initial = mode.getDisplayData().teams[0].distance;
    await vi.advanceTimersByTimeAsync(2_000);
    expect(mode.getDisplayData().teams[0].distance).toBe(initial);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(mode.getDisplayData().teams[0].distance).toBe(initial + 12);
    expect(seenPlayers[0]).toEqual(['Anna', 'Bruno']);

    mode.pause();
    const whilePaused = checks;
    await vi.advanceTimersByTimeAsync(2_000);
    expect(checks).toBeGreaterThan(whilePaused);
    mode.resume();
    mode.cleanup();
  });

  it('recupera il totale del server senza riapplicare una risposta ripetuta', async () => {
    vi.useFakeTimers();
    let calls = 0;
    const mode = new ArenaMode();
    mode.setConfig({
      type: 'ARENA', payload: {}, gameId: 1, activePlayers: ['Anna', 'Bruno'],
      onArenaInactivityCheck: async () => {
        calls++;
        if (calls === 2) throw new Error('risposta persa');
        return calls === 1 ? [] : [{ playerName: 'Anna', count: calls < 5 ? 1 : 2 }];
      },
    });
    mode.initialize({});
    await mode.start();
    const initial = mode.getDisplayData().teams[0].distance;
    await vi.advanceTimersByTimeAsync(2_000);
    expect(mode.getDisplayData().teams[0].distance).toBe(initial);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(mode.getDisplayData().teams[0].distance).toBe(initial + 12);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(mode.getDisplayData().teams[0].distance).toBe(initial + 12);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(mode.getDisplayData().teams[0].distance).toBe(initial + 24);
    mode.cleanup();
  });

  it('conserva le penalità ricevute durante la pausa e le applica alla ripresa', async () => {
    vi.useFakeTimers();
    let resolveCheck!: (rows: Array<{ playerName: string; count: number }>) => void;
    const check = vi.fn()
      .mockImplementationOnce(() => new Promise((resolve) => { resolveCheck = resolve; }))
      .mockResolvedValue([]);
    const mode = new ArenaMode();
    mode.setConfig({
      type: 'ARENA', payload: {}, gameId: 1, activePlayers: ['Anna', 'Bruno'],
      onArenaInactivityCheck: check,
    });
    mode.initialize({});
    await mode.start();
    const initial = mode.getDisplayData().teams[0].distance;

    mode.pause();
    resolveCheck([{ playerName: 'Anna', count: 1 }]);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(mode.getDisplayData().teams[0].distance).toBe(initial);

    mode.resume();
    expect(mode.getDisplayData().teams[0].distance).toBe(initial + 12);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(mode.getDisplayData().teams[0].distance).toBe(initial + 12);
    mode.cleanup();
  });

  it('ignora una risposta ritardata dopo la pulizia della modalità', async () => {
    vi.useFakeTimers();
    let resolveCheck!: (rows: Array<{ playerName: string; count: number }>) => void;
    const mode = new ArenaMode();
    mode.setConfig({
      type: 'ARENA', payload: {}, gameId: 1, activePlayers: ['Anna', 'Bruno'],
      onArenaInactivityCheck: () => new Promise((resolve) => { resolveCheck = resolve; }),
    });
    mode.initialize({});
    await mode.start();
    mode.cleanup();
    resolveCheck([{ playerName: 'Anna', count: 1 }]);
    await vi.advanceTimersByTimeAsync(0);
    expect(mode.getDisplayData().teams).toEqual([]);
  });

  it('applica a tutte le squadre le penalità simultanee prima di terminare il round', async () => {
    vi.useFakeTimers();
    let due = false;
    const eliminated = vi.fn();
    const mode = new ArenaMode();
    mode.setConfig({
      type: 'ARENA', payload: {}, gameId: 1, activePlayers: ['Anna', 'Bruno'],
      onPlayerEliminated: eliminated,
      onArenaInactivityCheck: async () => due
        ? [{ playerName: 'Bruno', count: 2 }, { playerName: 'Anna', count: 6 }]
        : [],
    });
    mode.initialize({});
    await mode.start();
    await vi.advanceTimersByTimeAsync(30_000);
    due = true;
    await vi.advanceTimersByTimeAsync(2_000);

    const result = mode.getDisplayData();
    expect(result.teams).toEqual(expect.arrayContaining([
      expect.objectContaining({ playerName: 'Anna', distance: 100, eliminated: true }),
      expect.objectContaining({ playerName: 'Bruno', distance: 100, eliminated: true }),
    ]));
    expect(eliminated).toHaveBeenCalledTimes(2);
    // T-3: l'uscita porta con sé posizione finale e punti già guadagnati.
    expect(eliminated).toHaveBeenCalledWith('Anna', {
      position: 2, total: 2, points: expect.any(Number),
    });
    expect(result.gameEnded).toBe(true);
    mode.cleanup();
  });

  it('ripristina posizioni, timer e totali senza riapplicare penalità già ricevute', async () => {
    vi.useFakeTimers();
    const check = vi.fn().mockResolvedValue([{ playerName: 'Anna', count: 1 }]);
    const config = {
      type: 'ARENA' as const, payload: {}, gameId: 1, activePlayers: ['Anna', 'Bruno', 'Carla'],
      onArenaInactivityCheck: check,
    };
    const first = new ArenaMode();
    first.setConfig(config);
    first.initialize({});
    await first.start();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(first.applyArenaAnswer('Anna', true, 10, 9)).toBe(true);
    expect(first.applyArenaAnswer('Anna', false, -10, 7)).toBe(true);
    const before = first.getDisplayData();
    const checkpoint = JSON.parse(JSON.stringify({ revision: 4, state: first.snapshot() }));
    first.cleanup();

    const restored = new ArenaMode();
    restored.setConfig(config);
    restored.initialize({});
    restored.restore(100, checkpoint);
    await vi.advanceTimersByTimeAsync(0);
    expect(restored.getDisplayData().teams).toEqual(before.teams);
    expect(restored.getDisplayData().circleRadius).toBeCloseTo(before.circleRadius);
    expect(restored.applyArenaAnswer('Anna', false, -10, 9)).toBe(false);
    expect(restored.applyArenaAnswer('Anna', false, -10, 7)).toBe(false);
    expect(restored.getDisplayData().teams[0].distance).toBe(before.teams[0].distance);
    expect(restored.applyArenaAnswer('Anna', false, -10, 8)).toBe(true);
    expect(restored.getDisplayData().teams[0].distance).toBeCloseTo(52.14564787, 6);
    restored.cleanup();
  });

  it('rifiuta un checkpoint Arena incompleto senza iniziare il timer', () => {
    vi.useFakeTimers();
    const mode = new ArenaMode();
    mode.setConfig({ type: 'ARENA', payload: {}, gameId: 1, activePlayers: ['Anna'] });
    mode.initialize({});
    const invalid = {
      teams: [{ playerName: 'Anna', distance: 20, score: 0, eliminated: false }],
      eliminatedPlayers: [], inactivityTotals: [], deferredInactivity: [],
    };
    expect(() => mode.restore(40, { revision: 1, state: invalid })).toThrow('Stato Arena non ripristinabile');
    expect(() => mode.restore(40, { revision: 0, state: invalid })).toThrow('Stato Arena non ripristinabile');
    expect(mode.getDisplayData().teams).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('salva un checkpoint crescente e smette quando il round è chiuso', async () => {
    vi.useFakeTimers();
    const saved: Array<{ type: string; revision: number; state: any }> = [];
    const mode = new ArenaMode();
    mode.setConfig({
      type: 'ARENA', payload: {}, gameId: 1, activePlayers: ['Anna', 'Bruno'],
      onTvCheckpoint: (checkpoint) => saved.push(checkpoint),
    });
    mode.initialize({});
    await mode.start();
    expect(saved).toHaveLength(1);
    mode.applyArenaAnswer('Anna', true, 10, 3);
    expect(saved).toHaveLength(2);
    expect(saved[1].revision).toBeGreaterThan(saved[0].revision);
    expect(saved[1].type).toBe('ARENA');
    expect(saved[1].state.appliedAnswerSeqs).toEqual([3]);
    // Stesso esito: nessun nuovo salvataggio.
    mode.applyArenaAnswer('Anna', true, 10, 3);
    expect(saved).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(131_000);
    const closed = saved.length;
    mode.applyArenaAnswer('Anna', true, 10, 4);
    expect(mode.acceptsArenaAnswers()).toBe(false);
    expect(saved).toHaveLength(closed);
    mode.cleanup();
  });

  it('N-48: chiude conservando i ±10 delle risposte, senza piazzamento', async () => {
    vi.useFakeTimers();
    const mode = new ArenaMode();
    mode.setConfig({ type: 'ARENA', payload: {}, gameId: 1, activePlayers: ['Anna', 'Bruno'] });
    mode.initialize({});
    await mode.start();

    expect(mode.applyArenaAnswer('Anna', true, 10)).toBe(true);
    expect(mode.applyArenaAnswer('Bruno', false, -10)).toBe(true);
    await vi.advanceTimersByTimeAsync(131_000);

    const result = mode.getDisplayData();
    expect(result.gameEnded).toBe(true);
    const anna = result.teams.find((team) => team.playerName === 'Anna');
    const bruno = result.teams.find((team) => team.playerName === 'Bruno');
    // Il piazzamento non deve più sostituire il punteggio delle risposte.
    expect(anna?.score).toBe(10);
    expect(bruno?.score).toBe(-10);
    expect(anna?.position).toBe(1);
    expect(bruno?.position).toBe(2);
    expect(result.winners[0]).toBe('Anna');
    mode.cleanup();
  });

  it('senza arrivi il piazzamento segue la distanza dal centro e il primo è uno solo', async () => {
    vi.useFakeTimers();
    const mode = new ArenaMode();
    mode.setConfig({ type: 'ARENA', payload: {}, gameId: 1, activePlayers: ['Anna', 'Bruno', 'Carla'] });
    mode.initialize({});
    mode.restore(1, {
      revision: 1,
      state: {
        teams: [
          { playerName: 'Anna', distance: 20, eliminated: false, score: 0 },
          { playerName: 'Bruno', distance: 10, eliminated: false, score: 0 },
          { playerName: 'Carla', distance: 5, eliminated: false, score: 0 },
        ],
        eliminatedPlayers: [],
        inactivityTotals: [],
        deferredInactivity: [],
        appliedAnswerSeqs: [],
      },
    });
    await vi.advanceTimersByTimeAsync(2_000);

    const result = mode.getDisplayData();
    expect(result.gameEnded).toBe(true);
    expect(result.teams.map((team) => team.playerName)).toEqual(['Carla', 'Bruno', 'Anna']);
    expect(result.teams.map((team) => team.position)).toEqual([1, 2, 3]);
    expect(result.teams.filter((team) => team.position === 1).map((team) => team.playerName)).toEqual(['Carla']);
    expect(result.winners[0]).toBe('Carla');
    mode.cleanup();
  });

  it('non inventa penalità se il server non risponde', async () => {
    vi.useFakeTimers();
    const mode = new ArenaMode();
    mode.setConfig({
      type: 'ARENA', payload: {}, gameId: 1, activePlayers: ['Anna'],
      onArenaInactivityCheck: async () => [],
    });
    mode.initialize({});
    await mode.start();

    const initial = mode.getDisplayData().teams[0].distance;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(mode.getDisplayData().teams[0].distance).toBe(initial);
    mode.cleanup();
  });
});
