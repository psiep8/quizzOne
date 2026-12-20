import { expect, test, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';
import {
  bootstrapTvToken,
  createGame,
  openTv,
  pairAdmin,
  pairingCode,
} from './tv-bootstrap';

/**
 * PP-08 — la TV suona anche quando la regia è in primo piano.
 *
 * Due pagine nello stesso contesto (`/tv` e `/admin`): la regia viene portata
 * davanti e la finestra TV viene simulata coperta. Durante un round Musica si
 * misura l'uscita audio vera della TV con un AnalyserNode agganciato al master
 * di `AudioService`: il livello resta sopra soglia, le fasi cambiano sul tempo
 * reale e il fade-out è programmato sul clock dell'AudioContext.
 */
const CLIP = 'apps/frontend/public/assets/audio/loop/gioco-casino.m4a';

interface AudioProbe {
  curves: Array<{
    start: number;
    duration: number;
    now: number;
    at: number;
    first: number;
    last: number;
  }>;
}

async function phaseOf(tv: Page): Promise<{ phase: string; remainingMs: number; now: number }> {
  return tv.evaluate(() => {
    const game: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    const data = game?.currentMode?.()?.getDisplayData?.() ?? {};
    return {
      phase: String(data.phase ?? ''),
      remainingMs: Number(data.phaseRemainingMs) || 0,
      now: Date.now(),
    };
  });
}

async function waitForPhase(
  tv: Page,
  wanted: string,
  timeout: number,
): Promise<{ phase: string; remainingMs: number; now: number }> {
  await tv.waitForFunction((target) => {
    const game: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    const data = game?.currentMode?.()?.getDisplayData?.() ?? {};
    return String(data.phase ?? '') === target;
  }, wanted, { polling: 50, timeout });
  return phaseOf(tv);
}

test('PP-08: TV in background, audio e fase Musica restano attivi', async ({ browser }) => {
  test.setTimeout(180_000);
  const token = await bootstrapTvToken();
  const gameId = await createGame(token);
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const errors: string[] = [];

  try {
    const tv = await context.newPage();
    tv.on('pageerror', (error) => errors.push(String(error)));
    tv.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await tv.addInitScript(() => {
      const probe: AudioProbe = { curves: [] };
      (window as any).__pp08Probe = probe;
      const Original = (window as any).AudioContext;
      if (Original) {
        class Instrumented extends Original {
          constructor(...args: any[]) {
            super(...args);
            (window as any).__pp08Context = this;
          }
        }
        Object.defineProperty(window, 'AudioContext', { value: Instrumented, configurable: true });
      }
      const originalCurve = AudioParam.prototype.setValueCurveAtTime;
      AudioParam.prototype.setValueCurveAtTime = function (
        curve: Float32Array,
        startTime: number,
        duration: number,
      ) {
        const ctx = (window as any).__pp08Context as AudioContext | undefined;
        probe.curves.push({
          start: startTime,
          duration,
          now: ctx?.currentTime ?? -1,
          at: performance.now(),
          first: Number(curve?.[0]) || 0,
          last: Number(curve?.[curve.length - 1]) || 0,
        });
        return originalCurve.call(this, curve, startTime, duration);
      };
    });
    await tv.route('**/media/music/*.m4a', (route) =>
      route.fulfill({ path: CLIP, contentType: 'audio/mp4' }),
    );
    await openTv(tv, gameId);

    const code = await pairingCode(gameId);
    const admin = await context.newPage();
    await pairAdmin(admin, gameId, code);
    await admin.waitForFunction(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-admin-component'),
      );
      return component?.ws?.connected?.() === true && component?.pairingNeeded?.() === false;
    }, null, { timeout: 30_000 });
    await admin.evaluate(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-admin-component'),
      );
      component.startTestGame('MUSIC');
    });
    await expect(tv.locator('app-song .music-board')).toBeVisible({ timeout: 60_000 });
    await waitForPhase(tv, 'LISTEN', 60_000);

    // Un gesto sulla TV sblocca il browser (in produzione il Launcher concede
    // l'autoplay direttamente con il flag).
    await tv.locator('.song-container').click({ force: true });
    await tv.waitForFunction(() => {
      const game: any = (window as any).ng?.getComponent(
        document.querySelector('app-game-component'),
      );
      return game?.audioService?.contextState?.() === 'running';
    }, null, { timeout: 20_000 });

    // Analizzatore sull'uscita master della TV.
    const attached = await tv.evaluate(() => {
      const game: any = (window as any).ng?.getComponent(
        document.querySelector('app-game-component'),
      );
      const ctx: AudioContext | undefined = game?.audioService?.context?.();
      const out: AudioNode | undefined = game?.audioService?.output?.();
      if (!ctx || !out) return false;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0;
      out.connect(analyser);
      (window as any).__pp08Analyser = analyser;
      return true;
    });
    expect(attached, 'analizzatore agganciato al master TV').toBe(true);

    // Porta la regia davanti e simula la finestra TV coperta (occlusion).
    await admin.bringToFront();
    await admin.mouse.click(5, 5);
    const wasHidden = await tv.evaluate(() => document.hidden);
    if (!wasHidden) {
      await tv.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        Object.defineProperty(document, 'visibilityState', {
          configurable: true,
          get: () => 'hidden',
        });
        document.dispatchEvent(new Event('visibilitychange'));
      });
    }
    expect(await tv.evaluate(() => document.hidden), 'TV coperta/ nascosta').toBe(true);
    expect(await tv.evaluate(() => {
      const game: any = (window as any).ng?.getComponent(
        document.querySelector('app-game-component'),
      );
      return game?.isPaused?.();
    }), 'la TV non deve andare in pausa da sola').toBe(false);

    // Livello dell'uscita audio TV per 5 secondi consecutivi.
    const levels: number[] = [];
    for (let i = 0; i < 50; i += 1) {
      levels.push(await tv.evaluate(() => {
        const analyser = (window as any).__pp08Analyser as AnalyserNode | undefined;
        if (!analyser) return 0;
        const data = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (const sample of data) sum += sample * sample;
        return Math.sqrt(sum / data.length);
      }));
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const minLevel = Math.min(...levels);
    const meanLevel = levels.reduce((sum, value) => sum + value, 0) / levels.length;
    console.log('PP-08 livelli uscita TV', JSON.stringify({ min: minLevel, mean: meanLevel }));
    // Soglia di non-silenzio: il brano può avere un attimo piano (min ~0,0009),
    // ma l'uscita non deve mai azzerarsi mentre la TV è coperta.
    expect(minLevel, 'livello audio TV sotto soglia mentre la regia è davanti').toBeGreaterThan(0.0001);
    expect(meanLevel).toBeGreaterThan(0.01);
    expect(await tv.evaluate(() => {
      const game: any = (window as any).ng?.getComponent(
        document.querySelector('app-game-component'),
      );
      return game?.audioService?.contextState?.();
    })).toBe('running');

    // LISTEN → REVEAL sul tempo reale, anche con la TV coperta.
    const listen = await phaseOf(tv);
    expect(listen.phase).toBe('LISTEN');
    const listenDeadline = listen.now + listen.remainingMs;
    const reveal = await waitForPhase(tv, 'REVEAL', Math.max(5_000, listen.remainingMs + 5_000));
    expect(Math.abs(reveal.now - listenDeadline), 'cambio LISTEN→REVEAL').toBeLessThanOrEqual(300);

    // REVEAL → FADE sul tempo reale.
    const revealDeadline = reveal.now + reveal.remainingMs;
    const fade = await waitForPhase(tv, 'FADE', Math.max(5_000, reveal.remainingMs + 5_000));
    expect(Math.abs(fade.now - revealDeadline), 'cambio REVEAL→FADE').toBeLessThanOrEqual(300);

    // Il fade-out è una curva programmata sul clock dell'AudioContext.
    const probe = await tv.evaluate(() => ((window as any).__pp08Probe as AudioProbe).curves.slice(-8));
    const fadeCurve = probe.find((curve) =>
      curve.duration >= 1.7 && curve.duration <= 1.9 && curve.last === 0,
    );
    expect(fadeCurve, 'curva di fade-out di 1,8 s assente').toBeTruthy();
    expect(Math.abs(fadeCurve!.start - fadeCurve!.now), 'fade sul clock audio')
      .toBeLessThan(0.1);

    // Dopo il fade la fase passa a BREATH e l'audio è ancora nel contesto vivo.
    await waitForPhase(tv, 'BREATH', 10_000);
    expect(await tv.evaluate(() => {
      const game: any = (window as any).ng?.getComponent(
        document.querySelector('app-game-component'),
      );
      return game?.audioService?.contextState?.();
    })).toBe('running');
    expect(errors.filter((line) => /Play error|NotSupportedError/i.test(line))).toEqual([]);
  } finally {
    await context.close().catch(() => undefined);
  }
});
