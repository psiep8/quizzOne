import { devices, expect, test, type Browser, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';

// Stessa porta del webServer: E2E_BACKEND_PORT sposta entrambi.
const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
// Deve combaciare con CONTROL_SECRET del backend in playwright.config.ts.
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';

const DEMO_TYPES = [
  'QUIZ', 'MUSIC', 'IMAGE_BLUR', 'WHEEL_OF_FORTUNE', 'TIMELINE', 'TIME_BUZZER',
  'BOMBA', 'TENNIS_BATTLE', 'ULTIMA_SPIAGGIA', 'AZZARDO', 'SETTE_E_MEZZO', 'ARENA',
  'SPEED_RUSH', 'BIGLIE', 'BONUS_CAVALLO', 'BONUS_KARAOKE', 'BONUS_BIGLIE',
];

/** Nessun totale a schermo può essere scritto con la virgola o il mezzo simbolo. */
const FORBIDDEN_TOTAL = /[0-9]+[.,]5|½/;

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

/** Intro e «APRI LOBBY»: la TV non mostra il codice finché la lobby non è aperta. */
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
  // `sim=1&mano=telefono`: la mano del bonus non ha timer, la chiude solo il
  // tavolo. Vale solo insieme a `sim=1`, così una TV vera non può restarci.
  await page.goto(`/tv?regia=${encodeURIComponent(REGIA_SECRET)}&sim=1&debug=1&mano=telefono`);
  await openLobby(page);
  await page.locator('.pairing-code').waitFor({ state: 'visible', timeout: 45_000 });
}

async function pairAdmin(page: Page, gameId: number, codeFromTv: () => Promise<string>): Promise<void> {
  await page.addInitScript((id) => localStorage.setItem('activeGameId', String(id)), gameId);
  // Il codice del riquadro REGIA si rinnova da solo: su una macchina lenta
  // quello letto un minuto fa è già scaduto, quindi si riprova con quello
  // fresco invece di aspettare che il campo si sblocchi.
  const parti = page.getByRole('button', { name: /PARTI/ }).first();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const code = (await codeFromTv()).replace(/\D/g, '');
    await page.goto(`/admin?pair=${code}`);
    if (await parti.isVisible({ timeout: 20_000 }).catch(() => false)) break;
  }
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

async function setup(
  browser: Browser,
  tvToken: string,
  teams: string[],
): Promise<{ gameId: number; tv: Page; admin: Page; phones: Page[]; close: () => Promise<void> }> {
  const gameId = await createGame(tvToken);
  const contexts: BrowserContext[] = [];
  const open = async (mobile = false) => {
    const context = await browser.newContext(mobile ? { ...devices['iPhone 14'] } : {});
    contexts.push(context);
    return context.newPage();
  };
  const tv = await open();
  await openTv(tv, gameId);
  const tvCode = async () => tv.locator('.pairing-code').innerText();
  const admin = await open();
  await pairAdmin(admin, gameId, tvCode);

  const phones: Page[] = [];
  for (const name of teams) {
    const phone = await open(true);
    await joinPhone(phone, gameId, name);
    phones.push(phone);
  }

  return {
    gameId,
    tv,
    admin,
    phones,
    close: async () => {
      // Un contesto già chiuso dal browser (crash o fine corsa) non deve far
      // fallire il test in coda: qui si pulisce, non si verifica niente.
      for (const context of contexts) await context.close().catch(() => undefined);
    },
  };
}

// La TV si apre con `sim=1&mano=telefono`: la mano del bonus non ha timer, la
// chiude solo il tavolo (`STAI`). Senza `sim=1` il parametro è ignorato, quindi
// una TV vera non può restare con una mano che nessuno chiude. È così che la corsa è diventata ripetibile: prima
// la fase DECIDE scadeva mentre il test leggeva schermo e `/sync`, e l'esito
// spariva prima dell'assertion. Lo spec chiude il round prima di ogni
// tentativo e non riclicca il pulsante-interruttore del bonus se è già
// `STARTED`; confronta le carte come immagini (sono `<img>`, e in DECIDE la
// prima è coperta); cerca titolo e regola dentro `app-sette-e-mezzo-bonus`;
// accetta il banco coperto (`BANCO —`) sullo sballo; tollera un contesto già
// chiuso in coda.
//
test.describe('Sette e Mezzo: tavolo vero, rifrescato a metà mano', () => {
  // La corsa da sola sta nei tre minuti. Nella suite intera, con la macchina
  // a load 8, ogni attesa tocca il suo massimo (rullo 90 s, bonus 60 s, mano
  // 60 s, STAI 92 s, esito 60 s) e i cinque minuti non bastano: il budget è
  // per la macchina carica, non per le asserzioni, che restano identiche.
  test.describe.configure({ timeout: 600_000 });

  let bootstrapToken = '';

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await openTv(page, 1);
    const id = await activeGameId();
    expect(id, 'nessuna partita attiva dopo APRI LOBBY').not.toBeNull();
    bootstrapToken = (await page.evaluate(
      (gameId) => localStorage.getItem(`quizzone.session.${gameId}.TV`) ?? '',
      id!,
    )) || '';
    expect(bootstrapToken, 'token TV assente nella lobby').not.toBe('');
    await context.close().catch(() => undefined);
  });

  test('M-01/M-02: totale a parole, banco che chiama fino a battere, refresh TV e telefono @lungo', async ({ browser }) => {
    const { gameId, tv, admin, phones, close } = await setup(browser, bootstrapToken, ['Uno', 'Due', 'Tre', 'Quattro']);

    try {
      // Il bonus vive fuori dal round, ma la TV deve essere libera dal rullo
      // delle categorie: la diagnostica di debug dice `rullo true/false`.
      await tv.locator('.dock-btn.advance').click({ force: true }).catch(() => undefined);
      await expect.poll(
        async () => (await tv.locator('.bonus-debug').innerText().catch(() => '')).includes('rullo false'),
        { timeout: 90_000 },
      ).toBe(true).catch(() => undefined);

      // Round chiuso sul server: al refresh la TV non deve proporre il recupero
      // del round al posto del bonus.
      const closeRound = () => tv.evaluate(async (id) => {
        const token = localStorage.getItem(`quizzone.session.${id}.TV`) ?? '';
        const response = await fetch(`/games/${id}/round/close`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Session-Token': token },
          body: JSON.stringify({ reason: 'e2e-bonus' }),
        });
        return response.status;
      }, gameId);
      expect(await closeRound(), 'chiusura del round QUIZ').toBe(200);

      // Il pulsante del bonus è un interruttore: si clicca solo se il bonus non
      // è già partito, altrimenti il secondo click lo ferma (diagnostica:
      // `SETTE_E_MEZZO STARTED` seguito da `STOP`).
      const table = tv.locator('app-sette-e-mezzo-bonus .bj-wrap');
      const bonusStarted = async () =>
        (await tv.locator('.bonus-debug').innerText().catch(() => '')).includes('SETTE_E_MEZZO STARTED')
        // Il server è la fonte autorevole: sotto carico la diagnostica a schermo
        // può arrivare dopo l'evento che l'ha già aperto.
        || await tv.evaluate(async (id) => {
          const token = localStorage.getItem(`quizzone.session.${id}.TV`) ?? '';
          const response = await fetch(`/games/${id}/diagnostics`, {
            headers: { 'X-Session-Token': token },
          }).catch(() => null);
          const body: any = await response?.json().catch(() => null);
          return String(body?.bonusAct?.type ?? '') === 'SETTE_E_MEZZO'
            && String(body?.bonusAct?.state ?? '') !== 'STOP';
        }, gameId).catch(() => false);
      // Un broadcast dell'admin mentre il suo STOMP si sta ricollegando sparisce:
      // il click successivo deve partire solo con il socket di nuovo aperto,
      // altrimenti si clicca nel vuoto e la mano non arriva mai.
      const adminConnected = async () => admin.waitForFunction(() => {
        const component = (window as any).ng?.getComponent(document.querySelector('app-admin-component'));
        return component?.ws?.connected?.() === true;
      }, null, { timeout: 20_000 }).then(() => true).catch(() => false);
      // La TV ignora il bonus mentre sta aprendo o chiudendo un round: si aspetta
      // che sia ferma, invece di consumare un tentativo contro una scena in corso.
      const tvIdle = async () => tv.evaluate(() => {
        const component = (window as any).ng?.getComponent(document.querySelector('app-game-component'));
        return !component?.openingRound && !component?.closingRound;
      }).catch(() => false);
      for (let attempt = 0; attempt < 8 && !(await table.isVisible().catch(() => false)); attempt += 1) {
        await closeRound().catch(() => undefined);
        if (!(await bonusStarted())) {
          await expect.poll(tvIdle, { timeout: 20_000 }).toBe(true).catch(() => undefined);
          await adminConnected();
          await admin.getByRole('button', { name: /BONUS SETTE E MEZZO/ })
            .click({ timeout: 8_000, force: true })
            .catch(() => undefined);
        }
        await table.waitFor({ state: 'visible', timeout: 12_000 }).catch(() => undefined);
      }
      await expect(table).toBeVisible({ timeout: 60_000 });

      // M-02: la TV dice la stessa regola del codice. Il titolo va cercato
      // dentro il bonus: il tavolo di un round di sette-e-mezzo ha la stessa
      // classe e direbbe «CONTRO IL BANCO».
      const bonus = tv.locator('app-sette-e-mezzo-bonus');
      await expect(bonus.locator('.bj-title')).toContainText('DEVE BATTERVI');
      await expect(bonus.locator('.bj-side.bank .bj-label')).toContainText('CHIAMA FINO A BATTERVI');

      // Un `evaluate` su una pagina TV appesantita può restare appeso e
      // mangiarsi il budget del test: la lettura scade, il chiamante riprova
      // (o fallisce con il suo messaggio), l'asserzione non cambia.
      const readState = () => Promise.race([
        tv.evaluate(async (id) => {
          const token = localStorage.getItem(`quizzone.session.${id}.TV`) ?? '';
          const response = await fetch(`/games/${id}/sync`, {
            headers: { 'X-Session-Token': token },
          });
          const body = await response.json();
          return body.snapshot?.setteMezzoState ?? null;
        }, gameId),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 5_000)),
      ]);

      // Il tavolo al banco lo dice il telefono che riceve la mano: il totale
      // compare solo sul telefono del tavolo chiamato. Così non conta l'ordine
      // di arrivo né quello che la regia ha già consumato.
      const names = ['Uno', 'Due', 'Tre', 'Quattro'];
      let own = phones[0];
      const handOnAPhone = async () => {
        for (const phone of phones) {
          if (await phone.locator('.casino-hand-total').isVisible().catch(() => false)) {
            own = phone;
            return true;
          }
        }
        return false;
      };
      try {
        await expect.poll(handOnAPhone, { timeout: 60_000 }).toBe(true);
      } catch (error) {
        // Se nessun telefono riceve la mano il test deve dire perché: il bonus
        // con l'ordine vuoto va dritto in `finale()`, senza tavoli da chiamare.
        const state = await readState().catch(() => null);
        const debug = await table.innerText().catch(() => '');
        const tvDebug = await tv.locator('.bonus-debug').innerText().catch(() => '');
        const phoneSignals = await Promise.all(phones.map((phone) => phone.evaluate(() => {
          const cmp: any = (window as any).ng?.getComponent(document.querySelector('app-remote-component'));
          if (!cmp) return 'componente non trovato';
          const hand = cmp.setteMezzoState?.();
          return [
            `nome=${cmp.nickname?.() ?? '—'}`,
            `tipo=${cmp.questionType?.() ?? '—'}`,
            `stato=${cmp.gameState?.() ?? '—'}`,
            `mano=${hand ? `${hand.phase}/${hand.currentTable ?? '—'}` : 'nessuna'}`,
            `roundAttivo=${cmp.roundActive?.()} chiuso=${cmp.roundClosed?.()}`,
            `inputPronto=${cmp.inputReady?.()}`,
          ].join(' ');
        }).catch((err) => `lettura fallita: ${err}`)));
        const presence = await tv.evaluate(async (id) => {
          const token = localStorage.getItem(`quizzone.session.${id}.TV`) ?? '';
          const response = await fetch(`/games/${id}/diagnostics`, {
            headers: { 'X-Session-Token': token },
          }).catch(() => null);
          const body: any = await response?.json().catch(() => null);
          return Array.isArray(body?.presence)
            ? body.presence.map((row: any) => `${row.role}:${row.playerName ?? ''}:${row.connected}`)
            : `presence=${JSON.stringify(body?.presence ?? null)}`;
        }, gameId).catch((err) => `diagnostica non letta: ${err}`);
        throw new Error([
          'nessun telefono ha ricevuto la mano in 60 s',
          `tavolo chiamato: ${state?.currentTable ?? '—'}`,
          `fase: ${state?.phase ?? '—'}`,
          `ordine: ${JSON.stringify(state?.order ?? null)}`,
          `mano: ${JSON.stringify(state?.hand ?? null)}`,
          `presenze: ${JSON.stringify(presence)}`,
          `telefoni:\n${phoneSignals.map((row, index) => `  ${index + 1}. ${row}`).join('\n')}`,
          `bonus in TV: ${debug.replace(/\s+/g, ' ').slice(0, 120)}`,
          `diagnostica TV: ${tvDebug.replace(/\s+/g, ' ').slice(0, 200)}`,
          `errore: ${error}`,
        ].join('\n'));
      }
      const seat = phones.indexOf(own);
      expect(seat, 'telefono col tavolo al banco').toBeGreaterThanOrEqual(0);
      const ownName = names[seat];
      // E la TV deve mostrare lo stesso tavolo (in maiuscolo via CSS).
      await expect.poll(
        async () => (await tv.locator('.bj-side.table .bj-label').innerText().catch(() => '')).trim().toUpperCase(),
        { timeout: 30_000 },
      ).toBe(ownName.toUpperCase());

      // Le carte sul tavolo sono immagini: si confrontano le sorgenti. In
      // DECIDE la prima carta della squadra è coperta e il banco è solo un dorso.
      const cardImages = async (selector: string) =>
        tv.locator(`${selector} .bj-card:not(.back) img`).evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute('src') ?? ''));
      const countCards = (selector: string, extra = '') =>
        tv.locator(`${selector} .bj-card${extra}`).count();

      await expect.poll(async () => (await readState())?.phase, { timeout: 30_000 }).toBe('DECIDE');
      const before = await readState();
      if (before) {
        expect(before.hand).toHaveLength(2);
        expect(before.bank).toHaveLength(2);
      }
      await expect(tv.locator('.bj-side.table .bj-card')).toHaveCount(2, { timeout: 20_000 });
      expect(await countCards('.bj-side.table', '.back'), 'prima carta coperta').toBe(1);
      expect(await countCards('.bj-side.bank', '.back'), 'banco coperto').toBe(1);
      expect(await cardImages('.bj-side.bank'), 'nessuna carta del banco scoperta').toHaveLength(0);

      // Il telefono del tavolo si ricarica a mano aperta: rientrando rilegge
      // il backlog di `/sync`, che contiene il `ROUND_ENDED` del QUIZ chiuso
      // prima del bonus. Quell'evento non deve spegnere la mano che la TV ha
      // appena ripubblicato (né il suo STAI).
      const phoneScene = () => own.evaluate(() => {
        const cmp: any = (window as any).ng?.getComponent(document.querySelector('app-remote-component'));
        const hand = cmp?.setteMezzoState?.();
        return `${hand?.phase ?? '—'}/${hand?.currentTable ?? '—'}`;
      }).catch(() => '—');
      await own.reload();
      await expect.poll(phoneScene, {
        timeout: 60_000,
        message: 'telefono ricaricato a mano aperta: deve ritrovare DECIDE col proprio tavolo',
      }).toBe(`DECIDE/${ownName}`);
      // Il rientro è appena avvenuto: un evento arretrato del round chiuso non
      // deve richiudere la mano nei secondi successivi.
      await own.waitForTimeout(2_000);
      const standAfterReload = own.getByRole('button', { name: 'STAI' });
      await expect(standAfterReload, 'STAI spento dopo il rientro del telefono')
        .toBeEnabled({ timeout: 20_000 });

      // STAI dal telefono del tavolo: la mano non ha timer, aspetta lui. Il
      // pulsante può essere ancora disabilitato (`inputReady`), quindi si
      // riprova finché il server non dice REVEAL.
      const stand = own.getByRole('button', { name: 'STAI' });
      const revealed = async () => ['REVEAL', 'FINALE'].includes(String((await readState())?.phase ?? ''));
      const phoneBadge = () => own.locator('.conn-badge').getAttribute('title').catch(() => null);
      const attempts: string[] = [];
      for (let attempt = 0; attempt < 4 && !(await revealed()); attempt += 1) {
        const enabled = await stand.isEnabled().catch(() => false);
        await expect(stand).toBeEnabled({ timeout: 15_000 }).catch(() => undefined);
        await stand.click({ force: true }).catch(() => undefined);
        const phaseAfter = await expect.poll(async () => (await readState())?.phase, { timeout: 8_000 })
          .toBe('REVEAL')
          .catch(async () => String((await readState().catch(() => null))?.phase ?? 'letto-male'));
        attempts.push(`#${attempt + 1} STAI abilitato=${enabled} fase=${phaseAfter ?? 'REVEAL'}`);
      }
      if (!(await revealed())) {
        const phoneText = await own.locator('.bj-remote, .bonus-remote').innerText().catch(() => '');
        throw new Error([
          'la mano non si chiude sullo STAI',
          `tentativi: ${attempts.join(' | ')}`,
          `fase server: ${String((await readState().catch(() => null))?.phase ?? '—')}`,
          `badge telefono: ${await phoneBadge()}`,
          `scena telefono: ${phoneText.replace(/\s+/g, ' ').slice(0, 200)}`,
          `diagnostica TV: ${(await tv.locator('.bonus-debug').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160)}`,
        ].join('\n'));
      }
      expect((await readState())?.phase, 'la mano si chiude sullo STAI').toBe('REVEAL');

      // Il banco si apre e l'esito si legge a parole, senza punti.
      // Le etichette sono quelle di `outcomeLabel` sulla TV.
      await expect(tv.locator('.bj-outcome')).toBeVisible({ timeout: 20_000 });
      const outcome = (await tv.locator('.bj-outcome').innerText()).trim();
      expect(['VINCE', 'PARI', 'SETTE E MEZZO!', 'SBALLA', 'PERDE']).toContain(outcome);
      const call = (await tv.locator('.bj-call').innerText()).replace(/\s+/g, ' ');
      // Il totale del banco è a parole. Se la squadra ha sballato il banco
      // resta coperto, e al posto delle carte la TV mette un trattino.
      expect(call).toMatch(/BANCO (—|[A-Z]+|MEZZO|[A-Z ]+ E MEZZO|SBALLATO · [A-Z ]+)/);
      expect(call).not.toMatch(FORBIDDEN_TOTAL);
      // B1: la mano vinta paga 500, il naturale 1000; sconfitta e sballo nulla.
      // Il premio lo vedono barista e presentatore, ma la TV lo annuncia.
      const premio = outcome === 'SETTE E MEZZO!' ? 1000 : outcome === 'VINCE' ? 500 : 0;
      if (premio > 0) {
        expect(call, `premio della mano nel richiamo: ${call}`).toContain(`+${premio}`);
      } else {
        expect(call).not.toMatch(/[+−-]\d/);
      }

      // M-01 sul telefono del tavolo: il totale è a parole, mai «5.5» o ½.
      const ownText = (await own.locator('.casino-hand-total').innerText()).trim();
      expect(ownText, `totale telefono: ${ownText}`).not.toMatch(FORBIDDEN_TOTAL);
      expect(ownText).toMatch(/^([A-Z ]+ E MEZZO|MEZZO|[A-Z]+|SBALLATO · [A-Z ]+)$/);

      // Gli altri telefoni non ricevono la mano.
      for (const other of phones.filter((_, index) => index !== seat)) {
        await expect(other.getByText(new RegExp(`Mano di ${names[seat]}`))).toBeVisible({ timeout: 20_000 });
        expect(await other.locator('.casino-card').count()).toBe(0);
      }

      // La TV non stampa mai un totale in cifre con la virgola.
      const tvTotals = (await tv.locator('.bj-total, .bj-bank-total').allInnerTexts()).join(' ');
      expect(tvTotals.trim().length).toBeGreaterThan(0);
      expect(tvTotals).not.toMatch(FORBIDDEN_TOTAL);

      // Refresh della TV: il bonus torna su e rimostra la mano che ha il
      // server, senza perdere né inventare carte.
      const beforeReload = await readState();
      await tv.reload();
      const intro = tv.locator('.intro-screen');
      if (await intro.isVisible().catch(() => false)) {
        await intro.click({ force: true });
        await tv.keyboard.press('Enter');
      }
      await expect(table).toBeVisible({ timeout: 45_000 });

      const after = await readState();
      const expected = after.phase === 'DECIDE' ? after.hand.length - 1 : after.hand.length;
      await expect(tv.locator('.bj-side.table .bj-card')).toHaveCount(after.hand.length, { timeout: 20_000 });
      expect(await cardImages('.bj-side.table'), 'carte visibili dopo il refresh').toHaveLength(expected);
      // Il refresh non riavvolge la scaletta: e se la stessa mano è ancora
      // aperta, la TV rimostra esattamente le carte che ha il server.
      expect(after.index).toBeGreaterThanOrEqual(beforeReload.index);
      if (after.index === beforeReload.index) {
        expect(after.hand).toEqual(beforeReload.hand);
        expect(after.bank).toEqual(beforeReload.bank);
      }
    } finally {
      await close();
    }
  });
});
