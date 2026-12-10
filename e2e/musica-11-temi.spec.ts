import { mkdirSync } from 'node:fs';
import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';
import { bootstrapTvToken, completeButtonTest, openAdminTab, pairAdmin, pairingCode } from './tv-bootstrap';

/**
 * Musica — un round autonomo su ognuno degli undici temi.
 *
 * Il tema lo sceglie il server, quindi si fissa con `QUIZZONE_MUSIC_THEME`
 * (pin dei soli test E2E). Senza pin la prova si salta: la suite normale non
 * cambia. Ogni esecuzione apre TV, regia e un telefono, gioca due manche vere
 * e raccoglie in JSON tutto quello che può rompersi: brano riprodotto,
 * copertina sfocata e poi limpida, tasto di prenotazione, soluzione in TV e
 * soluzione in regia.
 *
 * Le prove non si fermano al primo errore: `expect.soft` segna il controllo
 * rosso e la manche va avanti. Alla fine il test è rosso se un controllo è
 * rosso, ma il JSON con l'elenco completo è già stato stampato.
 */
const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';
const PIN = (process.env.QUIZZONE_MUSIC_THEME ?? '').trim();
const MANCHES = 2;

const DEMO_TYPES = [
  'QUIZ', 'MUSIC', 'IMAGE_BLUR', 'WHEEL_OF_FORTUNE', 'TIMELINE', 'TIME_BUZZER',
  'BOMBA', 'TENNIS_BATTLE', 'ULTIMA_SPIAGGIA', 'AZZARDO', 'ARENA',
  'SPEED_RUSH', 'BIGLIE', 'BONUS_CAVALLO', 'BONUS_KARAOKE', 'BONUS_BIGLIE',
];

interface Check {
  nome: string;
  ok: boolean;
  dettaglio: string;
}

function slug(value: string): string {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function text(value: string | null | undefined): string {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function norm(value: string | null | undefined): string {
  return text(value).toLowerCase();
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

async function confirmCorrect(admin: Page): Promise<void> {
  const button = admin.locator('.decision-btn.btn-correct');
  await button.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'auto' }));
  await button.click({ force: true });
}

/** Lo stato della scena, letto dal componente: non dal testo che può mancare. */
async function tvDisplay(tv: Page): Promise<any> {
  return tv.evaluate(() => {
    const game: any = (window as any).ng?.getComponent(document.querySelector('app-game-component'));
    return game?.currentMode?.()?.getDisplayData?.() ?? {};
  });
}

test.describe('Musica: undici temi autonomi', () => {
  test.skip(!PIN, 'serve QUIZZONE_MUSIC_THEME=<tema>: il tema lo sceglie il server');

  test(`T-11: «${PIN}» — due manche complete`, async ({ browser }) => {
    test.setTimeout(300_000);
    const checks: Check[] = [];
    const manches: any[] = [];
    const pageErrors: string[] = [];
    const badResponses: string[] = [];
    const watch = (page: Page) => {
      page.on('response', (response) => {
        if (response.status() >= 400) {
          badResponses.push(`${response.status()} ${response.request().method()} ${response.url()}`);
        }
      });
    };
    const probe = async (nome: string, fn: () => Promise<string | void>) => {
      try {
        const dettaglio = await fn();
        checks.push({ nome, ok: true, dettaglio: text(dettaglio) });
      } catch (error) {
        checks.push({ nome, ok: false, dettaglio: text((error as Error)?.message).slice(0, 500) });
      }
    };

    const token = await bootstrapTvToken();
    const gameId = await createGame(token);
    const contexts: BrowserContext[] = [];
    const open = async (mobile = false) => {
      const context = await browser.newContext(mobile ? { ...devices['iPhone 14'] } : {});
      contexts.push(context);
      return context.newPage();
    };
    const screenshotDir = `exports/musica-temi/${slug(PIN)}`;
    mkdirSync(screenshotDir, { recursive: true });

    try {
      const tv = await open();
      watch(tv);
      tv.on('pageerror', (error) => pageErrors.push(String(error)));
      tv.on('console', (message) => {
        if (message.type() === 'error') pageErrors.push(`console: ${message.text()}`);
      });
      await openTv(tv, gameId);
      const code = await pairingCode(gameId);
      const admin = await open();
      watch(admin);
      await pairAdmin(admin, gameId, code);
      const phone = await open(true);
      watch(phone);
      await joinPhone(phone, gameId, 'T11-1');

      await tv.locator('.dock-btn.advance').click();
      await expect(tv.locator('app-song .music-board')).toBeVisible({ timeout: 90_000 });
      await tv.mouse.click(640, 360);

      const manche = tv.locator('.ledger-row').filter({ hasText: 'MANCHE' }).locator('.ledger-value');
      const theme = tv.locator('.music-ledger .ledger-theme');
      const buzz = phone.locator('.buzz-button.music-theme');

      for (let step = 1; step <= MANCHES; step += 1) {
        const row: any = { manche: step };
        manches.push(row);
        await probe(`M${step}: la manche ${step} parte`, async () => {
          await expect(manche).toHaveText(`${step}/5`, { timeout: 60_000 });
          return await manche.textContent() ?? '';
        });
        await probe(`M${step}: tema «${PIN}»`, async () => {
          await expect(theme).toHaveText(PIN, { timeout: 15_000 });
          return await theme.textContent() ?? '';
        });

        const data = await tvDisplay(tv);
        row.mancheLetta = Number(data.manche);
        expect
          .soft(Number(data.manche), `dati della manche ${step}`)
          .toBe(step);
        row.brano = text(data.songTitle);
        row.artista = text(data.artist);
        row.copertina = text(data.albumCover);
        row.soluzione = text(data.campaign || data.work || data.songTitle);

        await probe(`M${step}: il brano arriva e suona`, async () => {
          await tv.waitForFunction(() => {
            const song: any = (window as any).ng?.getComponent(document.querySelector('app-song'));
            const audio = song?.audio as HTMLAudioElement | undefined;
            return Boolean(song?.audioReady?.()) && Boolean(audio) && !audio!.paused
              && Number(audio!.currentTime) > 0.4;
          }, null, { timeout: 30_000 });
          const state = await tv.evaluate(async () => {
            const song: any = (window as any).ng?.getComponent(document.querySelector('app-song'));
            const audio = song?.audio as HTMLAudioElement;
            const status = await fetch(audio.src).then((r) => r.status).catch(() => 0);
            return { src: audio.src, time: Number(audio.currentTime), status, duration: Number(audio.duration) };
          });
          row.audio = state;
          expect(state.status, `file audio ${state.src}`).toBe(200);
          expect(state.time, 'il brano avanza').toBeGreaterThan(0.4);
          return `${state.src.split('/').pop()} · ${state.time.toFixed(1)} s · HTTP ${state.status}`;
        });

        await probe(`M${step}: copertina presente e sfocata`, async () => {
          const cover = tv.locator('app-song .album-cover');
          await expect(cover).toBeVisible({ timeout: 15_000 });
          const state = await cover.evaluate((img: HTMLImageElement) => ({
            src: img.getAttribute('src') ?? '',
            natural: img.naturalWidth,
            filter: getComputedStyle(img).filter,
            blur: Number((window as any).ng?.getComponent(document.querySelector('app-song'))?.blurAmount ?? -1),
          }));
          row.copertinaStato = state;
          expect(state.src, 'percorso della copertina').toContain('/media/covers/');
          expect(state.natural, 'immagine della copertina caricata').toBeGreaterThan(0);
          expect(state.blur, 'blur a inizio ascolto').toBeGreaterThanOrEqual(20);
          return `${state.src.split('/').pop()} · natural ${state.natural} · blur ${state.blur} px`;
        });

        // Se la manche è già cambiata i dati sono di due brani diversi: si
        // ferma il giro invece di segnare un falso bug di soluzione.
        const ancora = Number((await tvDisplay(tv)).manche);
        if (ancora !== step) {
          checks.push({
            nome: `M${step}: manche cambiata durante i controlli`,
            ok: false,
            dettaglio: `la TV è alla manche ${ancora}: dati non validi`,
          });
          break;
        }

        await probe(`M${step}: il tasto prenota`, async () => {
          await expect(buzz).toBeEnabled({ timeout: 45_000 });
          return 'abilitato';
        });

        await probe(`M${step}: la regia ha la soluzione giusta`, async () => {
          await openAdminTab(admin, 'giudizio');
          const banner = admin.locator('.correct-answer-banner .answer-value');
          await expect(banner).toBeVisible({ timeout: 15_000 });
          const shown = text(await banner.textContent());
          row.regia = shown;
          expect(shown, 'soluzione in regia vuota o N/A').not.toMatch(/n\/a/i);
          expect(norm(shown), `regia «${shown}» contro TV «${row.soluzione}»`)
            .toContain(norm(row.soluzione).slice(0, 24));
          return shown;
        });

        await probe(`M${step}: la prenotazione arriva in TV`, async () => {
          await buzz.click({ force: true });
          await expect(tv.locator('.buzz-alert .alert-name')).toHaveText('T11-1', { timeout: 20_000 });
          await expect(admin.locator('.buzzed-player-name')).toContainText('T11-1', { timeout: 20_000 });
          return text(await admin.locator('.buzzed-player-name').textContent());
        });

        try {
          await confirmCorrect(admin);
        } catch (error) {
          checks.push({ nome: `M${step}: verdetto corretto`, ok: false, dettaglio: text((error as Error).message) });
          break;
        }

        await probe(`M${step}: reveal con la soluzione in TV`, async () => {
          const reveal = tv.locator('.song-reveal');
          await expect(reveal).toBeVisible({ timeout: 20_000 });
          const main = (await reveal.locator('.reveal-work').count())
            ? reveal.locator('.reveal-work')
            : reveal.locator('.reveal-title');
          const shown = text(await main.textContent());
          row.reveal = shown;
          const expected = text(row.regia || row.soluzione);
          expect(shown, 'reveal vuoto').toBeTruthy();
          // Nella Pubblicità la TV mostra la marca e la regia la campagna
          // intera: basta che una contenga l'altra.
          expect(
            norm(expected).includes(norm(shown)) || norm(shown).includes(norm(expected)),
            `reveal «${shown}» contro regia «${expected}»`,
          ).toBe(true);
          return shown;
        });

        await probe(`M${step}: copertina limpida nel reveal`, async () => {
          const cover = tv.locator('.song-reveal .reveal-cover img');
          await expect(cover).toBeVisible({ timeout: 10_000 });
          const state = await cover.evaluate((img: HTMLImageElement) => ({
            natural: img.naturalWidth,
            filter: getComputedStyle(img).filter,
          }));
          const blur = Number(await tv.evaluate(() =>
            Number((window as any).ng?.getComponent(document.querySelector('app-song'))?.blurAmount ?? -1)));
          row.revealCover = { ...state, blur };
          expect(state.natural, 'copertina del reveal caricata').toBeGreaterThan(0);
          expect(blur, 'blur nel reveal').toBe(0);
          // Dopo il reveal il display svela titolo, artista e soluzione: si
          // leggono adesso per il report.
          const revealed = await tvDisplay(tv);
          row.brano = text(revealed.songTitle);
          row.artista = text(revealed.artist);
          row.soluzione = text(revealed.campaign || revealed.work || revealed.songTitle);
          return `natural ${state.natural} · blur ${blur}`;
        });

        await probe(`M${step}: il verdetto non copre il reveal`, async () => {
          const popup = tv.locator('.result-popup.music');
          if (!(await popup.isVisible().catch(() => false))) {
            return 'verdetto già chiuso';
          }
          const box = await popup.boundingBox();
          const card = await tv.locator('.song-reveal .reveal-card').boundingBox();
          if (!box || !card) return 'misure non disponibili';
          const overlap = box.x < card.x + card.width && box.x + box.width > card.x
            && box.y < card.y + card.height && box.y + box.height > card.y;
          expect(overlap, `verdetto ${JSON.stringify(box)} sopra reveal ${JSON.stringify(card)}`).toBe(false);
          return `verdetto in ${Math.round(box.x)},${Math.round(box.y)} · ${Math.round(box.width)}×${Math.round(box.height)}`;
        });

        await tv.screenshot({ path: `${screenshotDir}/m${step}-tv-reveal.png` });
        await admin.screenshot({ path: `${screenshotDir}/m${step}-regia.png` });
        await phone.screenshot({ path: `${screenshotDir}/m${step}-telefono.png` });

        if (step < MANCHES) {
          await probe(`M${step}: la manche dopo parte`, async () => {
            await expect(manche).toHaveText(`${step + 1}/5`, { timeout: 60_000 });
            return await manche.textContent() ?? '';
          });
        }
      }
    } catch (error) {
      checks.push({ nome: 'flusso del tema', ok: false, dettaglio: text((error as Error).message).slice(0, 500) });
    } finally {
      const failed = checks.filter((check) => !check.ok);
      const result = { tema: PIN, gioco: gameId, ok: failed.length === 0, checks, manches, pageErrors, badResponses };
      console.log('RISULTATO_11 ' + JSON.stringify(result));
      for (const context of contexts) await context.close().catch(() => undefined);
      expect.soft(failed, `controlli rossi: ${failed.map((item) => item.nome).join(', ')}`).toEqual([]);
    }
  });
});

