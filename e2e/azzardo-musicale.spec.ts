import { devices, expect, test, type Browser, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';
import { bootstrapTvToken, completeButtonTest, pairAdmin, pairingCode } from './tv-bootstrap';

/**
 * PP-03 — Azzardo musicale: anteprima automatica con l'elemento <audio>
 * condiviso e copertina sempre presente.
 *
 * I media non sono nel repository: l'audio e la copertina del caso «presente»
 * vengono serviti da route con file versionati. Il caso «mancante» riproduce
 * il payload che il backend manda quando la copertina non è nel pacchetto:
 * il TV mostra il fallback grafico senza richiedere l'immagine (nessun 404 in
 * console). La domanda CANZONI viene messa in testa al round Azzardo reale.
 */
const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';
const CLIP = 'apps/frontend/public/assets/audio/loop/gioco-casino.m4a';
const COVER = 'apps/sito/public/assets/img/giochi/azzardo-tv.jpg';
const PREVIEW_URL = '/media/music/queen-bohemian-rhapsody.m4a';
const COVER_URL = '/media/covers/queen-bohemian-rhapsody.jpg';
const DEMO_TYPES = [
  'QUIZ', 'MUSIC', 'IMAGE_BLUR', 'WHEEL_OF_FORTUNE', 'TIMELINE', 'TIME_BUZZER',
  'BOMBA', 'TENNIS_BATTLE', 'ULTIMA_SPIAGGIA', 'AZZARDO', 'ARENA',
  'SPEED_RUSH', 'BIGLIE', 'BONUS_CAVALLO', 'BONUS_KARAOKE', 'BONUS_BIGLIE',
];

async function createGame(tvToken: string): Promise<number> {
  const response = await fetch(`${BACKEND}/games`, {
    method: 'POST',
    headers: { 'X-Session-Token': tvToken },
  });
  expect(response.ok, `POST /games: ${response.status}`).toBeTruthy();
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
    localStorage.setItem('quizzone.intro.seen', '1');
  }, { id: gameId, demos: DEMO_TYPES });
  await page.goto(`/tv?regia=${encodeURIComponent(REGIA_SECRET)}&debug=1`);
  await openLobby(page);
  await page.locator('.lobby-grid').waitFor({ state: 'visible', timeout: 45_000 });
}

async function joinPhone(page: Page, gameId: number, name: string): Promise<void> {
  await page.goto(`/play?game=${gameId}`);
  await page.locator('#team-name').fill(name);
  await page.getByRole('button', { name: 'AVANTI' }).click({ force: true });
  await page.getByRole('button', { name: 'CONFERMA E ENTRA' }).click({ force: true });
  await completeButtonTest(page);
  await page.reload();
  await expect(page.locator('.header-round')).toBeVisible({ timeout: 30_000 });
}

async function seekRound(tv: Page, round: number): Promise<void> {
  await tv.evaluate((index) => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    component?.roundManager?.restoreRound?.(index);
  }, round);
}

async function tvToken(tv: Page, gameId: number): Promise<string> {
  return tv.evaluate((id) => localStorage.getItem(`quizzone.session.${id}.TV`) ?? '', gameId);
}

async function resumeUntilRunning(gameId: number, token: string): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await fetch(`${BACKEND}/games/${gameId}/sync?sinceSeq=0`, {
      headers: { 'X-Session-Token': token },
    });
    expect(response.ok, `sync: ${response.status}`).toBeTruthy();
    const snapshot = (await response.json()).snapshot;
    if (snapshot?.paused !== true) return;
    await fetch(`${BACKEND}/games/${gameId}/round/resume`, {
      method: 'POST',
      headers: { 'X-Session-Token': token },
    });
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error('il round Azzardo è rimasto in pausa');
}

async function installMediaRoutes(tv: Page, withCover: boolean): Promise<{ audioRequests: number; coverRequests: number }> {
  const counters = { audioRequests: 0, coverRequests: 0 };
  await tv.route('**/media/music/*.m4a', async (route) => {
    counters.audioRequests += 1;
    await route.fulfill({ path: CLIP, contentType: 'audio/mp4' });
  });
  await tv.route('**/media/covers/*.jpg', async (route) => {
    counters.coverRequests += 1;
    await route.fulfill({ path: COVER, contentType: 'image/jpeg' });
  });
  await tv.route('**/games/*/generate-ai-round*', async (route) => {
    if (!/[?&]type=AZZARDO(&|$)/.test(route.request().url())) {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    const body: any = await response.json();
    const stringPayload = typeof body?.payload === 'string';
    const payload = stringPayload ? JSON.parse(body.payload) : body?.payload;
    if (!payload || !Array.isArray(payload.questions)) {
      await route.fulfill({ response, json: body });
      return;
    }
    const media: any = {
      kind: 'song',
      title: 'Bohemian Rhapsody',
      artist: 'Queen',
      previewUrl: PREVIEW_URL,
    };
    if (withCover) media.albumCover = COVER_URL;
    payload.questions = [
      {
        question: 'In che anno è uscita Bohemian Rhapsody di Queen?',
        category: 'CANZONI',
        unit: 'anno',
        value: 1975,
        options: [1973, 1974, 1975, 1976],
        answerIndex: 2,
        media,
      },
      ...payload.questions.slice(1),
    ];
    body.payload = stringPayload ? JSON.stringify(payload) : payload;
    await route.fulfill({ response, json: body });
  });
  return counters;
}

async function openAzzardoMusic(browser: Browser, token: string, withCover: boolean, player: string): Promise<{
  tv: Page;
  counters: { audioRequests: number; coverRequests: number };
  errors: string[];
  close: () => Promise<void>;
}> {
  const gameId = await createGame(token);
  const contexts: BrowserContext[] = [];
  const open = async (mobile = false) => {
    const context = await browser.newContext(mobile ? { ...devices['iPhone 14'] } : {});
    contexts.push(context);
    return context.newPage();
  };
  const tv = await open();
  const counters = await installMediaRoutes(tv, withCover);
  await openTv(tv, gameId);
  const errors: string[] = [];
  tv.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const phone = await open(true);
  await joinPhone(phone, gameId, player);

  await seekRound(tv, 8);
  await tv.locator('.dock-btn.advance').click({ force: true });
  await tv.locator('app-azzardo .az-wrap').waitFor({ state: 'visible', timeout: 60_000 });
  await resumeUntilRunning(gameId, await tvToken(tv, gameId));
  return {
    tv,
    counters,
    errors,
    close: async () => {
      for (const context of contexts) await context.close().catch(() => undefined);
    },
  };
}

test.describe('PP-03 — Azzardo musicale: anteprima e copertina', () => {
  let bootstrapToken = '';

  test.beforeAll(async () => {
    bootstrapToken = await bootstrapTvToken();
  });

  test('con copertina: l’anteprima parte da sola e la copertina si vede', async ({ browser }) => {
    test.setTimeout(180_000);
    const { tv, counters, errors, close } = await openAzzardoMusic(
      browser, bootstrapToken, true, 'AZ-Musica');
    try {
      const media = tv.locator('app-azzardo .az-media');
      await expect(media).toBeVisible({ timeout: 30_000 });
      // L'anteprima parte da sola a inizio manche (nessun tocco sul pulsante).
      await expect(media.locator('.az-play')).toContainText('PAUSA', { timeout: 20_000 });
      expect(counters.audioRequests, 'la clip della preview non è stata chiesta').toBeGreaterThan(0);

      const cover = media.locator('.az-cover img');
      await expect(cover).toBeVisible({ timeout: 20_000 });
      expect(await cover.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      await expect(media.locator('.az-cover-fallback')).toHaveCount(0);
      expect(counters.coverRequests, 'la copertina non è stata chiesta').toBeGreaterThan(0);
      expect(errors, `errori console: ${errors.join(' | ')}`).toEqual([]);
    } finally {
      await close();
    }
  });

  test('senza copertina: fallback grafico e nessun errore in console', async ({ browser }) => {
    test.setTimeout(180_000);
    const { tv, counters, errors, close } = await openAzzardoMusic(
      browser, bootstrapToken, false, 'AZ-SenzaCover');
    try {
      const media = tv.locator('app-azzardo .az-media');
      await expect(media).toBeVisible({ timeout: 30_000 });
      await expect(media.locator('.az-play')).toContainText('PAUSA', { timeout: 20_000 });

      const fallback = media.locator('.az-cover-fallback');
      await expect(fallback).toBeVisible({ timeout: 20_000 });
      const fallbackText = (await fallback.textContent()) ?? '';
      expect(fallbackText).toContain('Bohemian Rhapsody');
      expect(fallbackText.trim()).not.toBe('♪');
      await expect(media.locator('.az-cover img')).toHaveCount(0);
      expect(counters.coverRequests, 'col fallback non si deve chiedere una copertina 404').toBe(0);
      expect(errors, `errori console: ${errors.join(' | ')}`).toEqual([]);
    } finally {
      await close();
    }
  });

  test('audio TV bloccato: banner in regia e scomparsa dopo lo sblocco', async ({ browser }) => {
    test.setTimeout(180_000);
    const gameId = await createGame(bootstrapToken);
    const contexts: BrowserContext[] = [];
    const open = async (mobile = false) => {
      const context = await browser.newContext(mobile ? { ...devices['iPhone 14'] } : {});
      contexts.push(context);
      return context.newPage();
    };
    try {
      const tv = await open();
      // Simula la politica autoplay del browser finché il test non sblocca.
      await tv.addInitScript(() => {
        const original = HTMLMediaElement.prototype.play;
        (window as any).__allowPlay = false;
        HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
          if (!(window as any).__allowPlay) {
            return Promise.reject(Object.assign(new Error('play bloccato'), { name: 'NotAllowedError' }));
          }
          return original.apply(this, arguments as any);
        };
      });
      await installMediaRoutes(tv, false);
      await openTv(tv, gameId);
      const phone = await open(true);
      await joinPhone(phone, gameId, 'AZ-Block');
      await seekRound(tv, 8);
      await tv.locator('.dock-btn.advance').click({ force: true });
      await tv.locator('app-azzardo .az-wrap').waitFor({ state: 'visible', timeout: 60_000 });
      await resumeUntilRunning(gameId, await tvToken(tv, gameId));
      await expect(tv.locator('app-azzardo .az-media')).toBeVisible({ timeout: 30_000 });

      const admin = await open();
      await pairAdmin(admin, gameId, await pairingCode(gameId));
      const banner = admin.locator('.tv-audio-banner');
      await expect(banner).toBeVisible({ timeout: 20_000 });
      // PP-08: la regia chiede lo stato alla connessione e mostra il banner
      // finché l'AudioContext della TV non è davvero in esecuzione.
      await expect(banner).toHaveText('Audio TV: BLOCCATO (tocca la TV)', { timeout: 20_000 });
      await expect(banner).toHaveAttribute('role', 'alert');

      await tv.evaluate(() => { (window as any).__allowPlay = true; });
      await tv.locator('app-azzardo .az-play').click({ force: true });
      await expect(tv.locator('app-azzardo .az-play')).toContainText('PAUSA', { timeout: 20_000 });
      await expect(banner).toHaveText('Audio TV: ATTIVO', { timeout: 20_000 });
      await expect(banner).toHaveAttribute('role', 'status');
      await expect(banner).toHaveClass(/active/);
    } finally {
      for (const context of contexts) await context.close().catch(() => undefined);
    }
  });
});
