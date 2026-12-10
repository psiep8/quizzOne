import { afterEach, describe, expect, it, vi } from 'vitest';

import { MusicMode, workKindLabel } from './music.mode';
import { GAME_TIMINGS } from '../../../shared/models/game-timings';

const SONGS = [
  {
    title: 'My Heart Will Go On',
    artist: 'Céline Dion',
    year: '1997',
    previewUrl: '/a.m4a',
    albumCover: '/a.jpg',
    work: 'Titanic',
    workKind: 'film',
  },
  { title: 'Seconda', artist: 'Artista B', year: '1995', previewUrl: '/b.m4a' },
  { title: 'Terza', artist: 'Artista C', year: '2001', previewUrl: '/c.m4a' },
  { title: 'Quarta', artist: 'Artista D', year: '2010', previewUrl: '/d.m4a' },
  { title: 'Quinta', artist: 'Artista E', year: '2020', previewUrl: '/e.m4a' },
];

const LISTEN = GAME_TIMINGS.MUSIC.listenSeconds[0];

function createMode(theme: string): MusicMode {
  const mode = new MusicMode();
  mode.setConfig({
    type: 'MUSIC',
    payload: {},
    gameId: 1,
    activePlayers: ['Anna', 'Bruno'],
    onTimerTick: () => undefined,
    onTvCheckpoint: () => undefined,
    onTimerEnd: () => undefined,
  });
  mode.initialize({
    type: 'MUSIC',
    round: 1,
    theme,
    themes: ['Colonne sonore', 'Rock'],
    songs: SONGS,
  });
  return mode;
}

async function runToReveal(mode: MusicMode): Promise<void> {
  await vi.advanceTimersByTimeAsync(LISTEN * 1000);
}

describe('T-5 — Musica «Colonne sonore»', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('la domanda diventa «Da quale film, serie o cartone?» solo in quel tema', async () => {
    vi.useFakeTimers();
    const soundtrack = createMode('Colonne sonore');
    await soundtrack.start();
    expect(soundtrack.getDisplayData().question).toBe('Da quale film, serie o cartone?');
    expect(soundtrack.getDisplayData().kicker).toBe('COLONNE SONORE');

    const rock = createMode('Rock');
    await rock.start();
    expect(rock.getDisplayData().question).toBe('Indovina la canzone!');
    expect(rock.getDisplayData().kicker).toBe('INDOVINA LA CANZONE');
  });

  it('l’opera non c’è prima del reveal e c’è dopo', async () => {
    vi.useFakeTimers();
    const mode = createMode('Colonne sonore');
    await mode.start();
    expect(mode.getDisplayData().work).toBe('');
    expect(mode.getDisplayData().workKind).toBe('');

    await runToReveal(mode);
    const revealed = mode.getDisplayData();
    expect(revealed.revealed).toBe(true);
    expect(revealed.work).toBe('Titanic');
    expect(revealed.workKind).toBe('film');
    // Il brano resta la seconda informazione, non sparisce.
    expect(revealed.songTitle).toBe('My Heart Will Go On');
  });

  it('la regia vede l’opera come soluzione, non il titolo del brano', async () => {
    vi.useFakeTimers();
    const mode = createMode('Colonne sonore');
    await mode.start();
    expect(mode.currentSolution()).toBe('Titanic');
    mode.cleanup();
  });

  it('il timbro del reveal dice la forma dell’opera', () => {
    expect(workKindLabel('film')).toBe('DAL FILM');
    expect(workKindLabel('serie')).toBe('DALLA SERIE');
    expect(workKindLabel('cartone')).toBe('DAL CARTONE');
    expect(workKindLabel('')).toBe('SOLUZIONE');
    expect(workKindLabel(undefined)).toBe('SOLUZIONE');
  });
});
