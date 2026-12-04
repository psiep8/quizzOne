import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';

/**
 * T-2 — il giradischi suona davvero.
 *
 * I media musicali non sono nel repository (`static/media/` è ignorata): in un
 * clone pulito `/media/music/<brano>.m4a` risponde 404, `audio.play()` viene
 * rifiutata e il disco resta fermo. Qui la richiesta viene intercettata e
 * servita con una clip **già versionata** e lunga abbastanza da coprire i
 * dodici secondi del secondo ascolto: nessun media nuovo nel repo, nessun
 * codice di produzione.
 *
 * La prova guarda quello che il vinile fa mentre il brano suona: disco a 33
 * giri (transform che avanza), braccio che scende e avanza, anelli sonori accesi
 * e — alla fine dell'ascolto — tutto che si ferma.
 */
const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';
// 117 secondi, la clip versionata più lunga: copre ascolto 1 (4 s), pausa e
// ascolto 2 (12 s) senza finire a metà.
const CLIP = 'apps/frontend/public/assets/audio/loop/gioco-casino.m4a';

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
  // Prima di navigare: ogni brano chiesto dal gioco riceve la clip versionata.
  await page.route('**/media/music/*.m4a', (route) =>
    route.fulfill({ path: CLIP, contentType: 'audio/mp4' }));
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

/** Gradi scritti nello stile inline (disco e braccio usano `rotate`). */
async function angleOf(locator: ReturnType<Page['locator']>): Promise<number> {
  const style = await locator.evaluate((element) => (element as HTMLElement).style.transform);
  const match = /rotate\((-?[\d.]+)deg\)/.exec(style);
  return match ? Number(match[1]) : Number.NaN;
}

test.describe('T-2: il giradischi suona', () => {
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

  test('T-2: disco, braccio e anelli girano mentre il brano suona @smoke', async ({ browser }) => {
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
      const errors: string[] = [];
      tv.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      const code = (await tv.locator('.pairing-code').innerText()).replace(/\D/g, '');
      const admin = await open();
      await pairAdmin(admin, gameId, code);
      const phone = await open(true);
      await joinPhone(phone, gameId, 'T2-1');

      // La scaletta apre con Musica.
      await tv.locator('.dock-btn.advance').click();
      await expect(tv.locator('app-song .music-board')).toBeVisible({ timeout: 90_000 });

      // Un click sulla scena sblocca l'AudioContext (autoplay del browser).
      await tv.locator('.song-container').click({ force: true });

      // Il secondo ascolto dura dodici secondi: è la finestra buona per
      // misurare il giro senza rincorrere la fine del primo.
      await expect(tv.locator('.phase-cell.is-on')).toContainText('SECONDO ASCOLTO', { timeout: 60_000 });
      const audioStatus = tv.locator('.audio-status.playing');
      await expect(audioStatus).toBeVisible({ timeout: 20_000 });
      await expect(tv.locator('.sound-rings')).toHaveClass(/rings-on/);

      const disc = tv.locator('.vinyl-disc');
      const tonearm = tv.locator('.tonearm');
      await expect(tonearm).toHaveClass(/playing/);

      // Disco a 33 giri: in un secondo il transform avanza di ~198 gradi.
      const discStart = await angleOf(disc);
      const armStart = await angleOf(tonearm);
      const ringSpeed = await tv.locator('.sound-rings')
        .evaluate((element) => (element as HTMLElement).style.getPropertyValue('--ring-speed'));
      expect(ringSpeed, 'velocità degli anelli scritta dal brano').not.toBe('');

      await tv.waitForTimeout(900);

      const discEnd = await angleOf(disc);
      const armEnd = await angleOf(tonearm);
      expect(Number.isFinite(discStart) && Number.isFinite(discEnd), 'transform del disco').toBe(true);
      expect(Math.abs(discEnd - discStart), 'il disco non ha girato').toBeGreaterThan(20);
      expect(Number.isFinite(armStart) && Number.isFinite(armEnd), 'transform del braccio').toBe(true);
      // Il braccio parte da 12° (bordo) e scende verso 3° (centro): avanza
      // ruotando in negativo.
      expect(armStart, 'braccio fuori dal solco').toBeGreaterThanOrEqual(3);
      expect(armStart, 'braccio fuori dal solco').toBeLessThanOrEqual(12);
      expect(armStart - armEnd, 'il braccio non è avanzato').toBeGreaterThan(0.5);

      // Fine dell'ascolto: il braccio si alza, gli anelli si spengono e il
      // disco rallenta fino a fermarsi (stop fisico da 0,6 s).
      await expect(tonearm).toHaveClass(/lifted/, { timeout: 20_000 });
      await expect(tv.locator('.sound-rings')).not.toHaveClass(/rings-on/);
      await tv.waitForTimeout(1_500);
      const stoppedA = await angleOf(disc);
      await tv.waitForTimeout(800);
      const stoppedB = await angleOf(disc);
      expect(Math.abs(stoppedB - stoppedA), 'il disco gira ancora da fermo').toBeLessThan(0.5);

      // Nessun errore di riproduzione: se il media non decodificasse, il
      // componente lascerebbe `❌ Play error` in console.
      expect(errors.filter((line) => /Play error|NotSupportedError/i.test(line))).toEqual([]);
    } finally {
      for (const context of contexts) await context.close().catch(() => undefined);
    }
  });
});
