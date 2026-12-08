import { expect, test } from 'playwright/test';
import {
  closeTable,
  openTable,
  readDisplay,
  readPhone,
  readTv,
  snap,
  startBonus,
  type Table,
} from './lib/bench';

/**
 * Sonda CACCIA: il bonus non è partito nella campagna (TV ferma a mode=null
 * per 45 s). Qui si preme il pulsante TEST LOCALE e si registra tutto quello
 * che succede, senza toccare il gioco.
 */
test('sonda CACCIA: avvio dal TEST LOCALE', async ({ browser }) => {
  test.setTimeout(150_000);
  let table: Table | null = null;
  const rete: any[] = [];
  const consoleMessaggi: any[] = [];
  try {
    table = await openTable(browser, ['CACCIA-1']);
    table.admin.on('response', async (response) => {
      const url = response.url();
      if (!/bonus|caccia|admin|games/i.test(url)) return;
      if (response.request().method() === 'GET') return;
      let body = '';
      try {
        body = (await response.text()).slice(0, 400);
      } catch {
        body = '<non leggibile>';
      }
      rete.push({ status: response.status(), method: response.request().method(), url: url.replace(/^https?:\/\/[^/]+/, ''), body });
    });
    table.admin.on('console', (msg) => consoleMessaggi.push({ type: msg.type(), text: msg.text().slice(0, 300) }));
    table.tv.on('console', (msg) => consoleMessaggi.push({ type: `tv:${msg.type()}`, text: msg.text().slice(0, 300) }));

    const avviato = await startBonus(table.admin, 'CACCIA');
    // BUG-CACCIA-02: l'ingresso scenografico parte prima di bonusActive e la
    // lobby (z-index 9999) lo copriva. Se l'ingresso è ancora in scena, la
    // lobby non deve esistere nel DOM.
    await table.tv.waitForTimeout(400);
    const ingresso = await table.tv.locator('app-bonus-entrance').count();
    if (ingresso > 0) await expect(table.tv.locator('.central-action.full-screen.lobby')).toHaveCount(0);
    await snap(table.tv, 'caccia-sonda', 'ingresso', 'tv', '1280x720');
    await table.tv.waitForTimeout(9000);
    const tv = await readTv(table.tv);
    const phone = await readPhone(table.phones[0]);
    const display = await readDisplay(table.tv);
    await snap(table.tv, 'caccia-sonda', 'avvio', 'tv', '1280x720');
    await snap(table.phones[0], 'caccia-sonda', 'avvio', 'tel', '390x844');
    console.log(JSON.stringify({ avviato, tv, display, urlTelefono: table.phones[0].url(), phone: { gameState: phone.gameState, questionType: phone.questionType, text: phone.text.slice(0, 400) }, rete, consoleMessaggi }, null, 1));
    expect(avviato).toBe(true);
    // Il bonus deve restare in scena: prima si chiudeva da solo perché la
    // scena leggeva il segnaposto FINE (nessuna caccia) e chiamava la fine.
    expect(tv.bonus).toBe(true);
    expect(tv.bonusType).toBe('CACCIA');
    expect(tv.text.toUpperCase()).toContain('CACCIA AL TESORO');
    // Nessuna chiusura automatica nel registro della TV.
    expect(consoleMessaggi.some((row) => /BONUS_ENDED/.test(row.text))).toBe(false);
  } finally {
    if (table) await closeTable(table);
  }
});
