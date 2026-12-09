import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AudioEngine } from './audio-engine';
import { SoundPlayer } from './sound-player';

/**
 * Il precaricamento dei sottofondi è best-effort: il file dell'atto che non è
 * ancora in cartella prende un 404, e quel 404 si ricorda. Senza la memoria il
 * file tornava a bussare a ogni round di tutta la serata.
 */
function player(): SoundPlayer {
  const engine = {
    context: () => ({ decodeAudioData: vi.fn() }),
    room: () => undefined,
    out: () => undefined,
  } as unknown as AudioEngine;
  return new SoundPlayer(engine, () => true);
}

/** Lascia girare la catena di promise del precaricamento. */
async function flush(): Promise<void> {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

describe('SoundPlayer — loop senza buchi', () => {
  function loopBuffer(): any {
    const sampleRate = 1000;
    const data = new Float32Array(4000);
    data.fill(0.5, 1000, 3000);
    return {
      numberOfChannels: 1,
      sampleRate,
      length: data.length,
      duration: data.length / sampleRate,
      getChannelData: () => data,
    };
  }

  function loopContext() {
    const sources: any[] = [];
    const context: any = {
      currentTime: 10,
      createBufferSource: () => {
        const source: any = {
          buffer: null,
          loop: false,
          loopStart: 0,
          loopEnd: 0,
          connect: vi.fn((node: any) => node),
          start: vi.fn(),
        };
        sources.push(source);
        return source;
      },
      createGain: () => ({
        gain: {
          value: 0,
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          cancelScheduledValues: vi.fn(),
        },
        connect: vi.fn((node: any) => node),
      }),
    };
    return { context, sources };
  }

  function audioWith(context: any): SoundPlayer {
    const engine = {
      context: () => context,
      room: () => ({}),
      out: () => ({}),
    } as unknown as AudioEngine;
    return new SoundPlayer(engine, () => true);
  }

  it('il sottofondo parte dopo il silenzio di testa e chiude il giro prima della coda muta', () => {
    const { context, sources } = loopContext();
    const audio = audioWith(context);
    (audio as any).buffers.set('assets/audio/loop/gioco-bomba.m4a', loopBuffer());

    audio.startBed('loop/gioco-bomba.m4a', 1, 0.1);

    const source = sources[0];
    expect(source.loop).toBe(true);
    expect(source.loopStart).toBeCloseTo(1, 5);
    expect(source.loopEnd).toBeCloseTo(3, 5);
    expect(source.start).toHaveBeenCalledWith(10, 1);
  });

  it('anche il loop di un evento riparte dalla parte udibile', () => {
    const { context, sources } = loopContext();
    const audio = audioWith(context);
    (audio as any).buffers.set('assets/audio/attesa/clock.m4a', loopBuffer());

    audio.startLoop('clock');

    const source = sources[0];
    expect(source.loopStart).toBeCloseTo(1, 5);
    expect(source.loopEnd).toBeCloseTo(3, 5);
    expect(source.start).toHaveBeenCalledWith(0, 1);
    expect(audio.loopPosition('clock')).toBeCloseTo(1, 5);

    context.currentTime = 11;
    expect(audio.loopPosition('clock')).toBeCloseTo(2, 5);
  });

  it('riparte da un offset dentro la finestra utile', () => {
    const { context, sources } = loopContext();
    const audio = audioWith(context);
    (audio as any).buffers.set('assets/audio/attesa/clock.m4a', loopBuffer());

    audio.startLoop('clock', 1, {}, 2);

    const source = sources[0];
    expect(source.start).toHaveBeenCalledWith(0, 2);
    expect(audio.loopPosition('clock')).toBeCloseTo(2, 5);
  });
});

describe('SoundPlayer — precaricamento dei sottofondi', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Una risposta che non è un file: serve a provare il 404 e i guasti. */
  function reply(status: number) {
    return vi.fn(() => Promise.resolve({
      ok: status >= 200 && status < 300,
      status,
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
    }));
  }

  it('un 404 non si ripete a ogni richiesta di precaricamento', async () => {
    const fetchMock = vi.fn(() => Promise.resolve({
      ok: false,
      status: 404,
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
    }));
    vi.stubGlobal('fetch', fetchMock);
    const audio = player();

    audio.warmBed('loop/atto-3.m4a');
    await flush();
    audio.warmBed('loop/atto-3.m4a');
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('assets/audio/loop/atto-3.m4a');
  });

  it('un file già in memoria non viene richiesto di nuovo', async () => {
    const fetchMock = reply(404);
    vi.stubGlobal('fetch', fetchMock);
    const audio = player();

    audio.warmBed('loop/gioco-bomba.m4a');
    await flush();
    audio.warmBed('loop/gioco-bomba.m4a');
    audio.warmBed('loop/gioco-bomba.m4a');
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('un errore di rete non zittisce il loop: al giro dopo si riprova', async () => {
    const fetchMock = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    vi.stubGlobal('fetch', fetchMock);
    const audio = player();

    // Wi-Fi caduto proprio mentre l'atto si apriva.
    audio.warmBed('loop/atto-3.m4a');
    await flush();
    // Tornata la rete il round successivo ci riprova.
    audio.warmBed('loop/atto-3.m4a');
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('un 500 non vale come file assente', async () => {
    const fetchMock = reply(500);
    vi.stubGlobal('fetch', fetchMock);
    const audio = player();

    audio.warmBed('loop/gioco-tennis.m4a');
    await flush();
    audio.warmBed('loop/gioco-tennis.m4a');
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
