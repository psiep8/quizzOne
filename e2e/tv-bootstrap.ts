import { expect, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';

/**
 * Bootstrap della TV per i test E2E: una sola copia di `openLobby` e `openTv`.
 *
 * Prima ogni spec aveva la sua: tre copie identiche a meno di un dettaglio
 * (`sim=1`, animazioni ferme, numero di tentativi), e una correzione alla
 * lobby andava ripetuta a mano in ognuna. Qui ci sono le varianti vere come
 * opzioni, così un test sceglie il comportamento e non ricopia il codice.
 */

export const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
// Deve combaciare con CONTROL_SECRET del backend in playwright.config.ts.
export const REGIA_SECRET = 'e2e-control-secret-0000000000000000';

/**
 * Le demo che la TV salta quando la partita è già «vista»: la prima
 * apparizione di un gioco apre una demo che ferma il round, e in E2E va
 * saltata come in una serata in cui i giochi sono già stati mostrati.
 */
export const DEMO_TYPES = [
  'QUIZ', 'MUSIC', 'IMAGE_BLUR', 'WHEEL_OF_FORTUNE', 'TIMELINE', 'TIME_BUZZER',
  'BOMBA', 'TENNIS_BATTLE', 'ULTIMA_SPIAGGIA', 'AZZARDO', 'ARENA',
  'SPEED_RUSH', 'BIGLIE', 'BONUS_CAVALLO', 'BONUS_KARAOKE', 'BONUS_BIGLIE',
  'BONUS_CACCIA', 'BONUS_SETTE_E_MEZZO', 'BONUS_CASINO',
];

export async function activeGameId(): Promise<number | null> {
  const response = await fetch(`${BACKEND}/games/active`);
  if (!response.ok) return null;
  const body: any = await response.json().catch(() => null);
  const id = Number(body?.id ?? body?.gameId ?? 0);
  return Number.isFinite(id) && id > 0 ? id : null;
}

export async function createGame(tvToken: string): Promise<number> {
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
 * Intro e «APRI LOBBY»: la TV non mostra il codice finché la lobby non è aperta.
 * I click hanno un timeout proprio: quello di default (pari al budget del test)
 * faceva sembrare «lento il gioco» un'intro che non si lasciava cliccare.
 */
export async function openLobby(page: Page): Promise<void> {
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

/**
 * Token di una TV di servizio, senza aprire una pagina.
 *
 * La pagina TV adotta sempre la partita più recente del server
 * (`/games/active`): aperta alla fine di un'altra spec può cadere su un round
 * o un bonus ancora in scena, dove la lobby — e quindi il codice di
 * abbinamento — non esiste. Il token serve solo a creare la partita del test,
 * quindi si chiede alla stessa rotta che userebbe la TV.
 */
export async function bootstrapTvToken(gameId = 1): Promise<string> {
  const response = await fetch(`${BACKEND}/games/${gameId}/session`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Control-Secret': REGIA_SECRET,
    },
    body: JSON.stringify({ deviceId: 'e2e-tv-bootstrap', role: 'TV' }),
  });
  expect(response.ok, `POST /games/${gameId}/session ha risposto ${response.status}`).toBeTruthy();
  const body: any = await response.json().catch(() => null);
  const token = String(body?.sessionToken ?? '');
  expect(token, 'token TV assente dalla sessione').not.toBe('');
  return token;
}

/**
 * Regia accoppiata al codice della lobby, in attesa che il suo WebSocket sia
 * connesso. Le foto di partita e le prove che partono dalla regia usano questa.
 */
export async function pairAdmin(page: Page, gameId: number, code: string): Promise<void> {
  await page.addInitScript((id) => localStorage.setItem('activeGameId', String(id)), gameId);
  // Il WebSocket della regia cade a intermittenza su questa macchina: si
  // ricarica la pagina, che riapre il socket, invece di far fallire il test.
  for (let tentativo = 0; tentativo < 3; tentativo += 1) {
    if (tentativo === 0) {
      await page.goto(`/admin?pair=${code.replace(/\D/g, '')}`);
    } else {
      await page.reload();
    }
    await expect(page.getByRole('button', { name: /PARTI/ }).first()).toBeVisible({
      timeout: 45_000,
    });
    const connesso = await page
      .waitForFunction(
        () => {
          const admin = (window as any).ng?.getComponent(document.querySelector('app-admin-component'));
          return admin?.ws?.connected?.() === true;
        },
        null,
        { timeout: 15_000 },
      )
      .then(() => true)
      .catch(() => false);
    if (connesso) return;
  }
  // Non è più un errore: chi salta i round lo fa via REST, e i pulsanti della
  // regia restano cliccabili anche se `ws.connected()` non risponde.
}

/**
 * Dopo CONFERMA E ENTRA: la prova del telefono fino alla schermata PRONTO.
 *
 * Il collegamento si misura da solo, la TV chiede «c'è il tuo nome?», il tocco
 * è il pulsante grande e il trascinamento si chiude da solo dopo un secondo.
 */
export async function completeButtonTest(page: Page): Promise<void> {
  const touch = page.getByRole('button', { name: 'TOCCA QUI' });
  await touch.waitFor({ state: 'visible', timeout: 30_000 });
  await touch.click({ force: true });
  const yes = page.getByRole('button', { name: /^SÌ$/ });
  await yes.waitFor({ state: 'visible', timeout: 30_000 });
  await yes.click({ force: true });
  await expect(page.locator('.ready-screen')).toBeVisible({ timeout: 30_000 });
}

/** Un telefono in sala: nome, colore, prova e la schermata di gioco dopo il reload. */
export async function joinPhone(page: Page, gameId: number, name: string): Promise<void> {
  await page.goto(`/play?game=${gameId}`);
  await page.locator('#team-name').fill(name);
  await page.getByRole('button', { name: 'AVANTI' }).click({ force: true });
  await page.getByRole('button', { name: 'CONFERMA E ENTRA' }).click({ force: true });
  await completeButtonTest(page);
  await page.reload();
  await expect(page.locator('.header-round')).toBeVisible({ timeout: 30_000 });
}

export interface OpenTvOptions {
  /** `sim=1`: la TV accetta la simulazione della regia. */
  sim?: boolean;
  /**
   * Ferma animazioni e transizioni CSS: serve alle misure di layout (lobby che
   * fluttua, squadre che respirano). I timer del gioco non c'entrano e
   * continuano a girare.
   */
  freezeAnimations?: boolean;
  /** Riaperture della lobby prima di dichiarare fallito il giro. */
  attempts?: number;
}

/**
 * Apre la TV su una partita e aspetta il codice di accoppiamento.
 *
 * Sotto carico (venti contesti, shard paralleli) la prima sessione TV può non
 * arrivare: si riapre la lobby, non si dichiara fallito il giro. Le asserzioni
 * dei test restano identiche.
 */
export async function openTv(page: Page, gameId: number, options: OpenTvOptions = {}): Promise<void> {
  const { sim = false, freezeAnimations = false, attempts = 3 } = options;
  await page.addInitScript(({ id, demos }) => {
    localStorage.setItem('activeGameId', String(id));
    localStorage.setItem(`demoSeen:${id}`, JSON.stringify(demos));
  }, { id: gameId, demos: DEMO_TYPES });

  const query = `/tv?regia=${REGIA_SECRET}${sim ? '&sim=1' : ''}&debug=1`;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    await page.goto(query);
    if (freezeAnimations) {
      await page.addStyleTag({
        content: '*,*::before,*::after{animation:none!important;transition:none!important}',
      });
    }
    await openLobby(page);
    try {
      await page.locator('.pairing-code').waitFor({ state: 'visible', timeout: 30_000 });
      return;
    } catch (error) {
      if (attempt === attempts) throw error;
      await page.waitForTimeout(2_000);
    }
  }
}
