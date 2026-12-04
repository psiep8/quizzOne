import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';

/**
 * T-5 — Musica sul tema «Colonne sonore».
 *
 * Il tema lo sceglie il server a caso, quindi la prova avrebbe un round su
 * «Colonne sonore» una volta su dieci. Il backend ha un pin dei soli test E2E
 * (`QUIZZONE_MUSIC_THEME`, rifiutato in produzione): qui lo accendiamo con la
 * variabile d'ambiente, e senza di essa la prova si salta invece di misurare
 * un tema qualunque.
 *
 * Cosa controlla: la TV chiede l'opera («Da quale film, serie o cartone?»), il
 * reveal mostra il film/serie/cartone in grande con canzone e artista sotto, e
 * il telefono non riceve mai l'opera.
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

/** Intro e «APRI LOBBY»: la TV non mostra il codice finché la lobby non è aperta. */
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

test.describe('T-5: Musica «Colonne sonore»', () => {
  test.skip(
    norm(PIN) !== 'colonne sonore',
    'serve QUIZZONE_MUSIC_THEME=Colonne sonore: il tema della Musica lo sceglie il server',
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

  test('T-5: la TV chiede e rivela l\'opera, il telefono non la riceve @smoke', async ({ browser }) => {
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
      await joinPhone(phone, gameId, 'T5-1');

      // La scaletta apre con Musica: un click sulla dock di debug.
      await tv.locator('.dock-btn.advance').click();
      await expect(tv.locator('app-song .music-board')).toBeVisible({ timeout: 90_000 });

      // Il tema è quello del pin, e la domanda è l'opera.
      await expect(tv.locator('.music-ledger .ledger-theme')).toHaveText(PIN, { timeout: 30_000 });
      await expect(tv.locator('app-song .song-title')).toHaveText('Da quale film, serie o cartone?');

      // Una manche: prenotazione, verdetto, reveal.
      const buzz = phone.locator('.buzz-button.music-theme');
      await expect(buzz).toBeEnabled({ timeout: 45_000 });
      await buzz.click({ force: true });
      await expect(tv.locator('.buzz-alert .alert-name')).toHaveText('T5-1', { timeout: 20_000 });
      await expect(admin.locator('.buzzed-player-name')).toContainText('T5-1', { timeout: 20_000 });

      // Prima del verdetto: il telefono non conosce ancora la soluzione.
      const phoneBefore = await phone.locator('body').innerText();

      const button = admin.locator('.decision-btn.btn-correct');
      await button.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'auto' }));
      await button.click({ force: true });

      // Reveal: l'opera in grande, la canzone e l'artista sotto.
      const work = tv.locator('.song-reveal .reveal-work');
      await expect(work).toHaveText(/\S/, { timeout: 30_000 });
      const workText = ((await work.textContent()) ?? '').trim();
      expect(workText.length, 'opera nel reveal').toBeGreaterThan(1);
      await expect(tv.locator('.song-reveal .reveal-stamp')).toHaveText(/^DAL (FILM|CARTONE)$|^DALLA SERIE$/);
      const small = tv.locator('.song-reveal .reveal-title-small');
      await expect(small).toHaveText(/\S/);
      // Titolo e opera coincidono per quattro brani del catalogo (Ghostbusters,
      // Footloose, Kiss Me Licia, Occhi di gatto): confrontarli per disuguaglianza
      // era rosso una volta su cinque. La riga sotto l'opera è il brano, e
      // l'artista la segue sempre.
      await expect(tv.locator('.song-reveal .reveal-artist')).toHaveText(/\S/);

      // Il telefono non riceve l'opera: né durante la manche né dopo il reveal.
      const phoneAfter = await phone.locator('body').innerText();
      expect(norm(phoneBefore), 'il telefono conosce l\'opera prima della fine').not.toContain(norm(workText));
      expect(norm(phoneAfter), 'il telefono riceve l\'opera nel reveal').not.toContain(norm(workText));
    } finally {
      for (const context of contexts) await context.close().catch(() => undefined);
    }
  });
});
