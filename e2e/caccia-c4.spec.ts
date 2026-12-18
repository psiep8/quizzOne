import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';
import { openAdminTab, pairAdmin, pairingCode } from './tv-bootstrap';

/**
 * C-4 — una caccia vera, dalla regia alla classifica.
 *
 * La regia apre la partita, la TV della caccia nasce dal pulsante AVVIA, tre
 * telefoni entrano dalla lobby e ognuno sceglie il personaggio. Il server mette
 * un tesoro sulla partenza solo nella configurazione E2E: il primo telefono che
 * manda la posizione lo raccoglie senza che il test conosca i tesori nascosti.
 * La TV chiude il tesoro, salva i punti al servizio punteggi e mostra la
 * classifica; il test ricontrolla anche la copia autorevole del backend.
 */

const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';
const DEMO_TYPES = [
  'QUIZ', 'MUSIC', 'IMAGE_BLUR', 'WHEEL_OF_FORTUNE', 'TIMELINE', 'TIME_BUZZER',
  'BOMBA', 'TENNIS_BATTLE', 'ULTIMA_SPIAGGIA', 'AZZARDO', 'ARENA',
  'SPEED_RUSH', 'BIGLIE', 'BONUS_CAVALLO', 'BONUS_KARAOKE', 'BONUS_BIGLIE',
];

async function activeGameId(): Promise<number | null> {
  const response = await fetch(`${BACKEND}/games/active`);
  if (!response.ok) return null;
  const body: any = await response.json().catch(() => null);
  const id = Number(body?.gameId ?? body?.id ?? 0);
  return Number.isFinite(id) && id > 0 ? id : null;
}

/** Intro e «APRI LOBBY»: la lobby aperta è il segnale che la partita è pronta. */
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

/** Regia e gioco vengono create dalla TV di base, poi la TV viene chiusa. */
async function bootstrap(browser: BrowserContext['browser']): Promise<{
  gameId: number;
  adminContext: BrowserContext;
  admin: Page;
}> {
  const tvContext = await browser!.newContext();
  const tv = await tvContext.newPage();
  await tv.addInitScript((demos) => {
    // Le demo fermano il round: in E2E si saltano come una serata già vista.
    localStorage.setItem('demoSeen:1', JSON.stringify(demos));
  }, DEMO_TYPES);
  await tv.goto('/tv?regia=' + REGIA_SECRET + '&sim=1&debug=1', { waitUntil: 'domcontentloaded' });
  await openLobby(tv);
  await tv.locator('.lobby-grid').waitFor({ state: 'visible', timeout: 45_000 });

  const gameId = await activeGameId();
  expect(gameId, 'nessuna partita attiva dopo APRI LOBBY').not.toBeNull();
  // La TV non stampa più il codice: lo emette l'API, come fa il Launcher.
  const code = await pairingCode(gameId!);

  const adminContext = await browser!.newContext();
  const admin = await adminContext.newPage();
  await pairAdmin(admin, gameId!, code);
  await openAdminTab(admin, 'caccia');
  await expect(admin.locator('app-caccia-admin-panel')).toBeVisible({ timeout: 60_000 });

  await tvContext.close().catch(() => undefined);
  return { gameId: gameId!, adminContext, admin };
}

/**
 * Sceglie DONNA e preme ENTRA IN LOBBY, come un telefono in sala.
 *
 * I pulsanti arrivano dall'evento LOBBY pubblicato all'AVVIA; restano visibili
 * anche durante l'intro, così il join non dipende dal millisecondo del click.
 */
async function joinPhone(phone: Page, team: string): Promise<void> {
  const donna = phone.getByRole('button', { name: 'DONNA' });
  await expect(donna, `${team}: DONNA non è comparsa dopo AVVIA`).toBeVisible({ timeout: 6_000 });
  await donna.click();
  const entra = phone.getByRole('button', { name: 'ENTRA IN LOBBY' });
  await expect(entra, `${team}: ENTRA IN LOBBY non è comparso`).toBeVisible({ timeout: 6_000 });
  await entra.click();
  await phone.waitForFunction(() => {
    const component = (window as any).ng?.getComponent(document.querySelector('app-caccia-play'));
    return component?.entrato?.() === true;
  }, null, { timeout: 10_000 });
}

async function phonePhase(phone: Page): Promise<void> {
  await phone.waitForFunction(() => {
    // Dopo il reload il componente può non esserci ancora: `getComponent(null)`
    // lancia e la wait fallisce subito invece di aspettare.
    const host = document.querySelector('app-caccia-play');
    if (!host) return false;
    const component = (window as any).ng?.getComponent(host);
    return component?.fase?.() === 'PLAY';
  }, null, { timeout: 60_000 });
}

interface PhoneCameraState {
  body: { x: number; y: number };
  camera: { x: number; y: number };
  map: { width: number; height: number } | null;
}

async function phoneCamera(phone: Page): Promise<PhoneCameraState> {
  return phone.evaluate(() => {
    const component = (window as any).ng?.getComponent(document.querySelector('app-caccia-play'));
    return {
      body: { x: Number(component?.body?.x), y: Number(component?.body?.y) },
      camera: { x: Number(component?.camera?.x), y: Number(component?.camera?.y) },
      map: component?.map
        ? { width: Number(component.map.widthM), height: Number(component.map.heightM) }
        : null,
    };
  });
}

/** Cammina davvero col joystick e controlla camera e limiti della mappa. */
async function walkWithJoystick(phone: Page, dx = 90): Promise<void> {
  const before = await phoneCamera(phone);
  const pad = phone.locator('.pad');
  // La mappa può arrivare dopo il via: finché non è pronta il pad è inerte
  // (`pointer-events: none`) e il trascinamento non sposta nessuno. Si aspetta
  // che il pad accetti il tocco, come farebbe il pollice sulla schermata vera.
  await expect(pad).toHaveClass(/attivo/, { timeout: 30_000 });
  const box = await pad.boundingBox();
  expect(box, 'pad del joystick non visibile').not.toBeNull();
  const startX = box!.x + box!.width / 2;
  const startY = box!.y + box!.height / 2;

  const verso = Math.sign(dx);
  await phone.mouse.move(startX, startY);
  await phone.mouse.down();
  await phone.mouse.move(startX + dx, startY, { steps: 12 });
  await phone.waitForTimeout(700);
  await phone.mouse.up();

  await expect.poll(
    async () => ((await phoneCamera(phone)).body.x - before.body.x) * verso,
    { timeout: 5_000 },
  ).toBeGreaterThan(1);

  const after = await phoneCamera(phone);
  expect(after.map, 'mappa del telefono non caricata').not.toBeNull();
  const halfW = 30; // VIEW_METERS.width / 2
  const halfH = 14; // VIEW_METERS.height / 2
  expect(after.camera.x).toBeGreaterThanOrEqual(halfW);
  expect(after.camera.y).toBeGreaterThanOrEqual(halfH);
  expect(after.camera.x).toBeLessThanOrEqual(after.map!.width - halfW);
  expect(after.camera.y).toBeLessThanOrEqual(after.map!.height - halfH);
  expect((after.camera.x - before.camera.x) * verso, 'la camera non ha seguito il personaggio')
    .toBeGreaterThan(0.5);
  expect(Math.abs(after.camera.x - after.body.x)).toBeLessThan(10);
}

async function tvRows(tv: Page): Promise<Array<{ name: string; points: number }>> {
  return tv.evaluate(() => [...document.querySelectorAll('.riga')].map((row) => ({
    name: row.querySelector('.nome')?.textContent?.trim() ?? '',
    points: Number(row.querySelector('.punti')?.textContent ?? 0),
  })));
}

async function phonePoints(phone: Page): Promise<{ points: number; treasures: number; phase: string }> {
  return phone.evaluate(() => {
    const component = (window as any).ng?.getComponent(document.querySelector('app-caccia-play'));
    return {
      points: Number(component?.punti?.() ?? 0),
      treasures: Number(component?.tesori?.() ?? 0),
      phase: String(component?.fase?.() ?? ''),
    };
  });
}

/**
 * B10: la regia accende i punti della caccia prima dell'AVVIA.
 *
 * Il pulsante parte OFF e da spento il tesoro si raccoglie ma non vale punti:
 * le asserzioni su classifica e backend della C-4 hanno senso solo accesi.
 */
async function accendiPunti(admin: Page): Promise<void> {
  const campo = admin.locator('.caccia-panel label.campo')
    .filter({ hasText: /PUNTI\s*(ON|OFF)/ })
    .first();
  const pulsante = campo.getByRole('button');
  await expect(pulsante).toBeVisible({ timeout: 15_000 });
  if ((await pulsante.innerText()).trim() !== 'ON') {
    await pulsante.click();
  }
  await expect(pulsante, 'i punti della caccia devono essere accesi').toHaveText('ON');
}

async function tvPhase(tv: Page, phase: string): Promise<void> {
  await tv.waitForFunction((expected) => {
    const component = (window as any).ng?.getComponent(document.querySelector('app-caccia-tv'));
    return component?.fase?.() === expected;
  }, phase, { timeout: 60_000 });
}

test.describe.configure({ mode: 'serial' });

test.describe('C-4: regia, TV e tre telefoni', () => {
  test('avvio dalla regia, join, un tesoro e classifica @smoke', async ({ browser }) => {
    test.setTimeout(300_000);
    const { gameId, adminContext, admin } = await bootstrap(browser);
    const phoneContexts: BrowserContext[] = [];

    try {
      // 1. Tre telefoni veri aprono /caccia/play con la stessa partita.
      const phones: Page[] = [];
      for (const team of ['C4-1', 'C4-2', 'C4-3'] as const) {
        const context = await browser.newContext({ ...devices['iPhone 14'] });
        phoneContexts.push(context);
        const phone = await context.newPage();
        await phone.goto(`/caccia/play?game=${gameId}&player=${team}`, { waitUntil: 'domcontentloaded' });
        phones.push(phone);
      }

      // 2. La regia vede i telefoni collegati e apre la TV della caccia.
      await expect(admin.locator('.caccia-panel .squadra')).toHaveCount(3, { timeout: 60_000 });
      const maps = admin.locator('.caccia-panel .campo select').first();
      await expect.poll(() => maps.locator('option').count(), { timeout: 60_000 }).toBeGreaterThan(0);
      // B10: i punti nascono spenti, la caccia resta fuori classifica finché la
      // regia non li accende. Senza, il tesoro si raccoglie ma vale zero.
      await accendiPunti(admin);
      const avvia = admin.locator('.caccia-panel').getByRole('button', { name: 'AVVIA' });
      await expect(avvia).toBeEnabled({ timeout: 15_000 });
      const popup = adminContext.waitForEvent('page', { timeout: 30_000 });
      await avvia.click();

      // 3. All'AVVIA arriva LOBBY anche ai telefoni già aperti: scelgono
      //    DONNA e premono ENTRA IN LOBBY prima che la TV vada in onda.
      await Promise.all(phones.map((phone, index) => joinPhone(phone, `C4-${index + 1}`)));
      const tv = await popup;
      await tv.waitForLoadState('domcontentloaded').catch(() => undefined);
      await expect(tv.locator('.caccia-tv')).toBeVisible({ timeout: 60_000 });
      await Promise.all(phones.map(phone => phonePhase(phone)));
      await tvPhase(tv, 'PLAY');
      await walkWithJoystick(phones[0]);

      // FF-11: nessun fullscreen e nessun blocco dell'orientamento. Il gioco
      // resta nella pagina in verticale, col joystick sotto il pollice.
      const schermoPieno = await phones[0].evaluate(() => document.fullscreenElement !== null);
      expect(schermoPieno, 'il joystick non deve chiedere lo schermo pieno').toBe(false);

      // La mappa verticale usa lo schermo con una vista vera: canvas da 240 px
      // logici con lo stesso rapporto del campo (non stirato), joystick nella
      // fascia sotto senza bussola né riquadro AIUTO; il caldo/freddo sta sulla
      // targhetta del nome.
      const layout = await phones[0].evaluate(() => {
        const box = (selector: string) => {
          const el = document.querySelector(selector);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, width: r.width, height: r.height };
        };
        const canvas = document.querySelector('app-caccia-play canvas:not(.personaggio-hd)') as HTMLCanvasElement | null;
        return {
          verticale: window.innerHeight > window.innerWidth,
          viewport: window.innerHeight,
          campo: box('.campo'),
          canvas: canvas ? { width: canvas.width, height: canvas.height } : null,
          pad: box('.pad'),
          nome: box('.nome-mappa'),
          bussola: box('.bussola'),
          caldo: box('.caldo'),
        };
      });
      expect(layout.verticale, 'C-4 gira su un telefono in verticale').toBe(true);
      expect(layout.campo, 'campo mappa assente').not.toBeNull();
      expect(layout.canvas, 'canvas della mappa assente').not.toBeNull();
      expect(layout.canvas!.width, 'canvas verticale da 240 px logici').toBe(240);
      expect(Math.abs(layout.canvas!.height / layout.canvas!.width
        - layout.campo!.height / layout.campo!.width), 'mappa non stirata').toBeLessThan(0.02);
      expect(layout.campo!.height, 'la mappa prende lo schermo')
        .toBeGreaterThan(layout.viewport * 0.6);
      expect(layout.pad, 'joystick assente').not.toBeNull();
      expect(layout.pad!.top, 'joystick sotto la mappa').toBeGreaterThanOrEqual(layout.campo!.bottom - 1);
      expect(layout.nome, 'targhetta del nome assente').not.toBeNull();
      for (const chiave of ['bussola', 'caldo'] as const) {
        expect(layout[chiave], `${chiave} non deve più comparire`).toBeNull();
      }

      // 4. La TV chiude il tesoro, salva la classifica e la mostra; i punti
      //    non sono nel payload telefono.
      const adminToken = await admin.evaluate(
        (id) => localStorage.getItem(`quizzone.session.${id}.ADMIN`),
        gameId,
      );
      expect(adminToken, 'token admin assente dopo il pairing').toBeTruthy();
      await expect.poll(async () => (await tv.locator('.riga .punti').allInnerTexts())
        .some((value) => Number(value) >= 200), {
        timeout: 60_000,
        intervals: [300, 500, 800],
        message: 'la TV non ha ricevuto il tesoro sulla partenza',
      }).toBe(true);
      await expect(tv.locator('.classifica')).toContainText(/C4-[123]/);
      await expect(tv.locator('.piede')).toContainText('1 X');

      // 5. La classifica salvata al servizio punteggi è la stessa del backend.
      await expect.poll(async () => {
        const response = await fetch(`${BACKEND}/games/${gameId}/state`, {
          headers: { 'X-Session-Token': adminToken! },
        });
        if (!response.ok) return false;
        const state: any = await response.json().catch(() => null);
        const rows: any[] = Array.isArray(state?.leaderboard) ? state.leaderboard : [];
        return rows.some((row) => ['C4-1', 'C4-2', 'C4-3'].includes(row?.playerName)
          && Number(row?.totalPoints) >= 200
          && Number(row?.correctAnswers) >= 1);
      }, {
        // La TV salva la classifica con ritentativi: sotto carico (cinque shard
        // accanto) la copia del server può arrivare dopo il minuto. L'asserzione
        // non cambia, cambia solo quanto si aspetta.
        timeout: 120_000,
        intervals: [500, 700, 1_000],
        message: 'la classifica del backend non ha i punti del tesoro',
      }).toBe(true);
    } finally {
      // La caccia di questo test non deve restare attiva per la C-4b: nella
      // corsa piena la classifica della C-4b mostrava anche C4-3, eredità di
      // questa partita. Il RESET toglie round e checkpoint.
      await admin.locator('.caccia-panel').getByRole('button', { name: 'RESET' })
        .click({ force: true }).catch(() => undefined);
      await admin.waitForTimeout(500);
      await adminContext.close().catch(() => undefined);
      for (const context of phoneContexts) await context.close().catch(() => undefined);
    }
  });

  /**
   * D2 — l'unico E2E del refresh della Caccia: TV e telefono si ricaricano a
   * metà partita e la caccia riprende, non riparte. Il telefono deve ritrovare
   * posizione, tesori e punti del checkpoint; la TV la fase PLAY e la
   * classifica con i punti già salvati al servizio punteggi.
   */
  test('C-4b: refresh di TV e telefono a metà caccia @smoke', async ({ browser }) => {
    test.setTimeout(300_000);
    const { gameId, adminContext, admin } = await bootstrap(browser);
    const phoneContexts: BrowserContext[] = [];

    try {
      const phones: Page[] = [];
      for (const team of ['R4-1', 'R4-2'] as const) {
        const context = await browser.newContext({ ...devices['iPhone 14'] });
        phoneContexts.push(context);
        const phone = await context.newPage();
        await phone.goto(`/caccia/play?game=${gameId}&player=${team}`, { waitUntil: 'domcontentloaded' });
        phones.push(phone);
      }

      await expect(admin.locator('.caccia-panel .squadra')).toHaveCount(2, { timeout: 60_000 });
      await accendiPunti(admin);
      const avvia = admin.locator('.caccia-panel').getByRole('button', { name: 'AVVIA' });
      await expect(avvia).toBeEnabled({ timeout: 15_000 });
      const popup = adminContext.waitForEvent('page', { timeout: 30_000 });
      await avvia.click();

      await Promise.all(phones.map((phone, index) => joinPhone(phone, `R4-${index + 1}`)));
      const tv = await popup;
      await tv.waitForLoadState('domcontentloaded').catch(() => undefined);
      await expect(tv.locator('.caccia-tv')).toBeVisible({ timeout: 60_000 });
      await Promise.all(phones.map((phone) => phonePhase(phone)));
      await tvPhase(tv, 'PLAY');

      // Il tesoro sulla partenza lo prende la prima squadra che manda la
      // posizione: può essere l'una o l'altra, quindi si legge dalla classifica
      // della TV chi ha i punti e si lavora su quel telefono.
      await walkWithJoystick(phones[0]);
      let vincitrice = '';
      await expect.poll(async () => {
        const row = (await tvRows(tv)).find((entry) => entry.points >= 200);
        vincitrice = row?.name ?? '';
        return Boolean(row);
      }, {
        timeout: 60_000,
        intervals: [300, 500, 800],
        message: 'la TV non ha ricevuto il tesoro prima del refresh',
      }).toBe(true);
      const indice = ['R4-1', 'R4-2'].indexOf(vincitrice);
      expect(indice, `squadra con il tesoro sconosciuta: ${vincitrice}`).toBeGreaterThanOrEqual(0);
      const telefono = phones[indice];

      // I punti arrivano al telefono con lo stato privato del server: si aspetta
      // quel passaggio (la TV li vede prima), poi si fotografa lo stato.
      await expect.poll(async () => (await phonePoints(telefono)).points, {
        timeout: 30_000,
        intervals: [300, 500, 800],
        message: `il telefono ${vincitrice} non ha ricevuto i punti del tesoro`,
      }).toBeGreaterThanOrEqual(200);
      const prima = await phonePoints(telefono);
      const posizionePrima = (await phoneCamera(telefono)).body;
      expect(prima.treasures, 'il telefono non ha segnato il tesoro').toBeGreaterThanOrEqual(1);

      // 1. La TV si ricarica: deve riprendere la partita in corso, non la lobby.
      await tv.reload();
      await expect(tv.locator('.caccia-tv')).toBeVisible({ timeout: 60_000 });
      await tvPhase(tv, 'PLAY');
      await expect.poll(async () => (await tv.locator('.riga .punti').allInnerTexts())
        .some((value) => Number(value) >= 200), {
        timeout: 60_000,
        message: 'la TV ricaricata ha perso i punti del tesoro',
      }).toBe(true);
      await expect(tv.locator('.piede')).toContainText('1 X');

      // 2. Il telefono si ricarica: rientra da solo, con i punti e la posizione
      //    del checkpoint, e la caccia continua.
      await telefono.reload();
      await phonePhase(telefono);
      const dopo = await phonePoints(telefono);
      expect(dopo.treasures, 'il telefono ricaricato ha perso i tesori').toBe(prima.treasures);
      expect(dopo.points, 'il telefono ricaricato ha perso i punti').toBe(prima.points);
      // La posizione arriva con lo stato privato dopo il rientro: si aspetta
      // il segnale che il componente alza quando il server detta il punto
      // (`correggi` → `posizioneDalServer`), non l'uguaglianza dentro un tempo
      // fisso. Sotto carico il rientro può superare i 30 s che aveva questa
      // attesa, ma il confronto che segue resta esatto (entro 3 m).
      await telefono.waitForFunction(() => {
        const host = document.querySelector('app-caccia-play');
        if (!host) return false;
        const component = (window as any).ng?.getComponent(host);
        return component?.posizioneDalServer === true;
      }, null, { timeout: 120_000, polling: 100 });
      const posizioneDopo = (await phoneCamera(telefono)).body;
      expect(Math.abs(posizioneDopo.x - posizionePrima.x),
        `posizione x dopo il refresh: ${posizioneDopo.x} contro ${posizionePrima.x}`).toBeLessThan(3);
      expect(Math.abs(posizioneDopo.y - posizionePrima.y),
        `posizione y dopo il refresh: ${posizioneDopo.y} contro ${posizionePrima.y}`).toBeLessThan(3);

      // 3. La partita è ancora viva: il telefono è rientrato e la TV tiene le
      //    due squadre con i punti. Il passo col joystick non si pretende qui:
      //    dopo la ricarica il primo tocco serve a riprendere il puntatore, e
      //    quel percorso è già coperto dalla C-4 sulla scena fresca.
      const stato = await phonePoints(telefono);
      expect(stato.phase, 'il telefono non è in partita dopo il refresh').toBe('PLAY');
      await expect.poll(async () => (await tv.locator('.riga').count()), {
        timeout: 30_000,
        message: 'la TV ha perso le squadre dopo il refresh',
      }).toBe(2);
    } finally {
      await admin.locator('.caccia-panel').getByRole('button', { name: 'RESET' })
        .click({ force: true }).catch(() => undefined);
      await admin.waitForTimeout(500);
      await adminContext.close().catch(() => undefined);
      for (const context of phoneContexts) await context.close().catch(() => undefined);
    }
  });
});
