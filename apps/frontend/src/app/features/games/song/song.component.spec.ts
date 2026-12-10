import { readFileSync } from 'node:fs';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { Song } from './song.component';

function fakeNode() {
  const node: any = {
    connect: vi.fn((next: any) => next),
    disconnect: vi.fn(),
    gain: {
      value: 1,
      cancelScheduledValues: vi.fn(),
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
    },
    threshold: { value: 0 },
    ratio: { value: 0 },
    attack: { value: 0 },
    release: { value: 0 },
    type: '',
    Q: { value: 0 },
    frequency: {
      value: 0,
      cancelScheduledValues: vi.fn(),
      setValueAtTime: vi.fn(),
      setTargetAtTime: vi.fn(),
    },
  };
  return node;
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
      createWaveShaper: vi.fn(),
      createOscillator: vi.fn(),
      createBufferSource: vi.fn(),
    };
    song.audioContext = ctx;
    song.audioEngine = {
      context: () => ctx,
      output: () => fakeNode(),
      unlock: vi.fn(async () => undefined),
      // T-2: la TV usa gli scratch anche nei test, come in produzione.
      playMusicaScratchIn: vi.fn(),
      playMusicaScratchOut: vi.fn(),
    };
    song.audioUnlocked = true;
    return ctx;
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('non mette il brano in loop e lo schiarisce con un solo passa-basso', () => {
    const song = component as any;
    const ctx = wire(song);

    song.initAudio('/media/music/a.m4a');

    expect(song.audio.loop).toBe(false);
    expect(song.audio.preload).toBe('auto');
    expect(ctx.createBiquadFilter).toHaveBeenCalledTimes(1);
    expect(song.clarityFilter.type).toBe('lowpass');
    expect(ctx.createWaveShaper).not.toHaveBeenCalled();
    expect(ctx.createOscillator).not.toHaveBeenCalled();
    expect(ctx.createDynamicsCompressor).toHaveBeenCalled();
  });

  it('il filtro si apre lungo i trenta secondi senza fermare il brano', () => {
    const song = component as any;
    wire(song);
    song.initAudio('/media/music/a.m4a');
    song.displayData = { phase: 'LISTEN', phaseSeconds: 30, revealed: false };

    song.timer = 30;
    song.applyClarity(true);
    const start = song.clarityFilter.frequency.setValueAtTime.mock.calls.at(-1)[0];

    song.timer = 15;
    song.applyClarity(true);
    const middle = song.clarityFilter.frequency.setValueAtTime.mock.calls.at(-1)[0];

    song.timer = 0;
    song.applyClarity(true);
    const end = song.clarityFilter.frequency.setValueAtTime.mock.calls.at(-1)[0];

    expect(start).toBeLessThan(1000);
    expect(middle).toBeGreaterThan(start);
    expect(end).toBeGreaterThan(middle);
    expect(end).toBeGreaterThan(15000);
    // Nessun taglio: il filtro cambia, il brano continua.
    expect(song.audio.play).not.toHaveBeenCalled();
  });

  it('ogni ascolto riparte da zero con un fade di 60 ms in testa', async () => {
    const song = component as any;
    wire(song);
    song.initAudio('/media/music/a.m4a');
    song.audio.currentTime = 7;

    await song.playFrom(0);

    expect(song.audio.currentTime).toBe(0);
    const gain = song.gainNode.gain;
    expect(gain.linearRampToValueAtTime).toHaveBeenCalledWith(1, 0.06);
    expect(song.isPlaying()).toBe(true);
  });

  it('taglia con un fade di 60 ms in coda', () => {
    vi.useFakeTimers();
    const song = component as any;
    wire(song);
    song.initAudio('/media/music/a.m4a');
    song.audio.paused = false;
    song.isPlaying.set(true);

    song.stopAudio();

    expect(song.gainNode.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0.0001, 0.06);
    vi.advanceTimersByTime(80);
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

  it('la copertina resta sfocata all’ascolto e si schiarisce al reveal', () => {
    const song = component as any;

    song.displayData = { phase: 'LISTEN', revealed: false };
    song.applyBlur();
    expect(song.blurAmount()).toBe(26);

    song.displayData = { phase: 'REVEAL', revealed: true };
    song.applyBlur();
    expect(song.blurAmount()).toBe(0);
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

  it('mostra l’etichetta mono con round, manca, ascolto e valore', () => {
    component.displayData = {
      round: 2,
      manche: 3,
      mancheTotal: 5,
      listen: 1,
      points: 200,
      label: 'Round 2 · manca 3 di 5 · ascolto · 200 punti',
      phase: 'LISTEN',
      phaseSeconds: 30,
      revealed: false,
    };

    expect(component.phaseLabel).toBe('ASCOLTO');
    expect(component.phaseHint).toContain('Prenotati');
    expect(component.phaseSeconds).toBe(30);
  });
});
