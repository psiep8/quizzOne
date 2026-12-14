import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, type Browser, type BrowserContext, type Page } from 'playwright/test';

/**
 * Banco del collaudo autonomo.
 *
 * Una partita vera sul dev server: TV, regia accoppiata col codice, telefoni
 * Playwright. Nessuna fixture: le stesse rotte che aprono la serata.
 */

// Dentro gli shard le porte arrivano dal runner (E2E_*_PORT); a mano sul dev
// server restano 4200/8080. AT_* resta come override per una prova singola.
export const FRONTEND = process.env.AT_FRONTEND
  || `http://127.0.0.1:${process.env.E2E_FRONTEND_PORT || 4200}`;
export const BACKEND = process.env.AT_BACKEND
  || `http://127.0.0.1:${process.env.E2E_BACKEND_PORT || 8080}`;

const E2E_SECRET = 'e2e-control-secret-0000000000000000';

/** Il segreto della regia: quello del banco negli shard, quello del `.env` a mano. */
function controlSecret(): string {
  if (process.env.AT_SECRET) return process.env.AT_SECRET;
  // Negli shard il backend nasce col segreto del banco: il `.env` della serata
  // non vale e darebbe 401 sulle rotte di regia.
  if (process.env.E2E_BACKEND_PORT) return E2E_SECRET;
  try {
    const env = readFileSync(join(process.cwd(), '.env'), 'utf8');
    const row = env.split(/\r?\n/).find((line) => line.trim().startsWith('CONTROL_SECRET='));
    if (row) return row.slice(row.indexOf('=') + 1).trim();
  } catch {
    // senza .env si prova il segreto del banco E2E
  }
  return E2E_SECRET;
}

export const SECRET = controlSecret();

export const OUT_ROOT = 'docs/test-autonomo';
export const IMG_ROOT = `${OUT_ROOT}/img`;
export const DATA_ROOT = `${OUT_ROOT}/dati`;

export function ensureDirs(): void {
  mkdirSync(IMG_ROOT, { recursive: true });
  mkdirSync(DATA_ROOT, { recursive: true });
}

export function shotPath(game: string, phase: string, view: 'tv' | 'tel', res: string): string {
  const dir = `${IMG_ROOT}/${game}`;
  mkdirSync(dir, { recursive: true });
  return `${dir}/${phase}-${view}-${res}.png`;
}

export async function createGame(): Promise<number> {
  const tokenResponse = await fetch(`${BACKEND}/games/1/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Control-Secret': SECRET },
    body: JSON.stringify({ deviceId: `autotest-tv-${Date.now()}`, role: 'TV' }),
  });
  expect(tokenResponse.ok, `sessione TV: ${tokenResponse.status}`).toBeTruthy();
  const tokenBody: any = await tokenResponse.json();
  const token = String(tokenBody?.sessionToken ?? '');
  expect(token, 'token TV assente').not.toBe('');

  const response = await fetch(`${BACKEND}/games`, {
    method: 'POST',
    headers: { 'X-Session-Token': token },
  });
  expect(response.ok, `POST /games: ${response.status}`).toBeTruthy();
  const body: any = await response.json();
  const id = Number(body?.id ?? 0);
  expect(id, 'id partita assente').toBeGreaterThan(0);
  return id;
}

export interface Logs {
  console: { type: string; text: string }[];
  pageErrors: string[];
  failed: { url: string; failure: string }[];
  wsSent: string[];
  wsReceived: string[];
}

export function watch(page: Page, logs: Logs, label: string): void {
  page.on('console', (message) => {
    const text = message.text();
    if (!text) return;
    logs.console.push({ type: message.type(), text: `${label}: ${text}` });
  });
  page.on('pageerror', (error) => logs.pageErrors.push(`${label}: ${error.message}`));
  page.on('requestfailed', (request) => {
    const failure = request.failure()?.errorText ?? 'sconosciuto';
    logs.failed.push({ url: `${label}: ${request.url()}`, failure });
  });
  page.on('websocket', (socket) => {
    socket.on('framesent', (frame) => {
      const data = typeof frame.payload === 'string' ? frame.payload : '';
      if (data) logs.wsSent.push(`${label}: ${data}`);
    });
    socket.on('framereceived', (frame) => {
      const data = typeof frame.payload === 'string' ? frame.payload : '';
      if (data) logs.wsReceived.push(`${label}: ${data}`);
    });
  });
}

export function emptyLogs(): Logs {
  return { console: [], pageErrors: [], failed: [], wsSent: [], wsReceived: [] };
}

/** Intro, lobby e codice di accoppiamento. */
export async function openTv(page: Page, gameId: number): Promise<void> {
  await page.addInitScript((id) => localStorage.setItem('activeGameId', String(id)), gameId);
  await page.goto(`/tv?regia=${SECRET}&debug=1`);
  const intro = page.locator('.intro-screen');
  await intro.waitFor({ state: 'visible', timeout: 12_000 }).catch(() => undefined);
  if (await intro.isVisible().catch(() => false)) {
    await intro.click({ force: true }).catch(() => undefined);
    await page.keyboard.press('Enter').catch(() => undefined);
  }
  const lobby = page.getByRole('button', { name: /APRI LOBBY/ });
  await lobby.waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined);
  if (await lobby.isVisible().catch(() => false)) {
    await lobby.click({ force: true }).catch(() => undefined);
  }
  // La TV pubblica non mostra più il codice: attende la lobby pronta.
  await page.locator('.lobby-grid').waitFor({ state: 'visible', timeout: 30_000 });
  await page.locator('.game-id-badge').waitFor({ state: 'visible', timeout: 30_000 });
}

/**
 * Codice di abbinamento della regia: lo emette il server alla TV aperta col
 * segreto (la lobby non lo stampa più, per non regalare il pannello a chiunque
 * inquadri lo schermo).
 */
export async function issuePairingCode(gameId: number): Promise<string> {
  const response = await fetch(`${BACKEND}/games/${gameId}/pairing-code`, {
    method: 'POST',
    headers: { 'X-Control-Secret': SECRET },
  });
  expect(response.ok, `pairing-code: ${response.status}`).toBeTruthy();
  const body: any = await response.json();
  const code = String(body?.code ?? '');
  expect(code.length, 'codice di abbinamento assente').toBeGreaterThanOrEqual(4);
  return code;
}

/** Regia accoppiata: la pagina /admin col codice della lobby. */
export async function pairAdmin(page: Page, gameId: number, code: string): Promise<boolean> {
  await page.addInitScript((id) => localStorage.setItem('activeGameId', String(id)), gameId);
  await page.goto(`/admin?pair=${code}`);
  await page.locator('app-admin-component').waitFor({ state: 'attached', timeout: 45_000 });
  // Il socket può cadere: si ricarica una volta, come in serata.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const paired = await page
      .waitForFunction(
        () => {
          const admin = (window as any).ng?.getComponent(document.querySelector('app-admin-component'));
          return admin?.pairingNeeded?.() === false && admin?.ws?.connected?.() === true;
        },
        null,
        { timeout: 20_000 },
      )
      .then(() => true)
      .catch(() => false);
    if (paired) return true;
    await page.reload();
    await page.locator('app-admin-component').waitFor({ state: 'attached', timeout: 30_000 });
  }
  return false;
}

export interface PhoneSpec {
  name: string;
  /** iPhone 14 di serie; 360×640, 320×568, 412×915 per gli altri giri. */
  viewport?: { width: number; height: number };
  isMobile?: boolean;
}

export async function openPhone(
  browser: Browser,
  contexts: BrowserContext[],
  spec: PhoneSpec,
): Promise<Page> {
  const context = await browser.newContext({
    viewport: spec.viewport ?? { width: 390, height: 844 },
    deviceScaleFactor: spec.isMobile === false ? 1 : 3,
    isMobile: spec.isMobile !== false,
    hasTouch: spec.isMobile !== false,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  contexts.push(context);
  return context.newPage();
}

/** Il percorso vero del telefono: nome, conferma, prova pulsanti, PRONTO. */
export async function joinPhone(page: Page, gameId: number, name: string): Promise<void> {
  await page.goto(`/play?game=${gameId}`);
  await page.locator('#team-name').fill(name);
  await page.getByRole('button', { name: 'AVANTI' }).click({ force: true });
  await page.getByRole('button', { name: 'CONFERMA E ENTRA' }).click({ force: true });
  const touch = page.getByRole('button', { name: 'TOCCA QUI' });
  await touch.waitFor({ state: 'visible', timeout: 30_000 });
  await touch.click({ force: true });
  const yes = page.getByRole('button', { name: /^SÌ$/ });
  await yes.waitFor({ state: 'visible', timeout: 30_000 });
  await yes.click({ force: true });
  await page.locator('.ready-screen').waitFor({ state: 'visible', timeout: 30_000 });
  // Sotto carico la prima ricarica può cadere prima che la sessione sia
  // scritta: si riprova, senza rifare l'ingresso (il nome è già in sala).
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.reload();
    const ready = await page
      .locator('.header-round')
      .waitFor({ state: 'visible', timeout: 20_000 })
      .then(() => true)
      .catch(() => false);
    if (ready) return;
    await page.waitForTimeout(1200);
  }
  throw new Error(`telefono ${name} non rientra dopo il reload: ${(await page.locator('body').innerText().catch(() => '')).slice(0, 200)}`);
}

export interface Table {
  gameId: number;
  tv: Page;
  admin: Page;
  phones: Page[];
  contexts: BrowserContext[];
  logs: Logs;
  adminConnected: boolean;
}

export async function openTable(
  browser: Browser,
  names: string[],
  options: { viewport?: { width: number; height: number } } = {},
): Promise<Table> {
  ensureDirs();
  const logs = emptyLogs();
  const contexts: BrowserContext[] = [];
  const gameId = await createGame();

  const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  contexts.push(tvContext);
  const tv = await tvContext.newPage();
  watch(tv, logs, 'tv');
  await openTv(tv, gameId);
  const code = await issuePairingCode(gameId);

  const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  contexts.push(adminContext);
  const admin = await adminContext.newPage();
  watch(admin, logs, 'regia');
  const adminConnected = await pairAdmin(admin, gameId, code);

  const phones: Page[] = [];
  for (const name of names) {
    const phone = await openPhone(browser, contexts, { name, viewport: options.viewport });
    watch(phone, logs, name);
    phones.push(phone);
  }
  // In parallelo: la lobby vera regge quattro ingressi insieme.
  await Promise.all(phones.map((phone, index) => joinPhone(phone, gameId, names[index])));

  return { gameId, tv, admin, phones, contexts, logs, adminConnected };
}

export async function closeTable(table: Table): Promise<void> {
  for (const context of table.contexts) await context.close().catch(() => undefined);
}

/** Stato della TV letto dai segnali del componente vero. */
export interface TvState {
  phase: string | null;
  mode: string | null;
  bonus: boolean;
  bonusType: string | null;
  paused: boolean;
  rolling: boolean;
  timer: number[] | null;
  question: string | null;
  teams: { name: string; points: number }[];
  text: string;
  leaderboard: boolean;
}

export function readTv(page: Page): Promise<TvState> {
  return page.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    const mode = component?.currentMode?.() ?? null;
    let timer: number[] | null = null;
    try {
      const raw = mode?.timer?.() ?? mode?.getTimerValue?.();
      timer = Array.isArray(raw) ? raw : typeof raw === 'number' ? [raw] : null;
    } catch {
      timer = null;
    }
    const teamsSource = component?.leaderboardService?.getLeaderboard?.() ?? [];
    const teams = (Array.isArray(teamsSource) ? teamsSource : []).map((team: any) => ({
      name: String(team?.playerName ?? team?.name ?? ''),
      points: Number(team?.totalPoints ?? team?.points ?? 0),
    }));
    return {
      phase: component?.phase?.() ?? null,
      mode: mode?.type ?? null,
      bonus: Boolean(component?.bonusActive?.()),
      bonusType: component?.bonusType?.() ?? null,
      paused: Boolean(component?.isPaused?.()),
      rolling: Boolean(component?.slotRolling?.()),
      timer,
      question: null,
      teams,
      text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 1200),
      leaderboard:
        Boolean(component?.showLeaderboardQuick?.()) || Boolean(component?.showLeaderboardDetailed?.()),
    };
  });
}

/** Dati di scena della modalità in onda (`getDisplayData`), per i controlli di gioco. */
export function readDisplay(page: Page): Promise<any> {
  return page.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    const mode = component?.currentMode?.();
    try {
      return mode?.getDisplayData?.() ?? null;
    } catch {
      return null;
    }
  });
}

/** Classifica letta dal servizio della TV. */
export function readScores(page: Page): Promise<{ playerName: string; totalPoints: number; correctAnswers: number; wrongAnswers: number }[]> {
  return page.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    return component?.leaderboardService?.getLeaderboard?.() ?? [];
  });
}

/** Stato del telefono letto dal componente remoto. */
export interface PhoneState {
  name: string;
  questionType: string | null;
  gameState: string | null;
  roundActive: boolean;
  roundClosed: boolean;
  paused: boolean;
  hasAnswered: boolean;
  selectedAnswer: number | null;
  blockedReason: string;
  manche: number;
  timeLeft: number;
  text: string;
}

export function readPhone(page: Page): Promise<PhoneState> {
  return page.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-remote-component'),
    );
    return {
      name: String(component?.nickname?.() ?? component?.playerName?.() ?? ''),
      questionType: component?.questionType?.() ?? null,
      gameState: String(component?.gameState?.() ?? ''),
      roundActive: Boolean(component?.roundActive?.()),
      roundClosed: Boolean(component?.roundClosed?.()),
      paused: Boolean(component?.paused?.()),
      hasAnswered: Boolean(component?.hasAnswered?.()),
      selectedAnswer: component?.selectedAnswer?.() ?? null,
      blockedReason: String(component?.inputBlockReason?.() ?? ''),
      manche: Number(component?.quizManche?.() ?? 0),
      timeLeft: Number(component?.roundDeadlineAt?.() ?? 0),
      text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 900),
    };
  });
}

/** Clic sul primo elemento visibile e abilitato fra i selettori. */
export async function tap(page: Page, selectors: string[], limit = 6): Promise<boolean> {
  for (const selector of selectors) {
    const locator = page.locator(selector);
    const count = await locator.count().catch(() => 0);
    for (let index = 0; index < Math.min(count, limit); index += 1) {
      const item = locator.nth(index);
      if (!(await item.isVisible().catch(() => false))) continue;
      if (await item.isDisabled().catch(() => false)) continue;
      await item.click({ force: true }).catch(() => undefined);
      return true;
    }
  }
  return false;
}

/** Avanza la TV come la regia quando il round è finito. */
export async function advanceTv(tv: Page): Promise<boolean> {
  const button = tv.locator('.dock-btn.advance').first();
  if (!(await button.isVisible().catch(() => false))) return false;
  if (await button.isDisabled().catch(() => false)) return false;
  await button.evaluate((element) => (element as HTMLButtonElement).click()).catch(() => undefined);
  return true;
}

export async function hideDebug(tv: Page): Promise<void> {
  await tv
    .addStyleTag({
      content: '.tv-dock, .bonus-debug, .result-popup, .pwa-banner { display: none !important; }',
    })
    .catch(() => undefined);
  for (const selector of ['.pwa-banner .banner-btn.dismiss', '.pwa-banner .banner-btn.update']) {
    const button = tv.locator(selector).first();
    if (await button.isVisible().catch(() => false)) await button.click({ force: true }).catch(() => undefined);
  }
}

export async function snap(
  page: Page,
  game: string,
  phase: string,
  view: 'tv' | 'tel',
  res: string,
): Promise<string> {
  const path = shotPath(game, phase, view, res);
  await page.screenshot({ path, animations: 'disabled', timeout: 20_000 }).catch(() => undefined);
  return path;
}

/** Attende che la TV mostri il tipo (o il bonus) richiesto. */
export async function waitForTv(
  tv: Page,
  expected: string,
  timeoutMs = 60_000,
): Promise<TvState> {
  const deadline = Date.now() + timeoutMs;
  let last: TvState | null = null;
  while (Date.now() < deadline) {
    last = await readTv(tv).catch(() => null as any);
    if (last && last.mode === expected) return last;
    await tv.waitForTimeout(250);
  }
  throw new Error(`la TV non è passata a ${expected}: ${JSON.stringify(last)}`);
}

/** Avvia un gioco dalla scheda TEST LOCALE della regia. */
export async function startTestGame(admin: Page, type: string): Promise<boolean> {
  return admin
    .evaluate((wanted) => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-admin-component'),
      );
      if (typeof component?.startTestGame !== 'function') return false;
      component.startTestGame(wanted);
      return true;
    }, type)
    .catch(() => false);
}

export async function startBonus(admin: Page, type: string): Promise<boolean> {
  return admin
    .evaluate((wanted) => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-admin-component'),
      );
      if (typeof component?.startBonus !== 'function') return false;
      component.startBonus(wanted, true);
      return true;
    }, type)
    .catch(() => false);
}

/**
 * CACCIA ha bisogno della mano costruita dal server (lobby + avvio): il solo
 * ADMIN_START_BONUS apre la scena e la richiude subito. Usa il banco E2E vero.
 */
export async function cacciaHand(gameId: number, players: string[]): Promise<number> {
  const response = await fetch(`${BACKEND}/e2e/games/${gameId}/bonus/CACCIA/hand`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Control-Secret': SECRET },
    body: JSON.stringify({ players }),
  });
  await response.text().catch(() => '');
  return response.status;
}

export async function cacciaBegin(gameId: number): Promise<number> {
  const response = await fetch(`${BACKEND}/e2e/games/${gameId}/caccia/begin`, {
    method: 'POST',
    headers: { 'X-Control-Secret': SECRET },
  });
  await response.text().catch(() => '');
  return response.status;
}

/** Porta la TV in una risoluzione diversa, senza ricreare la pagina. */
export async function resizeTv(tv: Page, width: number, height: number): Promise<void> {
  await tv.setViewportSize({ width, height });
  await tv.waitForTimeout(600);
}

/** Misure di layout di una pagina: niente scroll orizzontale, niente tagli. */
export interface LayoutReport {
  viewport: { width: number; height: number };
  scrollWidth: number;
  scrollHeight: number;
  horizontalScroll: boolean;
  verticalScroll: boolean;
  offenders: { tag: string; cls: string; text: string; why: string }[];
  smallText: { text: string; size: number }[];
  overflowText: { text: string; size: number }[];
}

export function layoutReport(page: Page, minFont: number): Promise<LayoutReport> {
  return page.evaluate((min) => {
    const doc = document.documentElement;
    const offenders: LayoutReport['offenders'] = [];
    const smallText: LayoutReport['smallText'] = [];
    const overflowText: LayoutReport['overflowText'] = [];
    const all = Array.from(document.querySelectorAll<HTMLElement>('body *'));
    for (const element of all) {
      const style = getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) continue;
      const label = (element.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60);
      if (rect.left < -2 || rect.right > window.innerWidth + 2) {
        // I decorativi ruotati escono apposta: si segnalano solo se portano testo.
        if (label.length > 0) {
          offenders.push({
            tag: element.tagName,
            cls: String(element.className || '').slice(0, 80),
            text: label,
            why: `fuori viewport x=${Math.round(rect.left)}..${Math.round(rect.right)}`,
          });
        }
      }
      const hasText = Array.from(element.childNodes).some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent || '').trim().length > 1,
      );
      if (hasText) {
        const size = parseFloat(style.fontSize) || 0;
        if (size > 0 && size < min) {
          smallText.push({ text: label, size: Math.round(size * 10) / 10 });
        }
        if (element.scrollWidth > element.clientWidth + 3 && style.overflow !== 'visible') {
          overflowText.push({ text: label, size: Math.round(size * 10) / 10 });
        }
      }
    }
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      scrollWidth: doc.scrollWidth,
      scrollHeight: doc.scrollHeight,
      horizontalScroll: doc.scrollWidth > window.innerWidth + 2,
      verticalScroll: doc.scrollHeight > window.innerHeight + 2,
      offenders: offenders.slice(0, 25),
      smallText: smallText.slice(0, 40),
      overflowText: overflowText.slice(0, 25),
    };
  }, minFont);
}

/** Scanner dello stile computato: token, radius, blur, glow, font, gradienti. */
export interface StyleReport {
  gradients: { text: string; image: string }[];
  backdrop: { text: string; value: string }[];
  blurryShadow: { text: string; value: string }[];
  radius: { text: string; value: string; cls: string }[];
  fonts: string[];
  paletteOff: { text: string; value: string }[];
}

const ALLOWED_FONTS = ['Anton', 'Bricolage Grotesque', 'Space Mono', 'system-ui', 'sans-serif', 'monospace'];
const ALLOWED_HEX = [
  '#f4efe4', '#fffaf0', '#e8dfcc', '#d8ccb2', '#1a1a1a', '#2b2b2b', '#0b0b0b',
  '#d7ff3e', '#ff5a3c', '#f2b53a', '#2d5bff', '#37d0a0',
];

export function styleReport(page: Page): Promise<StyleReport> {
  return page.evaluate(
    ({ allowedFonts, allowedHex }) => {
      const gradients: StyleReport['gradients'] = [];
      const backdrop: StyleReport['backdrop'][] = [];
      const blurryShadow: StyleReport['blurryShadow'][] = [];
      const radius: StyleReport['radius'][] = [];
      const paletteOff: StyleReport['paletteOff'][] = [];
      const fonts = new Set<string>();
      const all = Array.from(document.querySelectorAll<HTMLElement>('body *')).slice(0, 3000);
      for (const element of all) {
        const style = getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const rect = element.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) continue;
        const label = (element.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
        const family = style.fontFamily.split(',')[0].replace(/["']/g, '').trim();
        if (family) fonts.add(family);
        const image = style.backgroundImage || '';
        if (image.includes('gradient')) {
          gradients.push({ text: label, image: image.slice(0, 140) });
        }
        if (style.backdropFilter && style.backdropFilter !== 'none') {
          backdrop.push({ text: label, value: style.backdropFilter });
        }
        const shadow = `${style.boxShadow} ${style.textShadow}`;
        if (/rgba?\([^)]*,\s*0?\.\d+\)/.test(shadow) && /([4-9]\d|\d{3,})px/.test(shadow)) {
          blurryShadow.push({ text: label, value: shadow.slice(0, 120) });
        }
        const br = parseFloat(style.borderTopLeftRadius) || 0;
        if (br > 0) {
          const w = rect.width;
          const h = rect.height;
          const circular = Math.abs(w - h) <= 2 && br >= w / 2 - 1;
          if (!circular && br < Math.min(w, h) / 2 + 2) {
            radius.push({ text: label, value: style.borderTopLeftRadius, cls: String(element.className || '').slice(0, 60) });
          }
        }
        for (const color of [style.color, style.backgroundColor, style.borderTopColor]) {
          const hex = toHex(color);
          if (hex && !allowedHex.includes(hex) && !/rgba?\([^)]*,\s*0\)/.test(color)) {
            paletteOff.push({ text: label, value: `${color} → ${hex}` });
          }
        }
      }
      function toHex(value: string): string | null {
        const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (!match) return null;
        const [r, g, b] = [Number(match[1]), Number(match[2]), Number(match[3])];
        const near = (a: number, c: number) => Math.abs(a - c) <= 6;
        const known: Record<string, [number, number, number]> = {
          '#f4efe4': [244, 239, 228], '#fffaf0': [255, 250, 240], '#e8dfcc': [232, 223, 204],
          '#d8ccb2': [216, 204, 178], '#1a1a1a': [26, 26, 26], '#2b2b2b': [43, 43, 43],
          '#0b0b0b': [11, 11, 11], '#d7ff3e': [215, 255, 62], '#ff5a3c': [255, 90, 60],
          '#f2b53a': [242, 181, 58], '#2d5bff': [45, 91, 255], '#37d0a0': [55, 208, 160],
        };
        for (const [hex, [kr, kg, kb]] of Object.entries(known)) {
          if (near(r, kr) && near(g, kg) && near(b, kb)) return hex;
        }
        return `rgb(${r},${g},${b})`;
      }
      return {
        gradients: gradients.slice(0, 20),
        backdrop: backdrop.slice(0, 10),
        blurryShadow: blurryShadow.slice(0, 10),
        radius: radius.slice(0, 20),
        fonts: [...fonts],
        paletteOff: paletteOff.slice(0, 30),
      };
    },
    { allowedFonts: ALLOWED_FONTS, allowedHex: ALLOWED_HEX },
  );
}

/** Frame e long task sulla TV: 4 secondi di misura. */
export interface PerfReport {
  frames: number;
  framesOver50: number;
  framesOver100: number;
  worstFrame: number;
  longTasks: number;
  longTaskMs: number;
}

export async function perf(page: Page, ms = 4000): Promise<PerfReport> {
  return page.evaluate(async (duration) => {
    const longTasks: number[] = [];
    let observer: PerformanceObserver | null = null;
    try {
      observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) longTasks.push(entry.duration);
      });
      observer.observe({ type: 'longtask', buffered: false });
    } catch {
      observer = null;
    }
    const frames: number[] = [];
    let last = performance.now();
    const start = last;
    await new Promise<void>((resolve) => {
      const loop = (now: number) => {
        frames.push(now - last);
        last = now;
        if (now - start < duration) requestAnimationFrame(loop);
        else resolve();
      };
      requestAnimationFrame(loop);
    });
    observer?.disconnect();
    const deltas = frames.slice(1);
    return {
      frames: deltas.length,
      framesOver50: deltas.filter((delta) => delta > 50).length,
      framesOver100: deltas.filter((delta) => delta > 100).length,
      worstFrame: Math.round(Math.max(0, ...deltas)),
      longTasks: longTasks.length,
      longTaskMs: Math.round(longTasks.reduce((total, value) => total + value, 0)),
    };
  }, ms);
}

/** Cattura i payload WS che contengono parole della soluzione. */
export function leaks(logs: Logs, needles: string[]): string[] {
  const hits: string[] = [];
  for (const frame of logs.wsReceived) {
    if (!/tv|telefono/i.test(frame)) continue;
    for (const needle of needles) {
      if (!needle || needle.length < 3) continue;
      if (frame.toLowerCase().includes(needle.toLowerCase())) hits.push(frame.slice(0, 300));
    }
  }
  return hits;
}

/** Scrive un JSON di esito, leggibile dai generatori di report. */
export function saveJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  const { writeFileSync } = require('node:fs') as typeof import('node:fs');
  writeFileSync(path, JSON.stringify(value, null, 2));
}
