import { expect, test } from 'playwright/test';
import { closeTable, openTable, startBonus, tap, type Table } from './lib/bench';

/**
 * BUG-CASINO-01: il telefono non deve mostrare l'esito di una girata prima
 * della TV, né tenere il risultato della girata precedente durante la nuova.
 * Si leggono le fasi vere dei due componenti, non solo il testo.
 */
async function readPhoneCasino(page: any): Promise<any> {
  return page.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-remote-component'),
    );
    const state = component?.casinoState?.();
    return {
      phase: state?.phase ?? null,
      manche: Number(state?.manche) || 0,
      number: state?.number ?? null,
      winner: state?.winner ?? null,
    };
  });
}

async function readTvCasino(page: any): Promise<any> {
  return page.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-casino-bonus'),
    );
    return {
      phase: component?.phase?.() ?? null,
      manche: Number(component?.manche?.()) || 0,
      number: component?.spinNumber?.() ?? null,
      winner: component?.winner?.() ?? null,
    };
  });
}

test('CASINO: il telefono non anticipa né conserva il risultato della girata', async ({ browser }) => {
  test.setTimeout(180_000);
  let table: Table | null = null;
  try {
    table = await openTable(browser, ['ATLANTE', 'BOREALE']);
    const { tv, admin, phones } = table;

    expect(await startBonus(admin, 'CASINO')).toBe(true);
    await tv.locator('.casino-card').waitFor({ state: 'visible', timeout: 30_000 });
    await phones[0].locator('.casino-cell').first().waitFor({ state: 'visible', timeout: 30_000 });

    let reveals = 0;
    let lastPhoneKey = '';
    const deadline = Date.now() + 90_000;
    while (Date.now() < deadline && reveals < 2) {
      const [tvState, phoneState] = await Promise.all([
        readTvCasino(tv),
        readPhoneCasino(phones[0]),
      ]);

      if (phoneState.phase === 'REVEAL') {
        const phoneKey = `${phoneState.manche}:${phoneState.number}:${phoneState.winner}`;
        if (phoneKey !== lastPhoneKey) {
          lastPhoneKey = phoneKey;
          reveals += 1;
          // Lo stesso esito, nella stessa manche, deve essere già in TV.
          expect(tvState.phase, `telefono in REVEAL ${phoneKey}, TV in ${tvState.phase}`).toBe('REVEAL');
          expect(tvState.manche).toBe(phoneState.manche);
          expect(tvState.number).toBe(phoneState.number);
          expect(tvState.winner).toBe(phoneState.winner);
        }
      }

      // Ogni manche riapre la scelta: il banco tocca una casella per tavolo.
      if (tvState.phase === 'PICK') {
        await Promise.all(phones.map((phone) => tap(phone, ['.casino-cell:not([disabled])'], 1)));
      }
      await tv.waitForTimeout(100);
    }

    // Due reveal coprono il caso della girata 2, dove il difetto era stato visto.
    expect(reveals, 'nessun reveal osservato sul telefono').toBeGreaterThanOrEqual(2);
  } finally {
    if (table) await closeTable(table);
  }
});
