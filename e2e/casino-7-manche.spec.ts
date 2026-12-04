import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';

/**
 * Casino 7 manche — la prova di sala che mancava.
 *
 * La scaletta dell'atto 5 gioca sette manche: quattro puntate (colore,
 * dozzina, parità, alto/basso), il numero secco e due girate che non
 * riaprono il voto. Qui si giocano tutte e sette con due telefoni veri:
 *
 * - alla sesta manche la TV si ricarica a giro avviato: il bonus riparte dal
 *   checkpoint del server, non dalla prima manche;
 * - nello stesso momento il telefono si ricarica e deve restare dentro il
 *   bonus, non tornare alla schermata del nome;
 * - a fine settima manche la TV mostra la classifica e, dopo un altro refresh,
 *   il bonus chiuso non si rigioca.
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
  const id = Number(body?.id ?? body?.gameId ?? 0);
  return Number.isFinite(id) && id > 0 ? id : null;
}

async function createGame(tvToken: string): Promise<number> {
  const response = await fetch(`${BACKEND}/games`, {
    method: 'POST',
    headers: { 'X-Session-Token': tvToken },
  });
  expect(response.ok, `POST /games ha risposto ${response.status}`).toBeTruthy();
  return Number((await response.json())?.id ?? 0);
}

async function openLobby(page: Page): Promise<void> {
  const intro = page.locator('.intro-screen');
  await intro.waitFor({ state: 'visible', timeout: 8_000 }).catch(() => undefined);
  if (await intro.isVisible().catch(() => false)) {
    await intro.click({ force: true });
    await page.keyboard.press('Enter');
  }
  const lobby = page.getByRole('button', { name: /APRI LOBBY/ });
  await lobby.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
  if (await lobby.isVisible().catch(() => false)) await lobby.click();
}

async function openTv(page: Page, gameId: number): Promise<void> {
  await page.addInitScript(({ id, demos }) => {
    localStorage.setItem('activeGameId', String(id));
    localStorage.setItem(`demoSeen:${id}`, JSON.stringify(demos));
  }, { id: gameId, demos: DEMO_TYPES });
  // `sim=1`: la scaletta simulata e i pulsanti bonus della regia, come N-49.
  await page.goto(`/tv?regia=${encodeURIComponent(REGIA_SECRET)}&debug=1&sim=1`);
  await openLobby(page);
  await page.locator('.pairing-code').waitFor({ state: 'visible', timeout: 45_000 });
}

async function pairAdmin(page: Page, gameId: number, code: string): Promise<void> {
  await page.addInitScript((id) => localStorage.setItem('activeGameId', String(id)), gameId);
  await page.goto(`/admin?pair=${code.replace(/\D/g, '')}`);
  const start = page.getByRole('button', { name: /PARTI/ }).first();
  await expect(start).toBeVisible({ timeout: 60_000 });
  await page.waitForFunction(() => {
    const admin = (window as any).ng?.getComponent(document.querySelector('app-admin-component'));
    return admin?.ws?.connected?.() === true;
  }, null, { timeout: 30_000 });
}

async function joinPhone(page: Page, gameId: number, name: string): Promise<void> {
  await page.goto(`/play?game=${gameId}`);
  await page.locator('#team-name').fill(name);
  await page.getByRole('button', { name: 'AVANTI' }).click({ force: true });
  await page.getByRole('button', { name: 'CONFERMA E ENTRA' }).click({ force: true });
  await expect(page.locator('.header-round, app-button-test')).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await expect(page.locator('.header-round')).toBeVisible({ timeout: 30_000 });
}

/** La manche accesa nella striscia della TV (1-based). */
async function activeManche(tv: Page): Promise<number> {
  return tv.evaluate(() => {
    const strip = [...document.querySelectorAll('.casino-manche')];
    return strip.findIndex((node) => node.classList.contains('on')) + 1;
  });
}

test.describe('Casino 7 manche — refresh e riconnessione', () => {
  let bootstrapToken = '';

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      await openTv(page, 1);
      const id = await activeGameId();
      expect(id, 'nessuna partita attiva dopo APRI LOBBY').not.toBeNull();
      bootstrapToken = await page.evaluate(
        (gameId) => localStorage.getItem(`quizzone.session.${gameId}.TV`) ?? '',
        id!,
      );
      expect(bootstrapToken, 'token TV assente nella lobby').not.toBe('');
    } finally {
      await context.close().catch(() => undefined);
    }
  });

  test('sette manche, refresh della TV e del telefono alla sesta @smoke', async ({ browser }) => {
    test.setTimeout(420_000);
    const gameId = await createGame(bootstrapToken);
    const contexts: BrowserContext[] = [];
    const open = async (mobile = false) => {
      const context = await browser.newContext(mobile ? { ...devices['iPhone 14'] } : {});
      contexts.push(context);
      return context.newPage();
    };

    try {
      const tv = await open();
      await openTv(tv, gameId);
      const code = (await tv.locator('.pairing-code').innerText()).replace(/\D/g, '');
      const admin = await open();
      await pairAdmin(admin, gameId, code);
      const phones = [await open(true), await open(true)];
      await joinPhone(phones[0], gameId, 'C7-1');
      await joinPhone(phones[1], gameId, 'C7-2');

      await admin.getByRole('button', { name: '🎰 CASINO 7 MANCHE', exact: true }).click();
      // L'host del componente non ha una scatola propria: la striscia delle
      // manche è ciò che si vede davvero in scena.
      await expect(tv.locator('.casino-manche').first()).toBeVisible({ timeout: 30_000 });

      for (let manche = 1; manche <= 7; manche += 1) {
        // La striscia è la fonte: la manche corrente si accende prima del voto.
        await expect.poll(() => activeManche(tv), { timeout: 30_000 }).toBe(manche);

        // Le prime cinque manche si votano; dalla sesta il numero è già scelto.
        if (manche <= 5) {
          for (const phone of phones) {
            const cell = phone.locator('.casino-cell').first();
            await expect(cell).toBeEnabled({ timeout: 30_000 });
            await cell.click({ force: true });
          }
        }

        // Il giro parte quando tutti hanno votato (o da solo dalla sesta).
        await expect(tv.locator('.casino-spin')).toBeVisible({ timeout: 45_000 });

        // Il reveal della manche: il numero uscito e i punti.
        await expect(tv.locator('.casino-win')).toBeVisible({ timeout: 45_000 });

        if (manche === 6) {
          // Refresh a manche 6 conclusa: il checkpoint del reveal è già stato
          // scritto, quindi la TV deve riaprire la manche 6, non la prima.
          await tv.reload();
          await expect(tv.locator('.casino-manche').first()).toBeVisible({ timeout: 45_000 });
          await expect.poll(() => activeManche(tv), { timeout: 20_000 }).toBe(6);

          // Riconnessione del telefono: resta dentro il bonus.
          await phones[0].reload();
          await expect(phones[0].locator('.header-round')).toBeVisible({ timeout: 30_000 });
          await expect(phones[0].locator('#team-name')).toHaveCount(0);
        }
      }

      // Settima manche chiusa: classifica del bonus.
      await expect(tv.locator('.casino-finale')).toBeVisible({ timeout: 45_000 });
      // Il pannello compare prima delle righe: leggerle subito dava 0 o 1 riga
      // (visto il 4 dicembre, «classifica del Casino»). Si aspetta la classifica
      // vera, senza indebolire l'asserzione.
      await expect
        .poll(() => tv.locator('.casino-finale-row').count(), { timeout: 20_000 })
        .toBeGreaterThanOrEqual(2);
      const rows = await tv.locator('.casino-finale-row').allInnerTexts();
      expect(rows.length, 'classifica del Casino').toBeGreaterThanOrEqual(2);
      for (const row of rows) {
        // La riga è «1. C7-1\n100»: il punteggio è l'ultima riga.
        const last = row.trim().split(/\s+/).pop() ?? '';
        const score = Number(last.replace(/\./g, ''));
        expect(Number.isFinite(score), `punteggio leggibile in «${row}»`).toBeTruthy();
        expect(score, `massimo del Casino 7 manche in «${row}»`).toBeLessThanOrEqual(1500);
      }

      // La finale resta in scena sette secondi, poi il bonus si chiude e paga.
      await expect(tv.locator('app-casino-bonus')).toHaveCount(0, { timeout: 25_000 });
      // Bonus chiuso e pagato: un refresh della TV non lo rigioca.
      await tv.reload();
      await tv.waitForTimeout(6_000);
      await expect(tv.locator('app-casino-bonus')).toHaveCount(0);
    } finally {
      for (const context of contexts) await context.close().catch(() => undefined);
    }
  });
});
