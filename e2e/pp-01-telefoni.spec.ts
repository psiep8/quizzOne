import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';
import { bootstrapTvToken, joinPhone, openTv } from './tv-bootstrap';

/**
 * PP-01 — Ruota della fortuna e Time Buzzer con quattro telefoni veri.
 *
 * Ruota: la manche 2 si gioca oltre la vecchia scadenza di round (105 s):
 * tutti e quattro i telefoni devono restare giocabili fino alla fine della
 * manche e il buzz di un telefono deve arrivare alla TV.
 * Time Buzzer: tre manche, quattro telefoni, ricarica di un telefono a metà
 * dell'ultima manche e ultimo STOP oltre la vecchia scadenza di round (105 s).
 * Il server deve accettare tutti e quattro i tempi (nessun `missed`).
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
  const id = Number(body?.id ?? 0);
  expect(id).toBeGreaterThan(0);
  return id;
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

async function openGame(tv: Page, type: string, round: number): Promise<void> {
  await seekRound(tv, round);
  await tv.waitForTimeout(400);
  const advance = tv.locator('.dock-btn.advance');
  await advance.waitFor({ state: 'attached', timeout: 15_000 });
  await expect.poll(
    () => advance.evaluate((el) => !(el as HTMLButtonElement).disabled),
    { timeout: 15_000, message: 'AVANTI della dock non disponibile' },
  ).toBe(true);
  await advance.evaluate((el) => (el as HTMLButtonElement).click());
  const deadline = Date.now() + 45_000;
  let current: string | null = null;
  while (Date.now() < deadline) {
    current = await tv.evaluate(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-game-component'),
      );
      return component?.currentMode?.()?.type ?? null;
    });
    if (current === type) return;
    await tv.waitForTimeout(200);
  }
  throw new Error(`la TV non ha aperto ${type} (round ${round}): scena ${current ?? 'nessuna'}`);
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
      roundActive: call('roundActive'),
      roundClosed: call('roundClosed'),
      inputReady: call('inputReady'),
      hasAnswered: call('hasAnswered'),
      buzzPhase: call('buzzPhase'),
      buzzManche: call('buzzManche'),
      deadline: call('roundDeadlineAt'),
      gameState: call('gameState'),
    };
  });
}

async function waitForTv(tv: Page, predicate: (state: any) => boolean, timeoutMs = 60_000): Promise<any> {
  const deadline = Date.now() + timeoutMs;
  let last: any = null;
  while (Date.now() < deadline) {
    last = await tvDisplay(tv).catch(() => last);
    if (last && predicate(last)) return last;
    await tv.waitForTimeout(250);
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
    await phone.waitForTimeout(150);
  }
  throw new Error(`telefono ${label} non pronto entro ${timeoutMs} ms: ${JSON.stringify(last)}`);
}

async function joinFourPhones(browser: any, gameId: number, names: string[], contexts: BrowserContext[]): Promise<Page[]> {
  const phones: Page[] = [];
  for (const name of names) {
    const context = await browser.newContext({ ...devices['iPhone 14'] });
    contexts.push(context);
    const phone = await context.newPage();
    await joinPhone(phone, gameId, name);
    phones.push(phone);
  }
  return phones;
}

test.describe('PP-01: quattro telefoni', () => {
  let token = '';

  test.beforeAll(async () => {
    token = await bootstrapTvToken();
  });

  test('Ruota della fortuna: 4 telefoni giocano la manche 2 oltre la vecchia scadenza', async ({ browser }) => {
    test.setTimeout(420_000);
    const gameId = await createGame(token);
    const names = ['PP1-A', 'PP1-B', 'PP1-C', 'PP1-D'];
    const contexts: BrowserContext[] = [];
    try {
      const tv = await (async () => {
        const context = await browser.newContext();
        contexts.push(context);
        const page = await context.newPage();
        await page.setViewportSize(VIEWPORT);
        await seedRound(page, 2);
        await openTv(page, gameId);
        return page;
      })();
      const phones = await joinFourPhones(browser, gameId, names, contexts);
      await expect.poll(
        () => tv.locator('.lobby-teams .lobby-team').count(),
        { timeout: 120_000, message: 'la lobby non mostra 4 telefoni' },
      ).toBe(4);

      await openGame(tv, 'WHEEL_OF_FORTUNE', 2);
      // Manche 1: tutti e 4 i telefoni sono in gioco e possono prenotare.
      // Nessuno prenota, così allo scadere dei 60 s la TV apre la manche 2.
      await waitForTv(tv, (state) => state.type === 'WHEEL_OF_FORTUNE'
        && Number(state.data?.manche) === 1, 60_000);
      for (const [index, phone] of phones.entries()) {
        await waitForPhone(phone, names[index], (state) => state.type === 'WHEEL_OF_FORTUNE'
          && state.roundActive === true && state.roundClosed === false && state.inputReady === true,
          60_000);
        await expect(phone.locator('.buzz-button.wheel-theme')).toBeEnabled({ timeout: 15_000 });
      }

      // La manche 2 parte da sola dopo i 60 s della manche 1.
      await waitForTv(tv, (state) => state.type === 'WHEEL_OF_FORTUNE'
        && Number(state.data?.manche) === 2, 90_000);
      const manche2Start = Date.now();

      // In ogni istante campionato della manche 2 tutti e 4 i telefoni possono
      // rispondere. A 50 s la vecchia scadenza di round (105 s dall'apertura)
      // era già passata: il telefono sarebbe stato chiuso.
      for (const target of [5_000, 25_000, 50_000]) {
        const wait = target - (Date.now() - manche2Start);
        if (wait > 0) await tv.waitForTimeout(wait);
        for (const [index, phone] of phones.entries()) {
          const state = await phoneState(phone);
          expect(state.roundActive, `${names[index]} a ${target} ms di manche 2`).toBe(true);
          expect(state.roundClosed, `${names[index]} a ${target} ms di manche 2`).toBe(false);
          expect(state.inputReady, `${names[index]} a ${target} ms di manche 2`).toBe(true);
          expect(Number(state.deadline), `${names[index]} scadenza rinnovata`).toBeGreaterThan(manche2Start + 55_000);
          await expect(phone.locator('.buzz-button.wheel-theme'), `${names[index]} pulsante a ${target} ms`)
            .toBeEnabled();
        }
      }

      // Oltre la vecchia scadenza un telefono prenota davvero.
      await phones[1].locator('.buzz-button.wheel-theme').click({ force: true });
      await expect.poll(async () => (await tvDisplay(tv)).data?.buzzedPlayer, {
        timeout: 15_000, message: 'il buzz della manche 2 oltre i 105 s non arriva alla TV',
      }).toBe('PP1-B');
      await tv.waitForTimeout(2_500);
      for (const [index, phone] of phones.entries()) {
        const state = await phoneState(phone);
        expect(state.roundActive, `${names[index]} dopo il buzz di manche 2`).toBe(true);
        expect(state.roundClosed, `${names[index]} dopo il buzz di manche 2`).toBe(false);
      }
    } finally {
      await Promise.all(contexts.map((context) => context.close().catch(() => undefined)));
    }
  });

  test('Time Buzzer: 4 telefoni, 3 manche, ricarica a metà ultima manche e ultimo STOP oltre i 105 s', async ({ browser }) => {
    test.setTimeout(540_000);
    const gameId = await createGame(token);
    const names = ['PP1-A', 'PP1-B', 'PP1-C', 'PP1-D'];
    const contexts: BrowserContext[] = [];
    try {
      const tv = await (async () => {
        const context = await browser.newContext();
        contexts.push(context);
        const page = await context.newPage();
        await page.setViewportSize(VIEWPORT);
        await seedRound(page, 20);
        await openTv(page, gameId);
        return page;
      })();
      const phones = await joinFourPhones(browser, gameId, names, contexts);
      await expect.poll(
        () => tv.locator('.lobby-teams .lobby-team').count(),
        { timeout: 120_000, message: 'la lobby non mostra 4 telefoni' },
      ).toBe(4);

      // TIME_BUZZER nella scaletta vera è il round 20 (atto 3, quinto gioco).
      await openGame(tv, 'TIME_BUZZER', 20);
      const running = (manche: number) => (state: any) =>
        state.type === 'TIME_BUZZER'
        && String(state.data?.phase) === 'running'
        && Number(state.data?.manche) === manche;
      const reveal = (manche: number) => (state: any) =>
        state.type === 'TIME_BUZZER'
        && Number(state.data?.manche) === manche
        && Boolean(state.data?.reveal);
      let manche3RunningStartedAt = 0;

      for (let manche = 1; manche <= 3; manche += 1) {
        await waitForTv(tv, running(manche), manche === 1 ? 90_000 : 60_000);
        if (manche === 3) manche3RunningStartedAt = Date.now();
        // A ogni manche tutti i telefoni sono armati con la scadenza del server.
        for (const [index, phone] of phones.entries()) {
          const state = await waitForPhone(phone, names[index], (value) =>
            value.type === 'TIME_BUZZER'
            && value.buzzPhase === 'running'
            && Number(value.buzzManche) === manche
            && value.roundActive === true
            && value.roundClosed === false
            && value.inputReady === true,
            20_000);
          expect(Number(state.deadline), `${names[index]} scadenza manche ${manche}`).toBeGreaterThan(Date.now());
          await expect(phone.locator('.buzz-btn'), `${names[index]} STOP manche ${manche}`).toBeEnabled();
        }

        if (manche === 1) {
          await phones[0].locator('.buzz-btn').click({ force: true });
          await expect.poll(async () => {
            const data = (await tvDisplay(tv)).data;
            return (data?.guesses ?? []).map((guess: any) => guess.playerName);
          }, { timeout: 15_000, message: 'lo STOP di PP1-A non arriva alla TV' }).toContain('PP1-A');
        } else if (manche === 2) {
          await phones[1].locator('.buzz-btn').click({ force: true });
          await expect.poll(async () => {
            const data = (await tvDisplay(tv)).data;
            return (data?.guesses ?? []).map((guess: any) => guess.playerName);
          }, { timeout: 15_000, message: 'lo STOP di PP1-B non arriva alla TV' }).toContain('PP1-B');
        } else {
          // Ultima manche: PP1-C si ricarica a metà manche e deve riarmarsi
          // dallo snapshot; l'ultimo STOP (PP1-D) arriva dopo i vecchi 105 s.
          await tv.waitForTimeout(3_000);
          await phones[2].reload();
          await phones[2].locator('app-remote-component').waitFor({ state: 'attached', timeout: 30_000 });
          const reloaded = await waitForPhone(phones[2], 'PP1-C ricaricato', (value) =>
            value.type === 'TIME_BUZZER'
            && value.buzzPhase === 'running'
            && Number(value.buzzManche) === 3
            && value.roundActive === true
            && value.roundClosed === false
            && value.inputReady === true,
            25_000);
          expect(Number(reloaded.deadline), 'scadenza dopo la ricarica').toBeGreaterThan(Date.now());
          await expect(phones[2].locator('.buzz-btn'), 'STOP dopo la ricarica').toBeEnabled();

          await phones[0].locator('.buzz-btn').click({ force: true });
          await phones[1].locator('.buzz-btn').click({ force: true });
          await phones[2].locator('.buzz-btn').click({ force: true });

          // PP1-D ferma il tempo a 16 s dall'inizio della manche 3: dall'apertura
          // del round sono passati più dei 105 s della vecchia scadenza.
          const wait = 16_000 - (Date.now() - manche3RunningStartedAt);
          if (wait > 0) await tv.waitForTimeout(wait);
          const lastPhone = await phoneState(phones[3]);
          expect(lastPhone.roundActive, 'PP1-D ancora aperto a 16 s di manche 3').toBe(true);
          expect(lastPhone.roundClosed, 'PP1-D ancora aperto a 16 s di manche 3').toBe(false);
          expect(lastPhone.buzzPhase, 'PP1-D armato a 16 s di manche 3').toBe('running');
          await expect(phones[3].locator('.buzz-btn'), 'STOP di PP1-D a 16 s').toBeEnabled();
          await phones[3].locator('.buzz-btn').click({ force: true });
        }

        if (manche === 3) {
          const shown = await waitForTv(tv, reveal(3), 30_000);
          const results = Array.isArray(shown.data?.reveal?.results) ? shown.data.reveal.results : [];
          const accepted = results
            .filter((row: any) => !row.missed && Number(row.ms) > 0)
            .map((row: any) => row.playerName)
            .sort();
          expect(accepted, 'tempi accettati dal server nella manche 3').toEqual([...names].sort());
        } else {
          await waitForTv(tv, reveal(manche), 35_000);
        }
      }
    } finally {
      await Promise.all(contexts.map((context) => context.close().catch(() => undefined)));
    }
  });
});
