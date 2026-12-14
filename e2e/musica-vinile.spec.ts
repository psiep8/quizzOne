import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';
import { bootstrapTvToken, completeButtonTest, pairAdmin, pairingCode } from './tv-bootstrap';

/**
 * T-2 — il giradischi suona davvero.
 *
 * I media musicali non sono nel repository (`static/media/` è ignorata): in un
 * clone pulito `/media/music/<brano>.m4a` risponde 404, `audio.play()` viene
 * rifiutata e il disco resta fermo. Qui la richiesta viene intercettata e
 * servita con una clip **già versionata** e lunga abbastanza da coprire i
 * trenta secondi dell'ascolto: nessun media nuovo nel repo, nessun codice di
 * produzione.
 *
 * La prova guarda quello che il vinile fa mentre il brano suona: disco a 33
 * giri (transform che avanza), braccio che scende e avanza, anelli sonori accesi
 * e — alla fine dell'ascolto — tutto che si ferma.
 */
const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';
// 117 secondi, la clip versionata più lunga: copre i 30 secondi di ascolto
// continuo senza finire a metà.
const CLIP = 'apps/frontend/public/assets/audio/loop/gioco-casino.m4a';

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

/** Gradi scritti nello stile inline (disco e braccio usano `rotate`). */
async function angleOf(locator: ReturnType<Page['locator']>): Promise<number> {
  const style = await locator.evaluate((element) => (element as HTMLElement).style.transform);
  const match = /rotate\((-?[\d.]+)deg\)/.exec(style);
  return match ? Number(match[1]) : Number.NaN;
}

test.describe('T-2: il giradischi suona', () => {
  let bootstrapToken = '';

  test.beforeAll(async () => {
    bootstrapToken = await bootstrapTvToken();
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
      const code = await pairingCode(gameId);
      const admin = await open();
      await pairAdmin(admin, gameId, code);
      const phone = await open(true);
      await joinPhone(phone, gameId, 'T2-1');

      // La scaletta apre con Musica.
      await tv.locator('.dock-btn.advance').click();
      await expect(tv.locator('app-song .music-board')).toBeVisible({ timeout: 90_000 });

      // Un click sulla scena sblocca l'AudioContext (autoplay del browser).
      await tv.locator('.song-container').click({ force: true });

      // L'ascolto dura trenta secondi di fila: è la finestra buona per
      // misurare il giro mentre il brano continua.
      // Durante l'ascolto sono accese due celle (ASCOLTO e PRENOTA): si guarda
      // quella dell'ascolto, non un generico `.is-on` che ne trova due.
      await expect(tv.locator('.phase-cell', { hasText: 'ASCOLTO CONTINUO' }))
        .toHaveClass(/is-on/, { timeout: 60_000 });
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
      // Una finestra di 0,9 s può contenere un solo tick del timer: il braccio
      // avanza di 0,3° (9° su 30 s), non di più.
      expect(armStart - armEnd, 'il braccio non è avanzato').toBeGreaterThan(0.15);

      // T-7: la corona di onde non deve costare un frame. Stessa scena, 1280×720
      // e CPU rallentata 4×, nella finestra in cui il brano suona e le barre
      // lavorano a 30 Hz: si azzera il campione dopo l'assestamento e si contano
      // i frame oltre 50 ms.
      await tv.setViewportSize({ width: 1280, height: 720 });
      const onde = tv.locator('.sound-waves .onda');
      await expect(onde).toHaveCount(64);
      const barStart = await onde.first().evaluate((element) => (element as HTMLElement).style.transform);
      await tv.waitForTimeout(400);
      const barEnd = await onde.first().evaluate((element) => (element as HTMLElement).style.transform);
      expect(barEnd, 'le barre non si muovono mentre il brano suona').not.toBe(barStart);

      await tv.evaluate(() => {
        const w = window as any;
        w.__frames = [];
        let last = performance.now();
        const tick = (now: number) => {
          w.__frames.push(Math.round(now - last));
          last = now;
          if (w.__frames.length < 2_000) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      const cdp = await tv.context().newCDPSession(tv);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await tv.waitForTimeout(1_000);
      await tv.evaluate(() => { (window as any).__frames = []; });
      await tv.waitForTimeout(4_000);
      const frames: number[] = await tv.evaluate(() => (window as any).__frames ?? []);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }).catch(() => undefined);
      const over50 = frames.filter((ms) => ms > 50);
      console.log(
        `T-7 onde: ${frames.length} frame a CPU 4×, oltre 50 ms: ${over50.length}`
        + ` ${JSON.stringify(over50.slice(0, 8))}`,
      );
      expect(frames.length, 'nessun frame misurato: la scena non disegnava').toBeGreaterThan(60);
      expect(over50, `frame oltre 50 ms: ${JSON.stringify(over50.slice(0, 8))}`).toEqual([]);

      // Pausa della regia: è il momento in cui il brano tace davvero. Il
      // componente ferma il disco con lo stop fisico da 0,6 s, alza il braccio
      // e spegne gli anelli; alla ripresa il disco riparte. Il reveal, invece,
      // suona il brano pulito da capo: lì il disco deve continuare a girare e
      // non è il posto giusto per misurare un fermo.
      const pause = tv.locator('.dock-btn[aria-label="Pausa"]');
      await pause.click({ force: true });
      await expect.poll(async () => tv.evaluate(() => {
        const arm = document.querySelector('.tonearm');
        const rings = document.querySelector('.sound-rings');
        return `${arm?.classList.contains('lifted')}/${rings?.classList.contains('rings-on')}`;
      }), { timeout: 20_000, intervals: [100] }).toBe('true/false');
      // La decelerazione fisica del disco dura 0,6 s: si aspetta che il freno
      // finisca prima di misurare.
      await tv.waitForTimeout(1_500);
      const stoppedA = await angleOf(disc);
      await tv.waitForTimeout(800);
      const stoppedB = await angleOf(disc);
      expect(Math.abs(stoppedB - stoppedA), 'il disco gira ancora a brano fermo').toBeLessThan(0.5);

      // T-7: in pausa le barre restano ferme, senza rAF che le riscriva.
      const restA = await onde.first().evaluate((element) => (element as HTMLElement).style.transform);
      await tv.waitForTimeout(400);
      const restB = await onde.first().evaluate((element) => (element as HTMLElement).style.transform);
      expect(restB, 'le onde continuano a muoversi a brano fermo').toBe(restA);

      // Ripresa: il brano continua dall'offset e il disco torna a girare.
      await pause.click({ force: true });
      await expect(tv.locator('.audio-status.playing')).toBeVisible({ timeout: 20_000 });
      await expect(tonearm).toHaveClass(/playing/);
      const againA = await angleOf(disc);
      await tv.waitForTimeout(900);
      const againB = await angleOf(disc);
      expect(Math.abs(againB - againA), 'il disco non è ripartito dopo la pausa').toBeGreaterThan(20);

      // Nessun errore di riproduzione: se il media non decodificasse, il
      // componente lascerebbe `❌ Play error` in console.
      expect(errors.filter((line) => /Play error|NotSupportedError/i.test(line))).toEqual([]);
    } finally {
      for (const context of contexts) await context.close().catch(() => undefined);
    }
  });
});
