import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';

/**
 * C-4 — una caccia vera, dalla regia alla classifica.
 *
 * La regia apre la partita, la TV della caccia nasce dal pulsante AVVIA, tre
 * telefoni entrano dalla lobby e ognuno sceglie il personaggio. Il server mette
 * un tesoro sulla partenza solo nella configurazione E2E: il primo telefono che
 * manda la posizione lo raccoglie senza che il test conosca i tesori nascosti.
 * La TV chiude il tesoro, salva i punti al servizio punteggi e mostra la
 * classifica; il test ricontrolla anche la copia autorevole del backend.
 */

const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';
const DEMO_TYPES = [
  'QUIZ', 'MUSIC', 'IMAGE_BLUR', 'WHEEL_OF_FORTUNE', 'TIMELINE', 'TIME_BUZZER',
  'BOMBA', 'TENNIS_BATTLE', 'ULTIMA_SPIAGGIA', 'AZZARDO', 'ARENA',
  'SPEED_RUSH', 'BIGLIE', 'BONUS_CAVALLO', 'BONUS_KARAOKE', 'BONUS_BIGLIE',
];

async function activeGameId(): Promise<number | null> {
  const response = await fetch(`${BACKEND}/games/active`);
  if (!response.ok) return null;
  const body: any = await response.json().catch(() => null);
  const id = Number(body?.gameId ?? body?.id ?? 0);
  return Number.isFinite(id) && id > 0 ? id : null;
}

/** Intro e «APRI LOBBY»: il codice di abbinamento nasce solo nella lobby. */
async function openLobby(page: Page): Promise<void> {
  const intro = page.locator('.intro-screen');
  await intro.waitFor({ state: 'visible', timeout: 8_000 }).catch(() => undefined);
  if (await intro.isVisible().catch(() => false)) {
    await intro.click({ force: true });
    await page.keyboard.press('Enter');
  }
  const lobby = page.getByRole('button', { name: /APRI LOBBY/ });
  await lobby.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
  if (await lobby.isVisible().catch(() => false)) {
    await lobby.click();
  }
}

/** Regia e gioco vengono create dalla TV di base, poi la TV viene chiusa. */
async function bootstrap(browser: BrowserContext['browser']): Promise<{
  gameId: number;
  adminContext: BrowserContext;
  admin: Page;
}> {
  const tvContext = await browser!.newContext();
  const tv = await tvContext.newPage();
  await tv.addInitScript((demos) => {
    // Le demo fermano il round: in E2E si saltano come una serata già vista.
    localStorage.setItem('demoSeen:1', JSON.stringify(demos));
  }, DEMO_TYPES);
  await tv.goto('/tv?regia=' + REGIA_SECRET + '&sim=1&debug=1', { waitUntil: 'domcontentloaded' });
  await openLobby(tv);
  await expect(tv.locator('.pairing-code')).toBeVisible({ timeout: 45_000 });

  const gameId = await activeGameId();
  expect(gameId, 'nessuna partita attiva dopo APRI LOBBY').not.toBeNull();
  const code = (await tv.locator('.pairing-code').innerText()).replace(/\D/g, '');
  expect(code.length, 'codice TV assente o troppo corto').toBeGreaterThanOrEqual(4);

  const adminContext = await browser!.newContext();
  const admin = await adminContext.newPage();
  await admin.addInitScript((id) => localStorage.setItem('activeGameId', String(id)), gameId!);
  await admin.goto(`/admin?pair=${code}`, { waitUntil: 'domcontentloaded' });
  await expect(admin.locator('app-caccia-admin-panel')).toBeVisible({ timeout: 60_000 });
  await expect(admin.locator('.pairing-panel')).toHaveCount(0, { timeout: 60_000 });

  await tvContext.close().catch(() => undefined);
  return { gameId: gameId!, adminContext, admin };
}

/**
 * Sceglie il personaggio e manda il join con il componente della pagina.
 *
 * Il telefono entra dalla lobby o dall'intro, mai con un secondo login. Il
 * pulsante può essere premuto prima che la sessione WebSocket sia pronta: il
 * joiner lo dice e il test riprova, invece di far finta che sia entrato.
 */
async function preparaPersonaggio(phone: Page): Promise<void> {
  await expect(phone.locator('app-caccia-play')).toBeVisible({ timeout: 60_000 });
  await phone.waitForFunction(
    () => Boolean((window as any).ng?.getComponent(document.querySelector('app-caccia-play'))),
    null,
    { timeout: 30_000 },
  );
  await phone.evaluate(() => {
    const component = (window as any).ng?.getComponent(document.querySelector('app-caccia-play'));
    component?.scegli?.('donna');
  });
}

async function joinPhone(phone: Page, team: string): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await phone.evaluate(() => {
      const component = (window as any).ng?.getComponent(document.querySelector('app-caccia-play'));
      component?.entra?.();
    });
    await phone.waitForTimeout(350);
    const joined = await phone.evaluate(() => {
      const component = (window as any).ng?.getComponent(document.querySelector('app-caccia-play'));
      return component?.entrato?.() === true;
    }).catch(() => false);
    if (joined) return;
  }
  throw new Error(`${team} non è entrata in lobby`);
}

async function phonePhase(phone: Page): Promise<void> {
  await phone.waitForFunction(() => {
    const component = (window as any).ng?.getComponent(document.querySelector('app-caccia-play'));
    return component?.fase?.() === 'PLAY';
  }, null, { timeout: 60_000 });
}

async function tvPhase(tv: Page, phase: string): Promise<void> {
  await tv.waitForFunction((expected) => {
    const component = (window as any).ng?.getComponent(document.querySelector('app-caccia-tv'));
    return component?.fase?.() === expected;
  }, phase, { timeout: 60_000 });
}

test.describe.configure({ mode: 'serial' });

test.describe('C-4: regia, TV e tre telefoni', () => {
  test('avvio dalla regia, join, un tesoro e classifica', async ({ browser }) => {
    test.setTimeout(300_000);
    const { gameId, adminContext, admin } = await bootstrap(browser);
    const phoneContexts: BrowserContext[] = [];

    try {
      // 1. Tre telefoni veri aprono /caccia/play con la stessa partita.
      const phones: Page[] = [];
      for (const team of ['C4-1', 'C4-2', 'C4-3'] as const) {
        const context = await browser.newContext({ ...devices['iPhone 14'] });
        phoneContexts.push(context);
        const phone = await context.newPage();
        await phone.goto(`/caccia/play?game=${gameId}&player=${team}`, { waitUntil: 'domcontentloaded' });
        await preparaPersonaggio(phone);
        phones.push(phone);
      }

      // 2. La regia vede i telefoni collegati e apre la TV della caccia.
      await expect(admin.locator('.caccia-panel .squadra')).toHaveCount(3, { timeout: 60_000 });
      const maps = admin.locator('.caccia-panel .campo select').first();
      await expect.poll(() => maps.locator('option').count(), { timeout: 60_000 }).toBeGreaterThan(0);
      const avvia = admin.locator('.caccia-panel').getByRole('button', { name: 'AVVIA' });
      await expect(avvia).toBeEnabled({ timeout: 15_000 });
      const popup = adminContext.waitForEvent('page', { timeout: 30_000 });
      await avvia.click();
      const tv = await popup;
      await tv.waitForLoadState('domcontentloaded').catch(() => undefined);
      await expect(tv.locator('.caccia-tv')).toBeVisible({ timeout: 60_000 });

      // 3. I telefoni entrano dalla lobby o dall'intro e mandano la posizione.
      await Promise.all(phones.map((phone, index) => joinPhone(phone, `C4-${index + 1}`)));
      await Promise.all(phones.map(phone => phonePhase(phone)));
      await tvPhase(tv, 'PLAY');

      // 4. La TV chiude il tesoro, salva la classifica e la mostra; i punti
      //    non sono nel payload telefono.
      const adminToken = await admin.evaluate(
        (id) => localStorage.getItem(`pubgame.session.${id}.ADMIN`),
        gameId,
      );
      expect(adminToken, 'token admin assente dopo il pairing').toBeTruthy();
      await expect.poll(async () => (await tv.locator('.riga .punti').allInnerTexts())
        .some((value) => Number(value) >= 200), {
        timeout: 60_000,
        intervals: [300, 500, 800],
        message: 'la TV non ha ricevuto il tesoro sulla partenza',
      }).toBe(true);
      await expect(tv.locator('.classifica')).toContainText(/C4-[123]/);
      await expect(tv.locator('.piede')).toContainText('1 X');

      // 5. La classifica salvata al servizio punteggi è la stessa del backend.
      await expect.poll(async () => {
        const response = await fetch(`${BACKEND}/games/${gameId}/state`, {
          headers: { 'X-Session-Token': adminToken! },
        });
        if (!response.ok) return false;
        const state: any = await response.json().catch(() => null);
        const rows: any[] = Array.isArray(state?.leaderboard) ? state.leaderboard : [];
        return rows.some((row) => ['C4-1', 'C4-2', 'C4-3'].includes(row?.playerName)
          && Number(row?.totalPoints) >= 200
          && Number(row?.correctAnswers) >= 1);
      }, {
        timeout: 60_000,
        intervals: [500, 700, 1_000],
        message: 'la classifica del backend non ha i punti del tesoro',
      }).toBe(true);
    } finally {
      await adminContext.close().catch(() => undefined);
      for (const context of phoneContexts) await context.close().catch(() => undefined);
    }
  });
});
