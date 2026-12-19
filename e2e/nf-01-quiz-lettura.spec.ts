import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';
import { bootstrapTvToken, joinPhone, openTv } from './tv-bootstrap';

/**
 * NF-01 — Quiz con quattro telefoni veri: in tutte e quattro le manche, prima
 * compresa, domanda e risposte restano in lettura con il timer fermo (15 s) e
 * i telefoni bloccati sul conto «LEGGI… Ns».
 *
 * Verifica:
 * - un voto durante la lettura viene rifiutato dal server (409 `reading`);
 * - allo sblocco del server i telefoni si riaccendono da soli e il voto entra;
 * - un telefono ricaricato a metà lettura riprende bloccato senza aprire prima;
 * - la pausa durante la lettura ferma il conto e non sblocca la manche.
 */

const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const VIEWPORT = { width: 1280, height: 720 };

async function createGame(tvToken: string): Promise<number> {
  const response = await fetch(`${BACKEND}/games`, {
    method: 'POST',
    headers: { 'X-Session-Token': tvToken },
  });
  expect(response.ok, `POST /games ha risposto ${response.status}`).toBeTruthy();
  const body: any = await response.json();
  return Number(body?.id ?? 0);
}

function seedRound(page: Page, round: number) {
  return page.addInitScript((index) => {
    localStorage.setItem('roundProgress', JSON.stringify({
      totalRounds: 40,
      currentRound: index,
      completedRounds: [],
      nextRoundType: null,
      bonusSlots: [],
      bonusSeed: 20261127,
    }));
  }, round);
}

function seekRound(tv: Page, round: number): Promise<void> {
  return tv.evaluate((index) => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    component?.roundManager?.restoreRound?.(index);
  }, round);
}

function tvDisplay(tv: Page): Promise<any> {
  return tv.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    const mode = component?.currentMode?.() ?? null;
    return {
      type: mode?.type ?? null,
      data: mode?.getDisplayData?.() ?? null,
      timer: typeof mode?.getTimerValue === 'function' ? mode.getTimerValue() : null,
      paused: typeof component?.isPaused === 'function' ? component.isPaused() : null,
    };
  });
}

function phoneState(phone: Page): Promise<any> {
  return phone.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-remote-component'),
    );
    const call = (name: string) =>
      (typeof component?.[name] === 'function' ? component[name]() : null);
    return {
      type: call('questionType'),
      manche: call('quizManche'),
      roundStartId: component?.quizRoundStartId ?? '',
      reading: call('quizReading'),
      readingLeft: call('quizReadingLeft'),
      blocked: call('inputBlockReason'),
      inputReady: call('inputReady'),
      paused: call('paused'),
      hasAnswered: call('hasAnswered'),
      gameState: call('gameState'),
      text: String(document.body?.textContent ?? ''),
    };
  });
}

async function waitForTv(tv: Page, predicate: (state: any) => boolean, timeoutMs = 60_000): Promise<any> {
  const deadline = Date.now() + timeoutMs;
  let last: any = null;
  while (Date.now() < deadline) {
    last = await tvDisplay(tv).catch(() => last);
    if (last && predicate(last)) return last;
    await tv.waitForTimeout(200);
  }
  throw new Error(`TV non pronta entro ${timeoutMs} ms: ${JSON.stringify(last)}`);
}

async function waitForPhone(
  phone: Page,
  label: string,
  predicate: (state: any) => boolean,
  timeoutMs = 30_000,
): Promise<any> {
  const deadline = Date.now() + timeoutMs;
  let last: any = null;
  while (Date.now() < deadline) {
    last = await phoneState(phone).catch(() => last);
    if (last && predicate(last)) return last;
    await phone.waitForTimeout(100);
  }
  throw new Error(`telefono ${label} non pronto entro ${timeoutMs} ms: ${JSON.stringify(last)}`);
}

async function openQuiz(tv: Page): Promise<void> {
  const deadline = Date.now() + 90_000;
  let lastClick = 0;
  for (;;) {
    const state = await tvDisplay(tv);
    if (state.type === 'QUIZ') {
      await expect(tv.locator('.quiz-container')).toBeVisible({ timeout: 30_000 });
      return;
    }
    if (Date.now() >= deadline) throw new Error(`la TV non ha aperto il Quiz: scena ${state.type ?? 'nessuna'}`);
    if (Date.now() - lastClick > 8_000) {
      const advance = tv.locator('.dock-btn.advance');
      const ready = await advance.evaluate((el) => !(el as HTMLButtonElement).disabled).catch(() => false);
      if (ready) {
        await advance.evaluate((el) => (el as HTMLButtonElement).click()).catch(() => undefined);
        lastClick = Date.now();
      }
    }
    await tv.waitForTimeout(200);
  }
}

test.describe('NF-01: lettura Quiz prima del timer', () => {
  test('quattro telefoni: lettura in ogni manche, voto rifiutato, refresh e pausa', async ({ browser }) => {
    test.setTimeout(480_000);
    const token = await bootstrapTvToken();
    const gameId = await createGame(token);
    const names = ['NF1-A', 'NF1-B', 'NF1-C', 'NF1-D'];
    const contexts: BrowserContext[] = [];

    try {
      const tv = await (async () => {
        const context = await browser.newContext();
        contexts.push(context);
        const page = await context.newPage();
        await page.setViewportSize(VIEWPORT);
        await seedRound(page, 1);
        await openTv(page, gameId);
        return page;
      })();

      const phones: Page[] = [];
      for (const name of names) {
        const context = await browser.newContext({ ...devices['iPhone 14'] });
        contexts.push(context);
        const phone = await context.newPage();
        await joinPhone(phone, gameId, name);
        phones.push(phone);
      }

      await expect.poll(
        () => tv.locator('.lobby-teams .lobby-team').count(),
        { timeout: 120_000, message: 'la lobby non mostra 4 telefoni' },
      ).toBe(4);

      await seekRound(tv, 1);
      await openQuiz(tv);

      for (let manche = 1; manche <= 4; manche += 1) {
        // La TV mostra la domanda con il timer fermo a 15: vale anche per la prima manche.
        const readingTv = await waitForTv(tv, (state) =>
          state.type === 'QUIZ'
          && state.data?.isReading === true
          && Number(state.data?.manche) === manche, manche === 1 ? 30_000 : 45_000);
        expect(readingTv.timer, `manche ${manche}: timer fermo in lettura`).toBe(15);
        expect(Number(readingTv.data?.mancheSeconds), `manche ${manche}`).toBe(15);
        expect(String(readingTv.data?.question ?? '').length, `manche ${manche}: domanda`).toBeGreaterThan(0);
        expect(readingTv.data?.options?.length ?? 0, `manche ${manche}: risposte`).toBeGreaterThan(1);
        await expect(tv.locator('.quiz-timer')).toBeVisible();
        await expect(tv.locator('.quiz-timer')).toHaveAttribute('aria-valuenow', '15');

        // Tutti e quattro i telefoni sono bloccati sul conto LEGGI… Ns.
        for (const [index, phone] of phones.entries()) {
          const state = await waitForPhone(phone, names[index], (value) =>
            value.reading === true
            && value.blocked === 'reading'
            && Number(value.manche) === manche, 15_000);
          expect(state.inputReady, `${names[index]} manche ${manche}`).toBe(false);
          expect(state.readingLeft, `${names[index]} manche ${manche}: LEGGI… Ns`).toBeGreaterThan(0);
          expect(state.text, `${names[index]} manche ${manche}`).toContain('LEGGI…');
          expect(state.text, `${names[index]} manche ${manche}`).toContain('La manche sta per aprirsi');
          const chiusi = await phone.locator('.quiz-grid button').evaluateAll(
            (buttons) => buttons.map((button) => (button as HTMLButtonElement).disabled),
          );
          expect(chiusi.length, `${names[index]} manche ${manche}: quattro tasti`).toBe(4);
          expect(chiusi.every(Boolean), `${names[index]} manche ${manche}: tasti spenti`).toBe(true);
        }

        if (manche === 1) {
          // Il server rifiuta un voto arrivato prima dello sblocco.
          const first = await phoneState(phones[0]);
          const refused = await fetch(`${BACKEND}/games/${gameId}/quiz/answer`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Session-Token': String(await phones[0].evaluate((id) =>
                localStorage.getItem(`quizzone.session.${id}.REMOTE`) ?? '', gameId)),
            },
            body: JSON.stringify({
              optionIndex: 0,
              manche: manche - 1,
              roundStartId: first.roundStartId,
            }),
          });
          expect(refused.status, 'voto durante la lettura rifiutato').toBe(409);
          const body: any = await refused.json().catch(() => ({}));
          expect(body?.error, 'motivo del rifiuto').toBe('reading');
        }

        if (manche === 2) {
          // Refresh a metà lettura: riparte bloccato dallo sblocco del server.
          await phones[2].reload({ waitUntil: 'domcontentloaded' });
          await phones[2].locator('app-remote-component').waitFor({ state: 'attached', timeout: 30_000 });
          const reloaded = await waitForPhone(phones[2], 'NF1-C ricaricato', (value) =>
            value.reading === true
            && value.blocked === 'reading'
            && Number(value.manche) === 2
            && value.text.includes('LEGGI…'), 15_000);
          expect(reloaded.inputReady, 'telefono ricaricato in lettura').toBe(false);
          expect(reloaded.hasAnswered, 'nessun voto partito dalla ricarica').toBe(false);
        }

        if (manche === 3) {
          // Pausa durante la lettura: il conto si ferma e i tasti restano spenti.
          const before = await phoneState(phones[1]);
          await tv.evaluate(() => {
            const component: any = (window as any).ng?.getComponent(
              document.querySelector('app-game-component'),
            );
            component?.togglePause?.();
          });
          await waitForPhone(phones[1], 'NF1-B in pausa', (value) => value.paused === true, 10_000);
          await tv.waitForTimeout(1_500);
          const pausedTv = await tvDisplay(tv);
          expect(pausedTv.data?.isReading, 'TV in lettura durante la pausa').toBe(true);
          expect(pausedTv.timer, 'timer TV fermo in pausa').toBe(15);
          const pausedPhone = await phoneState(phones[1]);
          expect(pausedPhone.reading, 'telefono in lettura durante la pausa').toBe(true);
          expect(pausedPhone.inputReady, 'telefono bloccato in pausa').toBe(false);
          expect(Number(pausedPhone.readingLeft), 'conto LEGGI fermo in pausa')
            .toBeLessThanOrEqual(Number(before.readingLeft));
          await tv.evaluate(() => {
            const component: any = (window as any).ng?.getComponent(
              document.querySelector('app-game-component'),
            );
            component?.togglePause?.();
          });
          await waitForPhone(phones[1], 'NF1-B dopo la ripresa', (value) => value.paused === false, 10_000);
        }

        // Allo sblocco del server TV e telefoni si aprono insieme.
        await waitForTv(tv, (state) =>
          state.type === 'QUIZ'
          && state.data?.isReading === false
          && Number(state.data?.manche) === manche
          && Number(state.data?.deadlineAt) > Date.now(), 15_000);
        for (const [index, phone] of phones.entries()) {
          await waitForPhone(phone, `${names[index]} sbloccato`, (value) =>
            value.reading === false
            && value.inputReady === true
            && Number(value.manche) === manche, 10_000);
          await expect(phone.locator('.quiz-grid button').first(), `${names[index]} tasto A`).toBeEnabled();
        }

        if (manche === 1) {
          // Subito dopo lo sblocco la stessa risposta entra e arriva alla TV.
          const tvNow = await tvDisplay(tv);
          const options: string[] = Array.isArray(tvNow.data?.options) ? tvNow.data.options : [];
          const correct = Math.max(0, options.indexOf(tvNow.data?.currentManche?.correctAnswer ?? ''));
          await phones[0].locator('.quiz-grid button').nth(correct).click({ force: true });
          await expect.poll(async () => {
            const data = (await tvDisplay(tv)).data;
            return (data?.answers ?? [])
              .filter((row: any) => Number(row.manche) === 0)
              .map((row: any) => row.playerName);
          }, { timeout: 15_000, message: 'il voto di NF1-A dopo lo sblocco non arriva alla TV' })
            .toContain(names[0]);
        }
      }
    } finally {
      await Promise.all(contexts.map((context) => context.close().catch(() => undefined)));
    }
  });
});
