import { mkdirSync, readFileSync } from 'node:fs';
import { devices, expect, test, type Browser, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from '../ports';
import { bootstrapTvToken, createGame, openAdminTab, openTv, pairAdmin, pairingCode } from '../tv-bootstrap';

/**
 * Prove sul campo della Caccia (FF-11, FF-12, FF-14).
 *
 * - FF-11: layout del telefono in verticale a 390×844, 360×640, 320×568,
 *   412×915 e ruotato 844×390; nessun overlay GIRA IL TELEFONO, nessuno
 *   schermo pieno forzato, niente tagli.
 * - FF-12: quattro telefoni con 150 ms di latenza (75 ms per direzione) e 2%
 *   di perdita sui pacchetti CACCIA_POS; 30 s di joystick a fondo corsa lungo
 *   il corridoio libero della piazza. Distanza percorsa ≥ 90% di 6 m/s × 30 s,
 *   al massimo un ritorno indietro.
 * - FF-14: TV della Caccia a 1280×720 con 4 e 20 squadre, screenshot in
 *   docs/screens/caccia/ da guardare.
 *
 * Sta in `e2e/autotest/` (fuori dal giro pieno, come le prove del collaudo
 * autonomo). Si lancia con il banco E2E:
 *
 *   E2E_STATIC=1 E2E_SKIP_BUILD=1 E2E_BACKEND_JAR=apps/backend/target/quizzone-be-4.0.2.jar \
 *   E2E_FRONTEND_PORT=4598 E2E_BACKEND_PORT=8198 E2E_DB_NAME=quizzone-e2e-8198 \
 *     node node_modules/playwright/cli.js test e2e/autotest/caccia-campo.spec.ts
 */

const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const WS_URL = `ws://127.0.0.1:${BACKEND_PORT}/ws-quizzone`;
const OUT = 'test-results/caccia-campo';
const SHOTS = 'docs/screens/caccia';

interface CacciaTable {
  gameId: number;
  admin: Page;
  tv: Page;
  phones: Page[];
  close: () => Promise<void>;
}

async function entraInLobby(phone: Page, team: string): Promise<void> {
  const donna = phone.getByRole('button', { name: 'DONNA' });
  await expect(donna, `${team}: DONNA non è comparsa dopo AVVIA`).toBeVisible({ timeout: 25_000 });
  await donna.click({ force: true });
  const entra = phone.getByRole('button', { name: 'ENTRA IN LOBBY' });
  for (let tentativo = 0; tentativo < 12; tentativo += 1) {
    const dentro = await phone
      .evaluate(() => {
        const host = document.querySelector('app-caccia-play');
        return (window as any).ng?.getComponent(host)?.entrato?.() === true;
      })
      .catch(() => false);
    if (dentro) return;
    await entra.click({ force: true, timeout: 2_000 }).catch(() => undefined);
    await phone.waitForTimeout(400);
  }
  throw new Error(`${team}: il telefono non è entrato in lobby`);
}

/**
 * Partita Caccia vera dalla regia: lobby, regia accoppiata, telefoni su
 * `/caccia/play`, AVVIA che apre la TV e porta tutti in PLAY.
 */
async function apriCaccia(
  browser: Browser,
  teams: string[],
  prepara?: (phone: Page, index: number) => Promise<void>,
): Promise<CacciaTable> {
  const token = await bootstrapTvToken();
  const gameId = await createGame(token);
  const contexts: BrowserContext[] = [];

  const lobbyContext = await browser.newContext();
  contexts.push(lobbyContext);
  const lobby = await lobbyContext.newPage();
  await openTv(lobby, gameId, { sim: true });
  await expect(lobby.locator('.lobby-grid')).toBeVisible({ timeout: 45_000 });

  const code = await pairingCode(gameId);
  const adminContext = await browser.newContext();
  contexts.push(adminContext);
  const admin = await adminContext.newPage();
  await pairAdmin(admin, gameId, code);
  await openAdminTab(admin, 'caccia');
  await expect(admin.locator('app-caccia-admin-panel')).toBeVisible({ timeout: 60_000 });
  await lobbyContext.close().catch(() => undefined);

  const phones: Page[] = [];
  for (const team of teams) {
    const context = await browser.newContext({
      ...devices['iPhone 14'],
      viewport: { width: 390, height: 844 },
    });
    contexts.push(context);
    const phone = await context.newPage();
    if (prepara) await prepara(phone, phones.length);
    await phone.goto(`/caccia/play?game=${gameId}&player=${encodeURIComponent(team)}`, {
      waitUntil: 'domcontentloaded',
    });
    phones.push(phone);
  }

  await expect(admin.locator('.caccia-panel .squadra')).toHaveCount(teams.length, { timeout: 60_000 });
  const avvia = admin.locator('.caccia-panel').getByRole('button', { name: 'AVVIA' });
  await expect(avvia).toBeEnabled({ timeout: 20_000 });
  const popup = adminContext.waitForEvent('page', { timeout: 30_000 });
  await avvia.click();
  const tv = await popup;
  await tv.setViewportSize({ width: 1280, height: 720 });
  await expect(tv.locator('.caccia-tv')).toBeVisible({ timeout: 60_000 });

  await Promise.all(phones.map((phone, index) => entraInLobby(phone, teams[index])));
  await tv.waitForFunction(() => {
    const host = document.querySelector('app-caccia-tv');
    return (window as any).ng?.getComponent(host)?.fase?.() === 'PLAY';
  }, null, { timeout: 90_000 });
  await Promise.all(phones.map(async (phone) => {
    await phone.waitForFunction(() => {
      const host = document.querySelector('app-caccia-play');
      const component: any = host ? (window as any).ng?.getComponent(host) : null;
      return component?.fase?.() === 'PLAY' && component?.mappaPronta?.() === true
        && component?.entrato?.() === true;
    }, null, { timeout: 90_000 });
    await expect(phone.locator('.pad')).toHaveClass(/attivo/, { timeout: 30_000 });
  }));

  return {
    gameId,
    admin,
    tv,
    phones,
    close: async () => {
      for (const context of contexts) await context.close().catch(() => undefined);
    },
  };
}

test.describe('Caccia — prove sul campo', () => {
  test('FF-11: layout verticale e ruotato, niente tagli né schermo pieno', async ({ browser }) => {
    test.setTimeout(240_000);
    mkdirSync(OUT, { recursive: true });
    const table = await apriCaccia(browser, ['LAYOUT-1']);
    try {
      const phone = table.phones[0];
      const viewports = [
        { width: 390, height: 844 },
        { width: 360, height: 640 },
        { width: 320, height: 568 },
        { width: 412, height: 915 },
        { width: 844, height: 390 },
      ];
      for (const vp of viewports) {
        await phone.setViewportSize(vp);
        await phone.waitForTimeout(350);
        const report = await phone.evaluate(() => {
          const box = (selector: string) => {
            const element = document.querySelector(selector);
            if (!element) return null;
            const r = element.getBoundingClientRect();
            return {
              left: r.left, right: r.right, top: r.top, bottom: r.bottom,
              width: r.width, height: r.height,
            };
          };
          const component: any = (window as any).ng?.getComponent(
            document.querySelector('app-caccia-play'),
          );
          const hud = document.querySelector('.hud');
          const dati = [...document.querySelectorAll('.dato')].map((element) => {
            const r = element.getBoundingClientRect();
            const tronca = [...element.querySelectorAll('em, b')].some((child) =>
              child.scrollWidth > child.clientWidth + 1);
            return {
              text: (element.textContent || '').replace(/\s+/g, ' ').trim(),
              left: Math.round(r.left), right: Math.round(r.right),
              overflow: element.scrollWidth - element.clientWidth,
              tronca,
            };
          });
          const schermo = document.querySelector('.schermo')?.getBoundingClientRect();
          const overlay: Record<string, { left: number; top: number; right: number; bottom: number }> = {};
          if (schermo) {
            for (const selettore of ['.nome-mappa', '.scala-mappa', '.luogo-mappa']) {
              const element = document.querySelector(selettore);
              if (!element) continue;
              const r = element.getBoundingClientRect();
              const style = getComputedStyle(element);
              if (style.display === 'none' || style.visibility === 'hidden' || r.width === 0 || r.height === 0) continue;
              overlay[selettore] = {
                left: Math.round(r.left - schermo.left), right: Math.round(r.right - schermo.left),
                top: Math.round(r.top - schermo.top), bottom: Math.round(r.bottom - schermo.top),
              };
            }
          }
          return {
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
            scrollWidth: document.documentElement.scrollWidth,
            telefono: box('.telefono'),
            schermo: box('.schermo'),
            canvas: box('.schermo canvas'),
            pad: box('.pad'),
            base: box('.base'),
            hud: box('.hud'),
            hudOverflow: hud ? hud.scrollWidth - hud.clientWidth : null,
            dati,
            overlay,
            aiuti: document.querySelectorAll('.bussola, .caldo').length,
            gira: document.querySelectorAll('.gira').length,
            fullscreen: document.fullscreenElement !== null,
            fase: component?.fase?.(),
            mappaPronta: component?.mappaPronta?.(),
            errore: component?.errore?.(),
          };
        });

        const where = `${vp.width}×${vp.height}`;
        expect(report.fase, `fase a ${where}`).toBe('PLAY');
        expect(report.gira, `overlay GIRA IL TELEFONO a ${where}`).toBe(0);
        expect(report.aiuti, `bussola o riquadro AIUTO ancora presenti a ${where}`).toBe(0);
        expect(report.fullscreen, `schermo pieno forzato a ${where}`).toBe(false);
        expect(report.scrollWidth, `scroll orizzontale a ${where}`).toBeLessThanOrEqual(vp.width + 1);
        expect(report.telefono, `contenitore telefono a ${where}`).not.toBeNull();
        expect(report.telefono!.left, `bordo sinistro a ${where}`).toBeGreaterThanOrEqual(-1);
        expect(report.telefono!.right, `bordo destro a ${where}`).toBeLessThanOrEqual(vp.width + 1);
        expect(report.telefono!.top, `bordo alto a ${where}`).toBeGreaterThanOrEqual(-1);
        expect(report.telefono!.bottom, `bordo basso a ${where}`).toBeLessThanOrEqual(vp.height + 1);
        expect(report.schermo!.width, `mappa larga a ${where}`).toBeGreaterThan(200);
        expect(report.schermo!.height, `mappa alta a ${where}`).toBeGreaterThan(100);
        expect(report.base, `joystick a ${where}`).not.toBeNull();
        expect(report.base!.left, `joystick sinistra a ${where}`).toBeGreaterThanOrEqual(0);
        expect(report.base!.right, `joystick destra a ${where}`).toBeLessThanOrEqual(vp.width + 1);
        expect(report.base!.top, `joystick alto a ${where}`).toBeGreaterThanOrEqual(0);
        expect(report.base!.bottom, `joystick basso a ${where}`).toBeLessThanOrEqual(vp.height + 1);
        expect(report.base!.bottom, `joystick dentro lo schermo a ${where}`)
          .toBeLessThanOrEqual(report.schermo!.bottom + 1);
        expect(report.base!.left, `joystick dentro a sinistra a ${where}`)
          .toBeGreaterThanOrEqual(report.schermo!.left + 4 - 1);
        expect(report.base!.right, `joystick dentro a destra a ${where}`)
          .toBeLessThanOrEqual(report.schermo!.right - 4 + 1);
        expect(report.base!.top, `joystick tagliato in alto a ${where}`)
          .toBeGreaterThanOrEqual(report.schermo!.top + 4 - 1);
        for (const [index, dato] of report.dati.entries()) {
          expect(dato.left, `dato "${dato.text}" fuori a sinistra a ${where}`).toBeGreaterThanOrEqual(-1);
          expect(dato.right, `dato "${dato.text}" fuori a destra a ${where}`).toBeLessThanOrEqual(vp.width + 1);
          expect(dato.tronca, `dato "${dato.text}" troncato a ${where}`).toBe(false);
          if (index > 0) {
            expect(dato.left, `dato "${dato.text}" sovrapposto al precedente a ${where}`)
              .toBeGreaterThanOrEqual(report.dati[index - 1].right - 1);
          }
        }
        expect(report.hudOverflow ?? 0, `HUD che sborda a ${where}`).toBeLessThanOrEqual(2);
        for (const [selettore, r] of Object.entries(report.overlay)) {
          expect(r.left, `${selettore} tagliato a sinistra a ${where}`).toBeGreaterThanOrEqual(4 - 1);
          expect(r.right, `${selettore} tagliato a destra a ${where}`).toBeLessThanOrEqual(report.schermo!.width - 4 + 1);
          expect(r.top, `${selettore} tagliato in alto a ${where}`).toBeGreaterThanOrEqual(4 - 1);
          expect(r.bottom, `${selettore} tagliato in basso a ${where}`).toBeLessThanOrEqual(report.schermo!.height - 4 + 1);
        }
        const nome = report.overlay['.nome-mappa'];
        if (nome && report.hud) {
          expect(nome.top, `targhetta del nome sopra l'HUD a ${where}`)
            .toBeGreaterThanOrEqual(Math.round(report.hud.bottom - report.schermo!.top) - 1);
        }

        await phone.screenshot({ path: `${OUT}/ff11-${vp.width}x${vp.height}.png` });
        console.log(
          `FF-11 ${where}: telefono ${Math.round(report.telefono!.left)}..${Math.round(report.telefono!.right)}`
          + ` × ${Math.round(report.telefono!.top)}..${Math.round(report.telefono!.bottom)}`
          + `, schermo ${Math.round(report.schermo!.width)}×${Math.round(report.schermo!.height)}`
          + `, joystick ${Math.round(report.base!.left)}..${Math.round(report.base!.right)}`
          + `, hud ${report.hudOverflow}`
          + `, sovrapposizioni ${Object.keys(report.overlay).join(',')}`,
        );
      }
    } finally {
      await table.close();
    }
  });

  test('FF-12: quattro telefoni, 150 ms di latenza e 2% di perdita, 30 s di joystick', async ({ browser }) => {
    test.setTimeout(300_000);
    const teams = ['RETE-1', 'RETE-2', 'RETE-3', 'RETE-4'];
    const table = await apriCaccia(browser, teams, async (phone, index) => {
      await phone.addInitScript(networkEmulation, {
        delayMs: 75,
        loss: 0.02,
        seed: 101 + index * 37,
      });
    });
    try {
      // Corridoio libero della piazza: almeno 22,5 m in entrambe le direzioni
      // dalla partenza di ognuno dei quattro telefoni (320° / 140°).
      const axis = { x: Math.cos((-40 * Math.PI) / 180), y: Math.sin((-40 * Math.PI) / 180) };
      const origin: Array<{ x: number; y: number }> = [];
      const sign: number[] = [];
      const boxes: Array<{ cx: number; cy: number }> = [];
      for (const [index, phone] of table.phones.entries()) {
        const body = await phone.evaluate(() => {
          const host = document.querySelector('app-caccia-play');
          const component: any = (window as any).ng?.getComponent(host);
          return { x: Number(component?.body?.x), y: Number(component?.body?.y) };
        });
        origin.push(body);
        sign.push(index % 2 === 0 ? 1 : -1);
        const box = await phone.locator('.pad').boundingBox();
        expect(box, `${teams[index]}: pad non visibile`).not.toBeNull();
        boxes.push({ cx: box!.x + box!.width / 2, cy: box!.y + box!.height / 2 });
        await phone.evaluate(installRecorder);
        await phone.mouse.move(boxes[index].cx, boxes[index].cy);
        await phone.mouse.down();
        const dir = { x: axis.x * sign[index], y: axis.y * sign[index] };
        await phone.mouse.move(
          boxes[index].cx + dir.x * 60,
          boxes[index].cy + dir.y * 60,
          { steps: 3 },
        );
        await phone.evaluate(({ dx, dy }) => {
          const rec: any = (window as any).__rec;
          rec.path = 0;
          rec.snaps = 0;
          rec.backMax = 0;
          rec.maxStep = 0;
          rec.last = null;
          rec.dir = { x: dx, y: dy };
          rec.ignoreUntil = 0;
          rec.start = performance.now();
        }, { dx: dir.x, dy: dir.y });
      }

      const started = Date.now();
      while (Date.now() - started < 30_000) {
        await table.phones[0].waitForTimeout(150);
        for (const [index, phone] of table.phones.entries()) {
          const body = await phone.evaluate(() => {
            const host = document.querySelector('app-caccia-play');
            const component: any = (window as any).ng?.getComponent(host);
            return { x: Number(component?.body?.x), y: Number(component?.body?.y) };
          });
          const along = (body.x - origin[index].x) * axis.x + (body.y - origin[index].y) * axis.y;
          if (along * sign[index] >= 18) {
            sign[index] = -sign[index];
            const dir = { x: axis.x * sign[index], y: axis.y * sign[index] };
            await phone.mouse.move(
              boxes[index].cx + dir.x * 60,
              boxes[index].cy + dir.y * 60,
              { steps: 2 },
            );
            await phone.evaluate(({ dx, dy }) => {
              const rec: any = (window as any).__rec;
              rec.last = null;
              rec.dir = { x: dx, y: dy };
              rec.ignoreUntil = performance.now() + 300;
            }, { dx: dir.x, dy: dir.y });
          }
        }
      }

      for (const phone of table.phones) await phone.mouse.up().catch(() => undefined);
      const esiti = [];
      for (const [index, phone] of table.phones.entries()) {
        const rec = await phone.evaluate(() => {
          const w = window as any;
          const r = w.__rec;
          const host = document.querySelector('app-caccia-play');
          const body = w.ng?.getComponent(host)?.body;
          if (r.last && body) {
            const dx = body.x - r.last.x;
            const dy = body.y - r.last.y;
            r.path += Math.hypot(dx, dy);
            r.last = { x: body.x, y: body.y };
          }
          r.active = false;
          r.end = performance.now();
          return {
            path: r.path, snaps: r.snaps, backMax: r.backMax, maxStep: r.maxStep,
            elapsed: (r.end - r.start) / 1000,
          };
        });
        const net = await phone.evaluate(() => (window as any).__net);
        const expected = 6 * rec.elapsed;
        const ratio = rec.path / expected;
        const dettagli = (net.corrections as Array<any>).map((correzione) => {
          const accettata = (net.wire as Array<any>).find((w) => w.seq === correzione.lastSeq);
          const rifiutata = (net.wire as Array<any>).find((w) =>
            correzione.lastSeq !== null && w.seq > correzione.lastSeq);
          if (!accettata || !rifiutata) return { reason: correzione.reason, lastSeq: correzione.lastSeq };
          const gapMs = Math.round(rifiutata.t - accettata.t);
          const distanza = correzione.x !== null && correzione.y !== null
            && rifiutata.x !== null && rifiutata.y !== null
            ? Math.hypot(rifiutata.x - correzione.x, rifiutata.y - correzione.y)
            : null;
          return {
            reason: correzione.reason, fromSeq: accettata.seq, toSeq: rifiutata.seq, gapMs,
            distanza: distanza === null ? null : Number(distanza.toFixed(2)),
            ammesso: distanza === null ? null : Number((6 * (gapMs / 1000) + 0.15).toFixed(2)),
          };
        });
        esiti.push({ team: teams[index], ...rec, expected, ratio, net });
        console.log(
          `FF-12 ${teams[index]}: ${rec.path.toFixed(1)} m in ${rec.elapsed.toFixed(1)} s`
          + ` (${(ratio * 100).toFixed(1)}% di ${expected.toFixed(1)} m), snap ${rec.snaps}`
          + `, backMax ${rec.backMax.toFixed(2)} m, maxStep ${rec.maxStep.toFixed(2)} m`
          + ` · CACCIA_POS ${net.posSeen} inviati, ${net.posDropped} persi, ${net.delayed} frame ritardati`
          + ` · correzioni ${JSON.stringify(net.reasons)} ${JSON.stringify(dettagli)}`,
        );
      }
      for (const esito of esiti) {
        expect(esito.ratio, `${esito.team}: distanza sotto il 90% dell'attesa`)
          .toBeGreaterThanOrEqual(0.9);
        expect(esito.snaps, `${esito.team}: troppi ritorni indietro`).toBeLessThanOrEqual(1);
        expect(esito.net.posSeen, `${esito.team}: pochi pacchetti posizione`).toBeGreaterThanOrEqual(200);
        expect(esito.net.posDropped, `${esito.team}: la perdita del 2% non ha colpito`).toBeGreaterThanOrEqual(1);
        expect(esito.net.delayed, `${esito.team}: nessun frame ritardato`).toBeGreaterThan(0);
      }
    } finally {
      await table.close();
    }
  });

  test('FF-14: screenshot TV con 4 e 20 squadre', async ({ browser }) => {
    test.setTimeout(360_000);
    mkdirSync(SHOTS, { recursive: true });
    await catturaTvCaccia(browser, 4, `${SHOTS}/c5-tv-4-squadre.png`);
    await catturaTvCaccia(browser, 20, `${SHOTS}/c5-tv-20-squadre.png`);
  });
});

/* ------------------------------------------------------------- FF-12 rete */

/**
 * Rete del telefono: ogni frame esce dopo 75 ms e ogni messaggio entra dopo
 * 75 ms (150 ms di andata e ritorno). Il 2% dei CACCIA_POS si perde, con un
 * generatore deterministico per telefono.
 *
 * La coda FIFO con un solo timer mantiene la spaziatura dei frame: con un
 * setTimeout per frame i timer del browser possono accavallarsi e far
 * arrivare due posizioni a 50 ms l'una dall'altra, cosa che una rete a
 * latenza fissa non fa. Se il timer parte in ritardo, il frame successivo
 * aspetta lo stesso intervallo dal frame precedente invece di accodarsi.
 */
function networkEmulation({ delayMs, loss, seed }: { delayMs: number; loss: number; seed: number }): void {
  interface OutItem {
    socket: WebSocket; data: any; seq: number | null; x: number | null; y: number | null; arrival: number;
  }
  interface InItem {
    context: any; handler: (this: any, event: MessageEvent) => any; event: MessageEvent; due: number;
  }
  const stats: {
    sent: number; posSeen: number; posDropped: number; delayed: number;
    reasons: Record<string, number>;
    wire: Array<{ t: number; seq: number | null; x: number | null; y: number | null }>;
    corrections: Array<{ t: number; reason: string; lastSeq: number | null; x: number | null; y: number | null }>;
  } = { sent: 0, posSeen: 0, posDropped: 0, delayed: 0, reasons: {}, wire: [], corrections: [] };
  (window as any).__net = stats;
  let state = (seed >>> 0) || 1;
  const random = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const outQueue: OutItem[] = [];
  const inQueue: InItem[] = [];
  const nativeSend = WebSocket.prototype.send;
  WebSocket.prototype.send = function patchedSend(data: any): void {
    const text = typeof data === 'string' ? data : '';
    let seq: number | null = null;
    let x: number | null = null;
    let y: number | null = null;
    if (text.includes('"CACCIA_POS"')) {
      stats.posSeen += 1;
      if (random() < loss) {
        stats.posDropped += 1;
        return;
      }
      const body = text.indexOf('{');
      const end = text.lastIndexOf('}');
      if (body >= 0 && end > body) {
        try {
          const parsed = JSON.parse(text.slice(body, end + 1));
          seq = Number.isFinite(Number(parsed.seq)) ? Number(parsed.seq) : null;
          x = Number.isFinite(Number(parsed.x)) ? Number(parsed.x) : null;
          y = Number.isFinite(Number(parsed.y)) ? Number(parsed.y) : null;
        } catch {
          // frame non JSON
        }
      }
    }
    stats.sent += 1;
    outQueue.push({ socket: this, data, seq, x, y, arrival: performance.now() });
  };
  const descriptor = Object.getOwnPropertyDescriptor(WebSocket.prototype, 'onmessage');
  if (descriptor?.set && descriptor.get) {
    Object.defineProperty(WebSocket.prototype, 'onmessage', {
      configurable: true,
      get(this: any) {
        return this.__onmessage ?? null;
      },
      set(this: any, handler: any) {
        this.__onmessage = handler;
        if (typeof handler !== 'function') {
          descriptor.set!.call(this, handler);
          return;
        }
        descriptor.set!.call(this, function delayed(this: any, event: MessageEvent) {
          const raw = typeof event.data === 'string' ? event.data : '';
          if (raw.includes('"corrected":true')) {
            let reason = '?';
            let lastSeq: number | null = null;
            let x: number | null = null;
            let y: number | null = null;
            const body = raw.indexOf('{');
            const end = raw.lastIndexOf('}');
            if (body >= 0 && end > body) {
              try {
                const parsed = JSON.parse(raw.slice(body, end + 1));
                reason = String(parsed.reason ?? '?');
                lastSeq = Number.isFinite(Number(parsed.lastSeq)) ? Number(parsed.lastSeq) : null;
                x = Number.isFinite(Number(parsed.x)) ? Number(parsed.x) : null;
                y = Number.isFinite(Number(parsed.y)) ? Number(parsed.y) : null;
              } catch {
                // frame non JSON
              }
            }
            stats.reasons[reason] = (stats.reasons[reason] ?? 0) + 1;
            stats.corrections.push({ t: performance.now(), reason, lastSeq, x, y });
          }
          inQueue.push({ context: this, handler, event, due: performance.now() + delayMs });
        });
      },
    });
  }
  let lastWireAt: number | null = null;
  let lastArrival: number | null = null;
  const pump = (): void => {
    const now = performance.now();
    while (outQueue.length > 0) {
      const item = outQueue[0];
      const readyAt = lastWireAt === null || lastArrival === null
        ? item.arrival + delayMs
        : Math.max(item.arrival + delayMs, lastWireAt + Math.max(0, item.arrival - lastArrival));
      if (readyAt > now) break;
      outQueue.shift();
      try {
        nativeSend.call(item.socket, item.data);
        stats.delayed += 1;
        if (item.seq !== null) {
          stats.wire.push({ t: now, seq: item.seq, x: item.x, y: item.y });
        }
      } catch {
        // socket chiusa nel frattempo
      }
      lastWireAt = now;
      lastArrival = item.arrival;
    }
    while (inQueue.length > 0 && inQueue[0].due <= now) {
      const item = inQueue.shift()!;
      try {
        item.handler.call(item.context, item.event);
      } catch (error) {
        console.error('networkEmulation handler', error);
      }
    }
  };
  setInterval(pump, 2);
}

/** Registra percorso, salti indietro e passo massimo del corpo del telefono. */
function installRecorder(): void {
  const host = document.querySelector('app-caccia-play');
  const component: any = host ? (window as any).ng?.getComponent(host) : null;
  const rec: any = {
    active: true,
    start: performance.now(),
    last: null,
    path: 0,
    snaps: 0,
    backMax: 0,
    maxStep: 0,
    ignoreUntil: 0,
    dir: { x: 1, y: 0 },
  };
  (window as any).__rec = rec;
  const tick = (): void => {
    if (!rec.active) return;
    const body = component?.body;
    if (body) {
      if (rec.last) {
        const dx = body.x - rec.last.x;
        const dy = body.y - rec.last.y;
        const step = Math.hypot(dx, dy);
        rec.path += step;
        rec.maxStep = Math.max(rec.maxStep, step);
        const along = dx * rec.dir.x + dy * rec.dir.y;
        if (along < -0.2 && performance.now() > rec.ignoreUntil) {
          rec.snaps += 1;
          rec.backMax = Math.min(rec.backMax, along);
        }
      }
      rec.last = { x: body.x, y: body.y };
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ------------------------------------------------------- FF-14 TV e omini */

interface WalkMap {
  width: number;
  height: number;
  start: { x: number; y: number };
  walk: Uint8Array;
}

function loadWalkMap(): WalkMap {
  const root = 'apps/frontend/public/assets/treasure-hunt/palata';
  const manifest = JSON.parse(readFileSync(`${root}/manifest.json`, 'utf8'));
  const scene = JSON.parse(readFileSync(`${root}/scene.json`, 'utf8'));
  const bytes = readFileSync(`${root}/walk.bin`);
  const { width, height } = manifest.walk_grid as { width: number; height: number };
  const rowBytes = (width + 7) >> 3;
  const walk = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      walk[y * width + x] = (bytes[y * rowBytes + (x >> 3)] >> (7 - (x & 7))) & 1;
    }
  }
  return { width, height, start: scene.start, walk };
}

/** Percorsi pedonali di `count` omini, uno per settore attorno alla partenza. */
function percorsi(walkMap: WalkMap, count: number): Array<Array<{ x: number; y: number }>> {
  const { width, height, walk, start } = walkMap;
  const total = width * height;
  const startX = Math.floor(start.x);
  const startY = Math.floor(start.y);
  const startIdx = startY * width + startX;
  const dist = new Int32Array(total).fill(-1);
  const parent = new Int32Array(total).fill(-1);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  dist[startIdx] = 0;
  queue[tail++] = startIdx;
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx / width) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const next = ny * width + nx;
      if (!walk[next] || dist[next] !== -1) continue;
      dist[next] = dist[idx] + 1;
      parent[next] = idx;
      queue[tail++] = next;
    }
  }
  const candidates: Array<{ idx: number; angle: number }> = [];
  for (let idx = 0; idx < total; idx += 1) {
    if (dist[idx] < 120 || dist[idx] > 220) continue;
    const x = (idx % width) + 0.5;
    const y = ((idx / width) | 0) + 0.5;
    candidates.push({ idx, angle: Math.atan2(y - (startY + 0.5), x - (startX + 0.5)) });
  }
  candidates.sort((a, b) => a.angle - b.angle);
  const routes: Array<Array<{ x: number; y: number }>> = [];
  for (let k = 0; k < count; k += 1) {
    const pick = candidates[Math.floor(((k + 0.5) * candidates.length) / count)];
    const cells: number[] = [];
    for (let idx = pick.idx; idx !== -1; idx = parent[idx]) cells.push(idx);
    cells.reverse();
    routes.push(cells.map((idx) => ({
      x: (idx % width) + 0.5,
      y: Math.floor(idx / width) + 0.5,
    })));
  }
  return routes;
}

function puntoLungo(route: Array<{ x: number; y: number }>, metri: number): { x: number; y: number } {
  const max = route.length - 1;
  const d = Math.min(Math.max(0, metri), max);
  const i = Math.min(Math.floor(d), Math.max(0, max - 1));
  const f = d - i;
  const a = route[i];
  const b = route[Math.min(i + 1, max)];
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}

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

  /** Apre la Caccia con `squadre` omini, li fa camminare 25 s e fotografa la TV. */
async function catturaTvCaccia(browser: Browser, squadre: number, outFile: string): Promise<void> {
  const token = await bootstrapTvToken();
  const gameId = await createGame(token);
  const contexts: BrowserContext[] = [];
  const omini: Omino[] = [];
  try {
    const lobbyContext = await browser.newContext();
    contexts.push(lobbyContext);
    const lobby = await lobbyContext.newPage();
    await openTv(lobby, gameId, { sim: true });
    await expect(lobby.locator('.lobby-grid')).toBeVisible({ timeout: 45_000 });
    const code = await pairingCode(gameId);
    const adminContext = await browser.newContext();
    contexts.push(adminContext);
    const admin = await adminContext.newPage();
    await pairAdmin(admin, gameId, code);
    await openAdminTab(admin, 'caccia');
    await expect(admin.locator('app-caccia-admin-panel')).toBeVisible({ timeout: 60_000 });
    await lobbyContext.close().catch(() => undefined);

    const nomi = Array.from({ length: squadre }, (_, i) => `T${String(i + 1).padStart(2, '0')}`);
    for (const nome of nomi) {
      const remoteToken = await remoteSession(gameId, nome);
      omini.push(await connectOmino(gameId, nome, remoteToken));
    }
    await expect(admin.locator('.caccia-panel .squadra')).toHaveCount(squadre, { timeout: 60_000 });

    // B10: la regia parte con i punti spenti. Qui si accendono come in C-4,
    // così la classifica degli screenshot mostra i punti veri.
    const punti = admin.locator('.caccia-panel label.campo')
      .filter({ hasText: /PUNTI\s*(ON|OFF)/ })
      .first()
      .getByRole('button');
    await expect(punti).toBeVisible({ timeout: 15_000 });
    if ((await punti.innerText()).trim() !== 'ON') await punti.click();
    await expect(punti).toHaveText('ON');

    const avvia = admin.locator('.caccia-panel').getByRole('button', { name: 'AVVIA' });
    await expect(avvia).toBeEnabled({ timeout: 20_000 });
    const popup = adminContext.waitForEvent('page', { timeout: 30_000 });
    await avvia.click();
    const tv = await popup;
    await tv.setViewportSize({ width: 1280, height: 720 });
    await expect(tv.locator('.caccia-tv')).toBeVisible({ timeout: 60_000 });
    await tv.waitForFunction(() => {
      const host = document.querySelector('app-caccia-tv');
      const component: any = host ? (window as any).ng?.getComponent(host) : null;
      return component?.fase?.() === 'PLAY' && component?.mappaPronta?.() === true;
    }, null, { timeout: 90_000 });
    await expect(tv.locator('.riga')).toHaveCount(squadre, { timeout: 60_000 });
    await tv.waitForTimeout(800);

    const routes = percorsi(loadWalkMap(), squadre);
    const seq = new Array(squadre).fill(0);
    // 25 s a 4,8 m/s: gli omini si distribuiscono lungo le strade del paese
    // (circa 120 m di percorso), lontani dalla X del tesoro sulla partenza.
    const steps = 250;
    const passo = 0.48;
    for (let step = 1; step <= steps; step += 1) {
      for (const [index, omino] of omini.entries()) {
        const point = puntoLungo(routes[index], step * passo);
        const prev = puntoLungo(routes[index], (step - 1) * passo);
        const direction = Math.abs(point.x - prev.x) >= Math.abs(point.y - prev.y)
          ? (point.x >= prev.x ? 'destra' : 'sinistra')
          : (point.y >= prev.y ? 'giu' : 'su');
        seq[index] += 1;
        omino.send({
          action: 'CACCIA_POS', playerName: omino.name,
          x: Math.round(point.x * 100) / 100, y: Math.round(point.y * 100) / 100,
          direction, seq: seq[index],
        });
      }
      await tv.waitForTimeout(100);
    }
    await tv.waitForTimeout(900);
    const giocatori = await tv.evaluate(() => {
      const host = document.querySelector('app-caccia-tv');
      const component: any = host ? (window as any).ng?.getComponent(host) : null;
      return {
        fase: component?.fase?.(),
        giocatori: component?.giocatori?.()?.length ?? 0,
        righe: document.querySelectorAll('.riga').length,
      };
    });
    expect(giocatori.fase).toBe('PLAY');
    expect(giocatori.giocatori).toBe(squadre);
    expect(giocatori.righe).toBe(squadre);
    await tv.screenshot({ path: outFile, animations: 'disabled' });
    console.log(`FF-14 ${squadre} squadre → ${outFile}`);
  } finally {
    for (const omino of omini) omino.close();
    for (const context of contexts) await context.close().catch(() => undefined);
  }
}
