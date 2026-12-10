import { vi } from 'vitest';

import { MusicMode } from './music.mode';
import { GAME_TIMINGS } from '../../../shared/models/game-timings';

const SONGS = [
  { title: 'Prima', artist: 'Artista A', year: '1990', previewUrl: '/a.m4a', albumCover: '/a.jpg' },
  { title: 'Seconda', artist: 'Artista B', year: '1995', previewUrl: '/b.m4a', albumCover: '/b.jpg' },
  { title: 'Terza', artist: 'Artista C', year: '2001', previewUrl: '/c.m4a', albumCover: '/c.jpg' },
  { title: 'Quarta', artist: 'Artista D', year: '2010', previewUrl: '/d.m4a', albumCover: '/d.jpg' },
  { title: 'Quinta', artist: 'Artista E', year: '2020', previewUrl: '/e.m4a', albumCover: '/e.jpg' },
];

const LISTEN = GAME_TIMINGS.MUSIC.listenSeconds[0];
const REVEAL = GAME_TIMINGS.MUSIC.revealSeconds;

function createMode(checkpoints: any[] = [], ticks: number[] = []): MusicMode {
  let timerEnds = 0;
  const mode = new MusicMode();
  mode.setConfig({
    type: 'MUSIC',
    payload: {},
    gameId: 1,
    activePlayers: ['Anna', 'Bruno'],
    onTimerTick: (seconds: number) => ticks.push(seconds),
    onTvCheckpoint: (checkpoint: any) => checkpoints.push(checkpoint),
    onTimerEnd: () => { timerEnds++; },
  });
  mode.initialize({
    type: 'MUSIC',
    round: 2,
    theme: 'Rock',
    themes: ["Anni '70-'80", 'Rock', 'Pop'],
    songs: SONGS,
  });
  (mode as any).timerEnds = () => timerEnds;
  return mode;
}

/** Porta una manca fino al reveal senza prenotazioni. */
async function runToReveal(mode: MusicMode): Promise<void> {
  await vi.advanceTimersByTimeAsync(LISTEN * 1000);
}

describe('MusicMode — un round da cinque manche', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('l’ascolto dura trenta secondi di fila e la prenotazione è già aperta', async () => {
    vi.useFakeTimers();
    const mode = createMode();

    await mode.start();
    expect(mode.timerDuration).toBe(30);
    expect(mode.getDisplayData()).toMatchObject({
      manche: 1,
      mancheTotal: 5,
      listen: 1,
      phase: 'LISTEN',
      phaseSeconds: 30,
      audioPlaying: true,
      points: 200,
      round: 2,
      theme: 'Rock',
    });
    expect(mode.getTimerValue()).toBe(30);
    expect(mode.canBuzz()).toBe(true);

    // Nessun intervallo senza audio: il brano suona per tutti i trenta secondi.
    await vi.advanceTimersByTimeAsync(29_000);
    expect(mode.getDisplayData()).toMatchObject({ phase: 'LISTEN', audioPlaying: true });
    expect(mode.canBuzz()).toBe(true);

    await vi.advanceTimersByTimeAsync(1000);
    expect(mode.getDisplayData()).toMatchObject({ phase: 'REVEAL', audioPlaying: true, revealed: true });

    mode.cleanup();
  });

  it('una prenotazione sbagliata riprende il brano da dove si era fermato', async () => {
    vi.useFakeTimers();
    const mode = createMode();

    await mode.start();
    await vi.advanceTimersByTimeAsync(12_000);

    mode.handleBuzz('Anna');
    expect(mode.getDisplayData()).toMatchObject({ phase: 'LISTEN', audioPlaying: false, buzzedPlayer: 'Anna' });

    mode.confirmWrong('Anna');
    const resumed = mode.getDisplayData();
    expect(resumed).toMatchObject({ phase: 'LISTEN', audioPlaying: true, buzzedPlayer: null });
    // Diciotto secondi rimasti: il brano non ricomincia da capo.
    expect(mode.getTimerValue()).toBe(18);
    expect(resumed.audioOffset).toBe(12);

    mode.cleanup();
  });

  it('sbagliare non toglie punti e chiude la manca solo per quella squadra', async () => {
    vi.useFakeTimers();
    const mode = createMode();

    await mode.start();
    await vi.advanceTimersByTimeAsync(5000);

    expect(mode.pointsFor(false, 0)).toBe(0);
    expect(mode.pointsFor(true, 0)).toBe(200);

    mode.handleBuzz('Anna');
    mode.confirmWrong('Anna');

    // Chi ha sbagliato non può riprenotarsi nella stessa manca.
    mode.handleBuzz('Anna');
    expect(mode.getDisplayData().buzzedPlayer).toBeNull();

    // Un'altra squadra sì: la prenotazione resta aperta fino alla fine.
    mode.handleBuzz('Bruno');
    expect(mode.getDisplayData().buzzedPlayer).toBe('Bruno');

    mode.cleanup();
  });

  it('la conferma corretta apre subito il reveal pulito dall’inizio del brano', async () => {
    vi.useFakeTimers();
    const mode = createMode();

    await mode.start();
    await vi.advanceTimersByTimeAsync(10_000);
    mode.handleBuzz('Bruno');
    mode.confirmCorrect('Bruno');

    expect(mode.getDisplayData()).toMatchObject({
      phase: 'REVEAL',
      revealed: true,
      audioPlaying: true,
      songTitle: 'Prima',
      phaseSeconds: 8,
      audioOffset: 0,
    });

    mode.cleanup();
  });

  it('dopo il reveal di 8 secondi parte la manca successiva', async () => {
    vi.useFakeTimers();
    const mode = createMode();

    await mode.start();
    await runToReveal(mode);

    expect(mode.getDisplayData()).toMatchObject({ manche: 1, phase: 'REVEAL', revealed: true });
    expect(mode.getDisplayData().songTitle).toBe('Prima');
    expect(mode.getDisplayData().artist).toBe('Artista A');

    await vi.advanceTimersByTimeAsync(REVEAL * 1000);

    expect(mode.getDisplayData()).toMatchObject({ manche: 2, phase: 'LISTEN', revealed: false });
    expect(mode.getDisplayData().previewUrl).toBe('/b.m4a');
    expect(mode.getDisplayData().songTitle).toBe('');
    expect(mode.getTimerValue()).toBe(30);

    mode.cleanup();
  });

  it('alla fine della quinta manca il round si chiude: non parte un sesto brano', async () => {
    vi.useFakeTimers();
    const mode = createMode();
    const timerEnds = (mode as any).timerEnds as () => number;
    const seen: string[] = [];

    await mode.start();
    for (let manche = 1; manche <= 5; manche++) {
      expect(mode.getDisplayData().manche).toBe(manche);
      await runToReveal(mode);
      seen.push(String(mode.getDisplayData().songTitle));
      await vi.advanceTimersByTimeAsync(REVEAL * 1000);
    }

    expect(timerEnds()).toBe(1);
    expect(mode.getDisplayData()).toMatchObject({ manche: 5, phase: 'IDLE', revealed: true });

    // Nessuna sesta manca, nemmeno lasciando passare altro tempo.
    await vi.advanceTimersByTimeAsync(120_000);
    expect(mode.getDisplayData().manche).toBe(5);
    expect(timerEnds()).toBe(1);

    // Cinque soluzioni, cinque artisti diversi.
    expect(new Set(seen).size).toBe(5);
    expect(seen).toEqual(['Prima', 'Seconda', 'Terza', 'Quarta', 'Quinta']);

    mode.cleanup();
  });

  it('il checkpoint riprende round, manca e secondi giusti', async () => {
    vi.useFakeTimers();
    const checkpoints: any[] = [];
    const mode = createMode(checkpoints);

    await mode.start();
    await vi.advanceTimersByTimeAsync(9000);

    const saved = checkpoints.at(-1);
    expect(saved.state).toMatchObject({ round: 2, theme: 'Rock', manche: 1, phase: 'LISTEN' });

    vi.useRealTimers();
    const restored = createMode();
    restored.restore(0, {
      revision: 1,
      state: {
        round: 2,
        theme: 'Rock',
        manche: 3,
        phase: 'LISTEN',
        secondsLeft: 30,
        savedAt: Date.now() - 4000,
        wrongPlayers: ['Anna'],
        revealed: false,
      },
    });

    expect(restored.getDisplayData()).toMatchObject({
      round: 2,
      theme: 'Rock',
      manche: 3,
      phase: 'LISTEN',
      previewUrl: '/c.m4a',
    });
    expect(restored.getTimerValue()).toBe(26);

    restored.cleanup();
    mode.cleanup();
  });
});
