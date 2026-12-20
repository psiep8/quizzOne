import { describe, expect, it, vi } from 'vitest';

import { TvKeepAlive, TV_LOCK_NAME } from './tv-keepalive';

interface FakeSentinel {
  released: boolean;
  addEventListener(type: string, callback: () => void): void;
  release(): Promise<void>;
}

function fakeWakeLock() {
  const sentinels: FakeSentinel[] = [];
  const requests: string[] = [];
  const wakeLock = {
    request: vi.fn(async (type: string) => {
      requests.push(type);
      const listeners: Array<() => void> = [];
      const sentinel: FakeSentinel = {
        released: false,
        addEventListener: (_type, callback) => listeners.push(callback),
        release: async () => {
          sentinel.released = true;
          for (const listener of listeners) listener();
        },
      };
      sentinels.push(sentinel);
      return sentinel;
    }),
  };
  return { wakeLock, requests, sentinels };
}

function fakeVisibility(initial: 'visible' | 'hidden' = 'visible') {
  let state: 'visible' | 'hidden' = initial;
  const listeners = new Set<() => void>();
  const doc = {
    get visibilityState() {
      return state;
    },
    addEventListener: (_type: string, callback: () => void) => listeners.add(callback),
    removeEventListener: (_type: string, callback: () => void) => listeners.delete(callback),
  };
  return {
    doc,
    set(next: 'visible' | 'hidden') {
      state = next;
      for (const listener of [...listeners]) listener();
    },
    listenerCount: () => listeners.size,
  };
}

function fakeLocks() {
  let release: (() => void) | undefined;
  let started = false;
  let finished = false;
  const names: string[] = [];
  const locks = {
    request: vi.fn((name: string, callback: () => Promise<unknown>) => {
      names.push(name);
      const held = callback().then(() => {
        finished = true;
      });
      started = true;
      release = () => undefined;
      return held;
    }),
  };
  return {
    locks,
    names,
    isStarted: () => started,
    isFinished: () => finished,
    setRelease: (fn: () => void) => {
      release = fn;
    },
  };
}

describe('PP-08 — TvKeepAlive', () => {
  it('chiede il wake lock screen e lo riprende al ritorno visibile', async () => {
    const wake = fakeWakeLock();
    const visibility = fakeVisibility('visible');
    const keep = new TvKeepAlive({
      wakeLock: wake.wakeLock,
      locks: undefined,
      visibility: visibility.doc,
    });

    keep.start();
    await Promise.resolve();
    expect(wake.requests).toEqual(['screen']);
    expect(wake.sentinels[0].released).toBe(false);

    // La finestra va in secondo piano: il browser rilascia il wake lock.
    visibility.set('hidden');
    await wake.sentinels[0].release();
    expect(wake.requests).toHaveLength(1);
    await Promise.resolve();

    // Tornando visibile si richiede il wake lock.
    visibility.set('visible');
    await Promise.resolve();
    expect(wake.requests).toEqual(['screen', 'screen']);
    expect(wake.sentinels).toHaveLength(2);

    keep.dispose();
  });

  it('tiene aperto il Web Lock quizzone-tv finché la TV è viva', async () => {
    let finished = false;
    const names: string[] = [];
    let calls = 0;
    const locks = {
      request: vi.fn((name: string, callback: () => Promise<unknown>) => {
        names.push(name);
        calls += 1;
        return callback().then(() => {
          finished = true;
        });
      }),
    };
    const visibility = fakeVisibility();
    const keep = new TvKeepAlive({ wakeLock: undefined, locks, visibility: visibility.doc });

    keep.start();
    await Promise.resolve();
    expect(names).toEqual([TV_LOCK_NAME]);
    expect(TV_LOCK_NAME).toBe('quizzone-tv');
    expect(finished).toBe(false);

    // Il lock resta in attesa finché la TV è viva.
    await Promise.resolve();
    expect(finished).toBe(false);
    expect(calls).toBe(1);
    keep.dispose();
    await Promise.resolve();
    expect(finished).toBe(true);
    expect(visibility.listenerCount()).toBe(0);
  });

  it('rilascia wake lock e Web Lock alla chiusura della TV', async () => {
    const wake = fakeWakeLock();
    let lockFinished = false;
    const locks = {
      request: vi.fn((_name: string, callback: () => Promise<unknown>) =>
        callback().then(() => {
          lockFinished = true;
        }),
      ),
    };
    const keep = new TvKeepAlive({ wakeLock: wake.wakeLock, locks, visibility: fakeVisibility().doc });
    keep.start();
    await Promise.resolve();
    expect(wake.sentinels[0].released).toBe(false);
    expect(lockFinished).toBe(false);

    keep.dispose();
    await Promise.resolve();
    expect(wake.sentinels[0].released).toBe(true);
    expect(lockFinished).toBe(true);
    // Un secondo dispose non richiede nulla di nuovo.
    keep.dispose();
    await Promise.resolve();
    expect(wake.requests).toHaveLength(1);
  });

  it('senza wakeLock e senza Web Locks non fallisce', () => {
    const keep = new TvKeepAlive({ wakeLock: undefined, locks: undefined, visibility: fakeVisibility().doc });
    expect(() => keep.start()).not.toThrow();
    expect(() => keep.dispose()).not.toThrow();
  });
});
