import { devices, expect, test as base, type Browser, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';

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

/**
 * Token TV di regia senza aprire una pagina. Il vecchio bootstrap aperiva la
 * TV sulla partita 1 e aspettava `.pairing-code`: con il disco pieno la
 * scrittura del contesto falliva e il `beforeAll` moriva come "browser
 * closed", portandosi via tre test. La sessione TV si registra via API col
 * segreto di regia.
 */
async function bootstrapTvToken(): Promise<string> {
  const response = await fetch(`${BACKEND}/games/1/session`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Control-Secret': REGIA_SECRET,
    },
    body: JSON.stringify({ deviceId: 'e2e-tv-bootstrap', role: 'TV' }),
  });
  expect(response.ok, `POST /games/1/session ha risposto ${response.status}`).toBeTruthy();
  const body: any = await response.json().catch(() => null);
  const token = String(body?.sessionToken ?? '');
  expect(token, 'token TV assente dalla sessione').not.toBe('');
  return token;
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
  await page.locator('.pairing-code').waitFor({ state: 'visible', timeout: 45_000 });
}

async function pairAdmin(page: Page, gameId: number, code: string): Promise<void> {
  await page.addInitScript((id) => localStorage.setItem('activeGameId', String(id)), gameId);
  await page.goto(`/admin?pair=${code.replace(/\D/g, '')}`);
  await expect(page.getByRole('button', { name: /PARTI/ }).first()).toBeVisible({ timeout: 60_000 });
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
  await expect(page.locator('.header-round, app-button-test')).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await expect(page.locator('.header-round')).toBeVisible({ timeout: 30_000 });
}

async function setup(
  browser: Browser,
  tvToken: string,
  name: string,
  options: { phoneClock?: boolean } = {},
): Promise<{ gameId: number; tv: Page; admin: Page; phones: Page[]; close: () => Promise<void> }> {
  const gameId = await createGame(tvToken);
  const contexts = [];
  const open = async (mobile = false) => {
    const context = await browser.newContext(mobile ? { ...devices['iPhone 14'] } : {});
    contexts.push(context);
    return context.newPage();
  };
  const tv = await open();
  await openTv(tv, gameId, { sim: true, debug: true });
  const code = (await tv.locator('.pairing-code').innerText()).replace(/\D/g, '');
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
    // pairing: il primo PARTI può cadere nel vuoto, come in sala.
    await waitAdminSocket(admin);
    const start = admin.getByRole('button', { name: /PARTI/ }).first();
    await start.click();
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

  test('N-04: Cavallo con una domanda per squadra e un tabellone unico', async ({ freshBrowser }) => {
    const { tv, admin, phones, close } = await setup(freshBrowser, bootstrapToken, 'N04');

    try {
      // La socket della regia può essere ancora in apertura subito dopo il
      // pairing: il primo comando può cadere nel vuoto, come in sala.
      await waitAdminSocket(admin);
      await admin.getByRole('button', { name: /BONUS CAVALLO/ }).click();

      // Categoria: le tre squadre scelgono la stessa voce e la sfida parte
      // senza aspettare i quindici secondi.
      const firstCategory = phones[0].locator('.cavallo-category').first();
      await expect(firstCategory).toBeVisible({ timeout: 45_000 });
      const category = (await firstCategory.innerText()).trim();
      for (const phone of phones) {
        const choice = phone.locator('.cavallo-category', { hasText: category }).first();
        await expect(choice).toBeEnabled({ timeout: 20_000 });
        // Anche qui la pagina ha animazioni continue: senza force il click
        // aspetta la stabilità e non parte mai.
        await choice.click({ force: true });
      }

      // La TV mostra la categoria scelta e un solo tabellone con tutte le
      // squadre: il totale delle giuste è sempre su otto domande.
      await expect(tv.locator('.cav-cat')).toHaveText(category, { timeout: 30_000 });
      const board = tv.locator('app-cavallo-bonus .cav-board');
      await expect(board).toHaveCount(1);
      await expect(board.locator('.cav-row')).toHaveCount(3);
      const names = (await board.locator('.cav-name').allInnerTexts())
        .map((name) => name.trim()).sort();
      expect(names).toEqual(['N04-1', 'N04-2', 'N04-3']);

      // Otto passi condivisi: ogni telefono legge la domanda della propria
      // squadra, mai quella degli altri.
      for (let step = 1; step <= 8; step += 1) {
        const questions = await Promise.all(phones.map(async (phone) => {
          const question = phone.locator('.cavallo-question');
          await expect(question, `domanda ${step} sul telefono`).toBeVisible({ timeout: 30_000 });
          return (await question.innerText()).trim();
        }));
        expect(new Set(questions).size, `domande uguali al passo ${step}`).toBe(3);

        for (const phone of phones) {
          const option = phone.locator('.cavallo-option').first();
          await expect(option).toBeEnabled({ timeout: 10_000 });
          await option.click({ force: true });
        }

        // Tutte le squadre hanno risposto: la TV mostra l'esito e il tabellone
        // resta lo stesso. Il passo successivo riapre la domanda.
        await Promise.all(phones.map((phone) =>
          expect(phone.locator('.cavallo-question')).toBeHidden({ timeout: 15_000 })));
        await expect(board.locator('.cav-row')).toHaveCount(3);
      }

      // Dopo l'ottava domanda il bonus chiude: il tabellone unico resta con il
      // totale delle giuste di ogni squadra.
      await expect(tv.locator('.cav-finale')).toBeVisible({ timeout: 20_000 });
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
 * giro del Casino 5 manche, con tre telefoni che chiudono subito la puntata.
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
      await admin.getByRole('button', { name: '🎰 CASINO 5 MANCHE', exact: true }).click();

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
