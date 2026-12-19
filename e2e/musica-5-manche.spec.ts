import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';
import { bootstrapTvToken, completeButtonTest, openAdminTab, pairAdmin, pairingCode } from './tv-bootstrap';

/**
 * Musica: un round della serata vera, cinque manche.
 *
 * La scaletta apre con Musica (round 1 di 40, il primo dei quattro Musica),
 * quindi il test non ha bisogno di un deck di prova: tema e cinque brani
 * arrivano dal server. Nessun indice media locale: i brani vengono da
 * `music-themes.json`, che è nel repository.
 */
const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
// Deve combaciare con CONTROL_SECRET del backend in playwright.config.ts.
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';
const MANCHES = 5;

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

/**
 * La barra sticky «PROSSIMA MANCHE» copre il fondo del pannello di regia:
 * un click forzato al centro del verdetto finirebbe sulla barra, che apre la
 * manca successiva senza mandare la conferma. Si porta il pulsante al centro
 * dello schermo, dove nessun altro elemento lo copre.
 */
async function confirmCorrect(admin: Page): Promise<void> {
  const button = admin.locator('.decision-btn.btn-correct');
  await button.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'auto' }));
  await button.click({ force: true });
}

/** Intro e "APRI LOBBY": la TV non mostra il codice finché la lobby non è aperta. */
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
    // La prima apparizione di un gioco apre una demo che ferma il round: in
    // E2E la saltiamo, come una serata in cui i giochi sono già stati visti.
    localStorage.setItem(`demoSeen:${id}`, JSON.stringify(demos));
  }, { id: gameId, demos: DEMO_TYPES });
  // Niente `sim`: la scaletta vera apre proprio con Musica.
  await page.goto(`/tv?regia=${encodeURIComponent(REGIA_SECRET)}&debug=1`);
  await openLobby(page);
  await page.locator('.lobby-grid').waitFor({ state: 'visible', timeout: 45_000 });
}

async function joinPhone(page: Page, gameId: number, name: string): Promise<void> {
  await page.goto(`/play?game=${gameId}`);
  await page.locator('#team-name').fill(name);
  // La pagina ha animazioni continue: Playwright non la considera mai
  // "stable", quindi il click deve essere forzato.
  await page.getByRole('button', { name: 'AVANTI' }).click({ force: true });
  await page.getByRole('button', { name: 'CONFERMA E ENTRA' }).click({ force: true });
  await completeButtonTest(page);
  // Un rientro con la stessa sessione salta la prova dei pulsanti.
  await page.reload();
  await expect(page.locator('.header-round')).toBeVisible({ timeout: 30_000 });
}

test.describe('Musica: cinque manche in un round', () => {
  let bootstrapToken = '';

  test.beforeAll(async () => {
    bootstrapToken = await bootstrapTvToken();
  });

  test('N-07: la Musica chiude le cinque manche e passa al gioco dopo @smoke @lungo', async ({ browser }) => {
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
      // Nella suite piena la manca a volte non avanza: l'errore del browser è
      // l'unica cosa che dice se il timer del mode è morto o se la TV non ha
      // ridisegnato. Si raccoglie adesso, non quando serve.
      const pageErrors: string[] = [];
      tv.on('pageerror', (error) => pageErrors.push(String(error)));
      tv.on('console', (message) => {
        if (message.type() === 'error') pageErrors.push(`console: ${message.text()}`);
      });
      const tvState = () => Promise.race([
        tv.evaluate(() => {
          const host = document.querySelector('app-game-component');
          const component: any = (window as any).ng?.getComponent(host);
          const text = (selector: string): string =>
            (document.querySelector(selector) as HTMLElement | null)?.innerText?.replace(/\s+/g, ' ').trim() ?? '';
          return {
            ledger: Array.from(document.querySelectorAll('.ledger-value')).map((item) => item.textContent?.trim() ?? ''),
            fase: text('.ledger-stamp'),
            ascolto: text('.phase-strip .is-on'),
            phase: component?.phase?.(),
            paused: component?.isPaused?.(),
            bonus: component?.bonusActive?.() ? component?.bonusType?.() : null,
            timer: component?.timer?.(),
            socket: component?.ws?.connected?.(),
          };
        }),
        new Promise((resolve) => setTimeout(() => resolve({ tv: 'non risponde' }), 5_000)),
      ]);
      const code = await pairingCode(gameId);
      const admin = await open();
      await pairAdmin(admin, gameId, code);
      const phone = await open(true);
      await joinPhone(phone, gameId, 'MUS-1');

      // Giro 1 della scaletta: un click sulla dock di debug apre Musica.
      await tv.locator('.dock-btn.advance').click();
      // BUG-MUSICA-01: la pausa tecnica dell'introduzione (rullo della
      // categoria, lettura della domanda) non è una pausa della sala. Il
      // telefono non deve mostrare «IN PAUSA» prima della scena di gioco.
      const board = tv.locator('app-song .music-board');
      const introDeadline = Date.now() + 90_000;
      let sawPause = false;
      while (Date.now() < introDeadline && !(await board.isVisible().catch(() => false))) {
        const phoneText = await phone.locator('body').innerText().catch(() => '');
        if (phoneText.includes('IN PAUSA')) {
          sawPause = true;
          break;
        }
        await phone.waitForTimeout(250);
      }
      expect(sawPause, 'la pausa tecnica dell intro non deve arrivare al telefono').toBe(false);
      await expect(board).toBeVisible({ timeout: 90_000 });

      const ledger = (label: string) =>
        tv.locator('.ledger-row').filter({ hasText: label }).locator('.ledger-value');
      const manche = ledger('MANCHE');
      const theme = tv.locator('.music-ledger .ledger-theme');

      await expect(ledger('ROUND')).toHaveText('1/4');
      // La scena è montata prima di mode.start(): il tabellone può essere
      // visibile con la manche ancora a 0. Si aspetta la fase di ascolto, non
      // un timeout più lungo sull'etichetta.
      await tv.waitForFunction(() => {
        const game: any = (window as any).ng?.getComponent(document.querySelector('app-game-component'));
        const data = game?.currentMode?.()?.getDisplayData?.() ?? {};
        const label = Array.from(document.querySelectorAll('.ledger-row'))
          .find((row) => (row.textContent ?? '').includes('MANCHE'))
          ?.querySelector('.ledger-value')?.textContent ?? '';
        return (Number(data.manche) === 1 && String(data.phase) === 'LISTEN') || label.includes('1/5');
      }, null, { timeout: 90_000 });
      await expect(manche).toHaveText('1/5');
      // `textContent`: il tema è scritto in maiuscolo solo dal CSS.
      const themeName = ((await theme.textContent()) ?? '').trim();
      expect(themeName, 'tema del round').not.toBe('');

      // Il tasto si arma solo nella fase BUZZ, quindi è lui la finestra di
      // prenotazione: nessun altro stato da aspettare.
      const buzz = phone.locator('.buzz-button.music-theme');
      const titles: string[] = [];

      for (let step = 1; step <= MANCHES; step += 1) {
        try {
          await expect(manche, `manca ${step} annunciata`).toHaveText(`${step}/5`, { timeout: 30_000 });
        } catch (error) {
          const state = await tvState();
          throw new Error(
            `manca ${step} non è partita. TV: ${JSON.stringify(state)}`
            + ` errori del browser: ${pageErrors.slice(-4).join(' | ') || 'nessuno'}\n`
            + (error as Error).message,
          );
        }
        await expect(theme, `tema della manca ${step}`).toHaveText(themeName);
        try {
          await expect(buzz, `prenotazione della manca ${step}`).toBeEnabled({ timeout: 45_000 });
        } catch (error) {
          const state = await tvState();
          const phone = (await phone.locator('.remote-content, app-remote-component').innerText().catch(() => ''))
            .replace(/\s+/g, ' ').trim().slice(0, 300);
          throw new Error(
            `prenotazione della manca ${step} assente sul telefono. TV: ${JSON.stringify(state)}`
            + ` telefono: \"${phone}\"`
            + ` errori del browser: ${pageErrors.slice(-4).join(' | ') || 'nessuno'}\n`
            + (error as Error).message,
          );
        }
        await buzz.click({ force: true });

        await expect(tv.locator('.buzz-alert .alert-name')).toHaveText('MUS-1', { timeout: 20_000 });
        await openAdminTab(admin, 'giudizio');
        await expect(admin.locator('.buzzed-player-name')).toContainText('MUS-1', { timeout: 20_000 });

        // Le pagine animate non diventano mai "stabili": il verdetto va forzato.
        await confirmCorrect(admin);

        // Risposta giusta: reveal con titolo e artista del brano, non un
        // segnaposto. Il tema però può essere «Colonne sonore» (una volta su
        // dieci): lì la soluzione è l'opera in grande e il brano sta sotto, in
        // `.reveal-title-small`. Senza questo ramo la prova era rossa a caso.
        const reveal = tv.locator('.song-reveal');
        await expect(reveal, `reveal della manca ${step}`).toBeVisible({ timeout: 20_000 });
        const title = (await reveal.locator('.reveal-work').count())
          ? reveal.locator('.reveal-title-small')
          : reveal.locator('.reveal-title');
        await expect(title, `brano della manca ${step}`).toHaveText(/\S/, { timeout: 20_000 });
        const text = ((await title.textContent()) ?? '').trim();
        expect(titles, `brano ripetuto nella manca ${step}`).not.toContain(text);
        titles.push(text);
        await expect(tv.locator('.song-reveal .reveal-artist')).toHaveText(/\S/);

        // NF-02: il reveal dura 16 s, poi 1,8 s di fade, 1,5 s di respiro e la manca dopo parte da sola.
      }

      // Quinta manca chiusa: il round finisce e la serata riparte da sola.
      await expect(tv.locator('.auto-advance-count')).toBeVisible({ timeout: 30_000 });
      // Il round dopo è Quiz: la Musica ha lasciato la scena al momento giusto.
      await expect(tv.locator('.question-area')).toBeVisible({ timeout: 120_000 });
    } finally {
      for (const context of contexts) await context.close().catch(() => undefined);
    }
  });
});
