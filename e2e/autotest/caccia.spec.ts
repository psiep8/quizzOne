import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from 'playwright/test';
import {
  BACKEND,
  DATA_ROOT,
  cacciaBegin,
  cacciaHand,
  closeTable,
  openTable,
  snap,
  type Table,
} from './lib/bench';

/** Sul percorso CACCIA non c'è app-game-phone: si legge il testo e lo stato del componente dedicato. */
async function cacciaPhone(page: any): Promise<{ text: string; stato: any }> {
  const text = (await page.locator('body').innerText()).slice(0, 700);
  const stato = await page
    .evaluate(() => {
      const el = document.querySelector('app-caccia-play');
      const component: any = el ? (window as any).ng?.getComponent(el) : null;
      return component
        ? {
            fase: component.fase?.(),
            entrato: component.entrato?.(),
            personaggio: component.personaggio?.(),
            tesori: component.tesori?.(),
            punti: component.punti?.(),
          }
        : null;
    })
    .catch(() => null);
  return { text, stato };
}

/** Apre una partita CACCIA vera e aspetta il via della TV. */
async function apriCaccia(browser: any, nomi: string[]) {
  const table = await openTable(browser, nomi);
  const gameId = table.gameId;
  for (const phone of table.phones) await phone.setViewportSize({ width: 844, height: 390 });
  await cacciaHand(gameId, nomi);
  for (let i = 0; i < table.phones.length; i += 1) {
    const phone = table.phones[i];
    await phone.goto(`/caccia/play?game=${gameId}&player=${encodeURIComponent(nomi[i])}`);
    const donna = phone.getByRole('button', { name: /DONNA/i });
    await donna.waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined);
    await donna.click({ force: true }).catch(() => undefined);
    const entra = phone.getByRole('button', { name: /ENTRA IN LOBBY/i });
    for (let tentativo = 0; tentativo < 16; tentativo += 1) {
      await entra.click({ force: true, timeout: 2000 }).catch(() => undefined);
      const passato = await phone
        .evaluate(() => {
          const el = document.querySelector('app-caccia-play');
          const component: any = el ? (window as any).ng?.getComponent(el) : null;
          return component?.entrato?.() === true;
        })
        .catch(() => false);
      if (passato) break;
      await phone.waitForTimeout(500);
    }
  }
  const begin = await cacciaBegin(gameId);
  expect(begin).toBe(200);
  await table.tv.waitForFunction(() => {
    const host = document.querySelector('app-caccia-tv');
    const component: any = host ? (window as any).ng?.getComponent(host) : null;
    return component?.fase?.() === 'PLAY';
  }, null, { timeout: 30_000 });
  return { table, gameId };
}

/** Posizione autorevole del server per un giocatore. */
async function statoServer(phone: any, gameId: number, player: string): Promise<any> {
  const token = await phone.evaluate(
    (id: number) => localStorage.getItem(`quizzone.session.${id}.REMOTE`),
    gameId,
  );
  expect(token, 'token REMOTE assente').toBeTruthy();
  const response = await fetch(
    `${BACKEND}/games/${gameId}/caccia/state?player=${encodeURIComponent(player)}`,
    { headers: { 'X-Session-Token': String(token) } },
  );
  expect(response.ok, `stato server: ${response.status}`).toBeTruthy();
  return response.json();
}

/** Corpo del componente: deve combaciare con la posizione del server. */
async function bodyPhone(phone: any): Promise<{ x: number; y: number }> {
  const body = await phone.evaluate(() => {
    const el = document.querySelector('app-caccia-play');
    const component: any = el ? (window as any).ng?.getComponent(el) : null;
    return component?.body ? { x: component.body.x, y: component.body.y } : null;
  });
  expect(body, 'corpo del telefono assente').toBeTruthy();
  return body;
}

/** Avvicina il corpo a un punto con piccoli colpi di joystick, leggendo il server. */
async function avvicinaA(
  phone: any,
  target: { x: number; y: number },
  gameId: number,
  player: string,
  maxSteps = 20,
): Promise<any> {
  let state = await statoServer(phone, gameId, player);
  for (let step = 0; step < maxSteps; step += 1) {
    const dx = target.x - state.x;
    const dy = target.y - state.y;
    if (Math.hypot(dx, dy) <= 2.0) break;
    await spingi(phone, dx, dy, 250);
    await phone.waitForTimeout(150);
    state = await statoServer(phone, gameId, player);
  }
  return state;
}

/** Trascina il joystick nella direzione del mondo (x est, y sud). */
async function spingi(phone: any, dx: number, dy: number, ms: number): Promise<void> {
  const pad = phone.locator('.pad');
  const box = await pad.boundingBox();
  expect(box, 'pad assente').toBeTruthy();
  const cx = box!.x + box!.width / 2;
  const cy = box!.y + box!.height / 2;
  const len = Math.hypot(dx, dy) || 1;
  await phone.mouse.move(cx, cy);
  await phone.mouse.down();
  await phone.mouse.move(
    cx + (dx / len) * box!.width * 0.35,
    cy + (dy / len) * box!.height * 0.35,
    { steps: 10 },
  );
  await phone.waitForTimeout(ms);
  await phone.mouse.up();
}

/**
 * CACCIA: la lobby e la mano si costruiscono prima della scena, così il banco
 * può scegliere personaggi e tesori senza dipendere dai tempi del pulsante TEST
 * (che ora è coperto da `caccia-sonda.spec.ts`).
 * POST /e2e/games/{id}/bonus/CACCIA/hand, poi /e2e/games/{id}/caccia/begin.
 */
test('CACCIA: lobby, avvio, joystick, quattro telefoni', async ({ browser }) => {
  test.setTimeout(240_000);
  let table: Table | null = null;
  const out: any = { fasi: [], telefoni: [] };
  try {
    const nomi = ['CACCIA-1', 'CACCIA-2', 'CACCIA-3', 'CACCIA-4'];
    table = await openTable(browser, nomi);
    const gameId = table.gameId;
    // La Caccia gioca anche in verticale (FF-11): niente pannello «gira».
    // Si apre il telefono in verticale, poi si passa in orizzontale a tutto
    // schermo per il joystick e il layout.
    await table.phones[0].goto(`/caccia/play?game=${gameId}&player=${encodeURIComponent(nomi[0])}`);
    await expect(table.phones[0].locator('app-caccia-play .telefono')).toBeVisible({ timeout: 15_000 });
    await expect(table.phones[0].locator('app-caccia-play .pad')).toBeVisible();
    for (const phone of table.phones) await phone.setViewportSize({ width: 844, height: 390 });
    await expect(table.phones[0].locator('app-caccia-play .telefono')).toBeVisible();
    await expect(table.phones[0].locator('app-caccia-play .pad')).toBeVisible();

    // La mappa TV può arrivare dopo alcuni secondi: la scena deve mostrare
    // «CARICO LA MAPPA», non uno schermo nero. Il ritardo è artificiale e
    // serve solo alla prova; subito dopo si toglie.
    await table.tv.route('**/assets/treasure-hunt/palata/manifest.json', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      await route.continue().catch(() => undefined);
    });
    const hand = await cacciaHand(gameId, nomi);
    out.hand = hand;
    await table.tv.waitForTimeout(1200);
    out.tvIniziale = (await table.tv.locator('body').innerText()).slice(0, 500);
    await expect(table.tv.locator('.caricamento')).toBeVisible({ timeout: 5_000 });
    await snap(table.tv, 'caccia', '01-caricamento', 'tv', '1280x720');
    await table.tv.unroute('**/assets/treasure-hunt/palata/manifest.json');
    await snap(table.tv, 'caccia', '01-lobby', 'tv', '1280x720');

    for (let i = 0; i < table.phones.length; i += 1) {
      const phone = table.phones[i];
      await phone.goto(`/caccia/play?game=${gameId}&player=${encodeURIComponent(nomi[i])}`);
      const donna = phone.getByRole('button', { name: /DONNA/i });
      await donna.waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined);
      await donna.click({ force: true }).catch(() => undefined);
      // Il socket deve essere su prima del join: la pagina è nuova, il client
      // si connette in ~1 s. Si riprova finché il join passa (max 8 s).
      const entra = phone.getByRole('button', { name: /ENTRA IN LOBBY/i });
      for (let tentativo = 0; tentativo < 16; tentativo += 1) {
        await entra.click({ force: true, timeout: 2000 }).catch(() => undefined);
        const passato = await phone
          .evaluate(() => {
            const el = document.querySelector('app-caccia-play');
            const component: any = el ? (window as any).ng?.getComponent(el) : null;
            return component?.entrato?.() === true;
          })
          .catch(() => false);
        if (passato) break;
        await phone.waitForTimeout(500);
      }
      await phone.waitForTimeout(300);
    }
    await table.tv.waitForTimeout(1500);
    out.tvLobby = (await table.tv.locator('body').innerText()).slice(0, 500);
    out.lobby = [];
    for (const phone of table.phones) {
      out.lobby.push((await cacciaPhone(phone)).text.slice(0, 300));
    }
    // BUG-CACCIA-04: dopo l'ingresso in lobby l'avviso del join fallito non
    // deve restare appeso.
    expect(out.lobby.every((testo: string) => !testo.includes('Join non inviato'))).toBe(true);
    await snap(table.tv, 'caccia', '02-lobby-piena', 'tv', '1280x720');
    await snap(table.phones[0], 'caccia', '02-lobby-piena', 'tel', '844x390');

    out.begin = await cacciaBegin(gameId);
    await table.tv.waitForTimeout(2500);
    await snap(table.tv, 'caccia', '03-intro', 'tv', '1280x720');
    await snap(table.phones[0], 'caccia', '03-intro', 'tel', '844x390');
    // L'intro dura 15 s: il via arriva dopo il countdown, non a tempo fisso.
    await table.tv.waitForFunction(() => {
      const host = document.querySelector('app-caccia-tv');
      const component: any = host ? (window as any).ng?.getComponent(host) : null;
      return component?.fase?.() === 'PLAY';
    }, null, { timeout: 30_000 });
    await table.tv.waitForTimeout(1200);
    out.tvPlay = (await table.tv.locator('body').innerText()).slice(0, 500);
    await snap(table.tv, 'caccia', '04-play', 'tv', '1280x720');
    await snap(table.phones[0], 'caccia', '04-play', 'tel', '844x390');

    // BUG-CACCIA-03: il telefono non esce dal viewport (era x=10..400 su 390)
    // e l'HUD non torna a 9–11 px.
    out.layoutPhone = await table.phones[0].evaluate(() => {
      const box = (selector: string) => {
        const el = document.querySelector(selector);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: Math.round(r.x), right: Math.round(r.right), width: Math.round(r.width) };
      };
      const font = (selector: string) => {
        const el = document.querySelector(selector);
        return el ? parseFloat(getComputedStyle(el).fontSize) : null;
      };
      return {
        viewport: window.innerWidth,
        telefono: box('.telefono'),
        hudValue: font('.dato b'),
        hudLabel: font('.dato em'),
      };
    });
    expect(out.layoutPhone.telefono.right).toBeLessThanOrEqual(out.layoutPhone.viewport);
    expect(out.layoutPhone.hudValue).toBeGreaterThanOrEqual(16);
    expect(out.layoutPhone.hudLabel).toBeGreaterThanOrEqual(11);

    // Joystick: trascinamento reale sul pad per 4 s (in alto a destra).
    const pad = table.phones[0].locator('.pad');
    const box = await pad.boundingBox();
    out.padBox = box;
    if (box) {
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      await table.phones[0].mouse.move(cx, cy);
      await table.phones[0].mouse.down();
      await table.phones[0].mouse.move(cx + box.width * 0.32, cy - box.height * 0.2, { steps: 10 });
      await table.phones[0].waitForTimeout(4000);
      await table.phones[0].mouse.up();
    }
    await table.tv.waitForTimeout(800);
    out.dopoJoystick = {
      phone: await cacciaPhone(table.phones[0]),
      tv: (await table.tv.locator('body').innerText()).slice(0, 500),
    };
    expect(out.dopoJoystick.phone.text).not.toContain('Join non inviato');
    await snap(table.tv, 'caccia', '05-dopo-joystick', 'tv', '1280x720');
    await snap(table.phones[0], 'caccia', '05-dopo-joystick', 'tel', '844x390');

    // Pausa e ripresa dal pannello CACCIA della regia, se presenti.
    const pausa = table.admin.getByRole('button', { name: /PAUSA/i }).first();
    out.pausaPremuta = (await pausa.isVisible().catch(() => false)) && ((await pausa.click().catch(() => undefined)), true);
    await table.tv.waitForTimeout(1200);
    out.durantePausa = {
      tv: (await table.tv.locator('body').innerText()).slice(0, 400),
      phone: await cacciaPhone(table.phones[0]),
    };
    await snap(table.tv, 'caccia', '06-pausa', 'tv', '1280x720');
    await snap(table.phones[0], 'caccia', '06-pausa', 'tel', '844x390');

    for (const phone of table.phones) {
      out.telefoni.push(await cacciaPhone(phone));
    }
    writeFileSync(`${DATA_ROOT}/caccia.json`, JSON.stringify(out, null, 1));
    expect(out.begin).toBe(200);
  } catch (error: any) {
    out.errore = String(error?.message || error).slice(0, 800);
    writeFileSync(`${DATA_ROOT}/caccia.json`, JSON.stringify(out, null, 1));
    throw error;
  } finally {
    if (table) await closeTable(table);
  }
});

/**
 * CACCIA: gli arredi solidi fermano il giocatore.
 *
 * Il test unitario copre la maschera; qui si muove il joystick vero, si legge
 * la posizione autorevole del server e si controlla che fontana e banco
 * blocchino il corpo. Il server deve anche mandare la correzione «wall».
 */
test('CACCIA: fontana e banco fermano il giocatore', async ({ browser }) => {
  test.setTimeout(240_000);
  let table: Table | null = null;
  const out: any = {};
  try {
    const nomi = ['ARRESTO-1', 'ARRESTO-2', 'ARRESTO-3', 'ARRESTO-4'];
    const { table: aperta, gameId } = await apriCaccia(browser, nomi);
    table = aperta;
    const phone = table.phones[0];
    const scene = JSON.parse(
      readFileSync('apps/frontend/public/assets/treasure-hunt/palata/scene.json', 'utf8'),
    );
    expect(scene.props?.fountains?.length ?? 0).toBeGreaterThan(0);
    expect(scene.props?.stalls?.length ?? 0).toBeGreaterThan(0);
    const dist = (a: any, b: any) => Math.hypot(a.x - b.x, a.y - b.y);
    const fountain = scene.props.fountains.reduce((best: any, item: any) =>
      dist(item, scene.start) < dist(best, scene.start) ? item : best,
    );
    const stall = scene.props.stalls.reduce((best: any, item: any) =>
      dist(item, scene.start) < dist(best, scene.start) ? item : best,
    );
    out.fountain = fountain;
    out.stall = stall;

    // Verso nord: la fontana è a 12 m dalla partenza.
    const statoFontana = await avvicinaA(phone, fountain, gameId, nomi[0]);
    await phone.waitForTimeout(700);
    out.statoFontana = statoFontana;
    const distFontana = dist(statoFontana, fountain);
    expect(distFontana).toBeGreaterThanOrEqual(fountain.radius_m);
    expect(distFontana).toBeLessThanOrEqual(4.5);
    const bodyFontana = await bodyPhone(phone);
    expect(dist(bodyFontana, statoFontana)).toBeLessThan(0.75);
    expect(statoFontana.lastSeq).toBeGreaterThan(20);
    await snap(phone, 'caccia', '07-fontana', 'tel', '844x390');

    // Il banco è 3,5 m a est e 20,6 m a sud: piccoli colpi guidati dal server,
    // così il corpo arriva sul bordo invece di passare accanto.
    const statoStallo = await avvicinaA(phone, stall, gameId, nomi[0]);
    await phone.waitForTimeout(700);
    out.statoStallo = statoStallo;
    const dx = Math.abs(statoStallo.x - stall.x) - stall.w_m / 2;
    const dy = Math.abs(statoStallo.y - stall.y) - stall.h_m / 2;
    expect(dx > 0 || dy > 0).toBe(true);
    expect(dist(statoStallo, stall)).toBeLessThanOrEqual(4.5);
    const bodyStallo = await bodyPhone(phone);
    expect(dist(bodyStallo, statoStallo)).toBeLessThan(0.75);
    expect(statoStallo.lastSeq).toBeGreaterThan(statoFontana.lastSeq);
    await snap(phone, 'caccia', '08-banco', 'tel', '844x390');
    writeFileSync(`${DATA_ROOT}/caccia-arredi.json`, JSON.stringify(out, null, 1));
  } catch (error: any) {
    out.errore = String(error?.message || error).slice(0, 800);
    writeFileSync(`${DATA_ROOT}/caccia-arredi.json`, JSON.stringify(out, null, 1));
    throw error;
  } finally {
    if (table) await closeTable(table);
  }
});
