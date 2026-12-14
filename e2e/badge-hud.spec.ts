import { expect, test, type Browser, type BrowserContext, type Page } from 'playwright/test';
import {
  BACKEND,
  DEMO_TYPES,
  REGIA_SECRET,
  bootstrapTvToken,
  createGame,
  joinPhone,
  openLobby,
  pairAdmin,
} from './tv-bootstrap';

/**
 * BUG-TRASV-02 — il badge di connessione non deve coprire l'HUD.
 *
 * Il badge vive nella fascia alta a `top: 16px`, sopra la scena. Alcuni giochi
 * hanno una testata o un timer in alto a destra: qui si monta ogni gioco e ogni
 * bonus a 1280×720 e si controlla che nessun nodo di testo finisca dentro il
 * rettangolo del badge. Se un HUD si sovrappone, il test dice quale schermata e
 * quali elementi, così la correzione è immediata.
 *
 * I bonus si avviano su un tavolo nuovo perché il server rifiuta un secondo
 * bonus mentre il primo è aperto; la Caccia usa la mano E2E e i telefoni veri.
 */

const VIEW = { width: 1280, height: 720 };

const GAMES = [
  'QUIZ',
  'MUSIC',
  'IMAGE_BLUR',
  'WHEEL_OF_FORTUNE',
  'TIMELINE',
  'TIME_BUZZER',
  'BOMBA',
  'TENNIS_BATTLE',
  'ULTIMA_SPIAGGIA',
  'AZZARDO',
  'ARENA',
  'SPEED_RUSH',
  'BIGLIE',
] as const;

const BONUSES: Array<{ type: string; selector: string }> = [
  // Gli host dei bonus con overlay fisso sono 0×0: la scena visibile è la radice interna.
  { type: 'KARAOKE', selector: '.karaoke-overlay' },
  { type: 'SETTE_E_MEZZO', selector: 'app-sette-e-mezzo-bonus' },
  { type: 'CAVALLO', selector: '.cav-overlay' },
  { type: 'CASINO', selector: '.casino-overlay' },
];

interface Bench {
  gameId: number;
  tv: Page;
  admin: Page;
  phones: Page[];
  contexts: BrowserContext[];
}

async function openBench(browser: Browser, names: string[]): Promise<Bench> {
  const token = await bootstrapTvToken();
  const gameId = await createGame(token);
  const contexts: BrowserContext[] = [];

  const tvContext = await browser.newContext({ viewport: VIEW });
  contexts.push(tvContext);
  const tv = await tvContext.newPage();
  // La TV non stampa più il codice: si apre la lobby e il codice lo emette
  // l'API per la regia, come fa il Launcher in serata.
  await tv.addInitScript(({ id, demos }) => {
    localStorage.setItem('activeGameId', String(id));
    localStorage.setItem(`demoSeen:${id}`, JSON.stringify(demos));
  }, { id: gameId, demos: DEMO_TYPES });
  await tv.goto(`/tv?regia=${REGIA_SECRET}&debug=1`);
  await openLobby(tv);
  await tv.locator('.lobby-grid').waitFor({ state: 'visible', timeout: 60_000 });
  await tv.locator('.game-id-badge').waitFor({ state: 'visible', timeout: 60_000 });

  const pairing = await fetch(`${BACKEND}/games/${gameId}/pairing-code`, {
    method: 'POST',
    headers: { 'X-Control-Secret': REGIA_SECRET },
  });
  const pairingBody = await pairing.text();
  expect(pairing.ok, `pairing-code: ${pairing.status} ${pairingBody}`).toBe(true);
  const code = String((JSON.parse(pairingBody) as any)?.code ?? '');
  expect(code.length, 'codice di abbinamento assente').toBeGreaterThanOrEqual(4);

  const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  contexts.push(adminContext);
  const admin = await adminContext.newPage();
  await pairAdmin(admin, gameId, code);

  const phones: Page[] = [];
  for (const name of names) {
    const phoneContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 3,
    });
    contexts.push(phoneContext);
    phones.push(await phoneContext.newPage());
  }
  await Promise.all(phones.map((phone, index) => joinPhone(phone, gameId, names[index])));

  return { gameId, tv, admin, phones, contexts };
}

async function closeBench(bench: Bench): Promise<void> {
  for (const context of bench.contexts) await context.close().catch(() => undefined);
}

function startTestGame(admin: Page, type: string): Promise<boolean> {
  return admin.evaluate((wanted) => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-admin-component'),
    );
    if (typeof component?.startTestGame !== 'function') return false;
    component.startTestGame(wanted);
    return true;
  }, type);
}

function startBonus(admin: Page, type: string): Promise<boolean> {
  return admin.evaluate((wanted) => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-admin-component'),
    );
    if (typeof component?.startBonus !== 'function') return false;
    component.startBonus(wanted, true);
    return true;
  }, type);
}

function tvState(tv: Page): Promise<{ mode: string | null; phase: string | null; bonus: boolean; bonusType: string | null }> {
  return tv.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    return {
      mode: component?.currentMode?.()?.type ?? null,
      phase: component?.phase?.() ?? null,
      bonus: Boolean(component?.bonusActive?.()),
      bonusType: component?.bonusType?.() ?? null,
    };
  });
}

async function waitGame(tv: Page, type: string): Promise<void> {
  await expect
    .poll(async () => (await tvState(tv)).mode, { timeout: 45_000, intervals: [250] })
    .toBe(type);
}

async function waitBonus(tv: Page, type: string): Promise<void> {
  // Sotto carico il server può impiegare più di un minuto ad aprire il bonus.
  await expect
    .poll(async () => {
      const state = await tvState(tv);
      return state.bonus ? state.bonusType : null;
    }, { timeout: 120_000, intervals: [500] })
    .toBe(type);
}

/** La scena può partire con l'estrazione categoria: si aspetta la fase di gioco. */
async function waitPlayable(tv: Page, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const phase = (await tvState(tv)).phase;
    if (phase && !['SPINNING', 'SELECTED', 'IDLE'].includes(phase)) return;
    await tv.waitForTimeout(300);
  }
}

interface BadgeMeasure {
  badge: { top: number; left: number; right: number; bottom: number };
  hits: Array<{ sel: string; text: string; top: number; left: number; right: number; bottom: number }>;
}

function measureBadge(tv: Page): Promise<BadgeMeasure> {
  return tv.evaluate(() => {
    const badgeEl = document.querySelector('.conn-shell') as HTMLElement | null;
    if (!badgeEl) throw new Error('badge di connessione assente');
    const badge = badgeEl.getBoundingClientRect();
    const visible = (el: Element) => {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden'
        && Number(style.opacity) > 0.05 && rect.width > 0 && rect.height > 0;
    };
    const ignored = (el: Element) =>
      !!el.closest('.tv-dock, .bonus-debug, .pwa-banner, app-connection-badge, app-demo-stage');
    const leaves = [...document.querySelectorAll('body *')]
      .filter((el) => el.childElementCount === 0 && (el.textContent ?? '').trim())
      .filter((el) => visible(el) && !ignored(el))
      .map((el) => {
        const rect = el.getBoundingClientRect();
        const cls = typeof el.className === 'string' && el.className.trim()
          ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}`
          : '';
        return {
          sel: `${el.tagName.toLowerCase()}${cls}`,
          text: (el.textContent ?? '').trim().slice(0, 50),
          top: +rect.top.toFixed(1),
          left: +rect.left.toFixed(1),
          right: +rect.right.toFixed(1),
          bottom: +rect.bottom.toFixed(1),
        };
      });
    return {
      badge: {
        top: +badge.top.toFixed(1),
        left: +badge.left.toFixed(1),
        right: +badge.right.toFixed(1),
        bottom: +badge.bottom.toFixed(1),
      },
      hits: leaves.filter((leaf) =>
        leaf.left < badge.right && leaf.right > badge.left
        && leaf.top < badge.bottom && leaf.bottom > badge.top),
    };
  });
}

async function expectBadgeClear(tv: Page, label: string): Promise<void> {
  const { badge, hits } = await measureBadge(tv);
  expect(badge.top, `${label}: il badge non è più nella fascia alta (top ${badge.top})`).toBe(16);
  expect(hits, `${label}: HUD sotto il badge: ${JSON.stringify(hits)}`).toEqual([]);
}

test('BADGE-TRASV-02 · 13 giochi a 1280×720', async ({ browser }) => {
  test.setTimeout(360_000);
  const bench = await openBench(browser, ['HUD']);
  try {
    await bench.tv.setViewportSize(VIEW);
    for (const type of GAMES) {
      expect(await startTestGame(bench.admin, type), `startTestGame(${type}) non disponibile`).toBe(true);
      await waitGame(bench.tv, type);
      await waitPlayable(bench.tv);
      await bench.tv.waitForTimeout(1_500);
      await expectBadgeClear(bench.tv, type);
    }
  } finally {
    await closeBench(bench);
  }
});

for (const bonus of BONUSES) {
  test(`BADGE-TRASV-02 · bonus ${bonus.type} a 1280×720`, async ({ browser }) => {
    test.setTimeout(180_000);
    // Karaoke, cavallo e casino restano in attesa finché non hanno un tavolo
    // vero: con un solo telefono il componente è montato ma vuoto.
    const bench = await openBench(browser, ['HUD-1', 'HUD-2', 'HUD-3', 'HUD-4']);
    try {
      await bench.tv.setViewportSize(VIEW);
      expect(await startBonus(bench.admin, bonus.type), `startBonus(${bonus.type}) non disponibile`).toBe(true);
      await waitBonus(bench.tv, bonus.type);
      await bench.tv.locator(bonus.selector).waitFor({ state: 'visible', timeout: 20_000 });
      await bench.tv.waitForTimeout(1_500);
      await expectBadgeClear(bench.tv, bonus.type);
    } finally {
      await closeBench(bench);
    }
  });
}

test('BADGE-TRASV-02 · bonus CACCIA a 1280×720', async ({ browser }) => {
  // Quattro telefoni veri: sotto carico la sola apertura del tavolo supera i
  // due minuti. Il budget copre l'avvio, non le asserzioni.
  test.setTimeout(600_000);
  const names = ['CACCIA-1', 'CACCIA-2', 'CACCIA-3', 'CACCIA-4'];
  const bench = await openBench(browser, names);
  try {
    await bench.tv.setViewportSize(VIEW);
    // La Caccia vuole la mano costruita dal server e l'avvio dedicato: con
    // ADMIN_START_BONUS la scena si aprirebbe e chiuderebbe subito.
    const hand = await fetch(`${BACKEND}/e2e/games/${bench.gameId}/bonus/CACCIA/hand`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Control-Secret': REGIA_SECRET },
      body: JSON.stringify({ players: names }),
    });
    const handBody = await hand.text();
    expect(hand.ok, `mano CACCIA: ${hand.status} ${handBody}`).toBe(true);
    await bench.tv.waitForTimeout(1_200);

    for (let i = 0; i < bench.phones.length; i += 1) {
      const phone = bench.phones[i];
      await phone.goto(`/caccia/play?game=${bench.gameId}&player=${encodeURIComponent(names[i])}`);
      const donna = phone.getByRole('button', { name: /DONNA/i });
      await donna.waitFor({ state: 'visible', timeout: 20_000 });
      await donna.click({ force: true });
      // Il socket della pagina nuova deve essere su: si riprova il join.
      const entra = phone.getByRole('button', { name: /ENTRA IN LOBBY/i });
      await entra.waitFor({ state: 'visible', timeout: 90_000 });
      // Attesa legata allo stato, non a un numero fisso di tentativi: sotto
      // carico il socket può metterci un minuto e il vecchio ciclo da 16×3 s
      // scadeva prima dell'ingresso, lasciando il test in timeout.
      const scadenza = Date.now() + 120_000;
      let entrato = false;
      while (Date.now() < scadenza) {
        entrato = await phone
          .evaluate(() => {
            const host = document.querySelector('app-caccia-play');
            const component: any = host ? (window as any).ng?.getComponent(host) : null;
            return component?.entrato?.() === true;
          })
          .catch(() => false);
        if (entrato) break;
        // Dopo l'ingresso la pagina cambia e il pulsante sparisce: un click
        // senza timeout resterebbe in attesa per sempre del vecchio nodo.
        if (await entra.count() === 0) break;
        await entra.click({ force: true, timeout: 5_000 }).catch(() => undefined);
        await phone.waitForTimeout(500);
      }
    }

    const begin = await fetch(`${BACKEND}/e2e/games/${bench.gameId}/caccia/begin`, {
      method: 'POST',
      headers: { 'X-Control-Secret': REGIA_SECRET },
    });
    const beginBody = await begin.text();
    expect(begin.ok, `avvio CACCIA: ${begin.status} ${beginBody}`).toBe(true);
    await waitBonus(bench.tv, 'CACCIA');

    await bench.tv.locator('app-caccia-tv .testata').waitFor({ state: 'visible', timeout: 90_000 });
    await bench.tv.waitForTimeout(1_500);
    await expectBadgeClear(bench.tv, 'CACCIA');
  } finally {
    await closeBench(bench);
  }
});
