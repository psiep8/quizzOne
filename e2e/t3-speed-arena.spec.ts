import { devices, expect, test, type Browser, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';
import { finishSpeedRush } from './t3-speed-solver';

/**
 * T-3 — l'esito di Speed Rush e Arena sul telefono vero, con TV e 4/8/20
 * telefoni. Speed Rush si chiude rispondendo davvero alle microprove; Arena
 * elimina una sola squadra dal mode TV, che passa dallo stesso callback e
 * dallo stesso checkpoint usati dall'inattività.
 */

const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';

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
  expect(response.ok, `POST /games ha risposto ${response.status}`).toBeTruthy();
  const body: any = await response.json();
  const id = Number(body?.id ?? 0);
  expect(id).toBeGreaterThan(0);
  return id;
}

async function tvSession(gameId: number): Promise<string> {
  const response = await fetch(`${BACKEND}/games/${gameId}/session`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Control-Secret': REGIA_SECRET,
    },
    body: JSON.stringify({ deviceId: `e2e-t3-tv-${gameId}`, role: 'TV' }),
  });
  expect(response.ok, `POST /games/${gameId}/session ha risposto ${response.status}`).toBeTruthy();
  const body: any = await response.json().catch(() => null);
  const token = String(body?.sessionToken ?? '');
  expect(token, 'token TV assente dalla sessione').not.toBe('');
  return token;
}

async function generateRound(
  gameId: number,
  type: 'ARENA' | 'SPEED_RUSH',
  round: number,
  token: string,
): Promise<void> {
  const response = await fetch(
    `${BACKEND}/games/${gameId}/generate-ai-round?category=Sport&type=${type}&difficulty=EASY&round=${round}`,
    { headers: { 'X-Session-Token': token } },
  );
  expect(response.ok, `generate-ai-round ${type} ha risposto ${response.status}`).toBeTruthy();
}

async function closeRound(gameId: number, token: string): Promise<void> {
  const response = await fetch(`${BACKEND}/games/${gameId}/round/close`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Session-Token': token },
    body: JSON.stringify({ reason: 'skipped' }),
  });
  expect(response.ok, `round/close ha risposto ${response.status}`).toBeTruthy();
}

async function currentRoundIndex(gameId: number, token: string): Promise<number> {
  const response = await fetch(`${BACKEND}/games/${gameId}/current-round`, {
    headers: { 'X-Session-Token': token },
  });
  expect(response.ok, `current-round ha risposto ${response.status}`).toBeTruthy();
  const body: any = await response.json();
  return Number(body?.roundIndex);
}

/**
 * Arena riparte solo da un checkpoint valido. Lo prepara con le squadre reali
 * già schierate: la TV lo usa per ricostruire il round, poi l'eliminazione
 * passa dal normale callback e aggiorna il checkpoint.
 */
async function saveArenaCheckpoint(
  gameId: number,
  token: string,
  roundIndex: number,
  playerNames: string[],
): Promise<void> {
  const response = await fetch(`${BACKEND}/games/${gameId}/tv-state`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Session-Token': token,
    },
    body: JSON.stringify({
      mode: 'ARENA',
      roundIndex,
      revision: 1,
      state: {
        teams: playerNames.map((playerName) => ({
          playerName,
          distance: 0,
          score: 0,
          eliminated: false,
        })),
        eliminatedPlayers: [],
        inactivityTotals: [],
        deferredInactivity: [],
        appliedAnswerSeqs: [],
      },
    }),
  });
  expect(response.ok, `tv-state ARENA ha risposto ${response.status}`).toBeTruthy();
}

async function resumeOnTv(tv: Page): Promise<void> {
  await tv.reload();
  const intro = tv.locator('.intro-screen');
  if (await intro.isVisible().catch(() => false)) {
    await intro.click({ force: true }).catch(() => undefined);
  }
  const resume = tv.locator('.recovery-panel-btn-resume');
  await expect(resume).toBeVisible({ timeout: 30_000 });
  // Presenze e token della TV si ricompongono dopo il reload: il mode deve
  // partire con i telefoni già in elenco, non con una squadra vuota.
  await tv.waitForTimeout(2_000);
  await resume.click({ force: true });
}

/**
 * Ripubblicato l'annuncio che la TV manda quando apre il round. La ripresa
 * da checkpoint ricostruisce la scena, ma non ha un `lastStateFor` da
 * rimandare: senza questo evento il telefono resterebbe su "Preparazione".
 */
async function announceRound(
  tv: Page,
  gameId: number,
  type: 'ARENA' | 'SPEED_RUSH',
  round: number,
): Promise<void> {
  await tv.evaluate(({ id, roundType, roundNumber }) => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    component?.ws?.broadcastStatus?.(id, {
      action: 'START_VOTING',
      type: roundType,
      round: roundNumber,
      roundTotal: 40,
      roundDeadlineAt: Date.now() + 130_000,
      payload: JSON.stringify({ type: roundType }),
    });
  }, { id: gameId, roundType: type, roundNumber: round });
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
  await page.goto(`/tv?regia=${REGIA_SECRET}&sim=1&debug=1`);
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

async function forceElimination(tv: Page, playerName: string): Promise<void> {
  const result = await tv.evaluate((name) => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    const mode = component?.currentMode?.();
    if (!mode || mode.type !== 'ARENA') return { ok: false, reason: 'mode assente' };
    const teams = new Map<string, any>(mode.teams());
    const key = [...teams.keys()].find((team) => team.toLowerCase() === name.toLowerCase());
    if (!key) return { ok: false, reason: 'squadra assente', keys: [...teams.keys()] };
    teams.set(key, { ...teams.get(key), distance: 1_000 });
    mode.teams.set(teams);
    mode.checkEliminations();
    return { ok: true, eliminated: mode.eliminatedPlayers?.() ?? [] };
  }, playerName);
  expect(result.ok, `eliminazione non applicata: ${JSON.stringify(result)}`).toBeTruthy();
}

async function assertArenaCard(page: Page, total: number): Promise<void> {
  const card = page.locator('.eliminated-card');
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(card).toContainText("ELIMINATO DALL'ARENA");
  await expect(card.locator('.eliminated-position')).toHaveText(`${total}° su ${total}`);
  await expect(card.locator('.eliminated-points')).toHaveText('0 PUNTI');
}

async function assertSpeedCard(
  page: Page,
  expected: { total: number; points: string },
): Promise<void> {
  const card = page.locator('.speed-finished');
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(card).toContainText('CORSA TERMINATA');
  await expect(card.locator('.speed-finished-stats > div').nth(0)).toContainText(`1°`);
  await expect(card.locator('.speed-finished-stats > div').nth(0)).toContainText(`su ${expected.total}`);
  await expect(card.locator('.speed-finished-stats > div').nth(1).locator('b')).toHaveText(
    /^\d+,\d s$/,
  );
  await expect(card.locator('.speed-finished-stats > div').nth(2)).toContainText(expected.points);
}

test.describe.configure({ mode: 'serial' });

for (const phoneCount of [4, 8, 20]) {
  test(`T-3: ${phoneCount} telefoni, Speed finita e Arena eliminata con refresh`, async ({ browser }) => {
    test.setTimeout(900_000);
    const tvToken = await tvSession(1);
    const gameId = await createGame(tvToken);
    const gameTv = await tvSession(gameId);
    const contexts: BrowserContext[] = [];
    const newPage = async (mobile = false): Promise<Page> => {
      const context = await browser.newContext(mobile ? { ...devices['iPhone 14'] } : {});
      contexts.push(context);
      return context.newPage();
    };

    try {
      const tv = await newPage();
      await openTv(tv, gameId);

      const phones: Page[] = [];
      for (let index = 0; index < phoneCount; index += 1) {
        const phone = await newPage(true);
        await joinPhone(phone, gameId, `T3-${phoneCount}-${index + 1}`);
        phones.push(phone);
      }
      const target = phones[0];
      await tv.waitForTimeout(1_500);

      const playerNames = phones.map((_, index) => `T3-${phoneCount}-${index + 1}`);
      await generateRound(gameId, 'ARENA', 1, gameTv);
      const arenaRoundIndex = await currentRoundIndex(gameId, gameTv);
      await saveArenaCheckpoint(gameId, gameTv, arenaRoundIndex, playerNames);
      await resumeOnTv(tv);
      await announceRound(tv, gameId, 'ARENA', arenaRoundIndex + 1);
      await expect(target.locator('.arena-question-card')).toBeVisible({ timeout: 60_000 });
      await forceElimination(tv, `T3-${phoneCount}-1`);
      await assertArenaCard(target, phoneCount);

      // Refresh vero: il telefono deve rileggere il checkpoint della TV e
      // ritrovare posizione e punti, non riaprire le domande.
      await target.waitForTimeout(1_500);
      await target.reload();
      await assertArenaCard(target, phoneCount);

      await closeRound(gameId, gameTv);
      await generateRound(gameId, 'SPEED_RUSH', 2, gameTv);
      const speedRoundIndex = await currentRoundIndex(gameId, gameTv);
      await resumeOnTv(tv);
      await announceRound(tv, gameId, 'SPEED_RUSH', speedRoundIndex + 1);
      await expect(target.locator('.speed-remote')).toBeVisible({ timeout: 60_000 });
      await finishSpeedRush(target);

      const card = target.locator('.speed-finished');
      await expect(card).toContainText('CORSA TERMINATA');
      await expect(card.locator('.speed-finished-stats > div').nth(0)).toContainText(`1°`);
      await expect(card.locator('.speed-finished-stats > div').nth(0)).toContainText(
        `su ${phoneCount}`,
      );
      await expect(card.locator('.speed-finished-stats > div').nth(1).locator('b')).toHaveText(
        /^\d+,\d s$/,
      );
      // Finché la corsa non chiude, i punti non sono ancora arrivati.
      await expect(card.locator('.speed-finished-stats > div').nth(2)).toContainText('IN ARRIVO');

      // La TV chiude la corsa: il server calcola la classifica e trasmette i
      // punti; il telefono deve aggiornarsi anche senza toccare la card.
      await tv.evaluate(() => {
        const component: any = (window as any).ng?.getComponent(
          document.querySelector('app-game-component'),
        );
        component?.currentMode?.()?.onTimeout?.();
      });
      await expect(card.locator('.speed-finished-stats > div').nth(2)).toContainText(
        '+800 PUNTI',
        { timeout: 30_000 },
      );

      // Secondo refresh: posizione, tempo e punti restano quelli del server.
      await target.reload();
      await assertSpeedCard(target, { total: phoneCount, points: '+800 PUNTI' });
    } finally {
      await Promise.all(contexts.map((context) => context.close().catch(() => undefined)));
    }
  });
}
