import { devices, expect, test, type Browser, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';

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
  await page.locator('.pairing-code').waitFor({ state: 'visible', timeout: 45_000 });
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

async function seekRound(tv: Page, round: number): Promise<void> {
  await tv.evaluate((index) => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    component?.roundManager?.restoreRound?.(index);
  }, round);
}

type ModeData = {
  type: string | null;
  phase: string | null;
  secondsLeft: number | null;
  ready: Array<{ playerName: string; chips: number[]; chipsBank?: number }>;
  rows: Array<{ playerName: string; points?: number; win?: number; loss?: number }>;
};

function readMode(tv: Page): Promise<ModeData> {
  return tv.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    const mode = component?.currentMode?.();
    const data = mode?.getDisplayData?.() ?? {};
    return {
      type: mode?.type ?? null,
      phase: data.phase ?? null,
      secondsLeft: data.secondsLeft ?? null,
      ready: data.ready ?? [],
      rows: data.rows ?? [],
    };
  });
}

async function sync(gameId: number, token: string): Promise<any> {
  const response = await fetch(`${BACKEND}/games/${gameId}/sync?sinceSeq=0`, {
    headers: { 'X-Session-Token': token },
  });
  expect(response.ok, `sync: ${response.status}`).toBeTruthy();
  return (await response.json()).snapshot;
}

async function tvToken(tv: Page, gameId: number): Promise<string> {
  return tv.evaluate((id) => localStorage.getItem(`quizzone.session.${id}.TV`) ?? '', gameId);
}

async function resumeUntilRunning(gameId: number, token: string): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const snapshot = await sync(gameId, token);
    if (snapshot?.paused !== true) return;
    await fetch(`${BACKEND}/games/${gameId}/round/resume`, {
      method: 'POST',
      headers: { 'X-Session-Token': token },
    });
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error('il round Azzardo è rimasto in pausa');
}

async function putChips(phone: Page, index: number, times: number): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await phone.evaluate((slot) => {
      const stack = document.querySelectorAll('.azzardo-chip-stack')[slot] as HTMLElement | undefined;
      stack?.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, cancelable: true, pointerId: 1,
      }));
      stack?.dispatchEvent(new PointerEvent('pointerup', {
        bubbles: true, cancelable: true, pointerId: 1,
      }));
    }, index);
    await phone.waitForTimeout(220);
  }
}

async function resumeRecovered(tv: Page): Promise<void> {
  const button = tv.locator('.recovery-panel-btn-resume');
  await button.waitFor({ state: 'visible', timeout: 20_000 });
  await button.click({ force: true });
}

async function setup(browser: Browser, tvTokenValue: string): Promise<{
  gameId: number;
  tv: Page;
  phone: Page;
  close: () => Promise<void>;
}> {
  const gameId = await createGame(tvTokenValue);
  const contexts: BrowserContext[] = [];
  const open = async (mobile = false) => {
    const context = await browser.newContext(mobile ? { ...devices['iPhone 14'] } : {});
    contexts.push(context);
    return context.newPage();
  };
  const tv = await open();
  await openTv(tv, gameId);
  const phone = await open(true);
  await joinPhone(phone, gameId, 'AZ-Refresh');
  return {
    gameId,
    tv,
    phone,
    close: async () => {
      for (const context of contexts) await context.close().catch(() => undefined);
    },
  };
}

test.describe('Azzardo — refresh TV durante la manche', () => {
  let bootstrapToken = '';

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await openTv(page, 1);
    const id = await activeGameId();
    expect(id).not.toBeNull();
    bootstrapToken = await page.evaluate(
      (gameId) => localStorage.getItem(`quizzone.session.${gameId}.TV`) ?? '',
      id!,
    );
    expect(bootstrapToken).not.toBe('');
    await context.close().catch(() => undefined);
  });

  test('BET e REVEAL sopravvivono al refresh con timer, fiches e punti', async ({ browser }) => {
    const { gameId, tv, phone, close } = await setup(browser, bootstrapToken);
    try {
      await seekRound(tv, 8);
      await tv.locator('.dock-btn.advance').click({ force: true });
      await expect.poll(async () => (await readMode(tv)).type, { timeout: 60_000 }).toBe('AZZARDO');
      const token = await tvToken(tv, gameId);
      await resumeUntilRunning(gameId, token);

      const stack = phone.locator('.azzardo-chip-stack').first();
      await stack.waitFor({ state: 'visible', timeout: 60_000 });
      await putChips(phone, 0, 3);
      await expect.poll(async () => {
        const snapshot = await sync(gameId, token);
        return snapshot?.tvCheckpoint?.state?.phase;
      }, { timeout: 15_000 }).toBe('BET');
      await expect.poll(async () => (await readMode(tv)).ready.find((row) => row.playerName === 'AZ-Refresh')?.chips ?? [])
        .toEqual([3, 0, 0, 0]);

      const before = await readMode(tv);
      expect(before.ready.find((row) => row.playerName === 'AZ-Refresh')?.chips).toEqual([3, 0, 0, 0]);
      expect(before.secondsLeft).toBeGreaterThan(0);
      const checkpoint = (await sync(gameId, token)).tvCheckpoint;
      expect(checkpoint?.state?.stakes).toEqual([{ playerName: 'AZ-Refresh', chips: [3, 0, 0, 0] }]);

      await tv.reload();
      await resumeRecovered(tv);
      await expect.poll(async () => (await readMode(tv)).phase, { timeout: 20_000 }).toBe('BET');
      const after = await readMode(tv);
      expect(after.ready.find((row) => row.playerName === 'AZ-Refresh')?.chips).toEqual([3, 0, 0, 0]);
      expect(after.secondsLeft).toBeLessThanOrEqual(before.secondsLeft!);
      expect(after.secondsLeft).toBeGreaterThan(0);
      // N-38: dodici fiches per manche, non dieci. Tre sul tavolo lasciano
      // nove, e il contatore deve tornare a nove anche dopo il refresh della TV.
      await expect(phone.locator('.azzardo-counter')).toContainText('9', { timeout: 10_000 });

      // La manche si chiude col timer vero: il checkpoint del reveal deve
      // riportare gli stessi punti, senza raddoppiarli.
      await expect.poll(async () => (await readMode(tv)).phase, { timeout: 40_000 }).toBe('REVEAL');
      const revealBefore = await readMode(tv);
      const pointsBefore = revealBefore.rows.find((row) => row.playerName === 'AZ-Refresh')?.points;
      expect(pointsBefore).toBeDefined();

      await tv.reload();
      await resumeRecovered(tv);
      await expect.poll(async () => (await readMode(tv)).phase, { timeout: 20_000 }).toBe('REVEAL');
      const revealAfter = await readMode(tv);
      expect(revealAfter.rows.find((row) => row.playerName === 'AZ-Refresh')?.points).toBe(pointsBefore);
      expect(revealAfter.secondsLeft).toBeLessThanOrEqual(revealBefore.secondsLeft!);
      expect(revealAfter.secondsLeft).toBeGreaterThan(0);
      // Il pannello ha due righe .azzardo-convert (credito e punteggio): qui
      // interessa quella della manche, non le fiches.
      await expect(phone.locator('.azzardo-convert').filter({ hasText: 'Manche' }))
        .toContainText(String(pointsBefore));
    } finally {
      await close();
    }
  });
});
