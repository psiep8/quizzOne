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
 * La regia monta tutti i pannelli ma li mostra solo nel tab attivo
 * (`data-admin-tab` su `.admin-scroll`). Prima di usare un controllo spostato
 * in un tab (decisioni, flusso/bonus, foto) va aperto quello giusto.
 */
export type AdminTab = 'giudizio' | 'serata' | 'caccia' | 'foto';
const ADMIN_TAB_LABELS: Record<AdminTab, string> = {
  giudizio: 'PRENOT. & RISPOSTE',
  serata: 'SERATA',
  caccia: 'CACCIA',
  foto: 'FOTO/POSTER',
};

export async function openAdminTab(page: Page, tab: AdminTab): Promise<void> {
  // Niente `exact`: sul tab delle prenotazioni può comparire il badge «!».
  await page.getByRole('tab', { name: ADMIN_TAB_LABELS[tab] }).click();
  await expect(page.locator('.admin-scroll')).toHaveAttribute('data-admin-tab', tab);
}

/**
 * Codice di abbinamento della lobby. La TV non lo stampa più: lo emette
 * l'API, come fa il Launcher in serata. La regia lo riceve nell'URL di /admin.
 */
export async function pairingCode(gameId: number): Promise<string> {
  const response = await fetch(`${BACKEND}/games/${gameId}/pairing-code`, {
    method: 'POST',
    headers: { 'X-Control-Secret': REGIA_SECRET },
  });
  const body: any = await response.json().catch(() => null);
  expect(response.ok, `pairing-code: ${response.status} ${JSON.stringify(body)}`).toBe(true);
  const code = String(body?.code ?? '');
  expect(code.length, 'codice di abbinamento assente').toBeGreaterThanOrEqual(4);
  return code;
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
 * Regia accoppiata al codice della lobby. Attende che il pannello admin sia
 * montato e che il pairing sia finito: il pulsante principale resta disabilitato
 * finché `pairingNeeded()` è vero, quindi non c'è più un pulsante «PARTI» da
 * aspettare. La regia può restare con `ws.connected()` a false senza bloccare i
 * comandi (chi salta i round usa le rotte REST), quindi il socket non è un gate.
 */
export async function pairAdmin(
  page: Page,
  gameId: number,
  code: string | (() => Promise<string>),
): Promise<void> {
  await page.addInitScript((id) => localStorage.setItem('activeGameId', String(id)), gameId);
  // Se il pairing non si chiude si riprova con un codice fresco: la TV lo
  // rinnova da sola, quindi un `reload` con quello vecchio non servirebbe.
  for (let tentativo = 0; tentativo < 3; tentativo += 1) {
    const fresco = typeof code === 'function' ? await code() : code;
    await page.goto(`/admin?pair=${fresco.replace(/\D/g, '')}`);
    await page.locator('app-admin-component').waitFor({ state: 'attached', timeout: 45_000 });
    try {
      await expect(page.locator('.pairing-panel')).toHaveCount(0, { timeout: 45_000 });
      await expect(page.locator('.primary-action')).toBeEnabled({ timeout: 45_000 });
      return;
    } catch (errore) {
      if (tentativo === 2) throw errore;
      await page.waitForTimeout(1_500);
    }
  }
}

/**
 * Safari su iPhone mostra «Installa su iPhone» in basso. Il banner è fisso e
 * copre i pulsanti in fondo (AVANTI, CONFERMA E ENTRA, TOCCA QUI): senza il
 * suo × il tocco finisce sul banner e l'azione resta in attesa per sempre
 * (l'attesa di default dei click non ha limite). Su iPhone SE succedeva già
 * all'ingresso, perché lo schermo è più basso.
 */
async function dismissIosInstallHint(page: Page): Promise<void> {
  const dismiss = page.locator('.pwa-banner.ios-banner .banner-btn.dismiss');
  // Il banner può comparire un attimo dopo il caricamento: si guarda per due
  // secondi. Il click è sul DOM, non sulle coordinate: il banner si muove
  // (`mobileAlive`) e un tocco a coordinate può finire fuori dal suo ×.
  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (await dismiss.isVisible().catch(() => false)) {
      await dismiss.evaluate((el) => (el as HTMLElement).click()).catch(() => undefined);
      await page.waitForTimeout(100);
      if (!(await dismiss.isVisible().catch(() => false))) return;
    }
    await page.waitForTimeout(250);
  }
}

/**
 * Dopo CONFERMA E ENTRA: la prova del telefono fino alla schermata PRONTO.
 *
 * Il collegamento si misura da solo, la TV chiede «c'è il tuo nome?», il tocco
 * è il pulsante grande e il trascinamento si chiude da solo dopo un secondo.
 */
export async function completeButtonTest(page: Page): Promise<void> {
  await dismissIosInstallHint(page);
  const touch = page.getByRole('button', { name: 'TOCCA QUI' });
  await touch.waitFor({ state: 'visible', timeout: 30_000 });
  await dismissIosInstallHint(page);
  await touch.click({ force: true, timeout: 15_000 });
  const yes = page.getByRole('button', { name: /^SÌ$/ });
  await yes.waitFor({ state: 'visible', timeout: 30_000 });
  await dismissIosInstallHint(page);
  await yes.click({ force: true, timeout: 15_000 });
  // Rete affollata: la prova si ferma sul segnale rosso e aspetta il tocco
  // «CONTINUA COMUNQUE», che è quello che farebbe la squadra in sala. Si
  // aspetta la prima delle due schermate, senza aggiungere attese fisse.
  const pronta = page.locator('.ready-screen');
  const continua = page.getByRole('button', { name: 'CONTINUA COMUNQUE' });
  await Promise.race([
    pronta.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => undefined),
    continua.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => undefined),
  ]);
  if (await continua.isVisible().catch(() => false)) {
    await continua.click({ force: true, timeout: 15_000 }).catch(() => undefined);
  }
  await expect(pronta).toBeVisible({ timeout: 60_000 });
}

/** Un telefono in sala: nome, colore, prova e la schermata di gioco dopo il reload. */
export async function joinPhone(page: Page, gameId: number, name: string): Promise<void> {
  await page.goto(`/play?game=${gameId}`);
  // Il banner iOS copre il fondo della schermata: si chiude prima del primo
  // tocco, altrimenti AVANTI e CONFERMA E ENTRA non ricevono il click.
  await dismissIosInstallHint(page);
  await page.locator('#team-name').fill(name);
  // Il form è montato: il banner iOS è al suo posto e va chiuso adesso, prima
  // dei due pulsanti in fondo.
  await dismissIosInstallHint(page);
  await page.getByRole('button', { name: 'AVANTI' }).click({ force: true, timeout: 15_000 });
  await dismissIosInstallHint(page);
  await page.getByRole('button', { name: 'CONFERMA E ENTRA' }).click({ force: true, timeout: 15_000 });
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
 * Apre la TV su una partita e aspetta la lobby pronta. Il codice di
 * abbinamento non è più stampato in TV: si legge con `pairingCode(gameId)`.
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
      // La TV non stampa più il codice: la lobby aperta è il segnale che la
      // partita è pronta, il codice si legge dall'API con `pairingCode`.
      await page.locator('.lobby-grid').waitFor({ state: 'visible', timeout: 30_000 });
      return;
    } catch (error) {
      if (attempt === attempts) throw error;
      await page.waitForTimeout(2_000);
    }
  }
}
