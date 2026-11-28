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
  await page.goto(`/tv?regia=${encodeURIComponent(REGIA_SECRET)}&sim=1&debug=1`);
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
      for (const context of contexts) await context.close();
    },
  };
}

test.describe('Sette e Mezzo: tavolo vero, rifrescato a metà mano', () => {
  // Macchina da banco lenta (backend + ng serve + cinque browser): il setup da
  // solo vale un minuto abbondante.
  test.describe.configure({ timeout: 300_000 });

  let bootstrapToken = '';

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await openTv(page, 1);
    const id = await activeGameId();
    expect(id, 'nessuna partita attiva dopo APRI LOBBY').not.toBeNull();
    bootstrapToken = (await page.evaluate(
      (gameId) => localStorage.getItem(`pubgame.session.${gameId}.TV`) ?? '',
      id!,
    )) || '';
    expect(bootstrapToken, 'token TV assente nella lobby').not.toBe('');
    await context.close();
  });

  test('M-01/M-02: totale a parole, banco fermo da tre e mezzo, refresh TV e telefono', async ({ browser }) => {
    // Dichiarato `fixme`, non verde: la corsa muore a metà su questa macchina.
    // - le due guardie della TV (rullo categorie, codice REGIA che si rinnova)
    //   sono già state affrontate nello spec (attesa di `rullo false`, codice
    //   riletto a ogni tentativo);
    // - WSL arriva a load 40+ con backend Spring, `ng serve` e cinque browser:
    //   i comandi `ss`/`kill` vanno in timeout e la corsa non arriva al bonus.
    // Pronto da rilanciare su host scarico: vedi docs/STATUS-2026-11-28.md.
    test.fixme(true, 'ambiente saturo (WSL load 40+): la corsa non arriva al bonus, da rilanciare su host scarico');

    const { gameId, tv, admin, phones, close } = await setup(browser, bootstrapToken, ['Uno', 'Due', 'Tre', 'Quattro']);

    try {
      // Il bonus vive fuori dal round, ma la TV deve essere libera dal rullo
      // delle categorie: la diagnostica di debug dice `rullo true/false`.
      // Si apre un round e si aspetta che il rullo finisca, senza pretendere
      // che la scena sia un `.question-area` (dipende dal gioco in scaletta).
      await tv.locator('.dock-btn.advance').click({ force: true }).catch(() => undefined);
      await expect.poll(
        async () => (await tv.locator('.bonus-debug').innerText().catch(() => '')).includes('rullo false'),
        { timeout: 90_000 },
      ).toBe(true).catch(() => undefined);

      // Round chiuso sul server: al refresh la TV non deve proporre il recupero
      // del round al posto del bonus.
      const closed = await tv.evaluate(async (id) => {
        const token = localStorage.getItem(`pubgame.session.${id}.TV`) ?? '';
        const response = await fetch(`/games/${id}/round/close`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Session-Token': token },
          body: JSON.stringify({ reason: 'e2e-bonus' }),
        });
        return response.status;
      }, gameId);
      expect(closed, 'chiusura del round QUIZ').toBe(200);

      const table = tv.locator('app-sette-e-mezzo-bonus .bj-wrap');
      for (let attempt = 0; attempt < 3 && !(await table.isVisible().catch(() => false)); attempt += 1) {
        await admin.getByRole('button', { name: /BONUS SETTE E MEZZO/ }).click();
        await table.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined);
      }
      await expect(table).toBeVisible({ timeout: 45_000 });
      await expect(tv.locator('.bj-side.table .bj-card')).toHaveCount(2, { timeout: 20_000 });

      // M-02: la TV dice la stessa regola del codice.
      await expect(tv.locator('.bj-title')).toContainText('TRE E MEZZO');
      await expect(tv.locator('.bj-side.bank .bj-label')).toContainText('FERMO DA TRE E MEZZO');

      // Il tavolo chiamato è l'ultimo arrivato: la mano è la sua.
      const current = (await tv.locator('.bj-side.table .bj-label').innerText()).trim();
      expect(current).toBe('Quattro');

      const readState = () => tv.evaluate(async (id) => {
        const token = localStorage.getItem(`pubgame.session.${id}.TV`) ?? '';
        const response = await fetch(`/games/${id}/sync`, {
          headers: { 'X-Session-Token': token },
        });
        const body = await response.json();
        return body.snapshot?.blackjackState ?? null;
      }, gameId);

      await expect.poll(async () => (await readState())?.phase, { timeout: 20_000 }).toBe('DECIDE');
      const before = await readState();
      expect(before.hand).toHaveLength(2);
      expect(before.bank).toHaveLength(2);

      // M-01 sul telefono del tavolo: il totale è a parole, mai «5.5» o ½.
      const own = phones[phones.length - 1];
      const ownTotal = own.locator('.casino-hand-total');
      await expect(ownTotal).toBeVisible({ timeout: 30_000 });
      const ownText = (await ownTotal.innerText()).trim();
      expect(ownText, `totale telefono: ${ownText}`).not.toMatch(FORBIDDEN_TOTAL);
      expect(ownText).toMatch(/^([A-Z ]+ E MEZZO|MEZZO|[A-Z]+|SBALLATO · [A-Z ]+)$/);

      // Gli altri telefoni non vedono la mano e non ricevono un totale.
      for (const other of phones.slice(0, -1)) {
        await expect(other.getByText(/Mano di Quattro/)).toBeVisible({ timeout: 20_000 });
        expect(await other.locator('.casino-card').count()).toBe(0);
      }

      // La TV non stampa mai un totale in cifre con la virgola.
      const tvTotals = (await tv.locator('.bj-total, .bj-bank-total').allInnerTexts()).join(' ');
      expect(tvTotals.trim().length).toBeGreaterThan(0);
      expect(tvTotals).not.toMatch(FORBIDDEN_TOTAL);

      const cards = async (selector: string) =>
        (await tv.locator(`${selector} .bj-card:not(.back)`).allInnerTexts())
          .map((text) => text.replace(/\s+/g, ' ').trim());
      const tableBefore = await cards('.bj-side.table');
      const bankBefore = await cards('.bj-side.bank');
      const progressBefore = (await tv.locator('.bj-progress').innerText()).trim();
      expect(tableBefore).toHaveLength(2);
      expect(bankBefore).toHaveLength(1);

      // Refresh della TV a metà mano: la mano riparte com'era.
      await tv.reload();
      const intro = tv.locator('.intro-screen');
      if (await intro.isVisible().catch(() => false)) {
        await intro.click({ force: true });
        await tv.keyboard.press('Enter');
      }
      await expect(table).toBeVisible({ timeout: 45_000 });
      await expect(tv.locator('.bj-side.table .bj-card')).toHaveCount(2, { timeout: 20_000 });
      expect(await cards('.bj-side.table')).toEqual(tableBefore);
      expect(await cards('.bj-side.bank')).toEqual(bankBefore);
      expect((await tv.locator('.bj-progress').innerText()).trim()).toBe(progressBefore);
      const after = await readState();
      expect(after.hand).toEqual(before.hand);
      expect(after.bank).toEqual(before.bank);
      expect(after.phase).toBe('DECIDE');

      // STAI dal telefono: il banco si apre e l'esito si legge a parole.
      await own.getByRole('button', { name: 'STAI' }).click({ force: true });
      await expect(tv.locator('.bj-outcome')).toBeVisible({ timeout: 20_000 });
      const outcome = (await tv.locator('.bj-outcome').innerText()).trim();
      expect(['BANCO BATTUTO', 'NATURALE', 'SBALLATO', 'VINCE IL BANCO']).toContain(outcome);
      const call = (await tv.locator('.bj-call').innerText()).replace(/\s+/g, ' ');
      expect(call).toMatch(/BANCO (MEZZO|[A-Z ]+ E MEZZO|SBALLATO · [A-Z ]+|[A-Z]+)/);
      expect(call).not.toMatch(FORBIDDEN_TOTAL);
      // Nessun punto: il premio lo consegnano barista e presentatore.
      expect(call).not.toMatch(/[+−-]\d/);
    } finally {
      await close();
    }
  });
});
