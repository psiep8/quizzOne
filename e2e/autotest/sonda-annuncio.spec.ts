import { writeFileSync } from 'node:fs';
import { test } from 'playwright/test';
import { closeTable, openTable, readDisplay, readPhone, startTestGame, waitForTv } from './lib/bench';

/** Sonda: cosa manda la TV quando apre la manche 2 e cosa risponde il server. */
test('SONDA quiz: annuncio manche', async ({ browser }) => {
  test.setTimeout(180_000);
  const table = await openTable(browser, ['ANN-A', 'ANN-B']);
  const calls: any[] = [];
  try {
    const { tv, admin, phones } = table;
    tv.on('request', (request) => {
      if (!request.url().includes('/quiz/manche')) return;
      calls.push({ tipo: 'request', at: Date.now(), post: request.postData() });
    });
    tv.on('response', async (response) => {
      if (!response.url().includes('/quiz/manche')) return;
      calls.push({
        tipo: 'response',
        at: Date.now(),
        status: response.status(),
        body: await response.text().catch(() => ''),
      });
    });
    tv.on('console', (message) => {
      if (/manche|quiz/i.test(message.text())) calls.push({ tipo: 'console', text: message.text() });
    });
    await startTestGame(admin, 'QUIZ');
    await waitForTv(tv, 'QUIZ', 60_000);
    for (let tick = 0; tick < 220; tick += 1) {
      const display = await readDisplay(tv);
      const phone = await readPhone(phones[0]);
      if (display?.manche === 2 && phone.manche === 2) {
        calls.push({ tipo: 'stato', manche: 2, at: Date.now(), display: { manche: display.manche, deadlineIn: display.deadlineAt - Date.now() } });
        break;
      }
      await tv.waitForTimeout(200);
    }
    for (let second = 0; second < 10; second += 1) {
      const display = await readDisplay(tv);
      const phone = await readPhone(phones[0]);
      calls.push({
        tipo: 'dopo',
        second,
        display: {
          manche: display?.manche,
          reading: display?.isReading,
          deadlineIn: display?.deadlineAt ? display.deadlineAt - Date.now() : null,
          reveal: Boolean(display?.mancheReveal || display?.revealed),
        },
        phone: { manche: phone.manche, state: phone.gameState, blocked: phone.blockedReason },
      });
      await tv.waitForTimeout(1000);
    }
    writeFileSync('docs/test-autonomo/dati/sonda-annuncio.json', JSON.stringify(calls, null, 2));
  } finally {
    await closeTable(table);
  }
});
