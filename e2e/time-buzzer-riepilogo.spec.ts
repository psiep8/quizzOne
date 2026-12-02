import { expect, test, type Page } from 'playwright/test';

/**
 * N-28 — il riepilogo di manche del Time Buzzer nella scena vera.
 *
 * Monta la TV con la modalità già aperta e cinque taglie di squadre. Fino a
 * dieci il tabellone sta in una pagina, oltre si passa a righe da sette: il
 * primo nome è sempre il tempo peggiore, l'ultima pagina chiude sul migliore.
 */

const VIEWPORT = { width: 1280, height: 720 };

async function openTv(page: Page): Promise<void> {
  // La suite lascia aperta una partita vera: senza questo la TV si aggancia a
  // quella (game 1) e i suoi broadcast sostituiscono la modalità montata a
  // mano, fermando il timer delle pagine. Il riepilogo è tutto locale.
  await page.routeWebSocket(/.*/, () => undefined);
  await page.goto('/tv?debug=1');
  await page.waitForSelector('app-game-component', { timeout: 45_000 });
  await page.waitForFunction(
    () => Boolean((window as any).ng?.getComponent),
    null,
    { timeout: 45_000 },
  );
  await page.evaluate(() => {
    const host = document.querySelector('app-game-component');
    const component: any = (window as any).ng.getComponent(host);
    component.dismissIntro();
    component.phase.set('QUESTION');
    component.showQuestion.set(true);
  });
}

async function mountManche(page: Page, count: number, manche = 1): Promise<void> {
  await page.evaluate(({ total, numero }) => {
    const host = document.querySelector('app-game-component');
    const ng = (window as any).ng;
    const component: any = ng.getComponent(host);
    const reveal = {
      target: 12000,
      results: Array.from({ length: total }, (_, index) => ({
        playerName: `SQUADRA ${String(index + 1).padStart(2, '0')}`,
        ms: 5000 + index * 100,
        error: 1000 - index * 40,
        eliminated: false,
      })),
    };
    component.currentMode.set({
      type: 'TIME_BUZZER',
      requiresBubbles: false,
      timerDuration: 20,
      getDisplayData: () => ({
        manche: numero,
        total: 3,
        phase: 'reveal',
        targetMs: 12000,
        reveal,
        eliminated: [],
        remaining: reveal.results.map((row) => row.playerName),
      }),
      getIsReading: () => false,
      isRevealed: () => false,
    });
    component.showQuestion.set(true);
    ng.applyChanges(host);
  }, { total: count, numero: manche });

  await expect(page.locator('app-time-buzzer .tb-results')).toBeVisible();
}

test.describe('N-28: riepilogo di manche del Time Buzzer', () => {
  test.use({ viewport: VIEWPORT });

  test('4/8/10/14/20 squadre, dal peggiore al migliore a pagine', async ({ page }) => {
    test.setTimeout(120_000);
    await openTv(page);

    for (const count of [4, 8, 10, 14, 20]) {
      await mountManche(page, count, count);
      const expectedRows = count <= 10 ? count : 7;
      const expectedPages = count <= 10 ? 1 : Math.ceil(count / 7);

      await expect(page.locator('app-time-buzzer .tb-row')).toHaveCount(expectedRows);
      await expect(page.locator('app-time-buzzer .tb-row .tb-name').first())
        .toHaveText('SQUADRA 01');
      const geometry = await page.evaluate(() => {
        const wrap = document.querySelector('app-time-buzzer .tb-wrap') as HTMLElement | null;
        return {
          scrollHeight: document.documentElement.scrollHeight,
          bottom: wrap ? +wrap.getBoundingClientRect().bottom.toFixed(1) : null,
        };
      });
      expect(geometry.scrollHeight, `scroll a ${count} squadre`).toBe(VIEWPORT.height);
      expect(geometry.bottom, `tabellone oltre il bordo a ${count} squadre`)
        .toBeLessThanOrEqual(VIEWPORT.height + 0.5);
      if (expectedPages === 1) {
        await expect(page.locator('app-time-buzzer .tb-pager')).toHaveCount(0);
      } else {
        await expect(page.locator('app-time-buzzer .tb-pager')).toContainText(`1 / ${expectedPages}`);
      }

      if (count === 20) {
        // La pagina gira ogni 3 s: si aspetta il testo, non un tempo fisso.
        // Sotto carico il tick può arrivare tardi; il timeout della 2 / 3
        // resta sotto i 6 s della pagina dopo, così non la si salta.
        await expect(page.locator('app-time-buzzer .tb-pager'))
          .toContainText('2 / 3', { timeout: 5_000 });
        await expect(page.locator('app-time-buzzer .tb-pager'))
          .toContainText('3 / 3', { timeout: 8_000 });
        await expect(page.locator('app-time-buzzer .tb-pager')).toContainText('IL MIGLIORE');
        await expect(page.locator('app-time-buzzer .tb-row .tb-name').last())
          .toHaveText('SQUADRA 20');
      }

      // Una nuova manche deve ripartire dalla prima pagina.
      await mountManche(page, count, count + 10);
      if (expectedPages > 1) {
        await expect(page.locator('app-time-buzzer .tb-pager')).toContainText(`1 / ${expectedPages}`);
      }
    }
  });
});