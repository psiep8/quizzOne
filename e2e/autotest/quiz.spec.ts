import { writeFileSync, mkdirSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from 'playwright/test';
import {
  closeTable,
  DATA_ROOT,
  hideDebug,
  joinPhone,
  layoutReport,
  openTable,
  readDisplay,
  readPhone,
  readScores,
  readTv,
  resizeTv,
  snap,
  startTestGame,
  styleReport,
  tap,
  waitForTv,
  type Table,
} from './lib/bench';

/**
 * QUIZ — quattro manche, matrice completa.
 *
 * Tutti rispondono, uno non risponde, uno cambia risposta, uno risponde dopo il
 * tempo, doppio tocco. Punti attesi da scoring-rules.ts e dal moltiplicatore
 * della modalità (maxPoints × tempo rimasto / 15 s).
 */

const OUT = `${DATA_ROOT}/quiz.json`;

function log(record: any, key: string, value: unknown): void {
  record[key] = value;
  mkdirSync(DATA_ROOT, { recursive: true });
  writeFileSync(OUT, JSON.stringify(record, null, 2));
}

async function clickOption(phone: Page, index: number): Promise<boolean> {
  const button = phone.locator(`.quiz-grid .vote-btn`).nth(index);
  if (!(await button.isVisible().catch(() => false))) return false;
  if (await button.isDisabled().catch(() => false)) return false;
  await button.click({ force: true }).catch(() => undefined);
  return true;
}

async function waitPhoneVoting(phone: Page, timeoutMs = 30_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const state = await readPhone(phone);
    if (state.gameState === 'VOTING' && state.questionType === 'QUIZ') return true;
    await phone.waitForTimeout(200);
  }
  return false;
}

/** La manche è aperta davvero: il respiro di lettura è finito e il server ha dato la scadenza. */
async function waitMancheOpen(tv: Page, phone: Page, manche: number, timeoutMs = 25_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const display = await readDisplay(tv);
    const state = await readPhone(phone);
    if (
      display?.manche === manche &&
      display?.isReading === false &&
      Number(display?.deadlineAt) > Date.now() &&
      state.manche === manche &&
      state.gameState === 'VOTING'
    ) {
      return true;
    }
    await tv.waitForTimeout(200);
  }
  return false;
}

async function waitReveal(tv: Page, manche: number, timeoutMs = 25_000): Promise<any> {
  const deadline = Date.now() + timeoutMs;
  let last: any = null;
  while (Date.now() < deadline) {
    last = await readDisplay(tv);
    if (last && (last.mancheReveal || last.revealed) && Number(last.manche) >= manche) return last;
    await tv.waitForTimeout(200);
  }
  return last;
}

test('QUIZ: quattro manche, matrice risposte, punti, grafica e telemetria', async ({ browser }) => {
  test.setTimeout(420_000);
  const record: any = { gioco: 'QUIZ', quando: new Date().toISOString(), manche: [] };
  let table: Table | null = null;
  const contexts: BrowserContext[] = [];
  try {
    table = await openTable(browser, ['ROSSI', 'VERDI', 'BLU', 'GIALLI']);
    contexts.push(...table.contexts);
    const { tv, admin, phones } = table;

    // --- Lobby e telefono in quattro passi ---
    await hideDebug(tv);
    await snap(tv, 'quiz', '01-lobby', 'tv', '1280x720');
    await snap(phones[0], 'quiz', '01-lobby', 'tel', '390x844');
    const lobbyLayout = await layoutReport(tv, 40);
    const phoneLayout = await layoutReport(phones[0], 16);
    const style = await styleReport(tv);
    log(record, 'lobby', { lobbyLayout, phoneLayout, style, adminConnected: table.adminConnected });

    // --- Avvio dal TEST LOCALE ---
    expect(await startTestGame(admin, 'QUIZ')).toBe(true);
    await waitForTv(tv, 'QUIZ', 60_000);
    await tv.waitForTimeout(1200);
    await snap(tv, 'quiz', '02-intro', 'tv', '1280x720');
    const introPhone = await readPhone(phones[0]);
    await snap(phones[0], 'quiz', '02-intro', 'tel', '390x844');

    let expectedTotals = await readScores(tv);
    const answerStatuses: any[] = [];
    phones[3].on('response', async (response) => {
      if (!response.url().includes('/quiz/answer')) return;
      answerStatuses.push({ status: response.status(), body: await response.text().catch(() => '') });
    });
    for (let manche = 1; manche <= 4; manche += 1) {
      const opened = await Promise.all(phones.map((phone) => waitPhoneVoting(phone)));
      // Manche 2+: la domanda è a schermo ma la manche non è ancora aperta sul
      // server. Si prova il tocco «all'ultimo istante» proprio in questa finestra.
      let earlyAttempt: any = null;
      if (manche > 1) {
        const beforeOpen = await readDisplay(tv);
        if (beforeOpen?.isReading) {
          const before = answerStatuses.length;
          await clickOption(phones[3], 0);
          await phones[3].waitForTimeout(500);
          earlyAttempt = {
            reading: true,
            phone: await readPhone(phones[3]).then((state) => ({ blocked: state.blockedReason, answered: state.hasAnswered, text: state.text.slice(0, 160) })),
            rispostaServer: answerStatuses.slice(before).map((row) => row.status),
          };
        }
      }
      const openedForReal = await waitMancheOpen(tv, phones[0], manche);
      const display = await readDisplay(tv);
      const row: any = {
        manche,
        apertaSuTutti: opened,
        apertaDavvero: openedForReal,
        toccoInLettura: earlyAttempt,
        question: display?.question ?? null,
        options: display?.options ?? [],
        correctAnswer: display?.currentManche?.correctAnswer ?? null,
        maxPoints: display?.maxPoints ?? null,
        difficulty: display?.difficulty ?? null,
      };
      const options: string[] = display?.options ?? [];
      const correct = Math.max(0, options.indexOf(String(display?.currentManche?.correctAnswer ?? '')));
      row.correctIndex = correct;
      await snap(tv, 'quiz', `03-manche${manche}-domanda`, 'tv', '1280x720');
      await hideDebug(tv);
      await snap(phones[0], 'quiz', `03-manche${manche}-domanda`, 'tel', '390x844');

      // Risposte: 1 giusta, 2 sbagliata, 3 doppio tocco, 4 assente.
      const before = await readScores(tv);
      const wrong = (correct + 1) % Math.max(1, options.length);
      const touched = await clickOption(phones[0], correct);
      const touchedWrong = await clickOption(phones[1], wrong);
      const doubleFirst = await clickOption(phones[2], wrong);
      await phones[2].waitForTimeout(120);
      const doubleSecond = await clickOption(phones[2], correct);
      row.tocchi = { giusta: touched, sbagliata: touchedWrong, doppioPrimo: doubleFirst, doppioSecondo: doubleSecond };

      // Il cambio risposta: il telefono 1 torna sulla sbagliata.
      await phones[0].waitForTimeout(150);
      const changed = await clickOption(phones[0], wrong);
      row.cambioRispostaAccettato = changed;
      const sentState = await Promise.all(phones.map((phone) => readPhone(phone)));
      row.statoTelefoniDopoTocchi = sentState.map((state) => ({
        name: state.name,
        hasAnswered: state.hasAnswered,
        selected: state.selectedAnswer,
        gameState: state.gameState,
      }));

      // Doppio tocco / cambio: nessuna seconda risposta deve passare.
      const afterTaps = await readDisplay(tv);
      row.risposteRegistrate = afterTaps?.answers ?? [];

      // Uno risponde dopo il tempo: si aspetta la chiusura e si prova.
      const deadline = (display?.deadlineAt ?? 0) as number;
      if (deadline > 0) {
        const wait = Math.max(0, deadline - Date.now() + 600);
        await tv.waitForTimeout(Math.min(wait, 18_000));
      }
      const late = await clickOption(phones[3], correct);
      row.rispostaLate = late;
      const lateState = await readPhone(phones[3]);
      row.statoTelefonoLate = { hasAnswered: lateState.hasAnswered, blocked: lateState.blockedReason };

      const revealed = await waitReveal(tv, manche);
      row.revealed = Boolean(revealed?.mancheReveal || revealed?.revealed);
      row.correctAnswerMostrata = revealed?.correctAnswer ?? revealed?.currentManche?.correctAnswer ?? null;
      row.answersFinali = revealed?.answers ?? [];
      await hideDebug(tv);
      await snap(tv, 'quiz', `04-manche${manche}-reveal`, 'tv', '1280x720');
      await snap(phones[0], 'quiz', `04-manche${manche}-reveal`, 'tel', '390x844');

      const after = await readScores(tv);
      row.puntiPrima = before;
      row.puntiDopo = after;
      // Verifica: ogni squadra con risposta registrata ha il delta mostrato.
      const deltas = after.map((team) => ({
        name: team.playerName,
        delta: team.totalPoints - (before.find((old) => old.playerName === team.playerName)?.totalPoints ?? 0),
      }));
      row.deltaClassifica = deltas;
      const answerRows = (revealed?.answers ?? []).filter((answer: any) => answer.manche === manche - 1);
      const mismatches: string[] = [];
      for (const answer of answerRows) {
        const delta = deltas.find((entry) => entry.name === answer.playerName);
        if (delta && delta.delta !== answer.points) {
          mismatches.push(`${answer.playerName}: registrato ${answer.points}, classifica ${delta.delta}`);
        }
      }
      const absent = deltas.filter((entry) => !answerRows.some((answer: any) => answer.playerName === entry.name));
      row.assentiSenzaDelta = absent.filter((entry) => entry.delta !== 0).map((entry) => entry.name);
      row.discrepanze = mismatches;
      record.manche.push(row);
      log(record, 'ultimaManche', manche);
      expectedTotals = after;
    }

    // Fine round: la TV mostra la classifica del gioco o resta in attesa.
    const finale = await readTv(tv);
    record.finale = { phase: finale.phase, mode: finale.mode, text: finale.text.slice(0, 400), teams: finale.teams };
    await snap(tv, 'quiz', '05-finale', 'tv', '1280x720');

    // Classifica rapida voluta dalla regia.
    await admin.evaluate(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-admin-component'),
      );
      component?.showLeaderboard?.();
    });
    await tv.waitForTimeout(1500);
    const quick = await readTv(tv);
    record.classificaRapida = { visibile: quick.leaderboard, text: quick.text.slice(0, 500) };
    await hideDebug(tv);
    await snap(tv, 'quiz', '06-classifica-rapida', 'tv', '1280x720');

    // Pausa durante la classifica, poi ripresa.
    await admin.evaluate(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-admin-component'),
      );
      component?.toggleGamePause?.();
    });
    await tv.waitForTimeout(900);
    record.pausa = await readTv(tv).then((state) => ({ paused: state.paused, phase: state.phase }));
    await snap(tv, 'quiz', '07-pausa', 'tv', '1280x720');
    await admin.evaluate(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-admin-component'),
      );
      component?.resumeGame?.();
    });
    await tv.waitForTimeout(900);
    record.ripresa = await readTv(tv).then((state) => ({ paused: state.paused, phase: state.phase }));

    // Risoluzioni: TV 1920 e telefoni piccoli/larghi.
    await admin.evaluate(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-admin-component'),
      );
      component?.startTestGame?.('QUIZ');
    });
    await tv.waitForTimeout(2500);
    await resizeTv(tv, 1920, 1080);
    await hideDebug(tv);
    await snap(tv, 'quiz', '08-domanda', 'tv', '1920x1080');
    record.layout1920 = await layoutReport(tv, 40);

    const sizes: { label: string; width: number; height: number }[] = [
      { label: '360x640', width: 360, height: 640 },
      { label: '320x568', width: 320, height: 568 },
      { label: '412x915', width: 412, height: 915 },
    ];
    const small: any[] = [];
    for (const size of sizes) {
      await phones[0].setViewportSize({ width: size.width, height: size.height });
      await phones[0].waitForTimeout(700);
      await snap(phones[0], 'quiz', '09-domanda', 'tel', size.label);
      small.push({ size: size.label, layout: await layoutReport(phones[0], 16) });
    }
    record.telefoniPiccoli = small;
    await phones[0].setViewportSize({ width: 390, height: 844 });

    // Console, rete, payload.
    record.telemetria = {
      consoleErrors: table.logs.console.filter((row) => row.type === 'error').slice(0, 40),
      consoleWarnings: table.logs.console.filter((row) => row.type === 'warning').slice(0, 40),
      pageErrors: table.logs.pageErrors.slice(0, 20),
      failedRequests: table.logs.failed.slice(0, 20),
      wsFrames: { sent: table.logs.wsSent.length, received: table.logs.wsReceived.length },
    };
    const leaks = table.logs.wsReceived.filter((frame) => {
      const text = frame.toLowerCase();
      return /correct|corretta|soluzione/.test(text) && /telefono|verdi|rossi|blu|gialli/.test(frame);
    });
    record.telemetria.possibiliPerdite = leaks.slice(0, 6);

    // Fase finale del record.
    record.esito = 'completato';
  } catch (error) {
    record.esito = 'interrotto';
    record.errore = String((error as Error)?.message ?? error);
    throw error;
  } finally {
    log(record, 'chiuso', true);
    if (table) await closeTable(table);
  }
});

test('QUIZ: errori voluti — telefono ricaricato, TV ricaricata, pausa e ripresa, input fuori fase', async ({ browser }) => {
  test.setTimeout(300_000);
  const record: any = { gioco: 'QUIZ-errori', quando: new Date().toISOString() };
  let table: Table | null = null;
  try {
    table = await openTable(browser, ['AQUILA', 'ORSA', 'LUPO', 'VOLPE']);
    const { tv, admin, phones } = table;
    const out = `${DATA_ROOT}/quiz-errori.json`;
    const save = () => {
      mkdirSync(DATA_ROOT, { recursive: true });
      writeFileSync(out, JSON.stringify(record, null, 2));
    };

    await admin.evaluate(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-admin-component'),
      );
      component?.startTestGame?.('QUIZ');
    });
    await waitForTv(tv, 'QUIZ', 60_000);
    await Promise.all(phones.map((phone) => waitPhoneVoting(phone)));

    // Invio fuori fase: prima che la manche apra (subito dopo l'avvio).
    const early = await clickOption(phones[0], 0);
    record.invioPrimaDellaManche = { accettato: early };

    // Pausa a metà manche: i telefoni si bloccano, il timer si ferma.
    await admin.evaluate(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-admin-component'),
      );
      component?.toggleGamePause?.();
    });
    await tv.waitForTimeout(1200);
    const pausedTv = await readTv(tv);
    const pausedPhone = await readPhone(phones[1]);
    record.pausa = { tv: pausedTv.paused, phone: pausedPhone.paused, blocked: pausedPhone.blockedReason };
    await hideDebug(tv);
    await snap(tv, 'quiz', '10-pausa-domanda', 'tv', '1280x720');
    await snap(phones[1], 'quiz', '10-pausa-domanda', 'tel', '390x844');
    const clickPaused = await clickOption(phones[1], 1);
    record.toccoInPausa = clickPaused;

    await admin.evaluate(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-admin-component'),
      );
      component?.resumeGame?.();
    });
    await tv.waitForTimeout(1000);
    record.ripresa = await readTv(tv).then((state) => ({ paused: state.paused, mode: state.mode }));

    // Telefono ricaricato a metà manche: deve rientrare e mostrare la manche.
    const display = await readDisplay(tv);
    const correct = Math.max(0, (display?.options ?? []).indexOf(display?.currentManche?.correctAnswer ?? ''));
    await clickOption(phones[0], correct);
    await phones[2].reload({ waitUntil: 'domcontentloaded' });
    await phones[2].waitForTimeout(2500);
    const afterReload = await readPhone(phones[2]);
    record.telefonoRicaricato = {
      gameState: afterReload.gameState,
      questionType: afterReload.questionType,
      text: afterReload.text.slice(0, 250),
    };
    await snap(phones[2], 'quiz', '11-telefono-ricaricato', 'tel', '390x844');

    // TV ricaricata a metà manche: la pagina deve ricostruire la scena.
    await tv.reload({ waitUntil: 'domcontentloaded' });
    await tv.waitForTimeout(5000);
    const tvAfter = await readTv(tv);
    record.tvRicaricata = {
      mode: tvAfter.mode,
      phase: tvAfter.phase,
      text: tvAfter.text.slice(0, 300),
    };
    await hideDebug(tv);
    await snap(tv, 'quiz', '12-tv-ricaricata', 'tv', '1280x720');

    // Screenshot ruotato: telefono in orizzontale.
    await phones[0].setViewportSize({ width: 844, height: 390 });
    await phones[0].waitForTimeout(600);
    await snap(phones[0], 'quiz', '13-orizzontale', 'tel', '844x390');
    record.orizzontale = await layoutReport(phones[0], 16);
    await phones[0].setViewportSize({ width: 390, height: 844 });

    record.telemetria = {
      pageErrors: table.logs.pageErrors.slice(0, 20),
      consoleErrors: table.logs.console.filter((row) => row.type === 'error').slice(0, 30),
      failed: table.logs.failed.slice(0, 20),
    };
    record.esito = 'completato';
    save();
  } catch (error) {
    record.esito = 'interrotto';
    record.errore = String((error as Error)?.message ?? error);
    throw error;
  } finally {
    if (table) await closeTable(table);
  }
});
