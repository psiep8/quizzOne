import { expect, test, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from './ports';

/**
 * D2 — budget frame della TV della Caccia con venti omini.
 *
 * Il documento chiede `framesOver50 === 0` a 1280×720 con la CPU rallentata 4×
 * e venti omini in movimento: è l'unica misura che mancava (quella verde di
 * N-10 riguarda la TV del Quizzone). Uno spec `@frame`, quindi fuori dagli
 * shard: gira da solo, sul build di sviluppo (`window.ng` serve ai test).
 *
 * Misura dopo D2: 602-614 frame in 10 s, massimo 17-33 ms, zero oltre 50 ms.
 *
 * I venti omini non sono venti Chromium: entrano dallo stesso canale STOMP dei
 * telefoni (`CACCIA_JOIN`, poi `CACCIA_POS` a raffica). Un solo browser, la TV
 * vera che disegna il canvas, e la misura non è sporcata dal carico dei test.
 */

const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const WS_URL = `ws://127.0.0.1:${BACKEND_PORT}/ws-quizzone`;
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';
const VIEWPORT = { width: 1280, height: 720 };
const PLAYERS = 20;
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

async function openLobby(page: Page): Promise<void> {
  const intro = page.locator('.intro-screen');
  await intro.waitFor({ state: 'visible', timeout: 8_000 }).catch(() => undefined);
  if (await intro.isVisible().catch(() => false)) {
    await intro.click({ force: true });
    await page.keyboard.press('Enter');
  }
  const lobby = page.getByRole('button', { name: /APRI LOBBY/ });
  await lobby.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
  if (await lobby.isVisible().catch(() => false)) await lobby.click();
}

/** Sessione REMOTE per un omino: la stessa che apre `/caccia/play`. */
async function remoteSession(gameId: number, name: string): Promise<string> {
  const response = await fetch(`${BACKEND}/games/${gameId}/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      deviceId: `e2e-caccia-${gameId}-${name}`.toLowerCase(),
      role: 'REMOTE',
      playerName: name,
      sessionToken: null,
    }),
  });
  const body: any = await response.json().catch(() => null);
  const token = String(body?.sessionToken ?? '');
  if (!response.ok || !token) {
    throw new Error(`sessione ${name} fallita: ${response.status} ${JSON.stringify(body)}`);
  }
  return token;
}

interface Omino {
  name: string;
  send: (payload: unknown) => void;
  close: () => void;
}

/** Un omino: socket STOMP come quello del telefono, senza browser. */
function connectOmino(gameId: number, name: string, token: string): Promise<Omino> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(WS_URL, ['v12.stomp', 'v11.stomp', 'v10.stomp']);
    let buffer = '';
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error(`timeout STOMP per ${name}`));
    }, 20_000);
    const frame = (command: string, headers: string[], body = '') => {
      socket.send(`${command}\n${headers.join('\n')}\n\n${body}\0`);
    };
    const send = (payload: unknown) => {
      const body = JSON.stringify(payload);
      frame('SEND', [
        `destination:/app/game/${gameId}/caccia`,
        'content-type:application/json',
        `content-length:${Buffer.byteLength(body, 'utf8')}`,
      ], body);
    };
    socket.onopen = () => {
      frame('CONNECT', [
        'accept-version:1.2',
        'heart-beat:0,0',
        'host:localhost',
        `X-Session-Token:${token}`,
      ]);
    };
    socket.onerror = () => {
      clearTimeout(timer);
      reject(new Error(`errore WebSocket per ${name}`));
    };
    socket.onmessage = (event) => {
      buffer += String(event.data);
      let end: number;
      while ((end = buffer.indexOf('\0')) >= 0) {
        const message = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        if (message.startsWith('CONNECTED')) {
          clearTimeout(timer);
          send({ action: 'CACCIA_JOIN', playerName: name, character: 'donna' });
          resolve({
            name,
            send,
            close: () => {
              try {
                socket.close();
              } catch {
                // già chiusa
              }
            },
          });
        } else if (message.startsWith('ERROR')) {
          clearTimeout(timer);
          reject(new Error(`STOMP ERROR per ${name}: ${message.slice(0, 300)}`));
        }
      }
    };
    socket.onclose = () => {
      clearTimeout(timer);
      reject(new Error(`socket chiusa prima del CONNECTED per ${name}`));
    };
  });
}

/**
 * Solo la misura che serve: gli intervalli fra due `requestAnimationFrame`.
 * Niente layout shift qui: la TV della caccia disegna il canvas, e il criterio
 * del documento è il budget frame.
 */
function instrumentFrames(page: Page): Promise<void> {
  return page.evaluate(() => {
    const w = window as any;
    w.__frames = [];
    let last = performance.now();
    const frame = (now: number) => {
      w.__frames.push({ ms: now - last, t: now });
      last = now;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

/** Long task > 30 ms: dice se a sfondare è il disegno o la scheda del browser. */
function instrumentLongTasks(page: Page): Promise<void> {
  return page.evaluate(() => {
    const w = window as any;
    w.__longTasks = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        w.__longTasks.push({ ms: Math.round(entry.duration), at: Math.round(entry.startTime) });
      }
    }).observe({ type: 'longtask', buffered: true } as any);
  });
}

/** Azzera il campione: la misura parte da una scena già avviata. */
function resetFrames(page: Page): Promise<void> {
  return page.evaluate(() => {
    const w = window as any;
    w.__frames = [];
    w.__longTasks = [];
    w.__since = performance.now();
  });
}

const readFrames = (page: Page) => page.evaluate(() => {
  const w = window as any;
  const frames = (w.__frames ?? []) as Array<{ ms: number; t: number }>;
  const since = Number(w.__since) || 0;
  const real = frames.filter((entry) => entry.ms > 0 && entry.ms < 5_000);
  return {
    total: real.length,
    maxFrameMs: real.length ? Math.round(Math.max(...real.map((entry) => entry.ms))) : 0,
    framesOver50: real.filter((entry) => entry.ms > 50).length,
    over50: real
      .filter((entry) => entry.ms > 50)
      .map((entry) => ({ ms: Math.round(entry.ms), at: Math.round(entry.t - since) }))
      .slice(0, 10),
  };
});

test.describe.configure({ mode: 'serial' });

/**
 * Attivo dopo C-7: lo sfondo è precomposto una volta e le targhette stanno in
 * cache per squadra, quindi il criterio `framesOver50 === 0` adesso si misura.
 * La misura che aveva lasciato il `fixme` (3/12): 430 frame in 10 s, 7 oltre
 * 50 ms, con sprite e targhette ridisegnati a ogni frame.
 */
test('D2: la TV della Caccia regge venti omini a 720p, CPU 4× @frame', async ({ browser }) => {
  test.setTimeout(420_000);
  const contexts: BrowserContext[] = [];
  const omini: Omino[] = [];

  try {
    // 1. Partita e regia: la TV di base apre la lobby, la regia si accoppia.
    const baseContext = await browser.newContext();
    contexts.push(baseContext);
    const base = await baseContext.newPage();
    await base.addInitScript((demos) => {
      localStorage.setItem('demoSeen:1', JSON.stringify(demos));
    }, DEMO_TYPES);
    await base.goto(`/tv?regia=${REGIA_SECRET}&sim=1&debug=1`, { waitUntil: 'domcontentloaded' });
    await openLobby(base);
    await expect(base.locator('.pairing-code')).toBeVisible({ timeout: 45_000 });
    const gameId = await activeGameId();
    expect(gameId, 'nessuna partita attiva dopo APRI LOBBY').not.toBeNull();
    const code = (await base.locator('.pairing-code').innerText()).replace(/\D/g, '');

    const adminContext = await browser.newContext();
    contexts.push(adminContext);
    const admin = await adminContext.newPage();
    await admin.addInitScript((id) => localStorage.setItem('activeGameId', String(id)), gameId);
    await admin.goto(`/admin?pair=${code}`, { waitUntil: 'domcontentloaded' });
    await expect(admin.locator('app-caccia-admin-panel')).toBeVisible({ timeout: 60_000 });
    await expect(admin.locator('.pairing-panel')).toHaveCount(0, { timeout: 60_000 });

    // 2. Venti omini entrano dal canale dei telefoni.
    for (let index = 0; index < PLAYERS; index += 1) {
      const name = `FR${String(index + 1).padStart(2, '0')}`;
      const token = await remoteSession(gameId!, name);
      omini.push(await connectOmino(gameId!, name, token));
    }
    await expect(admin.locator('.caccia-panel .squadra')).toHaveCount(PLAYERS, { timeout: 60_000 });

    // 3. AVVIA apre la TV vera della caccia.
    const avvia = admin.locator('.caccia-panel').getByRole('button', { name: 'AVVIA' });
    await expect(avvia).toBeEnabled({ timeout: 20_000 });
    const popup = adminContext.waitForEvent('page', { timeout: 30_000 });
    await avvia.click();
    const tv = await popup;
    await tv.setViewportSize(VIEWPORT);
    await tv.waitForLoadState('domcontentloaded').catch(() => undefined);
    await expect(tv.locator('.caccia-tv')).toBeVisible({ timeout: 60_000 });

    // La scena deve avere venti squadre: la classifica della TV è la prova che
    // il server le ha in gioco, e il canvas disegna un omino per ciascuna.
    await expect(tv.locator('.riga')).toHaveCount(PLAYERS, { timeout: 90_000 });
    await tv.waitForFunction(() => {
      const component: any = (window as any).ng?.getComponent(document.querySelector('app-caccia-tv'));
      return component?.fase?.() === 'PLAY';
    }, undefined, { timeout: 90_000 });

    // 4. Misura a CPU 4×, come chiede il documento.
    const session = await tv.context().newCDPSession(tv);
    await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await instrumentFrames(tv);
    await instrumentLongTasks(tv);
    // La prima raffica di posizioni e il primo disegno con la CPU rallentata
    // non sono il regime: si lascia assestare la scena, poi si azzera il
    // campione e si misurano dieci secondi pieni.
    await tv.waitForTimeout(1_500);
    await resetFrames(tv);

    // Dieci secondi di camminata alla cadenza vera del telefono: cinque
    // posizioni al secondo per omino (il gioco manda una posizione ogni 200 ms),
    // quindi cento messaggi al secondo in tutto. Andare più veloce misurerebbe
    // una sala che non esiste e farebbe sembrare lento il disegno.
    const started = Date.now();
    let seq = 0;
    while (Date.now() - started < 10_000) {
      seq += 1;
      for (const [index, omino] of omini.entries()) {
        const angle = (seq / 5) + index * 0.31;
        omino.send({
          action: 'CACCIA_POS',
          playerName: omino.name,
          x: 60 + Math.cos(angle) * 18 + index * 1.6,
          y: 60 + Math.sin(angle) * 12 + index * 0.9,
          direction: Math.cos(angle) >= 0 ? 'destra' : 'sinistra',
          seq,
        });
      }
      await tv.waitForTimeout(200);
    }

    const frames = await readFrames(tv);
    const longTasks = await tv.evaluate(() => (window as any).__longTasks ?? []).catch(() => []);
    await session.send('Emulation.setCPUThrottlingRate', { rate: 1 }).catch(() => undefined);
    console.log(
      `D2 caccia: ${frames.total} frame a CPU 4×, max ${frames.maxFrameMs}ms, `
      + `oltre 50ms: ${frames.framesOver50} ${JSON.stringify(frames.over50)}`
      + ` · long task: ${JSON.stringify(longTasks.slice(0, 8))}`,
    );

    // La misura non vale se la scena era ferma o vuota.
    expect(frames.total, 'nessun frame misurato: la TV non stava disegnando').toBeGreaterThan(60);
    expect(frames.framesOver50, `frame oltre 50 ms: ${JSON.stringify(frames.over50)}`).toBe(0);
  } finally {
    for (const omino of omini) omino.close();
    for (const context of contexts) await context.close().catch(() => undefined);
  }
});
