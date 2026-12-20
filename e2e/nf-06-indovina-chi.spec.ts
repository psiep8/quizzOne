import { devices, expect, test, type BrowserContext, type Page } from 'playwright/test';
import {
  bootstrapTvToken,
  createGame,
  joinPhone,
  openAdminTab,
  openTv,
  pairAdmin,
  pairingCode,
} from './tv-bootstrap';

/**
 * NF-06 — Indovina chi: reveal sempre, con foto nitida e nome.
 *
 * Quattro telefoni veri e TV 1280×720:
 * - manche 1 indovinata: foto nitida e pannello a destra, nome grande,
 *   «X HA INDOVINATO», rettangolo foto non coperto (elementFromPoint su 4
 *   angoli e centro), reveal ≥ 7 s visibile a 5,2 s, telefoni con esito e
 *   soluzione solo dopo la chiusura;
 * - manche 2 a tempo scaduto: stesso layout e «NESSUNO HA INDOVINATO»,
 *   entrambi verificati anche dopo il refresh TV nel reveal;
 * - manche 3 indovinata: pausa TV nel reveal (resta fermo) e refresh nel
 *   reveal (foto e nome tornano, poi manche 4).
 */

const VIEWPORT = { width: 1280, height: 720 };

function seedRound(page: Page, round: number) {
  return page.addInitScript((index) => {
    localStorage.setItem('roundProgress', JSON.stringify({
      totalRounds: 40,
      currentRound: index,
      completedRounds: [],
      nextRoundType: null,
      bonusSlots: [],
      bonusSeed: 20261127,
    }));
  }, round);
}

function seekRound(tv: Page, round: number): Promise<void> {
  return tv.evaluate((index) => {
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

async function advanceTo(tv: Page, type: string, timeout = 90_000): Promise<void> {
  const deadline = Date.now() + timeout;
  let lastClick = 0;
  for (;;) {
    const scene = await sceneType(tv);
    if (scene === type) return;
    const now = Date.now();
    if (now >= deadline) {
      throw new Error(`la TV è su ${scene ?? 'nessuna scena'}, non su ${type}`);
    }
    if (now - lastClick > 8_000) {
      const advance = tv.locator('.dock-btn.advance');
      const ready = await advance.evaluate((el) => !(el as HTMLButtonElement).disabled).catch(() => false);
      if (ready) {
        await advance.evaluate((el) => (el as HTMLButtonElement).click()).catch(() => undefined);
        lastClick = now;
      }
    }
    await tv.waitForTimeout(300);
  }
}

/**
 * La partita E2E ha una sola riga sul server (roundIndex 0): dopo il reload
 * `applyAuthoritativeState` riporta la scaletta al round 1. In serata il
 * server conosce già i round precedenti e tiene il round 5: qui si fissa lo
 * stesso numero, anche se arriva un altro sync con roundIndex 0.
 */
async function pinScheduleRound(tv: Page, displayedRound: number): Promise<void> {
  await tv.evaluate((round) => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    const manager = component?.roundManager;
    if (!manager?.restoreRound) return;
    manager.restoreRound(round);
    if (!manager.__nf06Pin) {
      const original = manager.restoreRound.bind(manager);
      manager.restoreRound = (value: number) => original(value === 1 ? round : value);
      manager.__nf06Pin = true;
    }
  }, displayedRound);
}

async function confirmCorrect(admin: Page): Promise<void> {
  const button = admin.locator('.decision-btn.btn-correct');
  await button.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'auto' }));
  await button.click({ force: true });
}

type RevealState = {
  type: string | null;
  round: number;
  manche: number;
  correctAnswer: string | null;
  revealedBy: string | null;
  blurAmount: number | null;
  paused: boolean;
  reveal: boolean;
  team: string;
  answer: string;
  clamped: boolean;
  img: {
    complete: boolean;
    naturalWidth: number;
    naturalHeight: number;
    filter: string;
    loaded: boolean;
    src: string;
  } | null;
  photo: { x: number; y: number; width: number; height: number; left: number; top: number; right: number; bottom: number } | null;
  panel: { x: number; y: number; width: number; height: number; left: number; top: number; right: number; bottom: number } | null;
  overlap: number | null;
  panelSide: string | null;
  hits: Array<{ x: number; y: number; ok: boolean; tag: string; cls: string }>;
};

function readReveal(tv: Page): Promise<RevealState> {
  return tv.evaluate(() => {
    const host = document.querySelector('app-image-blur') as HTMLElement | null;
    const game: any = (window as any).ng?.getComponent(document.querySelector('app-game-component'));
    const mode = game?.currentMode?.() ?? null;
    const data = mode?.getDisplayData?.() ?? {};
    const img = host?.querySelector('.blur-img') as HTMLImageElement | null;
    const panelEl = host?.querySelector('.reveal-panel') as HTMLElement | null;
    const layout = host?.querySelector('.image-blur-layout');
    const box = (el: Element | null) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: Math.round(r.x), y: Math.round(r.y),
        width: Math.round(r.width), height: Math.round(r.height),
        left: r.left, top: r.top, right: r.right, bottom: r.bottom,
      };
    };
    const photo = box(img);
    const panel = box(panelEl);
    let overlap: number | null = null;
    let panelSide: string | null = null;
    if (photo && panel) {
      const w = Math.max(0, Math.min(photo.right, panel.right) - Math.max(photo.left, panel.left));
      const h = Math.max(0, Math.min(photo.bottom, panel.bottom) - Math.max(photo.top, panel.top));
      overlap = Math.round(w * h);
      panelSide = panel.left >= photo.right - 1
        ? 'right'
        : panel.top >= photo.bottom - 1 ? 'below' : 'overlap';
    }
    const hits: Array<{ x: number; y: number; ok: boolean; tag: string; cls: string }> = [];
    if (img && host) {
      const r = img.getBoundingClientRect();
      const inset = 2;
      const points: Array<[number, number]> = [
        [r.left + inset, r.top + inset],
        [r.right - inset, r.top + inset],
        [r.left + inset, r.bottom - inset],
        [r.right - inset, r.bottom - inset],
        [r.left + r.width / 2, r.top + r.height / 2],
      ];
      for (const [x, y] of points) {
        const hit = document.elementFromPoint(x, y) as HTMLElement | null;
        const ok = Boolean(hit && (hit === img
          || (host.contains(hit) && hit.closest('.blur-main-container'))));
        hits.push({
          x: Math.round(x), y: Math.round(y), ok,
          tag: hit?.tagName ?? 'NULL',
          cls: typeof hit?.className === 'string' ? hit.className : '',
        });
      }
    }
    return {
      type: mode?.type ?? null,
      round: Number(game?.roundManager?.getCurrentRound?.() ?? 0),
      manche: Number(data.manche) || 0,
      correctAnswer: data.correctAnswer ?? null,
      revealedBy: data.revealedBy ?? null,
      blurAmount: data.blurAmount ?? null,
      paused: Boolean(game?.isPaused?.()),
      reveal: Boolean(layout?.classList.contains('is-reveal')),
      team: host?.querySelector('.reveal-team')?.textContent?.trim() ?? '',
      answer: host?.querySelector('.reveal-answer h2')?.textContent?.trim() ?? '',
      clamped: Boolean(host?.querySelector('.clue-card, .timer-circle')),
      img: img ? {
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        filter: img.style.filter,
        loaded: img.classList.contains('loaded'),
        src: img.currentSrc || img.src,
      } : null,
      photo,
      panel,
      overlap,
      panelSide,
      hits,
    };
  });
}

async function waitForReveal(
  tv: Page,
  manche: number,
  timeoutMs = 20_000,
): Promise<{ at: number; state: RevealState }> {
  const deadline = Date.now() + timeoutMs;
  let last: RevealState | null = null;
  while (Date.now() < deadline) {
    last = await readReveal(tv).catch(() => last);
    if (last
        && last.type === 'IMAGE_BLUR'
        && last.manche === manche
        && last.reveal
        && Boolean(last.correctAnswer)
        && last.img?.complete
        && last.img.naturalWidth > 0) {
      return { at: Date.now(), state: last };
    }
    await tv.waitForTimeout(120);
  }
  throw new Error(`reveal della manche ${manche} non comparso: ${JSON.stringify(last)}`);
}

async function waitForManche(tv: Page, manche: number, timeoutMs = 20_000): Promise<{ at: number; state: RevealState }> {
  const deadline = Date.now() + timeoutMs;
  let last: RevealState | null = null;
  while (Date.now() < deadline) {
    last = await readReveal(tv).catch(() => last);
    if (last && last.type === 'IMAGE_BLUR' && last.manche === manche) {
      return { at: Date.now(), state: last };
    }
    await tv.waitForTimeout(100);
  }
  throw new Error(`manche ${manche} non aperta: ${JSON.stringify(last)}`);
}

function assertRevealLayout(
  state: RevealState,
  expected: { manche: number; answer: string; team: string; winner: string | null },
): void {
  expect(state.type).toBe('IMAGE_BLUR');
  expect(state.manche, 'manche del reveal').toBe(expected.manche);
  expect(state.correctAnswer, 'soluzione nel reveal').toBe(expected.answer);
  expect(state.revealedBy, 'vincitore nel reveal').toBe(expected.winner);
  expect(state.reveal, 'layout reveal').toBe(true);
  expect(state.team, 'esito nel pannello').toBe(expected.team);
  expect(state.answer, 'nome grande nel pannello').toBe(expected.answer);
  expect(state.blurAmount, 'sfocatura tolta').toBe(0);
  expect(state.clamped, 'niente indizio o timer nel reveal').toBe(false);
  expect(state.img, 'foto presente').not.toBeNull();
  expect(state.img!.complete, 'foto caricata').toBe(true);
  expect(state.img!.naturalWidth, 'foto decodificata').toBeGreaterThan(0);
  expect(state.img!.filter, 'filtro nitido dal primo frame').toBe('blur(0px)');
  expect(state.img!.loaded).toBe(true);
  expect(state.photo!.width, 'foto larga').toBeGreaterThan(120);
  expect(state.photo!.height, 'foto alta').toBeGreaterThan(120);
  expect(state.panel, 'pannello reveal').not.toBeNull();
  expect(state.overlap, 'pannello non interseca la foto').toBe(0);
  expect(state.panelSide, 'pannello a destra della foto').toBe('right');
  expect(state.hits, 'cinque punti della foto misurati').toHaveLength(5);
  for (const hit of state.hits) {
    expect(hit.ok, `punto ${hit.x},${hit.y} coperto da ${hit.tag}.${hit.cls}`).toBe(true);
  }
}

async function phoneTexts(phones: Page[]): Promise<string[]> {
  const texts: string[] = [];
  for (const phone of phones) {
    texts.push((await phone.locator('body').innerText().catch(() => ''))
      .replace(/\s+/g, ' ').trim());
  }
  return texts;
}

async function waitPhoneOutcome(
  phones: Page[],
  outcome: string,
  answer: string,
  timeoutMs = 15_000,
): Promise<void> {
  for (const [index, phone] of phones.entries()) {
    await expect.poll(async () => {
      const text = (await phone.locator('body').innerText().catch(() => ''))
        .replace(/\s+/g, ' ').trim();
      return text.includes(outcome) && text.includes(`Soluzione: ${answer}`);
    }, {
      timeout: timeoutMs,
      message: `telefono ${index + 1} senza «${outcome}» e soluzione «${answer}»`,
    }).toBe(true);
  }
}

test.describe('NF-06: Indovina chi, reveal sempre con foto nitida', () => {
  test('quattro telefoni: manche indovinata, manche a tempo scaduto, pausa e refresh nel reveal', async ({ browser }) => {
    test.setTimeout(480_000);
    const token = await bootstrapTvToken();
    const gameId = await createGame(token);
    const names = ['NF6-A', 'NF6-B', 'NF6-C', 'NF6-D'];
    const contexts: BrowserContext[] = [];

    try {
      const tvContext = await browser.newContext({ viewport: VIEWPORT });
      contexts.push(tvContext);
      const tv = await tvContext.newPage();
      await seedRound(tv, 4);
      // La diagnostica bonus/audio esiste solo con ?debug=1: non fa parte
      // della scena vera e non deve coprire la foto nella misura geometrica.
      await tv.addInitScript(() => {
        const install = () => {
          if (document.getElementById('nf06-hide-debug')) return;
          const style = document.createElement('style');
          style.id = 'nf06-hide-debug';
          style.textContent = '.bonus-debug,.audio-debug{display:none!important}';
          (document.head ?? document.documentElement).appendChild(style);
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
        else install();
      });
      await openTv(tv, gameId);
      const errors: string[] = [];
      tv.on('pageerror', (error) => errors.push(String(error)));

      const adminContext = await browser.newContext({ viewport: VIEWPORT });
      contexts.push(adminContext);
      const admin = await adminContext.newPage();
      await pairAdmin(admin, gameId, await pairingCode(gameId));
      await openAdminTab(admin, 'giudizio');

      const phones: Page[] = new Array(names.length);
      await Promise.all(names.map(async (name, index) => {
        const context = await browser.newContext({ ...devices['iPhone 14'] });
        contexts.push(context);
        const phone = await context.newPage();
        await joinPhone(phone, gameId, name);
        phones[index] = phone;
      }));
      await expect.poll(
        () => tv.locator('.lobby-teams .lobby-team').count(),
        { timeout: 120_000, message: 'la lobby non mostra i quattro telefoni' },
      ).toBe(4);

      await seekRound(tv, 4);
      await advanceTo(tv, 'IMAGE_BLUR');
      await expect(tv.locator('app-image-blur .blur-placeholder, app-image-blur .blur-img').first())
        .toBeVisible({ timeout: 30_000 });

      const buzz = (index: number) =>
        phones[index].locator('.buzz-container .buzz-button', { hasText: 'PRENOTATI!' });
      const waitBuzz = async (index: number, label: string): Promise<void> => {
        try {
          await expect(buzz(index), label).toBeEnabled({ timeout: 50_000 });
        } catch (error) {
          const phoneStates = await Promise.all(phones.map((page) => page.evaluate(() => {
            const c: any = (window as any).ng?.getComponent(
              document.querySelector('app-remote-component'),
            );
            return {
              state: c?.gameState?.(), type: c?.questionType?.(),
              round: c?.roundNumber?.(), manche: c?.imageManche?.(),
              reveal: c?.imageReveal?.(), active: c?.roundActive?.(),
              closed: c?.roundClosed?.(), intro: c?.roundIntro?.(),
              paused: c?.paused?.(), ready: c?.inputReady?.(),
              text: String(document.body?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 180),
            };
          }).catch((e) => String(e))));
          throw new Error(`${label} mai armato; TV: ${JSON.stringify(await readReveal(tv))}`
            + ` telefoni: ${JSON.stringify(phoneStates)}\n`
            + (error as Error).message);
        }
      };

      // ——— Manche 1: indovinata ———
      await waitBuzz(0, 'pulsante manche 1');
      const pre1 = await phoneTexts(phones);
      await buzz(0).click({ force: true });
      await expect(tv.locator('app-image-blur .reservation-alert .alert-name'))
        .toHaveText(names[0], { timeout: 20_000 });
      await expect(admin.locator('.buzzed-player-name')).toContainText(names[0], { timeout: 20_000 });
      await confirmCorrect(admin);

      const reveal1 = await waitForReveal(tv, 1, 15_000);
      const answer1 = String(reveal1.state.correctAnswer ?? '');
      expect(answer1.length).toBeGreaterThan(1);
      assertRevealLayout(reveal1.state, {
        manche: 1,
        answer: answer1,
        team: `${names[0].toUpperCase()} HA INDOVINATO`,
        winner: names[0],
      });
      for (const [index, text] of pre1.entries()) {
        expect(text, `telefono ${index + 1}: soluzione prima della chiusura`).not.toContain(answer1);
        expect(text, `telefono ${index + 1}: esito prima della chiusura`).not.toContain('HA INDOVINATO');
        expect(text, `telefono ${index + 1}: nessuna soluzione nel gioco`).not.toContain('Soluzione:');
      }
      await waitPhoneOutcome(phones, `${names[0].toUpperCase()} HA INDOVINATO`, answer1);

      // Il reveal resta in scena: ancora foto e nome a 5,2 s, poi la manche 2.
      await tv.waitForTimeout(5_200);
      const still1 = await readReveal(tv);
      expect(still1.manche, 'manche 1 ancora in reveal a 5,2 s').toBe(1);
      expect(still1.reveal).toBe(true);
      expect(still1.correctAnswer).toBe(answer1);
      expect(still1.blurAmount).toBe(0);
      const manche2 = await waitForManche(tv, 2, 15_000);
      expect(manche2.at - reveal1.at, 'durata del reveal manche 1').toBeGreaterThanOrEqual(7_000);
      expect(manche2.state.reveal, 'reveal chiuso alla manche 2').toBe(false);

      // ——— Manche 2: nessuno prenota, tempo scaduto ———
      await expect(buzz(0), 'pulsante manche 2 armato').toBeEnabled({ timeout: 30_000 });
      const pre2 = await phoneTexts(phones);
      const reveal2 = await waitForReveal(tv, 2, 70_000);
      const answer2 = String(reveal2.state.correctAnswer ?? '');
      expect(answer2.length).toBeGreaterThan(1);
      assertRevealLayout(reveal2.state, {
        manche: 2,
        answer: answer2,
        team: 'NESSUNO HA INDOVINATO',
        winner: null,
      });
      for (const [index, text] of pre2.entries()) {
        expect(text, `telefono ${index + 1}: soluzione prima del reveal manche 2`).not.toContain(answer2);
        expect(text, `telefono ${index + 1}: esito prima del reveal manche 2`).not.toContain('HA INDOVINATO');
      }
      await waitPhoneOutcome(phones, 'NESSUNO HA INDOVINATO', answer2);

      // Refresh TV nel reveal: si riprende con foto nitida e nome, poi manche 3.
      await tv.reload({ waitUntil: 'domcontentloaded' });
      const resume2 = tv.locator('.recovery-panel-btn-resume');
      await resume2.waitFor({ state: 'visible', timeout: 25_000 });
      await pinScheduleRound(tv, 5);
      await resume2.click({ force: true });
      const reveal2b = await waitForReveal(tv, 2, 25_000);
      assertRevealLayout(reveal2b.state, {
        manche: 2,
        answer: answer2,
        team: 'NESSUNO HA INDOVINATO',
        winner: null,
      });
      await tv.waitForTimeout(5_200);
      const still2 = await readReveal(tv);
      expect(still2.manche, 'manche 2 ancora in reveal dopo il refresh').toBe(2);
      expect(still2.reveal).toBe(true);
      await waitForManche(tv, 3, 15_000);

      // ——— Manche 3: indovinata, pausa e refresh nel reveal ———
      await waitBuzz(1, 'pulsante manche 3');
      const pre3 = await phoneTexts(phones);
      await buzz(1).click({ force: true });
      await expect(tv.locator('app-image-blur .reservation-alert .alert-name'))
        .toHaveText(names[1], { timeout: 20_000 });
      await expect(admin.locator('.buzzed-player-name')).toContainText(names[1], { timeout: 20_000 });
      await confirmCorrect(admin);

      const reveal3 = await waitForReveal(tv, 3, 15_000);
      const answer3 = String(reveal3.state.correctAnswer ?? '');
      expect(answer3.length).toBeGreaterThan(1);
      assertRevealLayout(reveal3.state, {
        manche: 3,
        answer: answer3,
        team: `${names[1].toUpperCase()} HA INDOVINATO`,
        winner: names[1],
      });
      for (const [index, text] of pre3.entries()) {
        expect(text, `telefono ${index + 1}: soluzione prima del reveal manche 3`).not.toContain(answer3);
      }
      await waitPhoneOutcome(phones, `${names[1].toUpperCase()} HA INDOVINATO`, answer3);

      // Pausa nel reveal: il tempo dell'avanzamento resta fermo.
      await tv.evaluate(() => {
        const component: any = (window as any).ng?.getComponent(
          document.querySelector('app-game-component'),
        );
        component?.togglePause?.();
      });
      await expect.poll(async () => (await readReveal(tv)).paused, { timeout: 10_000 }).toBe(true);
      await tv.waitForTimeout(3_000);
      const paused = await readReveal(tv);
      expect(paused.manche, 'manche 3 ferma in pausa').toBe(3);
      expect(paused.reveal, 'reveal ancora in scena in pausa').toBe(true);
      expect(paused.correctAnswer).toBe(answer3);
      expect(paused.reveal).toBe(true);
      await tv.evaluate(() => {
        const component: any = (window as any).ng?.getComponent(
          document.querySelector('app-game-component'),
        );
        component?.togglePause?.();
      });
      await expect.poll(async () => (await readReveal(tv)).paused, { timeout: 10_000 }).toBe(false);
      await tv.waitForTimeout(800);

      // Refresh nel reveal (dopo la pausa): riprende foto, nome ed esito.
      await tv.reload({ waitUntil: 'domcontentloaded' });
      const resume3 = tv.locator('.recovery-panel-btn-resume');
      await resume3.waitFor({ state: 'visible', timeout: 25_000 });
      await pinScheduleRound(tv, 5);
      await resume3.click({ force: true });
      const reveal3b = await waitForReveal(tv, 3, 25_000);
      assertRevealLayout(reveal3b.state, {
        manche: 3,
        answer: answer3,
        team: `${names[1].toUpperCase()} HA INDOVINATO`,
        winner: names[1],
      });
      await waitPhoneOutcome(phones, `${names[1].toUpperCase()} HA INDOVINATO`, answer3, 10_000);
      await tv.waitForTimeout(5_200);
      const still3 = await readReveal(tv);
      expect(still3.manche, 'manche 3 ancora in reveal dopo il refresh').toBe(3);
      expect(still3.reveal).toBe(true);
      await waitForManche(tv, 4, 15_000);
      expect(errors, 'errori del browser sulla TV').toEqual([]);
    } finally {
      await Promise.all(contexts.map((context) => context.close().catch(() => undefined)));
    }
  });
});
