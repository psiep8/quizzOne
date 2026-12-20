import { readFileSync } from 'node:fs';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { Song } from './song.component';

function fakeParam(initial = 0) {
  const param: any = {
    value: initial,
    cancelScheduledValues: vi.fn(),
    setValueAtTime: vi.fn((value: number) => { param.value = value; }),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setValueCurveAtTime: vi.fn((curve: Float32Array, start: number, duration: number) => {
      param.curve = { values: Array.from(curve), start, duration };
      param.value = curve[curve.length - 1];
    }),
    setTargetAtTime: vi.fn(),
    curve: null as null | { values: number[]; start: number; duration: number },
  };
  return param;
}

function fakeNode() {
  return {
    connect: vi.fn((next: any) => next),
    disconnect: vi.fn(),
    gain: fakeParam(1),
    threshold: fakeParam(0),
    ratio: fakeParam(0),
    knee: fakeParam(0),
    attack: fakeParam(0),
    release: fakeParam(0),
    type: '',
    Q: fakeParam(0),
    frequency: fakeParam(0),
    delayTime: fakeParam(0),
    start: vi.fn(),
    stop: vi.fn(),
    buffer: null as AudioBuffer | null,
    normalize: false,
    curve: null as Float32Array | null,
    oversample: 'none',
  };
}

class FakeAudio {
  static created: FakeAudio[] = [];
  loop = true;
  preload = '';
  crossOrigin = '';
  currentTime = 9;
  paused = true;
  src = '';
  play = vi.fn(async () => { this.paused = false; });
  pause = vi.fn(() => { this.paused = true; });
  load = vi.fn();
  constructor(public url: string) {
    FakeAudio.created.push(this);
  }
}

describe('Song — audio pulito della partita Musica', () => {
  let component: Song;
  let fixture: ComponentFixture<Song>;

  beforeEach(async () => {
    FakeAudio.created = [];
    vi.stubGlobal('Audio', FakeAudio);
    await TestBed.configureTestingModule({ imports: [Song] }).compileComponents();
    fixture = TestBed.createComponent(Song);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.destroy();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  function wire(song: any) {
    const ctx = {
      currentTime: 0,
      state: 'running',
      resume: vi.fn(),
      destination: {},
      createMediaElementSource: vi.fn(() => fakeNode()),
      createGain: vi.fn(() => fakeNode()),
      createDynamicsCompressor: vi.fn(() => fakeNode()),
      createBiquadFilter: vi.fn(() => fakeNode()),
      createWaveShaper: vi.fn(() => fakeNode()),
      createOscillator: vi.fn(() => fakeNode()),
      createDelay: vi.fn(() => fakeNode()),
      createConvolver: vi.fn(() => fakeNode()),
      createBuffer: vi.fn((channels: number, frames: number) => ({
        getChannelData: vi.fn(() => new Float32Array(frames)),
      })),
      sampleRate: 48000,
      createBufferSource: vi.fn(),
    };
    song.audioContext = ctx;
    let preloaded: FakeAudio | undefined;
    let preloadedUrl = '';
    let musicElement: FakeAudio | undefined;
    song.audioEngine = {
      context: () => ctx,
      output: () => fakeNode(),
      unlock: vi.fn(async () => true),
      // T-2: la TV usa gli scratch anche nei test, come in produzione.
      playMusicaScratchIn: vi.fn(),
      playMusicaScratchOut: vi.fn(),
      prepareMusic: vi.fn((url: string) => {
        if (preloaded && preloadedUrl === url) {
          musicElement = preloaded;
          preloaded = undefined;
          preloadedUrl = '';
        } else {
          musicElement = new FakeAudio(url);
        }
        musicElement.loop = false;
        musicElement.preload = 'auto';
        return musicElement;
      }),
      preloadMusic: vi.fn((url: string) => {
        if (preloaded && preloadedUrl === url) return;
        preloaded = new FakeAudio(url);
        preloadedUrl = url;
        preloaded.preload = 'auto';
        preloaded.load();
      }),
      playMusic: vi.fn(async () => {
        if (!musicElement) return false;
        await musicElement.play();
        return true;
      }),
      pauseMusic: vi.fn(() => musicElement?.pause()),
      stopMusic: vi.fn(() => {
        if (!musicElement) return;
        musicElement.pause();
        musicElement.currentTime = 0;
      }),
      markMusicStopped: vi.fn(),
      mediaSource: vi.fn(() => null),
    };
    song.audioUnlocked = true;
    return ctx;
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('costruisce la catena di storpiatura senza AnalyserNode', () => {
    const song = component as any;
    const ctx = wire(song);

    song.initAudio('/media/music/a.m4a');

    expect(song.audio.loop).toBe(false);
    expect(song.audio.preload).toBe('auto');
    expect(ctx.createBiquadFilter).toHaveBeenCalledTimes(2);
    expect(ctx.createWaveShaper).toHaveBeenCalledTimes(1);
    expect(ctx.createOscillator).toHaveBeenCalledTimes(1);
    expect(ctx.createDelay).toHaveBeenCalledTimes(1);
    expect(ctx.createConvolver).toHaveBeenCalledTimes(1);
    expect(ctx.createDynamicsCompressor).toHaveBeenCalled();
    expect((ctx as any).createAnalyser).toBeUndefined();
    expect(song.statoStorpiatura()).toMatchObject({
      attiva: true,
      fc: 650,
      q: 1.6,
      shelfDb: 9,
      wet: 0.65,
      wobble: 1,
      drive: 4,
    });
  });

  it('con ?storpiatura=0 bypassa gli effetti ma tiene il compressore', () => {
    const song = component as any;
    song.storpiaturaAttiva = false;
    const ctx = wire(song);

    song.initAudio('/media/music/a.m4a');

    expect(ctx.createBiquadFilter).not.toHaveBeenCalled();
    expect(ctx.createWaveShaper).not.toHaveBeenCalled();
    expect(ctx.createOscillator).not.toHaveBeenCalled();
    expect(ctx.createConvolver).not.toHaveBeenCalled();
    expect(ctx.createDynamicsCompressor).toHaveBeenCalledTimes(1);
    expect(song.statoStorpiatura()).toMatchObject({ attiva: false, wet: 0 });
  });

  it('somma il tempo del primo ascolto quando arriva il secondo', () => {
    const song = component as any;
    song.displayData = { round: 1, manche: 1, previewUrl: 'a', listen: 1 };
    song.aggiornaTempoAscolto(undefined);
    expect(song.tempoBase).toBe(0);

    song.displayData = { round: 1, manche: 1, previewUrl: 'a', listen: 2 };
    song.aggiornaTempoAscolto({ audioOffset: 30 });
    expect(song.tempoBase).toBe(30);
    expect(song.ultimoListen).toBe(2);
  });

  it('al reveal prepara subito la curva pulita', async () => {
    const song = component as any;
    wire(song);
    song.initAudio('/media/music/a.m4a');
    song.displayData = { phase: 'REVEAL', revealed: true };
    const rivela = vi.spyOn(song.storpiatura, 'rivela');

    await song.playFrom(0);

    expect(rivela).toHaveBeenCalled();
  });

  it('NF-02: ogni ascolto riparte da zero con un fade-in di 0,3 s', async () => {
    const song = component as any;
    wire(song);
    song.initAudio('/media/music/a.m4a');
    song.audio.currentTime = 7;

    await song.playFrom(0);

    expect(song.audio.currentTime).toBe(0);
    const gain = song.gainNode.gain;
    expect(gain.linearRampToValueAtTime).toHaveBeenCalledWith(1, 0.3);
    expect(song.isPlaying()).toBe(true);
  });

  it('NF-02: a fine reveal sfuma in 1,8 s lineare in dB senza ripartire e senza scratch', async () => {
    vi.useFakeTimers();
    const song = component as any;
    const ctx = wire(song);
    song.initAudio('/media/music/a.m4a');
    song.audio.currentTime = 0;
    song.displayData = { phase: 'FADE', revealed: true, audioPlaying: true, startAt: 0 };

    await song.playFade(16, 1800);

    // Stesso brano, stessa posizione: non riparte da zero e non chiama un secondo audio.
    expect(song.audio.currentTime).toBe(16);
    expect(song.audio.play).toHaveBeenCalledTimes(1);
    expect(FakeAudio.created).toHaveLength(1);
    const gain = song.gainNode.gain;
    expect(gain.curve, 'curva di fade-out assente').toBeTruthy();
    expect(gain.curve.duration).toBeCloseTo(1.8, 3);
    expect(gain.curve.start).toBeCloseTo(ctx.currentTime, 3);
    const valori: number[] = gain.curve.values;
    expect(valori[0]).toBeCloseTo(1, 3);
    expect(valori.at(-1)).toBe(0);
    for (let i = 1; i < valori.length; i += 1) {
      expect(valori[i], `curva non monotona al punto ${i}`).toBeLessThanOrEqual(valori[i - 1]);
    }
    // Lineare in dB: tra i punti, 20·log10 del guadagno scende a passo costante.
    const dbInizio = 20 * Math.log10(valori[0]);
    const dbFine = 20 * Math.log10(valori[valori.length - 2]);
    const passi = valori.length - 2;
    for (let i = 0; i <= passi; i += 1) {
      const atteso = dbInizio + ((dbFine - dbInizio) * i) / passi;
      expect(Math.abs(20 * Math.log10(valori[i]) - atteso)).toBeLessThan(0.01);
    }
    expect(song.isPlaying()).toBe(true);
    expect(song.audioEngine.playMusicaScratchIn).not.toHaveBeenCalled();

    ctx.currentTime = 1.8;
    await vi.advanceTimersByTimeAsync(100);
    expect(song.audioEngine.stopMusic).toHaveBeenCalled();
    expect(song.isPlaying()).toBe(false);
    expect(song.audioEngine.playMusicaScratchOut).not.toHaveBeenCalled();
  });

  it('PP-08: il fade-out finisce sul clock audio, non sul timer della pagina', async () => {
    vi.useFakeTimers();
    const song = component as any;
    const ctx = wire(song);
    song.initAudio('/media/music/a.m4a');
    song.displayData = { phase: 'FADE', revealed: true, audioPlaying: true, startAt: 0 };
    song.audioEngine.stopMusic.mockClear();

    await song.playFade(16, 1800);

    // Timer della pagina molto in ritardo: il clock audio è ancora a 0 s,
    // quindi il brano non deve essere già stato fermato.
    vi.advanceTimersByTime(10_000);
    expect(song.audioEngine.stopMusic).not.toHaveBeenCalled();
    expect(song.isPlaying()).toBe(true);

    // Il clock audio arriva a fine fade: ora sì, si ferma.
    ctx.currentTime = 1.8;
    await vi.advanceTimersByTimeAsync(100);
    expect(song.audioEngine.stopMusic).toHaveBeenCalled();
    expect(song.isPlaying()).toBe(false);
  });

  it('NF-02: riprendendo il fade a metà, il guadagno riparte dal livello giusto e finisce nel tempo residuo', async () => {
    vi.useFakeTimers();
    const song = component as any;
    const ctx = wire(song);
    song.initAudio('/media/music/a.m4a');
    song.displayData = { phase: 'FADE', revealed: true, audioPlaying: true, startAt: 0 };

    await song.playFade(16.2, 1440);

    const gain = song.gainNode.gain;
    expect(gain.curve, 'curva di ripresa assente').toBeTruthy();
    // 20 ms di rampa dal silenzio al livello del 20% del fade, poi 1,42 s di curva.
    expect(gain.curve.duration).toBeCloseTo(1.42, 3);
    expect(gain.curve.start).toBeCloseTo(0.02, 3);
    expect(gain.curve.values[0]).toBeCloseTo(Math.pow(10, -12 / 20), 3);
    expect(gain.linearRampToValueAtTime).toHaveBeenCalledWith(Math.pow(10, -12 / 20), 0.02);
    expect(song.audio.currentTime).toBe(16.2);
    ctx.currentTime = 1.439;
    await vi.advanceTimersByTimeAsync(50);
    expect(song.isPlaying()).toBe(true);
    ctx.currentTime = 1.44;
    await vi.advanceTimersByTimeAsync(50);
    expect(song.isPlaying()).toBe(false);
  });

  it('NF-02: in respiro ferma il brano senza scratch e non tiene due audio accesi', async () => {
    vi.useFakeTimers();
    const song = component as any;
    wire(song);
    song.initAudio('/media/music/a.m4a');
    song.displayData = { phase: 'FADE', revealed: true, audioPlaying: true, startAt: 0 };
    await song.playFade(16, 1800);
    vi.advanceTimersByTime(1800);
    song.audioEngine.playMusicaScratchOut.mockClear();

    // Nuovo brano dopo il respiro: prima si ferma il vecchio, poi si prepara il nuovo.
    song.displayData = {
      round: 1, manche: 2, listen: 1, phase: 'LISTEN', audioPlaying: true,
      audioOffset: 0, previewUrl: '/media/music/b.m4a', nextPreviewUrl: '', revealed: false, startAt: 0,
    };
    song.ngOnChanges({
      displayData: {
        previousValue: { round: 1, manche: 1, listen: 1, phase: 'BREATH', previewUrl: '/media/music/a.m4a' },
        currentValue: song.displayData,
      },
    });
    await Promise.resolve();

    expect(song.audioEngine.stopMusic).toHaveBeenCalled();
    expect(song.audioEngine.playMusicaScratchOut).not.toHaveBeenCalled();
    expect(song.audioEngine.prepareMusic).toHaveBeenCalledWith('/media/music/b.m4a');
  });

  it('taglia con un fade di 60 ms in coda misurato sul clock audio', async () => {
    vi.useFakeTimers();
    const song = component as any;
    const ctx = wire(song);
    song.initAudio('/media/music/a.m4a');
    song.audio.paused = false;
    song.isPlaying.set(true);

    song.stopAudio();

    expect(song.gainNode.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0.0001, 0.06);
    vi.advanceTimersByTime(80);
    expect(song.audio.pause).not.toHaveBeenCalled();
    ctx.currentTime = 0.06;
    await vi.advanceTimersByTimeAsync(50);
    expect(song.audio.pause).toHaveBeenCalled();
    expect(song.isPlaying()).toBe(false);
  });

  it('precarica la manca successiva e riusa l’elemento al cambio brano', () => {
    const song = component as any;
    wire(song);

    song.preload('/media/music/b.m4a');
    expect(FakeAudio.created).toHaveLength(1);
    expect(FakeAudio.created[0].preload).toBe('auto');

    song.initAudio('/media/music/b.m4a');
    expect(song.audio).toBe(FakeAudio.created[0]);
    expect(song.audio.loop).toBe(false);
  });

  it('la copertina si schiarisce con l’ascolto e è limpida al reveal', () => {
    const song = component as any;

    song.displayData = { phase: 'LISTEN', revealed: false };
    song.timer = 30;
    expect(song.blurAmount).toBe(26);

    song.timer = 15;
    expect(song.blurAmount).toBe(13);

    song.timer = 0;
    expect(song.blurAmount).toBe(0);

    song.timer = 30;
    song.displayData = { phase: 'REVEAL', revealed: true };
    expect(song.blurAmount).toBe(0);
  });

  it('il riquadro audio riserva la sua misura anche a brano fermo', () => {
    const css = readFileSync('src/app/features/games/song/song.component.css', 'utf8');
    expect(css).toMatch(/\.audio-status\s*\{[^}]*visibility:\s*hidden/);
    expect(css).toMatch(/\.audio-status\.playing\s*\{[^}]*visibility:\s*visible/);
  });

  it('il riquadro audio resta nel layout anche a brano fermo', () => {
    const status = fixture.nativeElement.querySelector('.audio-status') as HTMLElement;
    expect(status, 'riquadro audio assente dalla scena').not.toBeNull();
    expect(status.classList.contains('playing')).toBe(false);

    component.isPlaying.set(true);
    fixture.detectChanges();
    expect(status.classList.contains('playing')).toBe(true);

    component.isPlaying.set(false);
    fixture.detectChanges();
    expect(status.classList.contains('playing')).toBe(false);
  });

  it('N-10b: senza brano non crea il contesto audio all’ingresso', () => {
    vi.useFakeTimers();
    const song = component as any;
    const context = vi.spyOn(song.audioEngine, 'context');

    vi.advanceTimersByTime(500);
    expect(context, 'contesto creato senza un brano da suonare').not.toHaveBeenCalled();

    // Con un brano l'ingresso prepara il contesto come prima.
    const conBrano = TestBed.createComponent(Song);
    conBrano.componentInstance.displayData = { previewUrl: '/media/music/a.m4a' };
    conBrano.detectChanges();
    vi.advanceTimersByTime(150);
    expect(context, 'contesto non preparato con un brano').toHaveBeenCalled();
    conBrano.destroy();
  });

  it('PP-06: al reveal senza copertina mostra il fallback condiviso, non un buco', () => {
    fixture.componentRef.setInput('displayData', {
      phase: 'REVEAL', revealed: true, songTitle: 'Imagine', artist: 'John Lennon', albumCover: '',
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.reveal-cover')).toBeTruthy();
    const fallback = fixture.nativeElement.querySelector('.reveal-cover .track-cover-fallback') as HTMLElement;
    expect(fallback).toBeTruthy();
    expect(fallback.textContent).toContain('Imagine');
    expect(fallback.getAttribute('role')).toBe('img');
  });

  it('PP-06: se la copertina non si carica passa allo stesso fallback', () => {
    fixture.componentRef.setInput('displayData', {
      phase: 'REVEAL', revealed: true, songTitle: 'Imagine', artist: 'John Lennon',
      albumCover: '/media/covers/missing.jpg',
    });
    fixture.detectChanges();
    const image = fixture.nativeElement.querySelector('.reveal-cover img') as HTMLImageElement;
    expect(image).toBeTruthy();

    image.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.reveal-cover img')).toBeNull();
    expect(fixture.nativeElement.querySelector('.reveal-cover .track-cover-fallback')?.textContent)
      .toContain('Imagine');
  });

  it('mostra l’etichetta mono con round, manca, ascolto e valore', () => {
    component.displayData = {
      round: 2,
      manche: 3,
      mancheTotal: 5,
      listen: 1,
      points: 200,
      malus: 50,
      label: 'Round 2 · manca 3 di 5 · ascolto · +200 / −50',
      phase: 'LISTEN',
      phaseSeconds: 30,
      revealed: false,
    };

    expect(component.phaseLabel).toBe('ASCOLTO');
    expect(component.phaseHint).toContain('Prenotati');
    expect(component.phaseSeconds).toBe(30);
  });
});
