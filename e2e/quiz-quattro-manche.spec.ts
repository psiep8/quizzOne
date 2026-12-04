import { devices, expect, test, type Browser, type Page } from 'playwright/test';
import { openFakePlayers } from './fake-players';
import { BACKEND_PORT } from './ports';

/**
 * N-17/N-18/N-41 — il Quiz vero, con le squadre vere.
 *
 * Per ogni dimensione di sala (4, 8, 10, 14, 20) si apre una partita nuova, si
 * fanno entrare davvero i telefoni e si apre il round Quiz dalla dock della TV.
 * La prova guarda la scena, non il modello: la manche deve dire 1/4, la barra
 * del tempo deve esserci con il tetto di 15 secondi e il componente deve
 * esporre quattro manches.
 */

const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';
const VIEWPORT = { width: 1280, height: 720 };
const SIZES = [4, 8, 10, 14, 20];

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
  return Number(body?.id ?? 0);
}

async function openLobby(page: Page): Promise<void> {
  const intro = page.locator('.intro-screen');
  await intro.waitFor({ state: 'visible', timeout: 8_000 }).catch(() => undefined);
  if (await intro.isVisible().catch(() => false)) {
    await intro.click({ force: true, timeout: 10_000 }).catch(() => undefined);
    await page.keyboard.press('Enter').catch(() => undefined);
  }
  const lobby = page.getByRole('button', { name: /APRI LOBBY/ });
  await lobby.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
  if (await lobby.isVisible().catch(() => false)) {
    await lobby.click({ force: true, timeout: 10_000 }).catch(() => undefined);
  }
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

async function openTv(page: Page, gameId: number): Promise<void> {
  await page.addInitScript(({ id, demos }) => {
    localStorage.setItem('activeGameId', String(id));
    localStorage.setItem(`demoSeen:${id}`, JSON.stringify(demos));
  }, { id: gameId, demos: DEMO_TYPES });
  await page.goto(`/tv?regia=${REGIA_SECRET}&debug=1`);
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

async function bootstrapToken(browser: Browser): Promise<string> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await openTv(page, 1);
  const id = await activeGameId();
  expect(id, 'nessuna partita attiva dopo APRI LOBBY').not.toBeNull();
  const token = (await page.evaluate(
    (gameId) => localStorage.getItem(`quizzone.session.${gameId}.TV`) ?? '',
    id!,
  )) || '';
  expect(token, 'token TV assente nella lobby').not.toBe('');
  await context.close().catch(() => undefined);
  return token;
}

function quizState(tv: Page): Promise<{
  type: string | null;
  totalManches: number;
  mancheSeconds: number;
}> {
  return tv.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    const mode = component?.currentMode?.() ?? null;
    const data = mode?.getDisplayData?.() ?? null;
    return {
      type: (mode?.type as string) ?? null,
      totalManches: Number(data?.totalManches ?? 0) || 0,
      mancheSeconds: Number(data?.mancheSeconds ?? 0) || 0,
    };
  });
}

async function openQuiz(tv: Page): Promise<void> {
  const deadline = Date.now() + 90_000;
  let lastClick = 0;
  for (;;) {
    const state = await quizState(tv);
    if (state.type === 'QUIZ') {
      await expect(tv.locator('.quiz-container')).toBeVisible({ timeout: 30_000 });
      return;
    }
    if (Date.now() >= deadline) {
      throw new Error(`la TV non ha aperto il Quiz: scena ${state.type ?? 'nessuna'}`);
    }
    if (Date.now() - lastClick > 8_000) {
      const advance = tv.locator('.dock-btn.advance');
      const ready = await advance.evaluate((el) => !(el as HTMLButtonElement).disabled).catch(() => false);
      if (ready) {
        await advance.evaluate((el) => (el as HTMLButtonElement).click()).catch(() => undefined);
        lastClick = Date.now();
      }
    }
    await tv.waitForTimeout(300);
  }
}

test.describe('Quiz a quattro manches', () => {
  test('4/8/10/14/20 squadre vere: manche 1/4 e barra da 15 secondi @smoke @lungo', async ({ browser }) => {
    test.setTimeout(1_800_000);
    const token = await bootstrapToken(browser);

    for (const size of SIZES) {
      const gameId = await createGame(token);
      const contexts = [];
      const open = async (mobile = false) => {
        const context = await browser.newContext(mobile ? { ...devices['iPhone 14'] } : {});
        contexts.push(context);
        return context.newPage();
      };
      let fakePlayers: { close: () => void } | undefined;

      try {
        const tv = await open();
        await tv.setViewportSize(VIEWPORT);
        await seedRound(tv, 1);
        await openTv(tv, gameId);

        const names = Array.from(
          { length: size },
          (_, index) => `Q4-${size}-${String(index + 1).padStart(2, '0')}`,
        );
        // Con 14/20 squadre solo tre telefoni veri: il resto entra via STOMP
        // con la stessa sessione REMOTE e lo stesso JOIN_GAME. La lobby e la
        // barra non dipendono dal rendering dei venti browser.
        const realPhones = size >= 14 ? 3 : size;
        for (const name of names.slice(0, realPhones)) {
          await joinPhone(await open(true), gameId, name);
        }
        if (size > realPhones) {
          fakePlayers = await openFakePlayers(gameId, names.slice(realPhones));
        }

        await expect.poll(
          () => tv.locator('.lobby-teams .lobby-team').count(),
          { timeout: 120_000, message: `la lobby non mostra ${size} squadre` },
        ).toBe(size);
        await tv.waitForTimeout(800);
        // La TV riallinea il cursore al server appena entra: si riporta sul
        // round 1 (Quiz) subito prima di AVANTI, come nella prova N-33.
        await seekRound(tv, 1);

        await openQuiz(tv);
        const state = await quizState(tv);
        expect(state.totalManches, `${size} squadre`).toBe(4);
        expect(state.mancheSeconds, `${size} squadre`).toBe(15);

        await expect(tv.locator('.quiz-manche-tag')).toContainText(`/4`);
        const bar = tv.locator('.quiz-timer');
        await expect(bar).toBeVisible();
        await expect(bar).toHaveAttribute('aria-valuemax', '15');
        await expect(bar.locator('.quiz-timer-fill')).toHaveCount(1);
        // La scena può montare un istante prima che parta il cronometro: la
        // barra deve comunque accendersi da sola, non restare a zero.
        await expect.poll(
          async () => Number(await bar.getAttribute('aria-valuenow')),
          { timeout: 15_000, message: `la barra del timer non è partita con ${size} squadre` },
        ).toBeGreaterThan(0);
        const shownSeconds = Number(await bar.getAttribute('aria-valuenow'));
        expect(shownSeconds, `${size} squadre`).toBeLessThanOrEqual(15);

        const overflow = await tv.evaluate(() => {
          const element = document.querySelector('.quiz-container') as HTMLElement | null;
          if (!element) return true;
          const box = element.getBoundingClientRect();
          return box.left < 0 || box.right > window.innerWidth || box.top < 0 || box.bottom > window.innerHeight;
        });
        expect(overflow, `Quiz fuori schermo con ${size} squadre`).toBe(false);
        console.log(`[Q4] ${size} squadre: manche 1/4, barra ${shownSeconds}s`);
      } finally {
        fakePlayers?.close();
        await Promise.all(contexts.map((context) => context.close().catch(() => undefined)));
      }
    }
  });
});
