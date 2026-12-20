import { vi } from 'vitest';

import { MusicMode, MUSIC_ROUND_SECONDS } from './music.mode';
import { GAME_DEADLINES, GAME_TIMINGS } from '../../../shared/models/game-timings';

const SONGS = [
  { title: 'Prima', artist: 'Artista A', year: '1990', previewUrl: '/a.m4a', albumCover: '/a.jpg' },
  { title: 'Seconda', artist: 'Artista B', year: '1995', previewUrl: '/b.m4a', albumCover: '/b.jpg' },
  { title: 'Terza', artist: 'Artista C', year: '2001', previewUrl: '/c.m4a', albumCover: '/c.jpg' },
  { title: 'Quarta', artist: 'Artista D', year: '2010', previewUrl: '/d.m4a', albumCover: '/d.jpg' },
  { title: 'Quinta', artist: 'Artista E', year: '2020', previewUrl: '/e.m4a', albumCover: '/e.jpg' },
];

const LISTEN = GAME_TIMINGS.MUSIC.listenSeconds[0];
const REVEAL = GAME_TIMINGS.MUSIC.revealSeconds;
const FADE_OUT = GAME_TIMINGS.MUSIC.fadeOutSeconds;
const BREATH = GAME_TIMINGS.MUSIC.breathSeconds;
const FADE_IN = GAME_TIMINGS.MUSIC.fadeInSeconds;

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

async function runToFade(mode: MusicMode): Promise<void> {
  await runToReveal(mode);
  await vi.advanceTimersByTimeAsync(REVEAL * 1000);
}

async function runToNextManche(mode: MusicMode): Promise<void> {
  await runToFade(mode);
  await vi.advanceTimersByTimeAsync(FADE_OUT * 1000);
  await vi.advanceTimersByTimeAsync(BREATH * 1000);
}

describe('MusicMode — un round da cinque manche', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('NF-02: i tempi stanno in game-timings.ts e il round dura 245 s', () => {
    expect(GAME_TIMINGS.MUSIC.revealSeconds).toBe(16);
    expect(GAME_TIMINGS.MUSIC.fadeOutSeconds).toBeGreaterThanOrEqual(1.5);
    expect(GAME_TIMINGS.MUSIC.fadeOutSeconds).toBeLessThanOrEqual(2);
    expect(GAME_TIMINGS.MUSIC.breathSeconds).toBe(1.5);
    expect(GAME_TIMINGS.MUSIC.fadeInSeconds).toBe(0.3);
    expect(FADE_OUT).toBe(GAME_TIMINGS.MUSIC.fadeOutSeconds);
    expect(BREATH).toBe(GAME_TIMINGS.MUSIC.breathSeconds);
    expect(FADE_IN).toBe(GAME_TIMINGS.MUSIC.fadeInSeconds);
    expect(MUSIC_ROUND_SECONDS).toBe(245);
    expect(MUSIC_ROUND_SECONDS).toBe(
      GAME_TIMINGS.MUSIC.manches * (LISTEN + REVEAL + FADE_OUT) + (GAME_TIMINGS.MUSIC.manches - 1) * BREATH,
    );
    expect(GAME_DEADLINES.MUSIC.roundSeconds).toBe(MUSIC_ROUND_SECONDS);
    expect(GAME_DEADLINES.MUSIC.mancheSeconds).toBe(LISTEN);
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

  it('sbagliare costa 50 punti e chiude la manca solo per quella squadra', async () => {
    vi.useFakeTimers();
    const mode = createMode();

    await mode.start();
    await vi.advanceTimersByTimeAsync(5000);

    expect(mode.pointsFor(false, 0)).toBe(-50);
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
      phaseSeconds: 16,
      audioOffset: 0,
    });

    // Regressione PP-08: la pausa della prenotazione non deve fermare il
    // reveal appena confermato (l'intervallo di fase legge isPaused).
    await vi.advanceTimersByTimeAsync(REVEAL * 1000);
    expect(mode.getDisplayData()).toMatchObject({ manche: 1, phase: 'FADE', revealed: true });

    mode.cleanup();
  });

  it('NF-02: il reveal dura 16 s, poi 1,8 s di fade, 1,5 s di respiro e la manca dopo', async () => {
    vi.useFakeTimers();
    const mode = createMode();

    await mode.start();
    await runToReveal(mode);

    expect(mode.getDisplayData()).toMatchObject({
      manche: 1,
      phase: 'REVEAL',
      phaseSeconds: REVEAL,
      audioPlaying: true,
      revealed: true,
      songTitle: 'Prima',
      artist: 'Artista A',
    });
    await vi.advanceTimersByTimeAsync(REVEAL * 1000 - 1);
    expect(mode.getDisplayData().phase).toBe('REVEAL');
    await vi.advanceTimersByTimeAsync(1);

    // A fine reveal la canzone sfuma: l'audio resta acceso, il reveal a schermo.
    expect(mode.getDisplayData()).toMatchObject({
      manche: 1,
      phase: 'FADE',
      phaseSeconds: FADE_OUT,
      audioPlaying: true,
      revealed: true,
      songTitle: 'Prima',
    });
    expect(mode.getDisplayData().audioOffset).toBeCloseTo(REVEAL, 2);

    await vi.advanceTimersByTimeAsync(FADE_OUT * 1000);

    // Respiro: silenzio del brano, letto d'atto, soluzione ancora a schermo.
    expect(mode.getDisplayData()).toMatchObject({
      manche: 1,
      phase: 'BREATH',
      phaseSeconds: BREATH,
      audioPlaying: false,
      revealed: true,
      songTitle: 'Prima',
    });

    await vi.advanceTimersByTimeAsync(BREATH * 1000);

    expect(mode.getDisplayData()).toMatchObject({
      manche: 2,
      phase: 'LISTEN',
      phaseSeconds: LISTEN,
      audioPlaying: true,
      revealed: false,
    });
    expect(mode.getDisplayData().previewUrl).toBe('/b.m4a');
    expect(mode.getDisplayData().songTitle).toBe('');
    expect(mode.getTimerValue()).toBe(30);

    mode.cleanup();
  });

  it('NF-02: la pausa durante il fade congela il tempo e riprende senza salti', async () => {
    vi.useFakeTimers();
    const mode = createMode();

    await mode.start();
    await runToFade(mode);
    await vi.advanceTimersByTimeAsync(600);

    const prima = mode.getDisplayData();
    expect(prima.phase).toBe('FADE');
    expect(prima.audioPlaying).toBe(true);
    const rimanente = prima.phaseRemainingMs;
    expect(rimanente).toBeGreaterThan(1000);
    expect(rimanente).toBeLessThan(1300);

    mode.pause();
    const inPausa = mode.getDisplayData();
    expect(inPausa).toMatchObject({ phase: 'FADE', audioPlaying: false, revealed: true });
    expect(inPausa.phaseRemainingMs).toBe(rimanente);
    expect(inPausa.timer).toBe(prima.timer);

    // La pausa non consuma il fade.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(mode.getDisplayData()).toMatchObject({ phase: 'FADE', phaseRemainingMs: rimanente });

    mode.resume();
    const ripreso = mode.getDisplayData();
    expect(ripreso).toMatchObject({ phase: 'FADE', audioPlaying: true, revealed: true });
    expect(ripreso.phaseRemainingMs).toBe(rimanente);

    await vi.advanceTimersByTimeAsync(rimanente - 1);
    expect(mode.getDisplayData().phase).toBe('FADE');
    await vi.advanceTimersByTimeAsync(1);
    expect(mode.getDisplayData().phase).toBe('BREATH');

    mode.cleanup();
  });

  it('NF-02: il checkpoint riprende durante fade e respiro con i millisecondi salvati', () => {
    vi.useFakeTimers();
    const checkpoints: any[] = [];
    const mode = createMode(checkpoints);
    return (async () => {
      await mode.start();
      await runToFade(mode);
      await vi.advanceTimersByTimeAsync(500);
      mode.pause();
      const saved = checkpoints.at(-1);
      expect(saved.state).toMatchObject({ manche: 1, phase: 'FADE', revealed: true });
      expect(saved.state.remainingMs).toBeGreaterThan(1000);
      expect(saved.state.remainingMs).toBeLessThan(1400);

      const restored = createMode();
      restored.restore(0, {
        revision: 1,
        state: {
          ...saved.state,
          savedAt: Date.now() - 200,
        },
      });
      const after = restored.getDisplayData();
      expect(after).toMatchObject({
        manche: 1,
        phase: 'FADE',
        phaseSeconds: FADE_OUT,
        audioPlaying: true,
        revealed: true,
        previewUrl: '/a.m4a',
        songTitle: 'Prima',
      });
      expect(after.phaseRemainingMs).toBe(saved.state.remainingMs - 200);
      expect(after.audioOffset).toBeCloseTo(REVEAL + (FADE_OUT * 1000 - after.phaseRemainingMs) / 1000, 3);

      restored.cleanup();
      mode.cleanup();
    })();
  });

  it('NF-02: ripristinare durante il respiro non riaccende l’audio e passa alla manca dopo', async () => {
    vi.useFakeTimers();
    const mode = createMode();

    await mode.start();
    const now = Date.now();
    mode.restore(0, {
      revision: 1,
      state: {
        round: 2,
        theme: 'Rock',
        manche: 1,
        phase: 'BREATH',
        secondsLeft: 2,
        remainingMs: 1500,
        savedAt: now - 300,
        wrongPlayers: [],
        revealed: true,
      },
    });
    const breath = mode.getDisplayData();
    expect(breath).toMatchObject({
      manche: 1,
      phase: 'BREATH',
      phaseSeconds: BREATH,
      audioPlaying: false,
      revealed: true,
      songTitle: 'Prima',
    });
    expect(breath.phaseRemainingMs).toBe(1200);

    await vi.advanceTimersByTimeAsync(1199);
    expect(mode.getDisplayData().phase).toBe('BREATH');
    await vi.advanceTimersByTimeAsync(1);
    expect(mode.getDisplayData()).toMatchObject({ manche: 2, phase: 'LISTEN', audioPlaying: true });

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
      expect(mode.getDisplayData().phase).toBe('FADE');
      await vi.advanceTimersByTimeAsync(FADE_OUT * 1000);
      if (manche < 5) {
        expect(mode.getDisplayData().phase).toBe('BREATH');
        await vi.advanceTimersByTimeAsync(BREATH * 1000);
      }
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

  it('PP-08: con timer rallentati la fase cambia al tick successivo recuperando il tempo reale', async () => {
    vi.useFakeTimers();
    const mode = createMode();

    await mode.start();
    expect(mode.getDisplayData().phase).toBe('LISTEN');

    // Simula un timer di pagina rallentato: passano 30,05 s reali ma arriva
    // un solo tick del controllo. La fase deve cambiare subito, non contare i tick.
    vi.setSystemTime(Date.now() + 30_050);
    await vi.advanceTimersByTimeAsync(200);

    expect(mode.getDisplayData().phase).toBe('REVEAL');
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
