import { expect, test, type Browser, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from '../ports';
import { bootstrapTvToken, createGame, joinPhone, openTv, REGIA_SECRET } from '../tv-bootstrap';

/**
 * FF-01 / FF-02a / FF-04 su WebKit iPhone (14 e SE).
 *
 * I tre bug avevano la stessa radice: l'input del telefono dipendeva da stati
 * transitori e da nodi rimontati dal polling. Qui si gioca la partita vera:
 * Bomba con due telefoni, Musica con la prenotazione, Azzardo con dodici
 * fiches su tre caselle e la conferma esplicita.
 *
 * Le sonde sono solo DOM: la build di produzione servita in E2E non espone
 * `window.ng`, quindi `ng.getComponent` restituisce null su TV e telefoni.
 */

const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;

type RoundType = 'BOMBA' | 'MUSIC' | 'AZZARDO';

const TV_SCENE: Record<RoundType, string> = {
  BOMBA: 'app-bomba',
  MUSIC: 'app-song',
  AZZARDO: 'app-azzardo',
};

async function tvToken(page: Page, gameId: number): Promise<string> {
  return page.evaluate((id) => localStorage.getItem(`quizzone.session.${id}.TV`) ?? '', gameId);
}

/**
 * Bomba nasce in pausa sul server (il tabellone si prepara durante l'intro):
 * il pulsante della TV scioglie pausa e nastro della scena insieme. Il server
 * può segnare la pausa dopo la comparsa della scena: si controlla per qualche
 * secondo e, se serve, si scioglie anche via REST prima del tocco in TV.
 */
async function ensureRoundRunning(tv: Page, gameId: number): Promise<void> {
  const pause = tv.locator('.dock-btn[aria-label="Pausa"]');
  const token = await tvToken(tv, gameId);
  for (let attempt = 0; attempt < 24; attempt += 1) {
    if (await pause.evaluate((el) => el.classList.contains('is-paused')).catch(() => false)) {
      await pause.click({ force: true });
      await tv.waitForTimeout(300);
      continue;
    }
    if (token) {
      const response = await fetch(`${BACKEND}/games/${gameId}/sync?sinceSeq=0`, {
        headers: { 'X-Session-Token': token },
      }).catch(() => null);
      if (response?.ok) {
        const state = (await response.json()).snapshot;
        if (state?.paused === false) return;
        if (state?.paused === true) {
          await fetch(`${BACKEND}/games/${gameId}/round/resume`, {
            method: 'POST',
            headers: { 'X-Session-Token': token },
          }).catch(() => undefined);
        }
      }
    }
    await tv.waitForTimeout(300);
  }
}

/**
 * Il telefono a cui tocca: la prima casella abilitata è il segnale del turno.
 * Il click parte subito, senza l'attesa di stabilità di `tap`: il turno della
 * Bomba scade e il pulsante si disabilita mentre Playwright lo aspetta.
 */
async function pickFirstBombaCell(tv: Page, phones: Page[], timeoutMs: number): Promise<{ phone: Page; label: string }> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    // WebKit rallenta i timer delle pagine in secondo piano: la scena della TV
    // deve restare in primo piano mentre il nastro dell'intro avanza.
    await tv.bringToFront().catch(() => undefined);
    for (const phone of phones) {
      const cell = phone.locator('.bomba-cell:not([disabled])').first();
      const free = await cell.count().catch(() => 0);
      if (free === 0) continue;
      const label = (await cell.innerText().catch(() => '')).trim();
      const clicked = await cell.evaluate((element) => {
        (element as HTMLElement).click();
        return true;
      }).catch(() => false);
      if (clicked) return { phone, label };
    }
    await phones[0].waitForTimeout(200);
  }
  for (const [index, phone] of phones.entries()) {
    const text = await phone.locator('body').innerText().catch(() => '?');
    console.log(`[PHONE ${index}]`, text.replace(/\s+/g, ' ').slice(0, 400));
  }
  const tvText = await phones[0].context().browser()?.contexts()
    .find((context) => context.pages().some((page) => page.url().includes('/tv')))
    ?.pages().find((page) => page.url().includes('/tv'))
    ?.locator('body').innerText().catch(() => '?');
  if (tvText) console.log('[TV AL TIMEOUT]', tvText.replace(/\s+/g, ' ').slice(0, 500));
  const tvPage = phones[0].context().browser()?.contexts()
    .flatMap((context) => context.pages()).find((page) => page.url().includes('/tv'));
  if (tvPage) {
    console.log('[TV CLASSI]', await tvPage.locator('.game-container').getAttribute('class').catch(() => '?'));
  }
  throw new Error('nessun telefono ha ottenuto il turno della Bomba');
}

async function startRound(browser: Browser, names: string[], type: RoundType): Promise<{
  gameId: number;
  tv: Page;
  phones: Page[];
  contexts: BrowserContext[];
  close: () => Promise<void>;
}> {
  const token = await bootstrapTvToken();
  const gameId = await createGame(token);
  const contexts: BrowserContext[] = [];
  // Il progetto è iPhone: la TV deve restare desktop, o il guard desktop-only
  // la rimanda alla schermata di ingresso del telefono.
  const tv = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    isMobile: false,
    hasTouch: false,
    deviceScaleFactor: 1,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  }).then((context) => {
    contexts.push(context);
    return context.newPage();
  });
  tv.on('console', (message) => console.log('[TVCONSOLE]', message.type(), message.text()));
  tv.on('pageerror', (error) => console.log('[TVPAGEERROR]', error.message));
  await tv.addInitScript((id) => localStorage.setItem('activeGameId', String(id)), gameId);
  // Scaletta vera: Musica è il primo round, Azzardo l'ottavo, Bomba il nono.
  // Si avanza con AVANTI fino al gioco del test, senza saltare la scaletta.
  await openTv(tv, gameId);
  // Il token TV arriva con la sessione: si legge solo quando serve, dopo l'avvio.
  await expect.poll(() => tvToken(tv, gameId), { timeout: 30_000 }).not.toBe('');

  const phones: Page[] = [];
  for (const name of names) {
    // Telefoni con il device del progetto: iPhone 14 o iPhone SE.
    const context = await browser.newContext();
    contexts.push(context);
    const phone = await context.newPage();
    phone.on('websocket', (socket) => {
      console.log('[WS]', socket.url());
      socket.on('socketerror', (error) => console.log('[WSERR]', error));
      socket.on('close', () => console.log('[WSCLOSE]', socket.url()));
    });
    phone.on('console', (message) => {
      if (message.type() === 'error') console.log('[PHONEERR]', message.text());
    });
    phones.push(phone);
  }
  await Promise.all(phones.map((phone, index) => joinPhone(phone, gameId, names[index])));

  // La build di produzione non ha il dock TEST LOCALE: si attraversa la
  // scaletta di simulazione con AVANTI, un round alla volta.
  const advance = tv.locator('.dock-btn.advance');
  await advance.waitFor({ state: 'visible', timeout: 20_000 });
  const scene = tv.locator(TV_SCENE[type]);
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (await scene.isVisible().catch(() => false)) break;
    await advance.click({ force: true }).catch(() => undefined);
    const found = await scene.waitFor({ state: 'visible', timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    if (found) break;
  }
  try {
    await expect(scene, `il round ${type} non è partito`).toBeVisible({ timeout: 30_000 });
  } catch (error) {
    console.log('[TV]', (await tv.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 600));
    throw error;
  }
  await tv.waitForTimeout(500);
  await tv.bringToFront();
  await ensureRoundRunning(tv, gameId);

  return {
    gameId,
    tv,
    phones,
    contexts,
    close: async () => {
      for (const context of contexts) await context.close().catch(() => undefined);
    },
  };
}

test.describe('WebKit iPhone — FF-01 Bomba', () => {
  test('la casella scelta resta scelta: il polling non riporta indietro il tabellone', async ({ browser }) => {
    test.setTimeout(480_000);
    const table = await startRound(browser, ['BOMBA-1', 'BOMBA-2'], 'BOMBA');
    try {
      const { phone, label } = await pickFirstBombaCell(table.tv, table.phones, 120_000);

      // Il polling gira ogni 600 ms: la casella scelta non deve tornare libera.
      await phone.waitForTimeout(1_500);
      await expect(
        phone.locator('.bomba-cell.picked'),
        `la casella ${label} scelta resta usata dopo il polling`,
      ).toHaveCount(1);
      await expect(phone.locator('.bomba-cell:not([disabled])'), 'il turno è passato').toHaveCount(0);
    } finally {
      await table.close();
    }
  });
});

test.describe('WebKit iPhone — FF-02a Musica', () => {
  test('i pulsanti sono premibili appena parte la manche', async ({ browser }) => {
    test.setTimeout(300_000);
    const table = await startRound(browser, ['MUSICA-1'], 'MUSIC');
    try {
      const phone = table.phones[0];
      const buzz = phone.locator('.buzz-button.music-theme');
      await expect(buzz, 'pulsante della Musica visibile').toBeVisible({ timeout: 60_000 });
      await expect(buzz, 'pulsante della Musica abilitato').toBeEnabled({ timeout: 60_000 });

      await buzz.tap();
      await expect(table.tv.locator('.buzz-alert .alert-name'), 'la prenotazione arriva in TV')
        .toHaveText('MUSICA-1', { timeout: 30_000 });
    } finally {
      await table.close();
    }
  });
});

test.describe('WebKit iPhone — FF-04 Azzardo', () => {
  test('dodici fiches su tre caselle, nessun invio automatico, conferma esplicita', async ({ browser }) => {
    test.setTimeout(780_000);
    const table = await startRound(browser, ['AZZARDO-1'], 'AZZARDO');
    try {
      const phone = table.phones[0];
      const stacks = phone.locator('.azzardo-chip-stack');
      await expect(stacks.first(), 'caselle delle fiches').toBeVisible({ timeout: 60_000 }).catch(async (error) => {
        console.log('[TELEFONO]', (await phone.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 500));
        console.log('[TV]', (await table.tv.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 500));
        throw error;
      });

      // Dodici fiches, quattro su ciascuna delle prime tre caselle.
      for (let slot = 0; slot < 3; slot += 1) {
        for (let chip = 0; chip < 4; chip += 1) {
          await stacks.nth(slot).tap({ force: true });
          await phone.waitForTimeout(120);
        }
      }

      await expect(phone.locator('.azzardo-counter b')).toHaveText('0', { timeout: 10_000 });
      const confirm = phone.getByRole('button', { name: /CONFERMA LA PUNTATA/ });
      await expect(confirm, 'nessuna puntata partita da sola').toBeEnabled();
      await phone.waitForTimeout(1_200);
      await expect(confirm, 'nessun invio dopo l attesa').toBeVisible();

      await confirm.tap();
      await expect(phone.getByRole('button', { name: /PUNTATA CONFERMATA/ }))
        .toBeVisible({ timeout: 15_000 });
      await expect(phone.locator('.fiche-count')).toHaveText(['×4', '×4', '×4']);
    } finally {
      await table.close();
    }
  });
});
