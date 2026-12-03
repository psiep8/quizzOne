import { devices, expect, test, type Browser, type BrowserContext, type Page } from 'playwright/test';
import { openFakePlayers } from './fake-players';
import { BACKEND_PORT } from './ports';

/**
 * B5 / N-23 — Timeline negli atti 2, 4 e 5.
 *
 * La scaletta vera apre Timeline ai round 14, 30 e 33 (1-based): quattro carte
 * all'atto 2, sei al 4, otto al 5. Per ogni dimensione di sala (4, 8, 10, 14 e
 * 20 squadre) si apre una partita nuova, entrano telefoni veri e si saltano i
 * round intermedi con la dock della TV. La prova guarda la scena vera: le carte
 * sul tabellone della TV e su ogni telefono vero, non solo il payload del
 * server. A 14 e 20 squadre i telefoni veri sono tre, come in M-03: il resto
 * entra dallo stesso canale STOMP che userebbe il telefono, senza un Chromium
 * per testa. La prova a venti telefoni veri è una sola, in
 * `venti-telefoni.spec.ts` (@smoke).
 *
 * Il round della scaletta viene passato alla generazione del round: senza,
 * il backend dedurrebbe l'atto dall'indice dei round salvati, che qui resta a
 * zero perché il test salta direttamente al gioco.
 */

const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
const REGIA_SECRET = 'e2e-control-secret-0000000000000000';
const VIEWPORT = { width: 1280, height: 720 };
const SIZES = [4, 8, 10, 14, 20];
const ACTS = [
  { act: 2, round: 14, index: 13, cards: 4 },
  { act: 4, round: 30, index: 29, cards: 6 },
  { act: 5, round: 33, index: 32, cards: 8 },
] as const;

const DEMO_TYPES = [
  'QUIZ', 'MUSIC', 'IMAGE_BLUR', 'WHEEL_OF_FORTUNE', 'TIMELINE', 'TIME_BUZZER',
  'BOMBA', 'TENNIS_BATTLE', 'ULTIMA_SPIAGGIA', 'AZZARDO', 'ARENA',
  'SPEED_RUSH', 'BIGLIE', 'BONUS_CAVALLO', 'BONUS_KARAOKE', 'BONUS_BIGLIE',
];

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

async function openTv(page: Page, gameId: number): Promise<void> {
  await page.addInitScript(({ id, demos }) => {
    localStorage.setItem('activeGameId', String(id));
    localStorage.setItem(`demoSeen:${id}`, JSON.stringify(demos));
  }, { id: gameId, demos: DEMO_TYPES });
  await page.goto(`/tv?regia=${REGIA_SECRET}&debug=1`);
  await openLobby(page);
  await page.locator('.pairing-code').waitFor({ state: 'visible', timeout: 45_000 });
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

async function bootstrapToken(browser: Browser): Promise<string> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await openTv(page, 1);
  const id = await activeGameId();
  expect(id, 'nessuna partita attiva dopo APRI LOBBY').not.toBeNull();
  const token = (await page.evaluate(
    (gameId) => localStorage.getItem(`pubgame.session.${gameId}.TV`) ?? '',
    id!,
  )) || '';
  expect(token, 'token TV assente nella lobby').not.toBe('');
  await context.close().catch(() => undefined);
  return token;
}

/**
 * Chiude il round aperto con la stessa strada della scadenza (quella che usa
 * anche T-3) e aspetta che la TV sia davvero senza scena.
 *
 * `restoreRound` su un round ancora vivo viene sovrascritto dai suoi timer: la
 * Timeline appena ripristinata sparisce e la TV passa al gioco dopo della
 * scaletta (QUIZ), dove `openTimeline` preme AVANTI per due minuti senza
 * tornare più indietro. Chiudere prima, e aspettare la scena vuota, toglie di
 * mezzo quegli avvisi; `currentMode().stop()` non va bene, perché ferma il
 * mode senza far avanzare il round manager e il restore resta senza round.
 */
async function closeOpenRound(tv: Page): Promise<void> {
  // Solo una Timeline ancora aperta può sovrascrivere il restore: la lobby e
  // le altre scene hanno un mode che non si chiude con la scadenza, e toccarlo
  // lascerebbe la TV senza round da ripristinare (atto 2 falliva li').
  const open = await sceneType(tv);
  if (open !== 'TIMELINE') return;
  await tv.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    try {
      component?.currentMode?.()?.onTimeout?.();
    } catch {
      // mode senza scadenza: si prosegue, il restore sotto è comunque uno solo
    }
  });
  await expect.poll(() => sceneType(tv), {
    timeout: 10_000,
    message: 'la TV non ha chiuso il round aperto',
  }).toBeNull();
}

/** Porta la TV sul round indicato della scaletta, dopo aver chiuso quello aperto. */
async function seekRound(tv: Page, round: number): Promise<void> {
  await closeOpenRound(tv);
  await tv.evaluate((index) => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    component?.roundManager?.restoreRound?.(index);
  }, round);
}

function sceneType(tv: Page): Promise<string | null> {
  return tv.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    return (component?.currentMode?.()?.type as string) ?? null;
  }).catch(() => null);
}

function advanceReady(tv: Page): Promise<boolean> {
  return tv.locator('.dock-btn.advance')
    .evaluate((el) => !(el as HTMLButtonElement).disabled)
    .catch(() => false);
}

/**
 * La TV si mette in pausa da sola quando la scheda non è visibile. Con molte
 * schede Playwright la finestra TV può restare in background: la si riporta
 * davanti e, se la pausa è già scattata, la si toglie dalla dock.
 */
async function ensureTvForeground(tv: Page): Promise<void> {
  await tv.bringToFront();
  // Condizione, non durata: il foreground può arrivare subito o dopo il
  // passaggio di scheda; il tetto evita di restare appesi.
  await tv.waitForFunction(() => !document.hidden, null, { timeout: 5_000 }).catch(() => undefined);
  const before = await tv.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    return {
      paused: !!component?.isPaused?.(),
      hidden: document.hidden,
      type: component?.currentMode?.()?.type ?? null,
    };
  }).catch(() => ({ paused: false, hidden: true, type: null }));
  if (!before.paused) return;
  await tv.locator('.dock-btn[aria-label="Pausa"]').click({ force: true });
  await expect.poll(
    () => tv.evaluate(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-game-component'),
      );
      return !!component?.isPaused?.();
    }),
    { timeout: 15_000, message: 'la TV è rimasta in pausa' },
  ).toBe(false);
}

/**
 * Porta la TV sulla Timeline attesa. Dopo il primo giro la scena precedente è
 * ancora Timeline: si aspetta il numero di carte, non solo il tipo, altrimenti
 * il passaggio all'atto successivo sembrerebbe già avvenuto.
 */
async function openTimeline(tv: Page, expectedCards: number, label: string): Promise<void> {
  // `restoreRound` lascia il round in coda: la scena diventa Timeline quando
  // AVANTI la apre, quindi non si aspetta qui il tipo (sarebbe un blocco).
  const deadline = Date.now() + 120_000;
  let lastClick = 0;
  for (;;) {
    const cards = await tv.locator('.tl-card').count().catch(() => 0);
    const type = await sceneType(tv);
    if (type === 'TIMELINE' && cards === expectedCards) {
      // Le carte compaiono all'inizio del rullo; SHOW_QUESTION parte solo
      // alla fine della sequenza. I telefoni possono ricevere il mazzo
      // soltanto qui, insieme alla scadenza del server. Con molte schede la
      // TV può finire in background e mettersi in pausa: la si riporta
      // davanti a ogni giro, non solo prima di aprire il round.
      const stageDeadline = Date.now() + 120_000;
      for (;;) {
        await ensureTvForeground(tv);
        const live = await tv.evaluate(() => {
          const component: any = (window as any).ng?.getComponent(
            document.querySelector('app-game-component'),
          );
          return component?.stagePhase?.() === 'live' && component?.timer?.() > 0;
        }).catch(() => false);
        if (live) return;
        if (Date.now() >= stageDeadline) {
          throw new Error(`${label}: la TV non è arrivata al via`);
        }
        // Cadenza del controllo di foreground/pausa: il tempo qui non è
        // un'attesa di rete, è il passo con cui si toglie una pausa scattata.
        await tv.waitForTimeout(1_000);
      }
    }
    if (Date.now() >= deadline) {
      throw new Error(`${label}: la TV mostra ${type ?? 'nessuna scena'} con ${cards} carte, non ${expectedCards}`);
    }
    if (Date.now() - lastClick > 12_000 && await advanceReady(tv)) {
      await tv.locator('.dock-btn.advance')
        .evaluate((el) => (el as HTMLButtonElement).click())
        .catch(() => undefined);
      lastClick = Date.now();
    }
    // Cadenza dei tentativi AVANTI: il tempo è il requisito del retry, non
    // una sincronizzazione (la condizione è già controllata sopra).
    await tv.waitForTimeout(400);
  }
}

test.describe('B5/N-23: Timeline negli atti 2/4/5', () => {
  let token = '';

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(240_000);
    token = await bootstrapToken(browser);
  });

  for (const size of SIZES) {
    test(`${size} squadre: 4/6/8 carte su TV e telefoni @lungo`, async ({ browser }) => {
      test.setTimeout(1_200_000);
      const gameId = await createGame(token);
      const contexts: BrowserContext[] = [];
      const open = async (mobile = false): Promise<Page> => {
        const context = await browser.newContext(mobile ? { ...devices['iPhone 14'] } : {});
        contexts.push(context);
        return context.newPage();
      };

      let fakePlayers: { close: () => void } | null = null;

      try {
        const tv = await open();
        await tv.setViewportSize(VIEWPORT);
        await openTv(tv, gameId);

        const names = Array.from(
          { length: size },
          (_, index) => `TL-${size}-${String(index + 1).padStart(2, '0')}`,
        );
        const phones: Page[] = [];
        // A 14/20 squadre la UI del telefono è già coperta da tre esemplari:
        // il resto entra dallo stesso canale STOMP senza un Chromium per testa.
        const realPhones = size >= 14 ? 3 : size;
        for (let start = 0; start < realPhones; start += 5) {
          const batch = names.slice(start, Math.min(start + 5, realPhones));
          const joined = await Promise.all(batch.map(async (name) => {
            const phone = await open(true);
            await joinPhone(phone, gameId, name);
            return phone;
          }));
          phones.push(...joined);
          console.log(`[TL${size}] telefoni ${phones.length}/${realPhones}`);
        }
        if (realPhones < names.length) {
          fakePlayers = await openFakePlayers(gameId, names.slice(realPhones));
          console.log(`[TL${size}] client WebSocket ${names.length - realPhones}/${size}`);
        }

        await expect.poll(
          () => tv.locator('.lobby-teams .lobby-team').count(),
          { timeout: 120_000, message: `la lobby non mostra ${size} squadre` },
        ).toBe(size);
        // L'entrata delle squadre muove la lobby: si misura dopo l'animazione,
        // non appena il conteggio è arrivato. La durata è il requisito visivo.
        await tv.waitForTimeout(1_000);

        for (const target of ACTS) {
          await ensureTvForeground(tv);
          await seekRound(tv, target.index);
          await openTimeline(tv, target.cards, `${size} squadre, atto ${target.act}`);
          await ensureTvForeground(tv);

          // TV: le carte del tabellone e il testo che dichiara il formato.
          await expect(tv.locator('.tl-card')).toHaveCount(target.cards);
          await expect(tv.locator('.tl-hint')).toContainText(`Ordinate le ${target.cards} carte`);

          // Telefoni: ogni squadra riceve lo stesso mazzo, non solo la TV.
          // Le carte restano nello stato anche quando il server chiude il
          // round: la prova guarda il mazzo arrivato, non l'overlay di chiusura.
          await Promise.all(phones.map((phone) => expect.poll(
            () => phone.evaluate(() => {
              const component: any = (window as any).ng?.getComponent(
                document.querySelector('app-remote-component'),
              );
              return component?.timelineCards?.()?.length ?? 0;
            }),
            {
              timeout: 60_000,
              message: `telefono senza ${target.cards} carte Timeline all'atto ${target.act}`,
            },
          ).toBe(target.cards)));
          await Promise.all(phones.map((phone) => expect.poll(
            () => phone.evaluate(() => {
              const component: any = (window as any).ng?.getComponent(
                document.querySelector('app-remote-component'),
              );
              return component?.orderedCards?.()?.length ?? 0;
            }),
            {
              timeout: 30_000,
              message: `telefono senza ordine di ${target.cards} carte all'atto ${target.act}`,
            },
          ).toBe(target.cards)));

          console.log(
            `[TL${size}] atto ${target.act} (round ${target.round}): ${target.cards} carte su TV e ${phones.length} telefoni veri`,
          );
        }
      } finally {
        fakePlayers?.close();
        await Promise.all(contexts.map((context) => context.close().catch(() => undefined)));
      }
    });
  }
});
