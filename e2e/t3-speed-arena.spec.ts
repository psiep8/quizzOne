import { devices, expect, test, type Browser, type BrowserContext, type Page } from 'playwright/test';
import { openFakePlayers } from './fake-players';
import { BACKEND_PORT } from './ports';
import { completeButtonTest } from './tv-bootstrap';
import { finishSpeedRush } from './t3-speed-solver';

/**
 * T-3 — l'esito di Speed Rush e Arena sul telefono vero, con TV e 4/8/20
 * telefoni. Speed Rush si chiude rispondendo davvero alle microprove; Arena
 * elimina una sola squadra dal mode TV, che passa dallo stesso callback e
 * dallo stesso checkpoint usati dall'inattività.
 *
 * A 20 telefoni i Chromium veri sono tre: le altre squadre entrano dallo stesso
 * canale STOMP che userebbe il telefono e contano nei totali del server («20°
 * su 20», «su 20», punti), quindi le asserzioni restano quelle di una sala da
 * venti. La prova a venti telefoni veri è una sola, in
 * `venti-telefoni.spec.ts` (@smoke).
 */

const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';
const SIMULATION_ARENA_ROUND = 10;
const SIMULATION_SPEED_RUSH_ROUND = 11;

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

/**
 * Apre il round indicato dalla scaletta simulata. `startNewRound` fa il
 * percorso vero: genera il round, ricostruisce le squadre, emette il
 * checkpoint e manda SHOW_QUESTION/START_VOTING ai telefoni.
 */
async function startSimulationRound(tv: Page, roundIndex: number): Promise<void> {
  await tv.evaluate((index) => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    component.roundManager.restoreRound(index);
    // `startNewRound` marca subito la finestra di apertura: gli snapshot in
    // volo non riportano indietro la scaletta prima che il tipo sia scelto.
    void component.startNewRound();
  }, roundIndex);
}

async function closeRound(gameId: number, token: string): Promise<void> {
  const response = await fetch(`${BACKEND}/games/${gameId}/round/close`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Session-Token': token },
    body: JSON.stringify({ reason: 'skipped' }),
  });
  expect(response.ok, `round/close ha risposto ${response.status}`).toBeTruthy();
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
  await page.goto(`/tv?regia=${REGIA_SECRET}&sim=1`);
  await openLobby(page);
  // Sotto carico la TV può impiegare più di un minuto a mostrare la lobby.
  await page.locator('.lobby-grid').waitFor({ state: 'visible', timeout: 120_000 });
}

async function joinPhone(page: Page, gameId: number, name: string): Promise<void> {
  await page.goto(`/play?game=${gameId}`);
  await page.locator('#team-name').fill(name);
  await page.getByRole('button', { name: 'AVANTI' }).click({ force: true });
  await page.getByRole('button', { name: 'CONFERMA E ENTRA' }).click({ force: true });
  await completeButtonTest(page);
  await page.reload();
  // Otto telefoni in fila: l'idratazione del telefono può superare i 30 s.
  await expect(page.locator('.header-round')).toBeVisible({ timeout: 120_000 });
}

/** La TV è davvero entrata nel modo indicato: l'avvio del round è asincrono. */
async function waitTvMode(tv: Page, type: string, timeoutMs = 180_000): Promise<void> {
  await expect
    .poll(async () => tv.evaluate(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-game-component'),
      );
      return component?.currentMode?.()?.type ?? null;
    }), { timeout: timeoutMs, intervals: [500] })
    .toBe(type);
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
  test(`T-3: ${phoneCount} telefoni, Speed finita e Arena eliminata con refresh @lungo`, async ({ browser }) => {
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

      let fakePlayers: { close: () => void } | null = null;

      try {
        const tv = await newPage();
      await openTv(tv, gameId);

      const phones: Page[] = [];
      // A venti squadre la UI del telefono è già coperta da tre esemplari: il
      // resto entra dal canale STOMP e conta nei totali calcolati dal server.
      const realPhones = phoneCount >= 20 ? 3 : phoneCount;
      const names = Array.from(
        { length: phoneCount },
        (_, index) => `T3-${phoneCount}-${index + 1}`,
      );
      for (let index = 0; index < realPhones; index += 1) {
        const phone = await newPage(true);
        await joinPhone(phone, gameId, names[index]);
        phones.push(phone);
      }
      if (realPhones < names.length) {
        fakePlayers = await openFakePlayers(gameId, names.slice(realPhones));
      }
      const target = phones[0];
      await tv.waitForTimeout(1_500);

      await startSimulationRound(tv, SIMULATION_ARENA_ROUND);
      // Prima lo stato della TV, poi la card: con otto telefoni la generazione
      // del round può passare i 60 s senza che nulla sia rotto.
      await waitTvMode(tv, 'ARENA');
      await expect(target.locator('.arena-question-card')).toBeVisible({ timeout: 180_000 });
      await forceElimination(tv, `T3-${phoneCount}-1`);
      await assertArenaCard(target, phoneCount);

      // Refresh vero: il telefono deve rileggere il checkpoint della TV e
      // ritrovare posizione e punti, non riaprire le domande.
      await target.waitForTimeout(1_500);
      await target.reload();
      await assertArenaCard(target, phoneCount);

      // Chiude Arena sul server e apre Speed Rush dalla scaletta: il round
      // successivo della TV è il gioco vero, non una scena ricostruita a mano.
      await closeRound(gameId, gameTv);
      await tv.waitForTimeout(300);
      await startSimulationRound(tv, SIMULATION_SPEED_RUSH_ROUND);
      await waitTvMode(tv, 'SPEED_RUSH');
      await expect(target.locator('.speed-remote')).toBeVisible({ timeout: 180_000 });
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
      fakePlayers?.close();
      await Promise.all(contexts.map((context) => context.close().catch(() => undefined)));
    }
  });
}
