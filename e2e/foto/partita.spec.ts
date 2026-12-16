import { mkdirSync } from 'node:fs';
import { devices, expect, test, type Browser, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from '../ports';
import { bootstrapTvToken, joinPhone, openAdminTab, openTv, pairAdmin, pairingCode } from '../tv-bootstrap';

/**
 * Foto di partita vera — le quattro scene che il README raccontava con le demo.
 *
 * Caccia, Casino a sette manche, Musica «Pubblicità» e Musica «Colonne sonore»
 * giocate davvero: TV a 1280×720 e telefono 390×844, un PNG per scena in
 * `docs/screens/partita/`.
 *
 * Sta in `e2e/foto/` perché il giro pieno legge solo i `*.spec.ts` nella radice
 * di `e2e/`: queste prove si lanciano a mano e non allungano `e2e:full`.
 *
 * I due temi della Musica li sceglie il server (`QUIZZONE_MUSIC_THEME`, pin dei
 * soli test): quindi il file si lancia tre volte, con `--grep`.
 *
 *   E2E_STATIC=1 E2E_SKIP_BUILD=1 E2E_FRONTEND_PORT=4550 E2E_BACKEND_PORT=8550 \
 *     E2E_DB_NAME=quizzone-foto \
 *     E2E_BACKEND_JAR=apps/backend/target/quizzone-be-4.0.0.jar \
 *     npx playwright test e2e/foto/partita.spec.ts --grep "@foto-caccia|@foto-casino"
 *   … --grep @foto-pubblicita   con QUIZZONE_MUSIC_THEME=Pubblicità
 *   … --grep @foto-colonne      con QUIZZONE_MUSIC_THEME="Colonne sonore"
 */
const OUT = 'docs/screens/partita';
const PIN = (process.env.QUIZZONE_MUSIC_THEME ?? '').trim();
const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;

test.use({ viewport: { width: 1280, height: 720 } });

function norm(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

async function createGame(): Promise<number> {
  const token = await bootstrapTvToken();
  const response = await fetch(`${BACKEND}/games`, {
    method: 'POST',
    headers: { 'X-Session-Token': token },
  });
  expect(response.ok, `POST /games ha risposto ${response.status}`).toBeTruthy();
  const id = Number((await response.json())?.id ?? 0);
  expect(id).toBeGreaterThan(0);
  return id;
}

/**
 * Un telefono vero: iPhone 14 con lo schermo intero a 390×844.
 *
 * Il device di Playwright dichiara 390×664 perché conta la barra del browser:
 * per la foto serve quello che vede il giocatore, quindi il viewport è fissato
 * allo schermo.
 */
async function openPhone(browser: Browser, contexts: BrowserContext[]): Promise<Page> {
  const context = await browser.newContext({
    ...devices['iPhone 14'],
    viewport: { width: 390, height: 844 },
  });
  contexts.push(context);
  return context.newPage();
}

/**
 * Fuori dalle foto ciò che non è gioco: il dock di debug (AVANTI, pausa, tema),
 * il riquadro BONUS · DEBUG e il popup del verdetto, che copre il reveal.
 */
async function senzaDebug(page: Page): Promise<void> {
  await page.addStyleTag({
    content: '.tv-dock, .bonus-debug, .result-popup { display: none !important; }',
  });
}

/** Il banner «Installa su iPhone» è del browser, non della partita. */
async function chiudiBanner(page: Page): Promise<void> {
  for (const sel of ['.pwa-banner .banner-btn.dismiss', '.pwa-banner .banner-btn.update']) {
    const button = page.locator(sel).first();
    if (await button.isVisible().catch(() => false)) {
      await button.click({ force: true }).catch(() => undefined);
    }
  }
  await page.waitForTimeout(300);
}

async function foto(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: `${OUT}/${name}`, animations: 'disabled' });
}

/** La TV resta in scena mentre il gioco disegna: si aspetta il frame, non un tempo. */
async function respiro(page: Page, ms = 1_200): Promise<void> {
  await page.waitForTimeout(ms);
}

/** Tavolo pronto: TV in lobby, regia accoppiata, un telefono entrato. */
async function tavolo(browser: Browser, contexts: BrowserContext[], telefoni = 1) {
  const gameId = await createGame();
  const tv = await (await browser.newContext()).newPage();
  contexts.push(tv.context());
  await openTv(tv, gameId);
  const code = await pairingCode(gameId);
  const admin = await (await browser.newContext()).newPage();
  contexts.push(admin.context());
  await pairAdmin(admin, gameId, code);
  const phones: Page[] = [];
  for (let index = 1; index <= telefoni; index += 1) {
    const phone = await openPhone(browser, contexts);
    await joinPhone(phone, gameId, `FOTO-${index}`);
    phones.push(phone);
  }
  return { gameId, tv, admin, phones };
}

// ———————————————————————————— Caccia ————————————————————————————

async function entraInCaccia(phone: Page): Promise<void> {
  const donna = phone.getByRole('button', { name: 'DONNA' });
  await expect(donna, 'DONNA non è comparsa dopo AVVIA').toBeVisible({ timeout: 20_000 });
  await donna.click();
  const entra = phone.getByRole('button', { name: 'ENTRA IN LOBBY' });
  await expect(entra, 'ENTRA IN LOBBY non è comparso').toBeVisible({ timeout: 10_000 });
  await entra.click();
  await phone.waitForFunction(() => {
    const host = document.querySelector('app-caccia-play');
    if (!host) return false;
    return (window as any).ng?.getComponent(host)?.fase?.() === 'PLAY';
  }, null, { timeout: 60_000 });
}

async function fase(tv: Page, phase: string): Promise<void> {
  await tv.waitForFunction((expected) => {
    const host = document.querySelector('app-caccia-tv');
    if (!host) return false;
    return (window as any).ng?.getComponent(host)?.fase?.() === expected;
  }, phase, { timeout: 60_000 });
}

test('Caccia: TV e telefono a caccia aperta @foto-caccia', async ({ browser }) => {
  test.setTimeout(300_000);
  const contexts: BrowserContext[] = [];
  const gameId = await createGame();

  try {
    // La regia si accoppia al codice della lobby, poi la TV di servizio si chiude.
    const lobbyContext = await browser.newContext();
    contexts.push(lobbyContext);
    const lobby = await lobbyContext.newPage();
    await openTv(lobby, gameId);
    const code = await pairingCode(gameId);
    const adminContext = await browser.newContext();
    contexts.push(adminContext);
    const admin = await adminContext.newPage();
    await pairAdmin(admin, gameId, code);
    // AVVIA vive nel tab CACCIA: nascosto, getByRole non lo trova.
    await openAdminTab(admin, 'caccia');
    await lobbyContext.close();

    const phones: Page[] = [];
    for (const team of ['CACCIA-1', 'CACCIA-2'] as const) {
      const context = await browser.newContext({ ...devices['iPhone 14'] });
      contexts.push(context);
      const phone = await context.newPage();
      await phone.goto(`/caccia/play?game=${gameId}&player=${team}`, { waitUntil: 'domcontentloaded' });
      phones.push(phone);
    }

    await expect(admin.locator('.caccia-panel .squadra')).toHaveCount(2, { timeout: 60_000 });

    // B10: la regia parte con i punti spenti. Qui si accendono come in C-4 e
    // in FF-14, così classifica e cronaca della foto sono coerenti.
    const punti = admin.locator('.caccia-panel label.campo')
      .filter({ hasText: /PUNTI\s*(ON|OFF)/ })
      .first()
      .getByRole('button');
    await expect(punti).toBeVisible({ timeout: 15_000 });
    if ((await punti.innerText()).trim() !== 'ON') await punti.click();
    await expect(punti).toHaveText('ON');

    const avvia = admin.locator('.caccia-panel').getByRole('button', { name: 'AVVIA' });
    await expect(avvia).toBeEnabled({ timeout: 20_000 });
    const popup = adminContext.waitForEvent('page', { timeout: 30_000 });
    await avvia.click();
    await Promise.all(phones.map((phone) => entraInCaccia(phone)));
    const tv = await popup;
    await tv.setViewportSize({ width: 1280, height: 720 });
    await expect(tv.locator('.caccia-tv')).toBeVisible({ timeout: 60_000 });
    await fase(tv, 'PLAY');

    // Un passo col joystick: la mappa mostra il personaggio lontano dal bordo.
    // FF-11: si gioca in verticale, senza schermo pieno né rotazione.
    const pad = phones[0].locator('.pad');
    const box = await pad.boundingBox().catch(() => null);
    if (box) {
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await phones[0].mouse.move(x, y);
      await phones[0].mouse.down();
      await phones[0].mouse.move(x + 70, y, { steps: 10 });
      await phones[0].waitForTimeout(600);
      await phones[0].mouse.up();
    }
    await respiro(phones[0], 1_500);

    await foto(tv, 'caccia-tv-1280x720.png');
    await foto(phones[0], 'caccia-telefono-390x844.png');
  } finally {
    for (const context of contexts) await context.close().catch(() => undefined);
  }
});

// ——————————————————————— Casino 7 manche ———————————————————————

test('Casino 7 manche: TV e telefono al reveal @foto-casino', async ({ browser }) => {
  test.setTimeout(300_000);
  const contexts: BrowserContext[] = [];

  try {
    const { tv, admin, phones } = await tavolo(browser, contexts, 2);
    // I bonus si avviano dal tab SERATA.
    await openAdminTab(admin, 'serata');
    await admin.getByRole('button', { name: '🎰 CASINO 7 MANCHE', exact: true }).click();
    await expect(tv.locator('.casino-manche').first()).toBeVisible({ timeout: 30_000 });

    for (const phone of phones) {
      const cell = phone.locator('.casino-cell').first();
      await expect(cell).toBeEnabled({ timeout: 45_000 });
      await cell.click({ force: true });
    }
    // Il reveal della prima manche: numero uscito, puntata e punti in scena.
    await expect(tv.locator('.casino-win')).toBeVisible({ timeout: 45_000 });
    await respiro(tv, 900);

    await senzaDebug(tv);
    await chiudiBanner(phones[0]);
    await foto(tv, 'casino-7-manche-tv-1280x720.png');
    await foto(phones[0], 'casino-7-manche-telefono-390x844.png');
  } finally {
    for (const context of contexts) await context.close().catch(() => undefined);
  }
});

// —————————————————— Musica: Pubblicità / Colonne sonore ——————————————————

const DOMANDA: Record<string, string> = {
  pubblicità: 'Da quale pubblicità?',
  'colonne sonore': 'Da quale film, serie o cartone?',
};

async function musica(browser: Browser, tema: string, nomeTv: string): Promise<void> {
  const contexts: BrowserContext[] = [];
  try {
    const { tv, admin, phones } = await tavolo(browser, contexts, 1);
    const phone = phones[0];
    // Il verdetto vive nel tab GIUDIZIO: nascosto, il click non lo raggiunge.
    await openAdminTab(admin, 'giudizio');

    // La scaletta apre con Musica: la dock di debug la fa partire subito.
    await tv.locator('.dock-btn.advance').click();
    await expect(tv.locator('app-song .music-board')).toBeVisible({ timeout: 90_000 });
    await expect(tv.locator('.music-ledger .ledger-theme')).toHaveText(PIN, { timeout: 30_000 });
    await expect(tv.locator('app-song .song-title')).toHaveText(DOMANDA[norm(tema)], {
      timeout: 30_000,
    });

    const buzz = phone.locator('.buzz-button.music-theme');
    await expect(buzz).toBeEnabled({ timeout: 45_000 });
    await buzz.click({ force: true });
    await expect(tv.locator('.buzz-alert .alert-name')).toHaveText('FOTO-1', { timeout: 20_000 });

    const verdetto = admin.locator('.decision-btn.btn-correct');
    await verdetto.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'auto' }));
    await verdetto.click({ force: true });

    // Il reveal: l'opera o la marca in grande, poi canzone e artista.
    await expect(tv.locator('.song-reveal .reveal-work')).toHaveText(/\S/, { timeout: 30_000 });
    await expect(tv.locator('.song-reveal .reveal-artist')).toHaveText(/\S/, { timeout: 20_000 });
    await respiro(tv, 1_200);

    await senzaDebug(tv);
    await foto(tv, nomeTv);
  } finally {
    for (const context of contexts) await context.close().catch(() => undefined);
  }
}

test.describe('Musica «Pubblicità»', () => {
  test.skip(
    norm(PIN) !== 'pubblicità',
    'serve QUIZZONE_MUSIC_THEME=Pubblicità: il tema lo sceglie il server',
  );

  test('Musica Pubblicità: TV al reveal @foto-pubblicita', async ({ browser }) => {
    test.setTimeout(300_000);
    await musica(browser, 'Pubblicità', 'musica-pubblicita-tv-1280x720.png');
  });
});

test.describe('Musica «Colonne sonore»', () => {
  test.skip(
    norm(PIN) !== 'colonne sonore',
    'serve QUIZZONE_MUSIC_THEME=Colonne sonore: il tema lo sceglie il server',
  );

  test('Musica Colonne sonore: TV al reveal @foto-colonne', async ({ browser }) => {
    test.setTimeout(300_000);
    await musica(browser, 'Colonne sonore', 'musica-colonne-sonore-tv-1280x720.png');
  });
});

test.beforeAll(() => {
  mkdirSync(OUT, { recursive: true });
});
