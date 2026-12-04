import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';

/**
 * F-2 — Musica sul tema «Pubblicità».
 *
 * Il tema lo sceglie il server, quindi il backend ha un pin dei soli test E2E
 * (`QUIZZONE_MUSIC_THEME`, rifiutato in produzione). Qui si accende con la
 * variabile d'ambiente e senza di essa la prova si salta.
 *
 * Cosa controlla: la TV chiede «Da quale pubblicità?», il reveal mostra la
 * marca in grande con claim, canzone e artista sotto, e il telefono non riceve
 * mai la campagna (la soluzione dello spot).
 */
const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';
const PIN = (process.env.QUIZZONE_MUSIC_THEME ?? '').trim();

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
  const body: any = await response.json();
  const id = Number(body?.id ?? 0);
  expect(id).toBeGreaterThan(0);
  return id;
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
  if (await lobby.isVisible().catch(() => false)) {
    await lobby.click();
  }
}

async function openTv(page: Page, gameId: number): Promise<void> {
  await page.addInitScript(({ id, demos }) => {
    localStorage.setItem('activeGameId', String(id));
    localStorage.setItem(`demoSeen:${id}`, JSON.stringify(demos));
  }, { id: gameId, demos: DEMO_TYPES });
  await page.goto(`/tv?regia=${encodeURIComponent(REGIA_SECRET)}&debug=1`);
  await openLobby(page);
  await page.locator('.pairing-code').waitFor({ state: 'visible', timeout: 45_000 });
}

async function pairAdmin(page: Page, gameId: number, code: string): Promise<void> {
  await page.addInitScript((id) => localStorage.setItem('activeGameId', String(id)), gameId);
  await page.goto(`/admin?pair=${code.replace(/\D/g, '')}`);
  await expect(page.getByRole('button', { name: /PARTI/ }).first()).toBeVisible({ timeout: 60_000 });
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

/** Confronto sul testo mostrato: spazi e maiuscole non contano. */
function norm(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

test.describe('F-2: Musica «Pubblicità»', () => {
  test.skip(
    norm(PIN) !== 'pubblicità',
    'serve QUIZZONE_MUSIC_THEME=Pubblicità: il tema della Musica lo sceglie il server',
  );

  let bootstrapToken = '';

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      await openTv(page, 1);
      const id = await activeGameId();
      expect(id, 'nessuna partita attiva dopo APRI LOBBY').not.toBeNull();
      bootstrapToken = (await page.evaluate(
        (gameId) => localStorage.getItem(`quizzone.session.${gameId}.TV`) ?? '',
        id!,
      )) || '';
      expect(bootstrapToken, 'token TV assente nella lobby').not.toBe('');
    } finally {
      await context.close().catch(() => undefined);
    }
  });

  test('F-2: la TV chiede lo spot, il telefono non riceve la campagna @smoke', async ({ browser }) => {
    test.setTimeout(300_000);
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
      const phone = await open(true);
      await joinPhone(phone, gameId, 'F2-1');

      // La scaletta apre con Musica: un click sulla dock di debug.
      await tv.locator('.dock-btn.advance').click();
      await expect(tv.locator('app-song .music-board')).toBeVisible({ timeout: 90_000 });

      await expect(tv.locator('.music-ledger .ledger-theme')).toHaveText(PIN, { timeout: 30_000 });
      await expect(tv.locator('app-song .song-title')).toHaveText('Da quale pubblicità?');

      // Una manche: prenotazione, verdetto, reveal.
      const buzz = phone.locator('.buzz-button.music-theme');
      await expect(buzz).toBeEnabled({ timeout: 45_000 });
      await buzz.click({ force: true });
      await expect(tv.locator('.buzz-alert .alert-name')).toHaveText('F2-1', { timeout: 20_000 });

      const phoneBefore = await phone.locator('body').innerText();

      const button = admin.locator('.decision-btn.btn-correct');
      await button.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'auto' }));
      await button.click({ force: true });

      // Il reveal: la marca in grande, claim e canzone sotto.
      const brand = tv.locator('.song-reveal .reveal-work');
      await expect(brand).toHaveText(/\S/, { timeout: 30_000 });
      const brandText = ((await brand.textContent()) ?? '').trim();
      expect(brandText.length, 'marca nel reveal').toBeGreaterThan(1);
      await expect(tv.locator('.song-reveal .reveal-stamp')).toHaveText('DALLO SPOT');
      await expect(tv.locator('.song-reveal .reveal-title-small')).toHaveText(/\S/);
      await expect(tv.locator('.song-reveal .reveal-artist')).toHaveText(/\S/);

      // La campagna intera, presa dal vero stato della TV, non dal DOM.
      const campaign = String(await tv.evaluate(() => {
        const component: any = (window as any).ng?.getComponent(
          document.querySelector('app-game-component'),
        );
        return component?.currentMode?.()?.getDisplayData?.()?.campaign ?? '';
      })).trim();
      expect(campaign, 'campagna nello stato della TV').toContain('—');

      // Il telefono non riceve la campagna: né prima né dopo il reveal.
      const phoneAfter = await phone.locator('body').innerText();
      expect(norm(phoneBefore), 'il telefono conosce la campagna prima della fine').not.toContain(norm(campaign));
      expect(norm(phoneAfter), 'il telefono riceve la campagna nel reveal').not.toContain(norm(campaign));
      expect(norm(phoneAfter)).not.toContain(norm(brandText));
      expect(norm(phoneAfter)).not.toContain('campaign');
    } finally {
      for (const context of contexts) await context.close().catch(() => undefined);
    }
  });
});
