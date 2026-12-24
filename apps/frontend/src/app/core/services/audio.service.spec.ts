import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AUDIO_EVENTS } from './audio-catalog';
import { AudioService, seekAudioWhenReady } from './audio.service';

/**
 * La pausa della TV deve zittire tutto, non solo il tappeto: la musica si ferma
 * e il rotolamento delle Biglie smette, ma torna solo se una gara era davvero in
 * corso. Qui il player è un finto: si guardano le chiamate, non l'audio.
 */
describe('AudioService — pausa della TV', () => {
  let audio: AudioService;
  let calls: string[];
  let marbleInOnda: boolean;

  beforeEach(() => {
    audio = new AudioService();
    calls = [];
    marbleInOnda = false;
    const player = (audio as unknown as { player: Record<string, unknown> }).player;
    player['startBed'] = (file: string) => calls.push(`start-bed:${file}`);
    player['stopBed'] = () => calls.push('stop-bed');
    player['startLoop'] = (event: string) => calls.push(`start-loop:${event}`);
    player['stopLoop'] = (event: string) => calls.push(`stop-loop:${event}`);
    player['isLooping'] = (event: string) => event === 'marbleRoll' && marbleInOnda;
    player['stopOneShots'] = () => calls.push('stop-one-shots');
    player['play'] = (event: string) => {
      calls.push(`play:${event}`);
      return true;
    };
  });

  it('ricorda i colpi di ticchettio per la diagnostica (N-07b)', () => {
    vi.useFakeTimers();
    try {
      for (let i = 0; i < 6; i++) {
        // `restart` scavalca la distanza minima: qui si conta, non si suona.
        audio.play('tick', 0, 0, true);
        vi.advanceTimersByTime(100);
      }

      expect(audio.recentTicks()).toHaveLength(6);
    } finally {
      vi.useRealTimers();
    }
  });

  it('in pausa ferma musica e rotolamento', () => {
    audio.setGameBed('BIGLIE');
    audio.startMarbleBed('neve');
    marbleInOnda = true;
    calls.length = 0;

    audio.pauseBeds();

    expect(calls).toContain('stop-bed');
    expect(calls).toContain('stop-loop:marbleRoll');
  });

  it('la pausa zittisce anche gli effetti lunghi già partiti, come il giro della roulette', () => {
    // F-05: il tac-tac del Casino è un effetto lungo già in onda; la pausa
    // fermava i loop ma non lui, e continuava a suonare a sala ferma.
    calls.length = 0;

    audio.pauseBeds();

    expect(calls).toContain('stop-one-shots');
  });

  it('alla ripresa riaccende il rotolamento solo se una gara era in corso', () => {
    audio.setGameBed('BIGLIE');
    audio.startMarbleBed('neve');
    marbleInOnda = true;
    audio.pauseBeds();
    calls.length = 0;
    marbleInOnda = false;

    audio.resumeBeds();

    expect(calls).toContain('start-bed:loop/gioco-biglie.m4a');
    expect(calls).toContain('start-loop:marbleRoll');
  });

  it('senza una gara in corso la ripresa riporta solo la musica', () => {
    audio.setGameBed('QUIZ');
    calls.length = 0;

    audio.pauseBeds();
    calls.length = 0;
    audio.resumeBeds();

    expect(calls).toContain('start-bed:loop/lobby.m4a');
    expect(calls).not.toContain('start-loop:marbleRoll');
  });

  it('in pausa nessun effetto parte, e alla ripresa ripartono', () => {
    calls.length = 0;
    audio.pauseBeds();

    expect(audio.play('gong')).toBe(false);
    expect(calls).not.toContain('play:gong');

    audio.resumeBeds();
    calls.length = 0;

    expect(audio.play('gong')).toBe(true);
    expect(calls).toContain('play:gong');
  });

  it('in pausa il cambio di sottofondo non fa partire il nuovo file', () => {
    audio.setGameBed('QUIZ');
    audio.pauseBeds();
    calls.length = 0;

    audio.setGameBed('BOMBA');

    expect(calls.filter((call) => call.startsWith('start-bed'))).toEqual([]);

    calls.length = 0;
    audio.resumeBeds();

    expect(calls).toContain('start-bed:loop/gioco-bomba.m4a');
  });

  it('in pausa clock e battito restano fermi', () => {
    audio.pauseBeds();
    calls.length = 0;

    audio.startClock();
    audio.startHeartbeat(0.8);

    expect(calls.filter((call) => call.startsWith('start-loop'))).toEqual([]);
  });
});

/**
 * «FERMA TUTTO» dalla regia deve zittire la sala per davvero: prima fermava
 * solo battito e orologio, e il sottofondo continuava a girare. Il player è un
 * finto anche qui: si guarda l'ordine delle chiamate, non l'audio.
 */
describe('AudioService — silenzio dalla regia', () => {
  let audio: AudioService;
  let calls: string[];

  beforeEach(() => {
    audio = new AudioService();
    calls = [];
    const player = (audio as unknown as { player: Record<string, unknown> }).player;
    player['startBed'] = (file: string) => calls.push(`start-bed:${file}`);
    player['stopBed'] = () => calls.push('stop-bed');
    player['startLoop'] = (event: string, level: number) =>
      calls.push(`start-loop:${event}:${level}`);
    player['stopLoop'] = (event: string) => calls.push(`stop-loop:${event}`);
    player['stopOneShots'] = () => calls.push('stop-one-shots');
    player['isLooping'] = () => false;
  });

  it('ferma sottofondo, rotolamento, orologio, battito ed effetti', () => {
    audio.setGameBed('BIGLIE');
    audio.startMarbleBed('neve');
    audio.startClock();
    audio.startHeartbeat(0.5);
    calls.length = 0;

    audio.stopAll();

    expect(calls).toEqual([
      'stop-loop:heartbeat',
      'stop-loop:clock',
      'stop-loop:marbleRoll',
      'stop-bed',
      'stop-one-shots',
    ]);
  });

  it('l’orologio suona al livello della bilanciatura', () => {
    audio.startClock();

    expect(calls).toContain(`start-loop:clock:${AUDIO_EVENTS.clock.volume}`);
    expect(AUDIO_EVENTS.clock.volume).toBeLessThan(1);
  });
});

/**
 * Musica e Time Buzzer non vogliono un tappeto sotto: il loro sottofondo è il
 * silenzio, non il jazz della lobby abbassato.
 */
describe('AudioService — giochi muti', () => {
  let audio: AudioService;
  let calls: string[];

  const started = () => calls.filter((call) => call.startsWith('start-bed'));

  beforeEach(() => {
    audio = new AudioService();
    calls = [];
    const player = (audio as unknown as { player: Record<string, unknown> }).player;
    player['startBed'] = (file: string) => calls.push(`start-bed:${file}`);
    player['stopBed'] = () => calls.push('stop-bed');
    player['startLoop'] = (event: string) => calls.push(`start-loop:${event}`);
    player['stopLoop'] = (event: string) => calls.push(`stop-loop:${event}`);
    player['isLooping'] = () => false;
  });

  it('Musica spegne il sottofondo invece di suonare la lobby', () => {
    audio.setGameBed('TIMELINE');
    calls.length = 0;

    audio.setGameBed('MUSIC');

    expect(calls).toContain('stop-bed');
    expect(started()).toEqual([]);
  });

  it('FF-09: il Time Buzzer resta muto anche dopo un altro gioco', () => {
    audio.setGameBed('BOMBA');
    calls.length = 0;

    audio.setGameBed('TIME_BUZZER');

    // Nessun tappeto sotto il gioco: si sentono solo prenotazione ed esito.
    expect(started()).toEqual([]);
    expect(calls).toContain('stop-bed');
  });

  it('dopo la pausa un gioco muto resta muto', () => {
    audio.setGameBed('MUSIC');
    calls.length = 0;

    audio.pauseBeds();
    calls.length = 0;
    audio.resumeBeds();

    expect(started()).toEqual([]);
  });

  it('uscendo dalla Musica il sottofondo torna', () => {
    audio.setGameBed('MUSIC');
    calls.length = 0;

    audio.setGameBed('QUIZ');

    expect(started()).toEqual(['start-bed:loop/lobby.m4a']);
  });

  it('NF-02: il respiro accende il letto d\'atto e il ritorno in Musica lo rispegne', () => {
    audio.setActBed(2);
    audio.setGameBed('MUSIC');
    calls.length = 0;

    audio.startMusicBreath();
    expect(started()).toEqual(['start-bed:loop/atto-2.m4a']);
    calls.length = 0;

    audio.startMusicBreath();
    expect(calls).toEqual([]);

    audio.stopMusicBreath();
    expect(calls).toContain('stop-bed');
    expect(started()).toEqual([]);
  });

  it('NF-02: un gioco nuovo azzera il respiro e non si fa sostituire il proprio letto', () => {
    audio.setActBed(2);
    audio.setGameBed('MUSIC');
    audio.startMusicBreath();
    calls.length = 0;

    audio.setGameBed('BIGLIE');
    expect(started()).toEqual(['start-bed:loop/gioco-biglie.m4a']);
    calls.length = 0;

    // Se il respiro fosse rimasto acceso, il cambio atto sostituirebbe il loop
    // delle Biglie con il letto d'atto.
    audio.setActBed(3);
    expect(started()).toEqual([]);
  });
});

class FakeSharedAudio {
  static instances: FakeSharedAudio[] = [];
  static blocked = false;

  src = '';
  loop = false;
  paused = true;
  currentTime = 0;
  preload = '';
  volume = 1;
  playCalls = 0;
  pauseCalls = 0;
  listeners = new Map<string, Array<() => void>>();

  constructor() {
    FakeSharedAudio.instances.push(this);
  }

  play(): Promise<void> {
    this.playCalls++;
    if (FakeSharedAudio.blocked) {
      return Promise.reject(Object.assign(new Error('play bloccato'), { name: 'NotAllowedError' }));
    }
    this.paused = false;
    return Promise.resolve();
  }

  pause(): void {
    this.pauseCalls++;
    this.paused = true;
  }

  muted = false;
  error: unknown = null;
  load(): void {}

  addEventListener(type: string, callback: () => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(callback);
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, callback: () => void): void {
    const list = this.listeners.get(type) ?? [];
    this.listeners.set(type, list.filter((item) => item !== callback));
  }
}

/**
 * PP-03: anteprima musicale con un solo elemento <audio>, loop, duck del letto,
 * blocco del browser segnalato e ripresa allo sblocco.
 */
describe('AudioService — anteprima musicale condivisa', () => {
  let audio: AudioService;
  let levels: number[];
  let originalAudio: typeof Audio;

  beforeEach(() => {
    FakeSharedAudio.instances = [];
    FakeSharedAudio.blocked = false;
    originalAudio = window.Audio;
    Object.defineProperty(window, 'Audio', { value: FakeSharedAudio, configurable: true });
    audio = new AudioService();
    levels = [];
    const player = (audio as unknown as { player: Record<string, unknown> }).player;
    player['startBed'] = () => undefined;
    player['stopBed'] = () => undefined;
    player['setBedLevel'] = (level: number) => levels.push(level);
    player['startLoop'] = () => undefined;
    player['stopLoop'] = () => undefined;
    player['stopOneShots'] = () => undefined;
  });

  afterEach(() => {
    Object.defineProperty(window, 'Audio', { value: originalAudio, configurable: true });
  });

  it('riusa un solo elemento <audio> per tutte le anteprime, in loop', async () => {
    await expect(audio.playPreview('/media/music/a.m4a', { loop: true })).resolves.toBe(true);
    const first = FakeSharedAudio.instances[0];
    expect(FakeSharedAudio.instances).toHaveLength(1);
    expect(first.loop).toBe(true);
    expect(first.paused).toBe(false);
    expect(first.src).toContain('/media/music/a.m4a');
    expect(audio.previewPlaying()).toBe(true);

    audio.stopPreview();
    expect(first.paused).toBe(true);
    expect(audio.previewPlaying()).toBe(false);

    await audio.playPreview('/media/music/b.m4a', { loop: true });
    expect(FakeSharedAudio.instances).toHaveLength(1);
    expect(FakeSharedAudio.instances[0].src).toContain('/media/music/b.m4a');
  });

  it('abbassa il letto mentre suona l’anteprima e lo riporta alla fermata', async () => {
    audio.setGameBed('AZZARDO');
    levels = [];

    await audio.playPreview('/media/music/a.m4a', { loop: true });
    expect(levels.at(-1)).toBeCloseTo(0.9 * Math.pow(10, -12 / 20), 3);

    audio.stopPreview();
    expect(levels.at(-1)).toBeCloseTo(0.9, 3);
  });

  it('segnala il blocco del browser e riprova l’anteprima allo sblocco', async () => {
    FakeSharedAudio.blocked = true;

    await expect(audio.playPreview('/media/music/a.m4a', { loop: true })).resolves.toBe(false);
    expect(audio.audioBlocked()).toBe(true);
    expect(audio.audioBlockReason()).toContain('NotAllowedError');
    expect(audio.unlocked()).toBe(false);
    expect(audio.previewPlaying()).toBe(false);

    FakeSharedAudio.blocked = false;
    await expect(audio.unlock()).resolves.toBe(true);
    await vi.waitFor(() => expect(audio.previewPlaying()).toBe(true));
    expect(audio.audioBlocked()).toBe(false);
    expect(audio.audioBlockReason()).toBeNull();
    expect(audio.unlocked()).toBe(true);
    expect(FakeSharedAudio.instances).toHaveLength(1);
    expect(FakeSharedAudio.instances[0].src).toContain('/media/music/a.m4a');
  });

  it('la pausa TV ferma l’anteprima e la ripresa la riaccende se ancora in onda', async () => {
    await audio.playPreview('/media/music/a.m4a', { loop: true });

    audio.pauseBeds();
    expect(audio.previewPlaying()).toBe(false);

    audio.resumeBeds();
    await vi.waitFor(() => expect(audio.previewPlaying()).toBe(true));

    audio.stopPreview();
    audio.pauseBeds();
    audio.resumeBeds();
    await Promise.resolve();
    expect(audio.previewPlaying()).toBe(false);
  });

  it('stopAll e cambio proprietario fermano l’anteprima', async () => {
    audio.setOwner('round:1:AZZARDO');
    await audio.playPreview('/media/music/a.m4a', { loop: true });
    audio.stopAll();
    expect(audio.previewPlaying()).toBe(false);

    await audio.playPreview('/media/music/b.m4a', { loop: true });
    audio.setOwner('round:2:QUIZ');
    expect(audio.previewPlaying()).toBe(false);
  });

  it('PP-06: la clip Karaoke usa l’elemento condiviso del servizio e si spegne col proprietario', async () => {
    const element = audio.prepareClip('/media/music/a.m4a', 1);
    expect(element).toBeTruthy();
    await expect(audio.playClip()).resolves.toBe(true);
    expect(element!.loop).toBe(false);
    expect(element!.currentTime).toBe(1);
    expect(FakeSharedAudio.instances).toHaveLength(1);

    audio.prepareClip('/media/music/b.m4a', 0);
    expect(FakeSharedAudio.instances).toHaveLength(1);
    expect(element!.src).toContain('/media/music/b.m4a');

    audio.setOwner('round:2:QUIZ');
    expect(element!.paused).toBe(true);
  });

  it('PP-06: la musica passa dal servizio e pausa/stop del proprietario la spengono', async () => {
    const element = audio.prepareMusic('/media/music/c.m4a');
    expect(element).toBeTruthy();
    await expect(audio.playMusic()).resolves.toBe(true);
    expect(element!.paused).toBe(false);

    audio.pauseBeds();
    expect(element!.paused).toBe(true);
    audio.resumeBeds();
    await vi.waitFor(() => expect(element!.paused).toBe(false));

    audio.stopAll();
    expect(element!.paused).toBe(true);
  });

  it('PP-06: Musica e Karaoke non creano elementi audio propri', () => {
    const song = readFileSync('src/app/features/games/song/song.component.ts', 'utf8');
    const karaoke = readFileSync('src/app/features/bonus/karaoke/karaoke-bonus.component.ts', 'utf8');
    expect(song).not.toMatch(/new Audio\s*\(/);
    expect(karaoke).not.toMatch(/new Audio\s*\(/);
  });

  it('seekAudioWhenReady aspetta i metadata quando readyState è 0', () => {
    const listeners = new Map<string, Array<() => void>>();
    const element = {
      readyState: 0,
      currentTime: 0,
      addEventListener: (type: string, callback: () => void) => {
        listeners.set(type, [...(listeners.get(type) ?? []), callback]);
      },
      removeEventListener: (type: string, callback: () => void) => {
        listeners.set(type, (listeners.get(type) ?? []).filter((item) => item !== callback));
      },
    };

    seekAudioWhenReady(element as unknown as HTMLAudioElement, 12);
    expect(element.currentTime).toBe(0);

    element.readyState = 1;
    for (const callback of listeners.get('loadedmetadata') ?? []) callback();
    expect(element.currentTime).toBe(12);
    expect(listeners.get('loadedmetadata')).toHaveLength(0);
  });
});
