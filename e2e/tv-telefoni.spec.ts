import { deflateSync } from 'node:zlib';
import { devices, expect, test as base, type Browser, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';
import { bootstrapTvToken, completeButtonTest, openAdminTab, pairAdmin, pairingCode } from './tv-bootstrap';

/**
 * Un browser per test, non uno condiviso dal worker. Il file apre e chiude
 * quattro contesti per prova: una scrittura fallita (ENOSPC) non deve
 * avvelenare i test successivi facendoli sembrare un browser chiuso. Si usa
 * `playwright.chromium` per rispettare le opzioni di lancio del progetto.
 */
const test = base.extend<{ freshBrowser: Browser }>({
  freshBrowser: async ({ playwright }, use) => {
    const browser = await playwright.chromium.launch(test.info().project.use.launchOptions);
    try {
      await use(browser);
    } finally {
      // Un errore di chiusura non deve mascherare l'esito del test.
      await browser.close().catch(() => undefined);
    }
  },
});

// Stessa porta del webServer: E2E_BACKEND_PORT sposta entrambi.
const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
// Deve combaciare con CONTROL_SECRET del backend in playwright.config.ts.
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';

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

const DEMO_TYPES = [
  'QUIZ', 'MUSIC', 'IMAGE_BLUR', 'WHEEL_OF_FORTUNE', 'TIMELINE', 'TIME_BUZZER',
  'BOMBA', 'TENNIS_BATTLE', 'ULTIMA_SPIAGGIA', 'AZZARDO', 'ARENA',
  'SPEED_RUSH', 'BIGLIE', 'BONUS_CAVALLO', 'BONUS_KARAOKE', 'BONUS_BIGLIE',
];

/** Intro e "APRI LOBBY": la TV non mostra il codice finché la lobby non è aperta. */
/**
 * Intro e "APRI LOBBY": ogni click ha il suo timeout, così una pagina che non
 * si lascia cliccare costa dieci secondi e non il budget dell'intero test.
 */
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

/** Tipo e manche della scena che la TV sta mostrando (componente vero, non DOM). */
function sceneState(tv: Page): Promise<{ type: string | null; manche: number }> {
  return tv.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    const mode = component?.currentMode?.() ?? null;
    const data = mode?.getDisplayData?.() ?? null;
    return {
      type: (mode?.type as string) ?? null,
      manche: Number(data?.manche ?? mode?.manche ?? 0) || 0,
    };
  }).catch(() => ({ type: null, manche: 0 }));
}

/**
 * Preme AVANTI una volta per round e aspetta che la scena entri davvero.
 *
 * Due trappole, entrambe già viste: la dock si spegne durante i passaggi e un
 * click dato in quel momento si perde (il test restava in lobby), ma cliccare
 * a raffica mentre il rullo categorie sta aprendo la scena manda avanti di un
 * altro round (`currentMode` è ancora nullo), e il test finiva a Indovina chi
 * aspettando i pulsanti del Quiz. Quindi un click per volta, e il successivo
 * solo se dopo dieci secondi la scena non è cambiata: un rullo lento rientra
 * nel budget, un click perso si ripete.
 */
async function advanceTo(tv: Page, type: string, timeout = 60_000): Promise<void> {
  const deadline = Date.now() + timeout;
  let lastClick = 0;
  for (;;) {
    const scene = await sceneState(tv);
    if (scene.type === type) return;
    const now = Date.now();
    if (now >= deadline) {
      throw new Error(`la TV è su ${scene.type ?? 'nessuna scena'}, non su ${type} (manche ${scene.manche})`);
    }
    if (now - lastClick > 10_000) {
      const advance = tv.locator('.dock-btn.advance');
      const ready = await advance.evaluate((el) => !(el as HTMLButtonElement).disabled).catch(() => false);
      if (ready) {
        await advance.evaluate((el) => (el as HTMLButtonElement).click()).catch(() => undefined);
        lastClick = now;
      }
    }
    // Cadenza dei tentativi AVANTI: il tempo è il passo del retry.
    await tv.waitForTimeout(400);
  }
}

async function openTv(page: Page, gameId: number, options: { sim?: boolean; debug?: boolean } = {}): Promise<void> {
  await page.addInitScript(({ id, demos }) => {
    localStorage.setItem('activeGameId', String(id));
    // La prima apparizione di un gioco apre una demo che ferma il round: in
    // E2E la saltiamo, come una serata in cui i giochi sono già stati visti.
    localStorage.setItem(`demoSeen:${id}`, JSON.stringify(demos));
  }, { id: gameId, demos: DEMO_TYPES });
  const params = new URLSearchParams();
  // La TV di sala si apre col segreto: senza, N-01 la lascia una lobby senza
  // codice di abbinamento e senza permessi di lettura.
  params.set('regia', REGIA_SECRET);
  if (options.sim) params.set('sim', '1');
  if (options.debug) params.set('debug', '1');
  const query = params.toString();
  const url = `/tv${query ? `?${query}` : ''}`;
  // La sessione iniziale la riprova la TV da sola: nessun reload di soccorso.
  await page.goto(url);
  await openLobby(page);
  await page.locator('.lobby-grid').waitFor({ state: 'visible', timeout: 45_000 });
}

/** La regia può disegnare i pulsanti prima che la sua STOMP sia aperta. */
async function waitAdminSocket(admin: Page): Promise<void> {
  await admin.waitForFunction(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-admin-component'),
    );
    return component?.ws?.connected?.() === true;
  }, null, { timeout: 20_000 });
}

async function joinPhone(page: Page, gameId: number, name: string): Promise<void> {
  await page.goto(`/play?game=${gameId}`);
  await page.locator('#team-name').fill(name);
  // La pagina ha animazioni continue: Playwright non la considera mai
  // "stable", quindi il click deve essere forzato.
  await page.getByRole('button', { name: 'AVANTI' }).click({ force: true });
  await page.getByRole('button', { name: 'CONFERMA E ENTRA' }).click({ force: true });
  // All'ingresso parte la prova dei pulsanti. Un rientro con la stessa
  // sessione (refresh) salta la prova, come un telefono che si riconnette.
  await completeButtonTest(page);
  await page.reload();
  await expect(page.locator('.header-round')).toBeVisible({ timeout: 30_000 });
}

async function setup(
  browser: Browser,
  tvToken: string,
  name: string,
  options: { phoneClock?: boolean; phoneViewport?: { width: number; height: number } } = {},
): Promise<{ gameId: number; tv: Page; admin: Page; phones: Page[]; close: () => Promise<void> }> {
  const gameId = await createGame(tvToken);
  const contexts = [];
  const open = async (mobile = false) => {
    const device = mobile
      ? { ...devices['iPhone 14'], ...(options.phoneViewport ? { viewport: options.phoneViewport } : {}) }
      : {};
    const context = await browser.newContext(device);
    contexts.push(context);
    return context.newPage();
  };
  const tv = await open();
  await openTv(tv, gameId, { sim: true, debug: true });
  const code = await pairingCode(gameId);
  const admin = await open();
  await pairAdmin(admin, gameId, code);
  const phones = await Promise.all(
    [1, 2, 3].map(async (index) => {
      const phone = await open(true);
      // Prima della navigazione: il watcher della scadenza nasce in ngOnInit e
      // deve usare l'orologio controllato, non quello reale.
      if (options.phoneClock) await phone.clock.install();
      await joinPhone(phone, gameId, `${name}-${index}`);
      return phone;
    }),
  );
  await Promise.all(phones.map((phone) => expect(phone.locator('.header-round')).toBeVisible({ timeout: 30_000 })));
  return {
    gameId,
    tv,
    admin,
    phones,
    close: async () => {
      await Promise.all(contexts.map((context) => context.close().catch(() => undefined)));
    },
  };
}

test.describe.serial('TV + 3 telefoni', () => {
  let bootstrapToken = '';

  test.beforeAll(async () => {
    bootstrapToken = await bootstrapTvToken();
  });

  test('N-05: dopo ROUND_ENDED i telefoni non votano più @smoke', async ({ freshBrowser }) => {
    const { admin, phones, close } = await setup(freshBrowser, bootstrapToken, 'N05', { phoneClock: true });
    const phone = phones[0];

    // La socket della regia può essere ancora in apertura subito dopo il
    // pairing: il primo avvio può cadere nel vuoto, come in sala.
    await waitAdminSocket(admin);
    await admin.locator('.primary-action').click();
    await expect(phone.locator('.vote-btn').first()).toBeEnabled({ timeout: 60_000 });

    await phone.clock.fastForward(10 * 60 * 1000);

    await expect(phone.locator('.round-closed-stamp')).toBeVisible({ timeout: 10_000 });
    await expect(phone.locator('.round-closed-stamp')).toContainText('ROUND FINITO');
    for (const button of await phone.locator('.vote-btn').all()) {
      await expect(button).toBeDisabled();
    }

    await close();
  });

  test('N-03: Indovina chi riarma il pulsante in tutte e tre le manche @lungo', async ({ freshBrowser }) => {
    // Il flusso ha tre manche con verdetto (3s l'una), tre passaggi di scena e
    // tre attese da 45s: sotto carico i 180 s globali non bastavano, e il test
    // moriva con "Test ended" mentre aspettava la manche 2. Il budget qui è
    // quello delle altre prove della suite (240-300 s), con il margine per le
    // attese lunghe.
    test.setTimeout(360_000);
    const { tv, admin, phones, close } = await setup(freshBrowser, bootstrapToken, 'N03');

    // Scaletta simulata: QUIZ, MUSIC, IMAGE_BLUR. La dock TV (debug) è il
    // percorso del presentatore e non dipende dalla socket della regia.
    const advance = tv.locator('.dock-btn.advance');
    await expect(advance).toBeVisible();
    await advanceTo(tv, 'QUIZ');
    await expect(phones[0].locator('.vote-btn').first()).toBeVisible({ timeout: 45_000 });
    await advanceTo(tv, 'MUSIC');
    await expect(phones[0].locator('.buzz-button.music-theme')).toBeVisible({ timeout: 30_000 });
    await advanceTo(tv, 'IMAGE_BLUR');

    // Solo il pulsante di Indovina chi: dopo il passaggio da Musica il DOM del
    // telefono tiene per un attimo il pulsante del gioco precedente, ancora
    // abilitato. Cliccarlo prenoterebbe un round già chiuso, che il server
    // scarta: il test aspetta il pulsante giusto.
    const buzz = (index: number) =>
      phones[index].locator('.buzz-container .buzz-button', { hasText: 'PRENOTATI!' });

    /** Stato interno del telefono: dice chi ha chiuso il round, non solo il DOM. */
    const phoneState = (index: number) => phones[index].evaluate(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-remote-component'),
      );
      if (!component) return null;
      return {
        type: component.questionType?.(),
        stato: component.gameState?.(),
        chiuso: component.roundClosed?.(),
        attivo: component.roundActive?.(),
        round: component.roundNumber?.(),
        manche: component.imageManche?.(),
        risposto: component.hasAnswered?.(),
        inputReady: component.inputReady?.(),
        scadenza: component.roundDeadlineAt?.(),
      };
    }).catch(() => null);

    /** Aspetta il PRENOTATI; se non arriva, l'errore porta scena TV e stato telefono. */
    const waitBuzz = async (index: number, label: string): Promise<void> => {
      try {
        await expect(buzz(index), label).toBeEnabled({ timeout: 45_000 });
      } catch (error) {
        const scene = await sceneState(tv);
        const state = await phoneState(index);
        const text = await phones[index].locator('body').innerText().catch(() => '—');
        throw new Error([
          `${label} mai armato`,
          `scena TV: ${scene.type ?? 'nessuna'} manche ${scene.manche}`,
          `stato telefono: ${JSON.stringify(state)}`,
          `telefono: ${text.replace(/\s+/g, ' ').slice(0, 220)}`,
          (error as Error).message,
        ].join('\n'));
      }
    };

    await waitBuzz(0, 'pulsante della manche 1');
    await openAdminTab(admin, 'giudizio');

    for (let manche = 1; manche <= 3; manche += 1) {
      await waitBuzz(manche - 1, `pulsante della manche ${manche}`);
      await buzz(manche - 1).click();
      await expect(admin.locator('.buzzed-player-name')).toContainText(`N03-${manche}`, { timeout: 20_000 });
      await admin.locator('.decision-btn.btn-correct').click();
      await expect(admin.locator('.buzzed-player-name')).toBeHidden({ timeout: 20_000 });
      // Il verdetto resta 3s, poi la TV apre la manche successiva. La
      // manche dura 45 s: sotto carico il telefono può armarsi a ridosso
      // della scadenza, quindi si aspetta il pulsante con lo stesso budget
      // della manche e, se non arriva, l'errore dice dove si è fermato il
      // flusso (scena e manche della TV, stato del telefono).
      if (manche < 3) await waitBuzz(manche, `pulsante della manche ${manche + 1}`);
    }

    await close();
  });

  test('N-04: Cavallo, ogni squadra con la sua categoria e i suoi tempi', async ({ freshBrowser }) => {
    const { tv, admin, phones, close } = await setup(freshBrowser, bootstrapToken, 'N04', {
      phoneViewport: { width: 360, height: 640 },
    });

    try {
      // La socket della regia può essere ancora in apertura subito dopo il
      // pairing: il primo comando può cadere nel vuoto, come in sala.
      await waitAdminSocket(admin);
      await openAdminTab(admin, 'serata');
      await admin.getByRole('button', { name: /BONUS CAVALLO/ }).click();

      // Ogni squadra sceglie una voce diversa: nessuna categoria vince per
      // tutti e nessuna scelta del primo telefono viene copiata sugli altri.
      await expect(phones[0].locator('.cavallo-category').first()).toBeVisible({ timeout: 45_000 });
      const categoryCount = await phones[0].locator('.cavallo-category').count();
      expect(categoryCount).toBeGreaterThan(1);
      const categories: string[] = [];
      for (let index = 0; index < phones.length; index += 1) {
        const choice = phones[index].locator('.cavallo-category').nth(index % categoryCount);
        await expect(choice).toBeEnabled({ timeout: 20_000 });
        categories.push((await choice.innerText()).trim());
        // Anche qui la pagina ha animazioni continue: senza force il click
        // aspetta la stabilità e non parte mai.
        await choice.click({ force: true });
      }
      const distinct = [...new Set(categories)];

      // Ogni telefono mostra la propria categoria, non quella del primo.
      for (let index = 0; index < phones.length; index += 1) {
        await expect(phones[index].locator('.game-tip')).toContainText(categories[index], { timeout: 30_000 });
      }

      // La TV mostra le categorie e un solo tabellone con tutte le squadre.
      await expect(tv.locator('.cav-cat')).toHaveText(
        distinct.length === 1 ? distinct[0] : 'SCELTA LIBERA',
        { timeout: 30_000 },
      );
      const board = tv.locator('app-cavallo-bonus .cav-board');
      await expect(board).toHaveCount(1);
      await expect(board.locator('.cav-row')).toHaveCount(3);
      const names = (await board.locator('.cav-name').allInnerTexts())
        .map((name) => name.trim()).sort();
      expect(names).toEqual(['N04-1', 'N04-2', 'N04-3']);
      const boardCategories = (await board.locator('.cav-cat-row').allInnerTexts())
        .map((category) => category.trim());
      expect([...new Set(boardCategories)].sort()).toEqual([...distinct].sort());

      // Chi risponde per primo passa alla sua domanda 2 senza aspettare il
      // telefono 2, che resta fermo sulla domanda 1.
      const firstQuestion = phones[0].locator('.cavallo-question');
      await expect(firstQuestion).toBeVisible({ timeout: 30_000 });
      await phones[0].locator('.cavallo-option').first().click({ force: true });
      await expect(phones[0].locator('.cavallo-question')).toBeHidden({ timeout: 3_000 });
      await expect(phones[0].locator('.cavallo-question')).toBeVisible({ timeout: 10_000 });
      await expect(phones[1].locator('.cavallo-question')).toBeVisible();

      // Ogni telefono completa la sua sequenza: dopo la risposta vede il proprio
      // esito e passa da solo alla domanda successiva.
      await Promise.all(phones.map(async (phone, phoneIndex) => {
        const start = phoneIndex === 0 ? 2 : 1;
        for (let step = start; step <= 8; step += 1) {
          const question = phone.locator('.cavallo-question');
          await expect(question, `domanda ${step} sul telefono ${phoneIndex + 1}`).toBeVisible({ timeout: 30_000 });
          const option = phone.locator('.cavallo-option').first();
          await expect(option).toBeEnabled({ timeout: 10_000 });
          await option.click({ force: true });
          await expect(phone.locator('.cavallo-question')).toBeHidden({ timeout: 15_000 });
          if (step < 8) {
            await expect(phone.locator('.cavallo-question')).toBeVisible({ timeout: 15_000 });
          }
        }
      }));

      // Dopo l'ottava domanda il bonus chiude: il tabellone unico resta con il
      // totale delle giuste di ogni squadra.
      await expect(tv.locator('.cav-finale')).toBeVisible({ timeout: 30_000 });
      await expect(board.locator('.cav-row')).toHaveCount(3);
      for (const score of await board.locator('.cav-score').allInnerTexts()) {
        expect(score.trim(), 'punteggio del tabellone').toMatch(/^[0-8]\/8$/);
      }
    } finally {
      await close();
    }
  });
});

/**
 * N-07 — il ticchettio del timer non deve sopravvivere alla scena che lo ha
 * chiesto.
 *
 * Campiona ogni 5 s le sorgenti audio attive (`channelSnapshot()`, la stessa
 * fotografia del pannello `?audiodebug=1`) in una serata simulata vera: TV +
 * tre telefoni contro il backend reale. Un loop `clock` può stare acceso solo
 * dentro un conto alla rovescia vivo.
 *
 * Causa riprodotta: la Musica tickava per tutto il round (deve stare nel
 * silenzio) e la ripresa dalla pausa riaccendeva il tick anche su un round già
 * chiuso, dove nessun `onTimerEnd` sarebbe più arrivato a fermarlo.
 */
test.describe('N-07: il tick del timer ha un proprietario', () => {
  let token = '';

  test.beforeAll(async () => {
    token = await bootstrapTvToken();
  });

  /** La fotografia che in sala si legge dietro `?audiodebug=1`. */
  const channels = (tv: Page) => tv.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(document.querySelector('app-game-component'));
    return (component?.audioService?.channelSnapshot?.() ?? []) as Array<{
      channel: string; label: string; owner: string; event?: string;
    }>;
  });

  /** Campiona ogni 5 s: è la richiesta «campiona ogni 5 s le sorgenti attive». */
  const sampleEvery = async (tv: Page, samples: number) => {
    const out: Array<Array<{ event?: string }>> = [];
    for (let index = 0; index < samples; index += 1) {
      // Finestra di ascolto reale: serve a contare i tick in 5 s.
      await tv.waitForTimeout(5_000);
      out.push(await channels(tv));
    }
    return out;
  };

  test('N-24: Timeline mostra le carte a tutti i telefoni e dopo un refresh', async ({ freshBrowser }) => {
    test.setTimeout(360_000);
    const { tv, phones, close } = await setup(freshBrowser, token, 'N24');

    try {
      // Si salta direttamente all'indice 4 della scaletta simulata (Timeline),
      // come fa il banco ingressi: non si aspettano i timer dei quattro round
      // precedenti.
      await tv.evaluate(() => {
        const component: any = (window as any).ng?.getComponent(
          document.querySelector('app-game-component'),
        );
        component?.roundManager?.restoreRound?.(4);
      });
      const advance = tv.locator('.dock-btn.advance');
      await expect.poll(
        async () => advance.evaluate((el) => !(el as HTMLButtonElement).disabled),
        { timeout: 30_000 },
      ).toBe(true);
      await advance.evaluate((el) => (el as HTMLButtonElement).click());
      // Non usare advanceTo qui: durante l'intro la scena non è ancora Timeline
      // e un secondo click a 10 s salterebbe al gioco successivo.
      await expect.poll(async () => (await sceneState(tv)).type, { timeout: 90_000 }).toBe('TIMELINE');

      for (const phone of phones) {
        await expect(phone.locator('.tl-drag-card').first()).toBeVisible({ timeout: 45_000 });
        expect(await phone.locator('.tl-drag-card').count(), 'carte Timeline sul telefono').toBe(8);
      }

      // Ricarica a metà round: lo snapshot deve restituire le stesse carte, non
      // una schermata Timeline vuota.
      const first = phones[0];
      await first.reload();
      await expect(first.locator('.tl-drag-card').first()).toBeVisible({ timeout: 45_000 });
      expect(await first.locator('.tl-drag-card').count(), 'carte dopo il refresh').toBe(8);
    } finally {
      await close();
    }
  });

  test('nessun tic fuori dal conto alla rovescia', async ({ freshBrowser }) => {
    test.setTimeout(360_000);
    const { tv, phones, close } = await setup(freshBrowser, token, 'N07');

    try {
      // Scaletta simulata: QUIZ, MUSIC. La dock di debug è il percorso della regia.
      const advance = tv.locator('.dock-btn.advance');
      await expect(advance).toBeVisible();
      await advance.click();
      await expect(tv.locator('.question-area')).toBeVisible({ timeout: 90_000 });

      // Prova del campionamento: nel Quiz il tic deve esserci davvero.
      const duringQuiz = await sampleEvery(tv, 4);
      expect(
        duringQuiz.some((rows) => rows.some((row) => row.event === 'clock')),
        'il Quiz non ha mai mostrato il loop clock: il campionamento non guarda la scena giusta',
      ).toBe(true);

      // Musica: silenzio per scelta, nessun tic sotto gli ascolti.
      await advance.click();
      await expect(tv.locator('app-song .music-board')).toBeVisible({ timeout: 90_000 });
      const duringMusic = (await sampleEvery(tv, 5)).flat()
        .filter((row) => row.event === 'clock');
      expect(duringMusic, `tic durante la Musica: ${JSON.stringify(duringMusic)}`).toEqual([]);

      // Pausa e ripresa a metà round: il tick non deve tornare.
      const pause = tv.locator('.dock-btn[aria-label="Pausa"]');
      await pause.click();
      // Verifica di durata reale: in pausa non deve arrivare nessun tick.
      await tv.waitForTimeout(1_500);
      await pause.click();
      const afterPause = (await sampleEvery(tv, 3)).flat()
        .filter((row) => row.event === 'clock');
      expect(afterPause, 'tic riacceso dalla ripresa della pausa').toEqual([]);

      // Ricarica della TV a metà round: la ripresa non riapre il tick.
      await tv.reload();
      const recovery = tv.locator('.recovery-panel');
      await expect(recovery).toBeVisible({ timeout: 60_000 });
      await recovery.getByRole('button', { name: 'Riprendi' }).click();
      await expect(tv.locator('app-song .music-board')).toBeVisible({ timeout: 60_000 });
      const afterReload = (await sampleEvery(tv, 3)).flat()
        .filter((row) => row.event === 'clock');
      expect(afterReload, 'tic riacceso dalla ripresa dopo la ricarica').toEqual([]);

      // I telefoni sono entrati davvero: il banco è quello della serata.
      await expect(phones[0].locator('.header-round')).toBeVisible();
    } finally {
      await close();
    }
  });
});

/**
 * N-49 — la pallina del Casino deve suonare durante il giro e alla posa.
 *
 * La spia avvolge `AudioService.play` della TV vera: registra l'evento del
 * catalogo senza dipendere dall'autoplay del browser. Il test guarda il primo
 * giro del Casino 7 manche, con tre telefoni che chiudono subito la puntata.
 */
test.describe('N-49: la pallina del Casino suona', () => {
  let token = '';

  test.beforeAll(async () => {
    token = await bootstrapTvToken();
  });

  test('il giro usa rouletteTicks e la posa rouletteLanding', async ({ freshBrowser }) => {
    test.setTimeout(300_000);
    const { tv, admin, phones, close } = await setup(freshBrowser, token, 'N49');

    try {
      // Spia sul servizio audio della scena: gli eventi veri del catalogo.
      await tv.evaluate(() => {
        const component: any = (window as any).ng?.getComponent(
          document.querySelector('app-game-component'),
        );
        const audio: any = component?.audioService;
        const events: string[] = [];
        const ticks: Array<{ offsetSeconds: number; restart: boolean }> = [];
        (window as any).__casinoAudio = events;
        (window as any).__casinoTicks = ticks;
        const original = audio.play.bind(audio);
        audio.play = (event: string, variant = 0, offsetSeconds = 0, restart = false) => {
          const played = original(event, variant, offsetSeconds, restart);
          if (played) events.push(event);
          return played;
        };
        const originalTicks = audio.playRouletteTicks.bind(audio);
        audio.playRouletteTicks = (ms = 0, offsetSeconds = 0, restart = false) => {
          ticks.push({ offsetSeconds, restart });
          return originalTicks(ms, offsetSeconds, restart);
        };
      });

      await waitAdminSocket(admin);
      await openAdminTab(admin, 'serata');
      await admin.getByRole('button', { name: '🎰 CASINO 7 MANCHE', exact: true }).click();

      // Prima manche: colore. Tutti puntano lo stesso colore e il voto chiude.
      const firstChoice = phones[0].locator('.casino-cell').first();
      await expect(firstChoice).toBeEnabled({ timeout: 45_000 });
      for (const phone of phones) {
        const choice = phone.locator('.casino-cell').first();
        await expect(choice).toBeEnabled({ timeout: 20_000 });
        await choice.click({ force: true });
      }

      await expect(tv.locator('.casino-spin')).toBeVisible({ timeout: 30_000 });

      // Il tick parte negli ultimi otto secondi. Si aspetta l'avvio vero, poi
      // si mette in pausa: il campione viene fermato e deve ripartire dallo
      // stesso punto, non restare muto né ricominciare da capo.
      await expect.poll(
        async () => tv.evaluate(() => ((window as any).__casinoTicks ?? []).length),
        { timeout: 30_000 },
      ).toBeGreaterThan(0);
      // Finestra reale in cui il campione deve produrre tick prima della pausa.
      await tv.waitForTimeout(700);
      const pause = tv.locator('.dock-btn[aria-label="Pausa"]');
      await pause.click();
      // Pausa reale: il campione non deve avanzare per 1,2 s.
      await tv.waitForTimeout(1_200);
      await pause.click();

      await expect.poll(
        async () => tv.evaluate(() => ((window as any).__casinoTicks ?? []).length),
        { timeout: 10_000 },
      ).toBeGreaterThanOrEqual(2);
      const ticks: Array<{ offsetSeconds: number; restart: boolean }> = await tv.evaluate(
        () => (window as any).__casinoTicks ?? [],
      );
      expect(ticks[1].restart, 'la ripresa deve bypassare la distanza minima fra tick').toBe(true);
      expect(ticks[1].offsetSeconds, 'la ripresa deve partire dal punto fermato').toBeGreaterThan(0);

      await expect(tv.locator('.casino-win')).toBeVisible({ timeout: 45_000 });
      const events: string[] = await tv.evaluate(() => (window as any).__casinoAudio ?? []);
      expect(events, 'eventi audio del giro').toContain('rouletteTicks');
      expect(events, 'eventi audio della posa').toContain('rouletteLanding');
      expect(events, 'il Casino non deve usare il tick della classifica').not.toContain('tick');
    } finally {
      await close();
    }
  });
});

/**
 * T-6 — il rullo da slot suona con il nastro.
 *
 * La spia avvolge `AudioService.play` della TV vera, come per N-49: registra
 * l'evento del catalogo solo quando è davvero partito (`play` risponde `false`
 * in pausa e sotto la distanza minima). Il round è il primo della scaletta
 * simulata, Quiz: 2,6 s di bolle, 5 s di rullo, poi il clack e il jingle.
 */
test.describe('T-6: il rullo da slot suona', () => {
  let token = '';

  test.beforeAll(async () => {
    token = await bootstrapTvToken();
  });

  test('un tick a ogni nome, il clack allo stop e il jingle dopo @smoke', async ({ freshBrowser }) => {
    test.setTimeout(300_000);
    const { tv, close } = await setup(freshBrowser, token, 'T6');

    try {
      // Spia prima del rullo: è lo stesso servizio audio della scena.
      await tv.evaluate(() => {
        const component: any = (window as any).ng?.getComponent(
          document.querySelector('app-game-component'),
        );
        const audio: any = component?.audioService;
        const events: string[] = [];
        (window as any).__slotAudio = events;
        const original = audio.play.bind(audio);
        audio.play = (event: string, variant = 0, offsetSeconds = 0, restart = false) => {
          const played = original(event, variant, offsetSeconds, restart);
          if (played) events.push(event);
          return played;
        };
      });

      // Primo round della scaletta simulata: Quiz, quindi bolle e rullo.
      await advanceTo(tv, 'QUIZ');

      const spins = () => tv.evaluate(() =>
        ((window as any).__slotAudio ?? []).filter((event: string) => event === 'slotSpin').length);
      const events = () => tv.evaluate(() => ((window as any).__slotAudio ?? []) as string[]);

      await expect(tv.locator('.category-slot.rolling')).toBeVisible({ timeout: 60_000 });
      await expect.poll(spins, {
        timeout: 30_000,
        message: 'il rullo non ha suonato nessun tick',
      }).toBeGreaterThan(0);

      // In pausa il nastro tace, alla ripresa riprende. La pausa si mette a
      // rullo appena partito, così clack e jingle cadono dopo la ripresa.
      const pause = tv.locator('.dock-btn[aria-label="Pausa"]');
      await pause.click();
      const durante = await spins();
      await tv.waitForTimeout(1_200);
      expect(await spins(), 'un tick è partito con la TV in pausa').toBe(durante);
      await pause.click();
      await expect.poll(spins, {
        timeout: 20_000,
        message: 'il rullo non è ripartito dopo la pausa',
      }).toBeGreaterThan(durante);

      // Il rullo finisce: un clack allo stop, poi il jingle della scelta. Sono
      // due eventi ravvicinati ma distinti: si aspetta che il jingle sia nel
      // registro, invece di leggerlo nell'istante esatto in cui compare lo stop
      // (sotto carico il jingle può arrivare un frame dopo).
      await expect.poll(async () => (await events()).filter((event) => event === 'slotStop').length, {
        timeout: 60_000,
        message: 'il rullo non si è fermato con il clack',
      }).toBe(1);
      await expect.poll(async () => (await events()).filter((event) => event === 'slotWin').length, {
        timeout: 30_000,
        message: 'il jingle della scelta non è partito',
      }).toBe(1);
      const finali = await events();
      expect(finali.filter((event) => event === 'slotWin').length, 'il jingle della scelta').toBe(1);
      expect(finali.lastIndexOf('slotStop'), 'lo stop deve venire prima del jingle')
        .toBeLessThan(finali.indexOf('slotWin'));
      // Nessun tick dopo lo stop: il tabellone è fermo.
      expect(finali.slice(finali.lastIndexOf('slotStop')).filter((event) => event === 'slotSpin'))
        .toEqual([]);
      // E il rullo non usa il tick della classifica.
      expect(finali, 'il rullo non deve usare il tick della classifica').not.toContain('tick');

      // La categoria resta a schermo e la domanda parte: il round è vivo.
      await expect(tv.locator('.question-area')).toBeVisible({ timeout: 60_000 });
    } finally {
      await close();
    }
  });
});

/** CRC32 del PNG: quattro righe, così il file si genera qui e non si versa in repo. */
function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Un PNG vero (RGB 8 bit), piccolo e senza dipendenze: serve al multipart. */
function pngBuffer(width = 8, height = 6): Buffer {
  const stride = width * 3 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * stride;
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const at = row + 1 + x * 3;
      raw[at] = 30 + x * 20;
      raw[at + 1] = 90;
      raw[at + 2] = 160 - y * 15;
    }
  }
  const chunk = (type: string, data: Buffer): Buffer => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;   // bit per canale
  header[9] = 2;   // colore RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * N-52 — il selfie del tavolo: telefono, TV e poster, con la ✕ della regia.
 *
 * Il caricamento passa dal multipart vero (`PhotoController`), quindi il file
 * è un PNG generato qui: niente media nel repository, niente fotocamera finta.
 * Il poster legge la classifica dal server e, quando è vuota, dal browser della
 * regia: qui la si mette lì, come farebbe la TV a fine round.
 */
test.describe('N-52: il selfie del tavolo', () => {
  let token = '';

  test.beforeAll(async () => {
    token = await bootstrapTvToken();
  });

  test('la foto arriva in SELFIE TIME, nel poster e si cancella dalla regia @smoke', async ({ freshBrowser }) => {
    test.setTimeout(300_000);
    const { gameId, tv, admin, phones, close } = await setup(freshBrowser, token, 'N52');
    const extra: BrowserContext[] = [];

    try {
      const team = 'N52-1';
      const phone = phones[0];
      // La pagina del selfie vive nella stessa memoria del telefono: la squadra
      // è quella entrata in partita, letta da `playerName`.
      await phone.evaluate((name) => localStorage.setItem('playerName', name), team);
      await phone.goto(`/selfie?gioco=${gameId}`);
      await expect(phone.locator('.team-line')).toContainText(team);

      await phone.locator('#photo').setInputFiles({
        name: 'selfie.png',
        mimeType: 'image/png',
        buffer: pngBuffer(),
      });
      await expect(phone.locator('.frame img')).toBeVisible({ timeout: 15_000 });
      await phone.getByRole('button', { name: 'USA QUESTA' }).click();
      await expect(phone.locator('.notice')).toContainText('Foto salvata', { timeout: 30_000 });

      // La regia la vede dal server: la lista si aggiorna col suo pulsante.
      await openAdminTab(admin, 'foto');
      await admin.getByRole('button', { name: '↻ AGGIORNA', exact: true }).click();
      await expect(admin.locator('.photo-count')).toHaveText('1 FOTO', { timeout: 20_000 });
      await expect(admin.locator('.photo-card .photo-team')).toHaveText('n52-1');

      // SELFIE TIME: pagina separata, si aggiorna da sola ogni 2,5 s.
      const wallContext = await freshBrowser.newContext();
      extra.push(wallContext);
      const wall = await wallContext.newPage();
      await wall.goto(`/selfie-tv?gioco=${gameId}`);
      await expect(wall.locator('.count')).toHaveText('1 TAVOLO', { timeout: 20_000 });
      await expect(wall.locator('.card')).toHaveCount(1);
      await expect(wall.locator('.card b')).toHaveText('N52 1');
      const foto = wall.locator('.card img');
      await expect(foto).toBeVisible();
      // La foto è un'immagine vera, non un riquadro rotto.
      expect(await foto.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);

      // La classifica la salva la TV a ogni variazione di punti: qui si fa la
      // stessa `PUT`, così il poster legge il server e non un ripiego locale.
      const tvToken = await tv.evaluate(
        (id) => localStorage.getItem(`quizzone.session.${id}.TV`) ?? '', gameId);
      expect(tvToken, 'token TV assente dalla partita').not.toBe('');
      const salvata = await fetch(`${BACKEND}/games/${gameId}/leaderboard`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Session-Token': tvToken },
        body: JSON.stringify({
          entries: [
            { playerName: 'N52-1', totalPoints: 300, position: 1 },
            { playerName: 'N52-2', totalPoints: 200, position: 2 },
            { playerName: 'N52-3', totalPoints: 100, position: 3 },
          ],
        }),
      });
      expect(salvata.ok, `PUT leaderboard ha risposto ${salvata.status}`).toBeTruthy();

      // Poster: la foto del tavolo prende il posto delle iniziali.
      const posterContext = await freshBrowser.newContext();
      extra.push(posterContext);
      const poster = await posterContext.newPage();
      await poster.goto(`/poster?gioco=${gameId}`);
      await expect(poster.locator('.empty'), 'il poster non ha trovato la classifica')
        .toHaveCount(0, { timeout: 20_000 });
      const card = poster.locator('.team').filter({ hasText: team });
      await expect(card).toHaveCount(1, { timeout: 20_000 });
      await expect(card.locator('img')).toBeVisible();
      await expect(card.locator('.placeholder')).toHaveCount(0);
      // Le altre due squadre restano con le iniziali.
      await expect(poster.locator('.team .placeholder')).toHaveCount(2);

      // La ✕ della regia toglie la foto e SELFIE TIME torna vuoto. La
      // cancellazione chiede conferma al presentatore (Playwright chiuderebbe
      // il dialogo rispondendo «no») e la richiesta va autenticata: la rotta
      // non è pubblica.
      admin.once('dialog', (dialog) => void dialog.accept());
      const [risposta] = await Promise.all([
        admin.waitForResponse(
          (response) => response.request().method() === 'DELETE'
            && response.url().includes(`/games/${gameId}/photos/`),
          { timeout: 20_000 },
        ),
        admin.getByRole('button', { name: 'Cancella la foto di n52-1' }).click(),
      ]);
      expect(
        risposta.status(),
        `DELETE ${risposta.url()} → ${risposta.status()} (token: ${risposta.request().headers()['x-session-token'] ? 'presente' : 'assente'})`,
      ).toBe(200);
      await expect(admin.locator('.photo-count')).toHaveText('0 FOTO', { timeout: 20_000 });
      await expect(wall.locator('.empty')).toBeVisible({ timeout: 20_000 });
    } finally {
      for (const context of extra) await context.close().catch(() => undefined);
      await close();
    }
  });
});
