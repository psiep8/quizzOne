import { writeFileSync } from 'node:fs';
import { test } from 'playwright/test';
import { closeTable, openTable, readDisplay, readPhone, startTestGame, waitForTv } from './lib/bench';

/** Sonda: quando arriva la manche nuova sul telefono e cosa risponde il server. */
test('SONDA quiz: sincronizzazione manche e risposta', async ({ browser }) => {
  test.setTimeout(180_000);
  const table = await openTable(browser, ['SONDA-A', 'SONDA-B']);
  const rows: any[] = [];
  try {
    const { tv, admin, phones } = table;
    const answers: any[] = [];
    phones[0].on('response', async (response) => {
      if (!response.url().includes('/quiz/answer')) return;
      answers.push({
        status: response.status(),
        at: Date.now(),
        body: await response.text().catch(() => ''),
      });
    });
    await startTestGame(admin, 'QUIZ');
    await waitForTv(tv, 'QUIZ', 60_000);
    const started = Date.now();
    let clicked = false;
    for (let tick = 0; tick < 240; tick += 1) {
      const display = await readDisplay(tv);
      const one = await readPhone(phones[0]);
      const two = await readPhone(phones[1]);
      rows.push({
        t: Date.now() - started,
        tvManche: display?.manche,
        deadlineIn: display?.deadlineAt ? display.deadlineAt - Date.now() : null,
        reveal: Boolean(display?.mancheReveal || display?.revealed),
        a: { manche: one.manche, state: one.gameState, answered: one.hasAnswered, active: one.roundActive, blocked: one.blockedReason },
        b: { manche: two.manche, state: two.gameState, answered: two.hasAnswered, active: two.roundActive },
      });
      if (!clicked && display?.manche === 2 && !display?.mancheReveal && !display?.revealed) {
        clicked = true;
        const correct = (display.options ?? []).indexOf(display.currentManche?.correctAnswer ?? '');
        await phones[0].locator('.quiz-grid .vote-btn').nth(Math.max(0, correct)).click({ force: true }).catch(() => undefined);
        rows.push({ t: Date.now() - started, evento: 'CLICK manche 2', correct });
      }
      await tv.waitForTimeout(200);
      if (answers.some((answer) => answer.status === 200)) {
        rows.push({ t: Date.now() - started, evento: 'RISPOSTA 200' });
      }
    }
    writeFileSync('docs/test-autonomo/dati/sonda-quiz.json', JSON.stringify({ rows, answers }, null, 2));
  } finally {
    await closeTable(table);
  }
});
