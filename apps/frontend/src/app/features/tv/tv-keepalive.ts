/**
 * PP-08 — La TV resta sveglia e in primo piano anche con la regia davanti.
 *
 * <p>Due protezioni indipendenti:</p>
 * <ul>
 *   <li><b>Screen Wake Lock</b> (`navigator.wakeLock.request('screen')`):
 *   impedisce che lo schermo si spenga. Il browser lo rilascia quando la
 *   pagina diventa nascosta: al ritorno visibile si richiede.</li>
 *   <li><b>Web Lock</b> (`navigator.locks.request('quizzone-tv', …)`): tiene
 *   un lock esclusivo per tutta la serata. Serve anche a dichiarare che una
 *   TV è già aperta e a non farla sospendere come scheda qualunque.</li>
 * </ul>
 * L'audio vero in riproduzione fa il resto contro il throttling; nessun suono
 * muto aggiunto qui.
 */

export const TV_LOCK_NAME = 'quizzone-tv';

export interface WakeLockSentinelLike {
  released?: boolean;
  addEventListener?(type: string, listener: () => void): void;
  release?(): Promise<void> | void;
}

export interface WakeLockLike {
  request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

export interface WebLocksLike {
  request(name: string, callback: () => Promise<unknown>): Promise<unknown>;
}

export interface VisibilityLike {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener?(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
}

export interface TvKeepAliveDeps {
  wakeLock?: WakeLockLike | null;
  locks?: WebLocksLike | null;
  visibility?: VisibilityLike | null;
}

const GLOBAL_NAVIGATOR = (): any =>
  typeof navigator !== 'undefined' ? (navigator as any) : undefined;

const GLOBAL_VISIBILITY = (): VisibilityLike | undefined =>
  typeof document !== 'undefined' ? (document as unknown as VisibilityLike) : undefined;

export class TvKeepAlive {
  private sentinel?: WakeLockSentinelLike;
  private releaseLock?: () => void;
  private lockStarted = false;
  private wakePending = false;
  private started = false;
  private disposed = false;
  private readonly visibility?: VisibilityLike;
  private readonly onVisibility = (): void => {
    if (!this.disposed && this.visibility?.visibilityState === 'visible') {
      void this.acquireWakeLock();
    }
  };

  constructor(private readonly deps: TvKeepAliveDeps = {}) {
    this.visibility = deps.visibility === undefined ? GLOBAL_VISIBILITY() : (deps.visibility ?? undefined);
  }

  private wakeLock(): WakeLockLike | undefined {
    if (this.deps.wakeLock !== undefined) return this.deps.wakeLock ?? undefined;
    return GLOBAL_NAVIGATOR()?.wakeLock;
  }

  private locks(): WebLocksLike | undefined {
    if (this.deps.locks !== undefined) return this.deps.locks ?? undefined;
    return GLOBAL_NAVIGATOR()?.locks;
  }

  start(): void {
    if (this.started || this.disposed) return;
    this.started = true;
    this.visibility?.addEventListener?.('visibilitychange', this.onVisibility);
    void this.acquireWakeLock();
    this.holdLock();
  }

  private async acquireWakeLock(): Promise<void> {
    if (this.disposed || this.wakePending) return;
    const wakeLock = this.wakeLock();
    if (typeof wakeLock?.request !== 'function') return;
    if (this.sentinel && !this.sentinel.released) return;
    this.wakePending = true;
    try {
      const sentinel = await wakeLock.request('screen');
      this.wakePending = false;
      if (!sentinel) return;
      if (this.disposed) {
        await this.releaseSentinel(sentinel);
        return;
      }
      this.sentinel = sentinel;
      sentinel.addEventListener?.('release', () => {
        if (this.sentinel === sentinel) this.sentinel = undefined;
        if (!this.disposed && this.visibility?.visibilityState === 'visible') {
          void this.acquireWakeLock();
        }
      });
    } catch {
      this.wakePending = false;
    }
  }

  private holdLock(): void {
    if (this.disposed || this.lockStarted) return;
    const locks = this.locks();
    if (typeof locks?.request !== 'function') return;
    this.lockStarted = true;
    void locks
      .request(
        TV_LOCK_NAME,
        () =>
          new Promise<void>((resolve) => {
            if (this.disposed) {
              resolve();
              return;
            }
            this.releaseLock = resolve;
          }),
      )
      .catch(() => undefined);
  }

  private async releaseSentinel(sentinel: WakeLockSentinelLike): Promise<void> {
    try {
      await sentinel.release?.();
    } catch {
      // Il sentinel può essere già stato rilasciato dal browser.
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.visibility?.removeEventListener?.('visibilitychange', this.onVisibility);
    const sentinel = this.sentinel;
    this.sentinel = undefined;
    if (sentinel) void this.releaseSentinel(sentinel);
    const release = this.releaseLock;
    this.releaseLock = undefined;
    release?.();
  }
}
