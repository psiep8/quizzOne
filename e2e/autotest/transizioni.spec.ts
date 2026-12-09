import { writeFileSync } from 'node:fs';
import { expect, test } from 'playwright/test';
import { closeTable, openTable, readPhone, readTv, startTestGame, waitForTv, type Table } from './lib/bench';

/**
 * Cambio round: la TV sceglie il gioco nuovo e i telefoni devono lasciare
 * subito la schermata precedente. Prima restavano 5–9 s sul gioco vecchio (o
 * su «ROUND FINITO») perché l'annuncio ai telefoni arrivava solo a scena
 * montata; ora la TV manda ROUND_INTRO appena la scaletta avanza.
 */
test('TRANSIZIONI: i telefoni seguono il round nuovo senza restare sul precedente', async ({ browser }) => {
  test.setTimeout(180_000);
  let table: Table | null = null;
  try {
    table = await openTable(browser, ['ATLANTE', 'BOREALE']);
    const { tv, admin, phones } = table;

    const phoneType = async () => (await readPhone(phones[0])).questionType;
    const waitType = async (type: string, timeoutMs: number) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if ((await phoneType()) === type) return true;
        await tv.waitForTimeout(100);
      }
      return false;
    };
    const roundNow = () => tv.evaluate(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-game-component'),
      );
      return Number(component?.roundManager?.getCurrentRound?.() ?? 0);
    });

    expect(await startTestGame(admin, 'QUIZ')).toBe(true);
    await waitForTv(tv, 'QUIZ', 60_000);
    expect(await waitType('QUIZ', 30_000)).toBe(true);

    const giri: any[] = [];
    // Speed Rush parte dopo Arena e Azzardo dopo Speed Rush: sono le due
    // sequenze dei BUG-SPEED-02 e BUG-AZZARDO-01. Il controllo è lo stesso:
    // il telefono deve lasciare il gioco vecchio senza aspettare la scena.
    for (const type of ['MUSIC', 'IMAGE_BLUR', 'ARENA', 'SPEED_RUSH', 'AZZARDO']) {
      const roundPrima = await roundNow();
      const inviato = await startTestGame(admin, type);
      expect(inviato).toBe(true);
      const avvio = Date.now();
      let roundDopo = roundPrima;
      let roundA = 0;
      let cambiatoA = 0;
      const deadline = Date.now() + 30_000;
      while (Date.now() < deadline) {
        roundDopo = await roundNow();
        if (roundDopo > roundPrima) {
          if (!roundA) roundA = Date.now();
          if ((await phoneType()) === type) {
            cambiatoA = Date.now();
            break;
          }
        }
        await tv.waitForTimeout(100);
      }
      const phone = await readPhone(phones[0]);
      const tvState = await readTv(tv);
      const giro = {
        type,
        roundPrima,
        roundDopo,
        cambiato: cambiatoA > 0,
        msDaAvvio: cambiatoA ? cambiatoA - avvio : null,
        // Il dato che conta: dal round nuovo al telefono aggiornato. Prima
        // erano i 5–9 s del reveal + montaggio scena; ora deve essere subito.
        msDaRound: cambiatoA && roundA ? cambiatoA - roundA : null,
        phone: {
          questionType: phone.questionType,
          gameState: phone.gameState,
          roundActive: phone.roundActive,
          text: phone.text.slice(0, 240),
        },
        tv: { mode: tvState.mode, phase: tvState.phase, text: tvState.text.slice(0, 160) },
      };
      giri.push(giro);
      expect(giro.cambiato, `telefono fermo sul gioco precedente dopo ${type}`).toBe(true);
      expect(giro.msDaRound, `telefono in ritardo sul round nuovo (${type})`).toBeLessThan(1500);
      expect(phone.questionType).toBe(type);
      // Il telefono non deve mostrare la schermata di chiusura del round
      // precedente mentre la TV è già sul gioco nuovo.
      expect(phone.text).not.toContain('ROUND FINITO');
      expect(phone.text).not.toContain('IN PAUSA');
    }

    const evidenza = JSON.stringify({ giri }, null, 1);
    writeFileSync('docs/test-autonomo/dati/transizioni.json', evidenza);
    console.log(evidenza);
  } finally {
    if (table) await closeTable(table);
  }
});
