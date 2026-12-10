import { afterEach, describe, expect, it, vi } from 'vitest';

import { campaignParts, MusicMode } from './music.mode';
import { GAME_TIMINGS } from '../../../shared/models/game-timings';

/**
 * F-2 — Pubblicità.
 *
 * La domanda è «Da quale pubblicità?» e la soluzione è la campagna: la marca
 * va in grande, canzone e artista restano sotto. La campagna arriva al mode
 * solo nel payload della TV: i telefoni non la ricevono (cleanValue del server).
 */
const SONGS = [
  {
    title: 'Come prima',
    artist: 'Tony Dallara',
    year: '1957',
    previewUrl: '/a.m4a',
    campaign: 'Coca-Cola — «Pool Boy», Taste the Feeling (2017)',
  },
  { title: 'Seconda', artist: 'Artista B', year: '2008', previewUrl: '/b.m4a' },
  { title: 'Terza', artist: 'Artista C', year: '2009', previewUrl: '/c.m4a' },
  { title: 'Quarta', artist: 'Artista D', year: '2010', previewUrl: '/d.m4a' },
  { title: 'Quinta', artist: 'Artista E', year: '2011', previewUrl: '/e.m4a' },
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
    themes: ['Pubblicità', 'Rock'],
    songs: SONGS,
  });
  return mode;
}

async function runToReveal(mode: MusicMode): Promise<void> {
  await vi.advanceTimersByTimeAsync(LISTEN * 1000);
}

describe('F-2 — Musica «Pubblicità»', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('la domanda diventa «Da quale pubblicità?» solo in quel tema', async () => {
    vi.useFakeTimers();
    const ad = createMode('Pubblicità');
    await ad.start();
    expect(ad.getDisplayData().question).toBe('Da quale pubblicità?');
    expect(ad.getDisplayData().kicker).toBe('PUBBLICITÀ');

    const rock = createMode('Rock');
    await rock.start();
    expect(rock.getDisplayData().question).toBe('Indovina la canzone!');
    expect(rock.getDisplayData().kicker).toBe('INDOVINA LA CANZONE');
  });

  it('la campagna non c’è prima del reveal e c’è dopo', async () => {
    vi.useFakeTimers();
    const mode = createMode('Pubblicità');
    await mode.start();
    expect(mode.getDisplayData().campaign).toBe('');

    await runToReveal(mode);
    const revealed = mode.getDisplayData();
    expect(revealed.revealed).toBe(true);
    expect(revealed.campaign).toBe('Coca-Cola — «Pool Boy», Taste the Feeling (2017)');
    // Il brano resta la seconda informazione, non sparisce.
    expect(revealed.songTitle).toBe('Come prima');
  });

  it('la regia vede la campagna come soluzione, non il titolo del brano', async () => {
    vi.useFakeTimers();
    const mode = createMode('Pubblicità');
    await mode.start();
    expect(mode.currentSolution()).toBe('Coca-Cola — «Pool Boy», Taste the Feeling (2017)');
    mode.cleanup();
  });

  it('la campagna si divide in marca e claim per il reveal', () => {
    expect(campaignParts('Coca-Cola — «Pool Boy», Taste the Feeling (2017)')).toEqual({
      brand: 'Coca-Cola',
      detail: '«Pool Boy», Taste the Feeling (2017)',
    });
    expect(campaignParts('Apple — iPod nano «1234» (2007)').brand).toBe('Apple');
    expect(campaignParts('')).toEqual({ brand: '', detail: '' });
    expect(campaignParts(undefined)).toEqual({ brand: '', detail: '' });
  });
});
