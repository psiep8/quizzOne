import { writeFileSync } from 'node:fs';
import { expect, test } from 'playwright/test';
import {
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
    // In verticale la Caccia chiede di girare il telefono; poi si gioca in
    // orizzontale a tutto schermo.
    await table.phones[0].goto(`/caccia/play?game=${gameId}&player=${encodeURIComponent(nomi[0])}`);
    await expect(table.phones[0].locator('.gira')).toBeVisible({ timeout: 15_000 });
    for (const phone of table.phones) await phone.setViewportSize({ width: 844, height: 390 });
    await expect(table.phones[0].locator('.gira')).toHaveCount(0);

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
