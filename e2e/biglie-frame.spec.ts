import { expect, test, type Page } from 'playwright/test';
import { closeTable, openTable, readTv, startTestGame } from './autotest/lib/bench';

/**
 * D3 — budget frame della TV delle Biglie durante la gara.
 *
 * Il documento chiede `framesOver50 === 0` a 1280×720 con la CPU rallentata 4×.
 * Lo spec è taggato `@frame`, quindi fuori dagli shard: gira da solo, sul build
 * di sviluppo (`window.ng` serve a leggere la fase della gara).
 *
 * Il collaudo del 7/12 aveva misurato 27/27 frame oltre 50 ms, peggiore 184 ms,
 * con 26 long task per 3,9 s: la pista veniva ridisegnata da zero a ogni frame.
 */

/** Fase interna delle Biglie: INTRO, PICK, RACE, RACE_END, FINALE. */
function bigliePhase(tv: Page): Promise<string | null> {
  return tv.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-biglie'),
    );
    return component?.phase?.() ?? null;
  });
}

/** Intervalli fra due `requestAnimationFrame`: la misura del documento. */
function instrumentFrames(tv: Page): Promise<void> {
  return tv.evaluate(() => {
    const w = window as any;
    w.__frames = [];
    w.__longTasks = [];
    let last = performance.now();
    const frame = (now: number) => {
      w.__frames.push({ ms: now - last, t: now });
      last = now;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        w.__longTasks.push({ ms: Math.round(entry.duration), at: Math.round(entry.startTime) });
      }
    }).observe({ type: 'longtask', buffered: true } as any);
  });
}

function resetFrames(tv: Page): Promise<void> {
  return tv.evaluate(() => {
    const w = window as any;
    w.__frames = [];
    w.__longTasks = [];
    w.__since = performance.now();
  });
}

const readFrames = (tv: Page) => tv.evaluate(() => {
  const w = window as any;
  const frames = (w.__frames ?? []) as Array<{ ms: number; t: number }>;
  const since = Number(w.__since) || 0;
  const real = frames.filter((entry) => entry.ms > 0 && entry.ms < 5_000);
  return {
    total: real.length,
    maxFrameMs: real.length ? Math.round(Math.max(...real.map((entry) => entry.ms))) : 0,
    framesOver50: real.filter((entry) => entry.ms > 50).length,
    over50: real
      .filter((entry) => entry.ms > 50)
      .map((entry) => ({ ms: Math.round(entry.ms), at: Math.round(entry.t - since) }))
      .slice(0, 10),
  };
});

test.describe.configure({ mode: 'serial' });

// I telefoni chiudono a metà prova: il trace del fallimento non può più
// registrare i loro contesti.
test.use({ trace: 'off' });

test('D3: la TV delle Biglie regge la gara a 720p, CPU 4× @frame', async ({ browser }) => {
  test.setTimeout(420_000);
  const table = await openTable(browser, ['ATLANTE', 'BOREALE', 'CENTAURO', 'DELFINO']);

  try {
    const { tv, admin, phones } = table;
    expect(await startTestGame(admin, 'BIGLIE'), 'TEST LOCALE non ha avviato BIGLIE').toBe(true);
    await expect
      .poll(async () => (await readTv(tv)).mode, { timeout: 60_000 })
      .toBe('BIGLIE');

    // Scelta della biglia: tocca il telefono di turno, in ordine sorteggiato.
    // Se un tocco cade, la scena passa da sola dopo dieci secondi.
    const pickDeadline = Date.now() + 90_000;
    while (Date.now() < pickDeadline) {
      if ((await bigliePhase(tv)) === 'RACE') break;
      for (const phone of phones) {
        const card = phone.locator('.biglie-card:not([disabled])').first();
        if (await card.isVisible().catch(() => false)) {
          await card.click({ force: true, timeout: 2_000 }).catch(() => undefined);
        }
      }
      await tv.waitForTimeout(300);
    }
    expect(await bigliePhase(tv), 'la gara non è partita dopo le quattro scelte').toBe('RACE');
    await expect(tv.locator('.bg-race-stage canvas')).toBeVisible({ timeout: 30_000 });

    // La misura riguarda la TV. I quattro telefoni sono pagine di prova sullo
    // stesso computer: in serata stanno su dispositivi diversi e non rubano
    // CPU alla TV. Le scelte sono fatte, quindi chiudono (la Caccia misura
    // con i soli socket, per lo stesso motivo).
    for (const phone of phones) await phone.context().close().catch(() => undefined);

    // La scena si assesta (via, prima curva e primi urti), poi si misurano
    // quattro secondi pieni a CPU 4× come chiede il documento.
    const session = await tv.context().newCDPSession(tv);
    await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await instrumentFrames(tv);
    await tv.waitForTimeout(4_000);
    await resetFrames(tv);
    await tv.waitForTimeout(4_000);

    const frames = await readFrames(tv);
    const longTasks = await tv.evaluate(() => (window as any).__longTasks ?? []).catch(() => []);
    await session.send('Emulation.setCPUThrottlingRate', { rate: 1 }).catch(() => undefined);
    console.log(
      `D3 biglie: ${frames.total} frame a CPU 4×, max ${frames.maxFrameMs}ms, `
      + `oltre 50ms: ${frames.framesOver50} ${JSON.stringify(frames.over50)}`
      + ` · long task: ${JSON.stringify(longTasks.slice(0, 8))}`,
    );

    // La misura non vale se la gara era già finita o ferma.
    expect(await bigliePhase(tv), 'la gara è finita durante la misura').toBe('RACE');
    expect(frames.total, 'nessun frame misurato: la TV non stava disegnando').toBeGreaterThan(60);
    expect(frames.framesOver50, `frame oltre 50 ms: ${JSON.stringify(frames.over50)}`).toBe(0);
  } finally {
    await closeTable(table);
  }
});
