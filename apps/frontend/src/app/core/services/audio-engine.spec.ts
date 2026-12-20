import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AudioService } from './audio.service';

class FakeParam {
  value = 0;
  cancelScheduledValues(): void {}
  setValueAtTime(): void {}
  linearRampToValueAtTime(): void {}
  setTargetAtTime(): void {}
}

class FakeNode {
  connect(): this {
    return this;
  }
  disconnect(): void {}
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeConvolver extends FakeNode {
  buffer: unknown = null;
}

class FakeFilter extends FakeNode {
  type = '';
  frequency = new FakeParam();
}

class FakeBuffer {
  constructor(private readonly channels: number, private readonly frames: number) {}
  getChannelData(): Float32Array {
    return new Float32Array(this.frames);
  }
  get numberOfChannels(): number {
    return this.channels;
  }
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  state: string;
  sampleRate = 4000;
  currentTime = 0;
  destination = new FakeNode();
  resumeCalls = 0;
  suspendCalls = 0;
  private readonly listeners: Array<() => void> = [];

  constructor() {
    this.state = 'running';
    FakeAudioContext.instances.push(this);
  }

  createGain(): FakeGain {
    return new FakeGain();
  }

  createBuffer(channels: number, frames: number): FakeBuffer {
    return new FakeBuffer(channels, frames);
  }

  createConvolver(): FakeConvolver {
    return new FakeConvolver();
  }

  createBiquadFilter(): FakeFilter {
    return new FakeFilter();
  }

  addEventListener(type: string, callback: () => void): void {
    if (type === 'statechange') this.listeners.push(callback);
  }

  removeEventListener(type: string, callback: () => void): void {
    if (type !== 'statechange') return;
    const index = this.listeners.indexOf(callback);
    if (index >= 0) this.listeners.splice(index, 1);
  }

  emitStateChange(): void {
    for (const listener of [...this.listeners]) listener();
  }

  resume(): Promise<void> {
    this.resumeCalls++;
    this.state = 'running';
    this.emitStateChange();
    return Promise.resolve();
  }

  suspend(): Promise<void> {
    this.suspendCalls++;
    this.state = 'suspended';
    this.emitStateChange();
    return Promise.resolve();
  }
}

async function flushPromises(): Promise<void> {
  for (let i = 0; i < 6; i++) await Promise.resolve();
}

describe('PP-08 — AudioContext indipendente dalla visibilità', () => {
  let originalContext: typeof window.AudioContext;
  let originalHidden: PropertyDescriptor | undefined;

  beforeEach(() => {
    FakeAudioContext.instances = [];
    originalContext = window.AudioContext;
    originalHidden = Object.getOwnPropertyDescriptor(document, 'hidden');
    Object.defineProperty(window, 'AudioContext', {
      value: FakeAudioContext,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(window, 'AudioContext', {
      value: originalContext,
      configurable: true,
    });
    if (originalHidden) {
      Object.defineProperty(document, 'hidden', originalHidden);
    } else {
      delete (document as any).hidden;
    }
  });

  it('la TV può creare il contesto senza gesto e la scheda nascosta non lo sospende', async () => {
    const audio = new AudioService();
    audio.startTvAudio();
    await Promise.resolve();

    const ctx = FakeAudioContext.instances[0];
    expect(ctx).toBeDefined();
    expect(ctx.state).toBe('running');
    expect(audio.contextState()).toBe('running');
    expect(audio.unlocked()).toBe(true);

    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    audio.pauseBeds();
    await Promise.resolve();

    expect(ctx.suspendCalls).toBe(0);
    expect(ctx.state).toBe('running');
  });

  it('se l’AudioContext resta suspended in background, il controllo periodico fa resume() entro 1 s', async () => {
    vi.useFakeTimers();
    const audio = new AudioService();
    audio.startTvAudio();
    const ctx = FakeAudioContext.instances[0];
    await Promise.resolve();
    const before = ctx.resumeCalls;

    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    // Sospensione silenziosa: nessun evento statechange, come quando il
    // sistema o il browser mettono in pausa il contesto senza avvisare subito.
    ctx.state = 'suspended';
    await vi.advanceTimersByTimeAsync(1000);

    expect(ctx.resumeCalls).toBeGreaterThan(before);
    expect(ctx.state).toBe('running');
    expect(audio.contextState()).toBe('running');
    expect(ctx.suspendCalls).toBe(0);
  });

  it('a ogni statechange con contesto sospeso o interrupted chiama subito resume()', async () => {
    const audio = new AudioService();
    audio.startTvAudio();
    const ctx = FakeAudioContext.instances[0];
    await Promise.resolve();

    ctx.state = 'suspended';
    ctx.emitStateChange();
    await flushPromises();
    expect(ctx.resumeCalls).toBe(1);
    expect(ctx.state).toBe('running');

    ctx.state = 'interrupted';
    ctx.emitStateChange();
    await flushPromises();
    expect(ctx.resumeCalls).toBe(2);
    expect(ctx.state).toBe('running');
    expect(ctx.suspendCalls).toBe(0);
    expect(audio.contextState()).toBe('running');
  });

  it('fine sessione TV: smette il controllo periodico senza sospendere il contesto', async () => {
    vi.useFakeTimers();
    const audio = new AudioService();
    audio.startTvAudio();
    const ctx = FakeAudioContext.instances[0];
    await Promise.resolve();

    audio.endSession();
    const before = ctx.resumeCalls;
    ctx.state = 'suspended';
    await vi.advanceTimersByTimeAsync(2000);

    expect(ctx.resumeCalls).toBe(before);
    expect(ctx.suspendCalls).toBe(0);
  });
});
