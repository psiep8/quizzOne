import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';

/**
 * M-03b — l'unica prova a **venti telefoni veri**.
 *
 * Le matrici di Timeline, M-03 e T-3 usano tre telefoni veri e client WebSocket
 * per le altre squadre, perché venti Chromium per ogni dimensione facevano
 * mezz'ora di suite. Questa prova resta come rete di sicurezza: venti telefoni
 * veri entrano davvero, la TV li elenca tutti e venti e nessuna cella sborda o
 * si sovrappone. Vive nello smoke (`@smoke`) e la corsa piena la salta
 * (`scripts/e2e/parallelo.mjs`): costa minuti di Chromium che gli shard non
 * devono pagare a ogni giro.
 */

const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';
const SIZE = 20;
const PHONES_PER_BATCH = 4;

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
    await intro.click({ force: true, timeout: 10_000 }).catch(() => undefined);
    await page.keyboard.press('Enter').catch(() => undefined);
  }
  const lobby = page.getByRole('button', { name: /APRI LOBBY/ });
  await lobby.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
  if (await lobby.isVisible().catch(() => false)) {
    await lobby.click({ force: true, timeout: 10_000 }).catch(() => undefined);
  }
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

interface Box { x: number; y: number; width: number; height: number }

interface LobbySnapshot {
  count: number;
  names: string[];
  lobby: Box | null;
  boxes: Array<Box | null>;
}

function readLobby(page: Page): Promise<LobbySnapshot> {
  return page.evaluate(() => {
    const rect = (element: Element | null) => {
      if (!element) return null;
      const box = element.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    };
    const lobby = document.querySelector('.central-action.full-screen.lobby');
    const items = [...document.querySelectorAll('.lobby-teams .lobby-team')];
    return {
      count: items.length,
      names: items.map((item) => item.querySelector('b')?.textContent?.trim() ?? ''),
      lobby: rect(lobby),
      boxes: items.map((item) => rect(item)),
    };
  });
}

function overlaps(a: Box, b: Box): boolean {
  const horizontal = a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1;
  const vertical = a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1;
  return horizontal && vertical;
}

test('M-03b: venti telefoni veri riempiono la lobby @smoke', async ({ browser }) => {
  test.setTimeout(600_000);
  const contexts: BrowserContext[] = [];
  const open = async (mobile = false): Promise<Page> => {
    const context = await browser.newContext(mobile ? { ...devices['iPhone 14'] } : {});
    contexts.push(context);
    return context.newPage();
  };

  try {
    // Il token TV si prende dalla lobby vera: la partita 1 serve solo a
    // ottenere una sessione con cui creare quella della prova.
    const bootstrap = await open();
    await openTv(bootstrap, 1);
    const bootstrapId = await activeGameId();
    expect(bootstrapId, 'nessuna partita attiva dopo APRI LOBBY').not.toBeNull();
    const tvToken = (await bootstrap.evaluate(
      (gameId) => localStorage.getItem(`quizzone.session.${gameId}.TV`) ?? '',
      bootstrapId!,
    )) || '';
    expect(tvToken, 'token TV assente nella lobby').not.toBe('');
    await contexts[0].close().catch(() => undefined);

    const gameId = await createGame(tvToken);
    const tv = await open();
    await openTv(tv, gameId);
    await tv.addStyleTag({
      content: '*,*::before,*::after{animation:none!important;transition:none!important}',
    });

    const names = Array.from(
      { length: SIZE },
      (_, index) => `V${String(index + 1).padStart(2, '0')}`,
    );
    let joined = 0;
    for (let start = 0; start < names.length; start += PHONES_PER_BATCH) {
      const batch = names.slice(start, start + PHONES_PER_BATCH);
      await Promise.all(batch.map(async (name) => {
        const phone = await open(true);
        await joinPhone(phone, gameId, name);
      }));
      joined += batch.length;
      console.log(`[M-03b] telefoni ${joined}/${SIZE}`);
    }

    await expect.poll(
      () => tv.locator('.lobby-teams .lobby-team').count(),
      { timeout: 120_000, message: `la lobby non mostra ${SIZE} telefoni veri` },
    ).toBe(SIZE);
    await expect(tv.locator('.lobby-sub')).toContainText(`${SIZE} squadre collegate`);

    // Animazioni ferme: le celle si misurano nel layout, non mentre fluttuano.
    await tv.waitForTimeout(1_000);
    const lobby = await readLobby(tv);
    expect(lobby.count).toBe(SIZE);
    expect(lobby.lobby, 'la scena lobby non è misurabile').toBeTruthy();
    expect(lobby.names.sort()).toEqual([...names].sort());
    for (const box of lobby.boxes) {
      expect(box, 'una squadra della lobby non è visibile').toBeTruthy();
      expect(box!.y).toBeGreaterThanOrEqual(lobby.lobby!.y - 1);
      expect(box!.y + box!.height).toBeLessThanOrEqual(lobby.lobby!.y + lobby.lobby!.height + 1);
      expect(box!.x).toBeGreaterThanOrEqual(lobby.lobby!.x - 1);
      expect(box!.x + box!.width).toBeLessThanOrEqual(lobby.lobby!.x + lobby.lobby!.width + 1);
    }
    for (let left = 0; left < lobby.boxes.length; left += 1) {
      for (let right = left + 1; right < lobby.boxes.length; right += 1) {
        expect(
          overlaps(lobby.boxes[left]!, lobby.boxes[right]!),
          `squadre sovrapposte nella lobby (${left}/${right})`,
        ).toBe(false);
      }
    }
  } finally {
    await Promise.all(contexts.map((context) => context.close().catch(() => undefined)));
  }
});
