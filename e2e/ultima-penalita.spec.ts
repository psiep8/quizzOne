import { devices, expect, test, type Browser, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';

/**
 * N-41 — la penalità piena si vede davvero.
 *
 * Quattro telefoni veri scelgono livelli diversi, ricevono la domanda del loro
 * livello e sbagliano di proposito. La TV deve chiudere il round con quattro
 * righe "SBAGLIATA"; ogni telefono deve leggere il proprio totale negativo
 * pari al livello scelto (−100, −200, −300, −400), non alla metà.
 */

const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';
const VIEWPORT = { width: 1280, height: 720 };
const LEVELS = [100, 200, 300, 400];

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

function sceneType(tv: Page): Promise<string | null> {
  return tv.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    return (component?.currentMode?.()?.type as string) ?? null;
  });
}

/** AVANTI finché la scena non è quella voluta. */
async function openScene(tv: Page, type: string): Promise<void> {
  const deadline = Date.now() + 90_000;
  let lastClick = 0;
  for (;;) {
    if (await sceneType(tv) === type) return;
    if (Date.now() >= deadline) throw new Error(`la TV non ha aperto ${type}`);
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

function seekRound(tv: Page, round: number): Promise<void> {
  return tv.evaluate((index) => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    component?.roundManager?.restoreRound?.(index);
  }, round);
}

test.describe('Ultima spiaggia — N-41', () => {
  test('quattro telefoni scelgono 100/200/300/400 e perdono tutto il livello', async ({ browser }) => {
    test.setTimeout(360_000);
    const token = await bootstrapToken(browser);
    const gameId = await createGame(token);
    const contexts = [];
    const open = async (mobile = false) => {
      const context = await browser.newContext(mobile ? { ...devices['iPhone 14'] } : {});
      contexts.push(context);
      return context.newPage();
    };

    try {
      const tv = await open();
      await tv.setViewportSize(VIEWPORT);
      await seedRound(tv, 7);
      await openTv(tv, gameId);

      const phones = await Promise.all(
        LEVELS.map(async (level, index) => {
          const phone = await open(true);
          await joinPhone(phone, gameId, `N41-${level}-${index + 1}`);
          return phone;
        }),
      );

      await expect.poll(
        () => tv.locator('.lobby-teams .lobby-team').count(),
        { timeout: 60_000, message: 'la lobby non mostra le quattro squadre' },
      ).toBe(4);
      await tv.waitForTimeout(800);
      await seekRound(tv, 7);
      await openScene(tv, 'ULTIMA_SPIAGGIA');

      await expect(tv.locator('.tm-title')).toContainText('CATEGORIA ESTRATTA', { timeout: 30_000 });

      // La fase LEVEL dura 12 s e passa a QUESTION quando tutti hanno scelto:
      // i quattro tocchi vanno dati insieme, poi si controlla che ogni telefono
      // li abbia registrati (sotto carico un tocco può cadere e la TV resta a
      // tre penalità). L'handler ignora i doppi tocchi.
      const stakes = phones.map((phone, index) =>
        phone.locator('.azzardo-stake').filter({ hasText: String(LEVELS[index]) }));
      await Promise.all(stakes.map((button) => expect(button).toBeEnabled({ timeout: 30_000 })));
      const scelti = () => Promise.all(phones.map((phone) => phone.evaluate(() => {
        const component: any = (window as any).ng?.getComponent(
          document.querySelector('app-remote-component'),
        );
        return Number(component?.ultimaSpiaggiaLevel?.() ?? 0);
      })));
      await Promise.all(stakes.map((button) => button.click({ force: true })));
      await expect.poll(async () => {
        const levels = await scelti();
        if (levels.every((level, index) => level === LEVELS[index])) return true;
        await Promise.all(phones.map(async (_phone, index) => {
          if (levels[index] === LEVELS[index]) return;
          if (await stakes[index].isEnabled().catch(() => false)) {
            await stakes[index].click({ force: true }).catch(() => undefined);
          }
        }));
        return false;
      }, {
        timeout: 8_000,
        intervals: [150, 300, 600],
        message: 'i quattro livelli non sono stati registrati prima della fine della fase',
      }).toBe(true);

      // Ogni telefono riceve la domanda del proprio livello: si sceglie la
      // risposta sbagliata leggendo la soluzione dal motore della TV (solo test).
      const questions = await tv.evaluate(() => {
        const component: any = (window as any).ng?.getComponent(
          document.querySelector('app-game-component'),
        );
        const mode: any = component?.currentMode?.();
        return (mode?.questions ?? []).map((question: any) => ({
          level: Number(question.level),
          correctIndex: question.options.indexOf(question.correctAnswer),
          options: question.options.length,
        }));
      });
      expect(questions.length).toBeGreaterThanOrEqual(4);

      for (let index = 0; index < phones.length; index += 1) {
        const question = questions.find((row) => row.level === LEVELS[index]);
        expect(question, `domanda per il livello ${LEVELS[index]}`).toBeTruthy();
        const wrong = (question!.correctIndex + 1) % question!.options;
        const option = phones[index].locator('.cavallo-option').nth(wrong);
        await expect(option).toBeEnabled({ timeout: 30_000 });
        await option.click({ force: true });
      }

      // Tutti hanno risposto: la TV va al reveal e i telefoni leggono il totale.
      await expect(tv.locator('.tm-results')).toBeVisible({ timeout: 30_000 });
      await expect(tv.locator('.tm-row.bad')).toHaveCount(4);
      for (let index = 0; index < phones.length; index += 1) {
        const level = LEVELS[index];
        const total = phones[index].locator('.buzz-hint').filter({ hasText: 'totale' });
        await expect(total).toContainText(`-${level}`, { timeout: 20_000 });
      }

      const overflow = await tv.evaluate(() => {
        const element = document.querySelector('.tm-wrap') as HTMLElement | null;
        if (!element) return true;
        const box = element.getBoundingClientRect();
        return box.left < 0 || box.right > window.innerWidth || box.top < 0 || box.bottom > window.innerHeight;
      });
      expect(overflow).toBe(false);
      console.log('[N41] quattro livelli, quattro penalità piene, nessun overflow');
    } finally {
      await Promise.all(contexts.map((context) => context.close().catch(() => undefined)));
    }
  });
});
