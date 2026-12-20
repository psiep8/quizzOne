import { afterEach, describe, expect, it, vi } from 'vitest';

import { TvPause } from './tv-pause';

/** `document.hidden` è in sola lettura: la visibilità si finge qui. */
function setHidden(hidden: boolean): void {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
}

describe('TvPause — PP-08 scheda nascosta', () => {
  afterEach(() => {
    delete (document as any).hidden;
    vi.useRealTimers();
  });

  it('la scheda nascosta non sospende la TV: solo la pausa del presentatore', () => {
    setHidden(true);
    const suspend = vi.fn();
    const resume = vi.fn();
    const pause = new TvPause({ suspend, resume });
    const late = vi.fn();
    pause.later(100, late);

    expect(pause.isSuspended).toBe(false);
    expect(suspend).not.toHaveBeenCalled();

    setHidden(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(pause.isSuspended).toBe(false);
    expect(suspend).not.toHaveBeenCalled();

    pause.setPaused(true);
    expect(pause.isSuspended).toBe(true);
    expect(suspend).toHaveBeenCalledTimes(1);

    pause.setPaused(false);
    expect(resume).toHaveBeenCalledTimes(1);
    pause.dispose();
  });

  it('con la scheda nascosta il cronometro continua a scorrere', () => {
    vi.useFakeTimers();
    setHidden(true);
    const pause = new TvPause();
    const tick = vi.fn(() => true);
    pause.startClock(tick);
    vi.advanceTimersByTime(3000);
    expect(tick).toHaveBeenCalledTimes(3);
    pause.dispose();
  });
});
