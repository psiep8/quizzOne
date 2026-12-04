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
    campaign: 'Bauli — A Natale puoi',
  },
  { title: 'Seconda', artist: 'Artista B', year: '1995', previewUrl: '/b.m4a' },
  { title: 'Terza', artist: 'Artista C', year: '2001', previewUrl: '/c.m4a' },
  { title: 'Quarta', artist: 'Artista D', year: '2010', previewUrl: '/d.m4a' },
  { title: 'Quinta', artist: 'Artista E', year: '2020', previewUrl: '/e.m4a' },
];

const LISTEN_1 = GAME_TIMINGS.MUSIC.listenSeconds[0];
const LISTEN_2 = GAME_TIMINGS.MUSIC.listenSeconds[1];
const BUZZ = GAME_TIMINGS.MUSIC.buzzSeconds;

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
  await vi.advanceTimersByTimeAsync(LISTEN_1 * 1000);
  await vi.advanceTimersByTimeAsync(BUZZ * 1000);
  await vi.advanceTimersByTimeAsync(LISTEN_2 * 1000);
  await vi.advanceTimersByTimeAsync(BUZZ * 1000);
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

  it('il timbro del reveal dice la forma dell’opera', () => {
    expect(workKindLabel('film')).toBe('DAL FILM');
    expect(workKindLabel('serie')).toBe('DALLA SERIE');
    expect(workKindLabel('cartone')).toBe('DAL CARTONE');
    expect(workKindLabel('')).toBe('SOLUZIONE');
    expect(workKindLabel(undefined)).toBe('SOLUZIONE');
  });
});

describe('Musica «Pubblicità»', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('chiede la pubblicità e rivela la campagna solo alla soluzione', async () => {
    vi.useFakeTimers();
    const mode = createMode('Pubblicità');
    await mode.start();

    expect(mode.getDisplayData().question).toBe('A quale pubblicità è associato questo brano?');
    expect(mode.getDisplayData().kicker).toBe('INDOVINA LA PUBBLICITÀ');
    expect(mode.getDisplayData().campaign).toBe('');
    expect(mode.currentSolution()).toBe('Bauli — A Natale puoi');

    await runToReveal(mode);
    const revealed = mode.getDisplayData();
    expect(revealed.revealed).toBe(true);
    expect(revealed.campaign).toBe('Bauli — A Natale puoi');
    expect(revealed.songTitle).toBe('My Heart Will Go On');
  });
});
