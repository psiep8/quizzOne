import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from '../ports';
import { bootstrapTvToken, openAdminTab, openTv, pairAdmin, pairingCode } from '../tv-bootstrap';

/**
 * La foto del manuale per la Caccia: il telefono in verticale, come si gioca
 * dopo FF-11 (vista verticale da 45 m di larghezza, HUD in cima, joystick
 * nella fascia sotto, nessuno schermo pieno forzato).
 *
 * Il flusso è quello di `e2e/foto/partita.spec.ts`: la regia si accoppia al
 * codice della lobby, la TV di servizio si chiude, il telefono apre la sua
 * pagina, la regia AVVIA e sceglie DONNA. Qui lo schermo è 390×844 e si
 * fotografa solo quando la mappa è in gioco (`PLAY`).
 *
 *   E2E_STATIC=1 E2E_FRONTEND_PORT=4321 E2E_BACKEND_PORT=8123 \
 *     npx playwright test e2e/foto/caccia-verticale.spec.ts
 */
const OUT = 'docs/screens/manuale';
const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;

test.use({ viewport: { width: 1280, height: 720 } });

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

async function apriTelefono(browser: any, contexts: BrowserContext[], gameId: number, team: string) {
  const context = await browser.newContext({
    ...devices['iPhone 14'],
    viewport: { width: 390, height: 844 },
  });
  contexts.push(context);
  const phone = await context.newPage();
  await phone.goto(`/caccia/play?game=${gameId}&player=${team}`, { waitUntil: 'domcontentloaded' });
  return phone as Page;
}

function fase(phone: Page): Promise<string> {
  return phone.evaluate(() => {
    const host = document.querySelector('app-caccia-play');
    if (!host) return 'NON MONTATA';
    const componente: any = (window as any).ng?.getComponent(host);
    return String(componente?.fase?.() ?? 'N/D');
  });
}

test('Caccia: telefono in verticale @foto-caccia', async ({ browser }) => {
  test.setTimeout(300_000);
  const contexts: BrowserContext[] = [];

  try {
    const gameId = await createGame();

    // La regia si accoppia al codice della lobby vera, poi la lobby si chiude.
    const lobbyContext = await browser.newContext();
    contexts.push(lobbyContext);
    const lobby = await lobbyContext.newPage();
    await openTv(lobby, gameId);
    const code = await pairingCode(gameId);
    const adminContext = await browser.newContext();
    contexts.push(adminContext);
    const admin = await adminContext.newPage();
    admin.on('console', (message) => {
      if (message.type() === 'error') console.log('ADMIN', message.text());
    });
    await pairAdmin(admin, gameId, code);
    // AVVIA vive nel tab CACCIA: nascosto, getByRole non lo trova.
    await openAdminTab(admin, 'caccia');
    await lobbyContext.close();

    const phone = await apriTelefono(browser, contexts, gameId, 'CACCIA-1');
    phone.on('console', (message) => {
      if (message.type() === 'error') console.log('PHONE', message.text());
    });

    await expect(admin.locator('.caccia-panel .squadra')).toHaveCount(1, { timeout: 60_000 });
    const avvia = admin.locator('.caccia-panel').getByRole('button', { name: 'AVVIA' });
    await expect(avvia).toBeEnabled({ timeout: 20_000 });
    const popup = adminContext.waitForEvent('page', { timeout: 30_000 });
    await avvia.click();
    await admin.waitForTimeout(2_000);
    const pannello = (await admin.locator('.caccia-panel').innerText().catch(() => '')).replace(/\s+/g, ' ');
    console.log('PANNELLO', pannello);

    const donna = phone.getByRole('button', { name: 'DONNA' });
    await expect(donna, 'DONNA non è comparsa dopo AVVIA').toBeVisible({ timeout: 30_000 });
    await donna.click();
    const entra = phone.getByRole('button', { name: 'ENTRA IN LOBBY' });
    await expect(entra, 'ENTRA IN LOBBY non è comparso').toBeVisible({ timeout: 15_000 });

    // Il socket può non essere ancora aperto: «Join non inviato» è un invito a
    // riprovare, non un errore da fotografare.
    let entrato = false;
    for (let tentativo = 0; tentativo < 12 && !entrato; tentativo += 1) {
      await entra.click().catch(() => undefined);
      entrato = await phone
        .getByText('IN ATTESA DELLA REGIA')
        .waitFor({ state: 'visible', timeout: 2_000 })
        .then(() => true)
        .catch(() => false);
      if (!entrato) {
        const errore = await phone.locator('.errore').innerText().catch(() => '');
        console.log('ENTRA', tentativo, errore);
        await phone.waitForTimeout(500);
      }
    }
    expect(entrato, 'il telefono non è entrato in lobby').toBe(true);

    const tv = await popup;
    await tv.setViewportSize({ width: 1280, height: 720 });
    await expect(tv.locator('.caccia-tv')).toBeVisible({ timeout: 60_000 });

    // La fase vera del telefono: la mappa è pronta e il pad è attivo.
    const telefono = await phone
      .waitForFunction(() => {
        const host = document.querySelector('app-caccia-play');
        if (!host) return false;
        return (window as any).ng?.getComponent(host)?.fase?.() === 'PLAY';
      }, null, { timeout: 90_000 })
      .then(() => true)
      .catch(() => false);
    if (!telefono) {
      console.log('FASE', await fase(phone));
      console.log('TESTO', (await phone.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 700));
      const tvFase = await tv.evaluate(() => {
        const host = document.querySelector('app-caccia-tv');
        const componente: any = host ? (window as any).ng?.getComponent(host) : null;
        return String(componente?.fase?.() ?? 'N/D');
      }).catch(() => 'N/D');
      console.log('TV', tvFase);
    }
    expect(telefono, 'la Caccia non è arrivata in PLAY').toBe(true);

    await phone.waitForTimeout(1_500);
    await phone.screenshot({ path: `${OUT}/caccia-telefono.png`, animations: 'disabled' });
  } finally {
    for (const context of contexts) await context.close().catch(() => undefined);
  }
});
