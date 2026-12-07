import { writeFileSync, mkdirSync } from 'node:fs';
import { test, type Page } from 'playwright/test';
import {
  closeTable,
  DATA_ROOT,
  hideDebug,
  layoutReport,
  openTable,
  perf,
  readDisplay,
  readPhone,
  readScores,
  readTv,
  resizeTv,
  snap,
  startBonus,
  startTestGame,
  styleReport,
  tap,
  waitForTv,
  type Table,
} from './lib/bench';

/**
 * Campagna: un giro per ogni gioco e ogni bonus, dal TEST LOCALE della regia.
 *
 * Per ognuno: avvio, fasi (testo TV + dati di scena), tocchi generici dei
 * telefoni, verdetti della regia, screenshot, misure di layout e stile,
 * telemetria. Non si ferma al primo errore: annota e passa al gioco dopo.
 */

const SELECTORS = [
  '.quiz-grid .vote-btn',
  '.speed-tap-btn',
  '.speed-options button',
  '.speed-options .emoji-btn',
  '.speed-intruder button',
  '.buzz-button',
  '.buzz-btn',
  '.tennis-option',
  '.arena-grid .vote-btn',
  '.vote-btn',
  '.biglie-card',
  '.biglie-marble',
  '.azzardo-chip-stack',
  '.azzardo-stake',
  '.azzardo-confirm',
  '.azzardo-options button',
  '.casino-cell',
  '.casino-stand',
  '.casino-hit',
  '.bomba-cell',
  '.vote-btn',
  '.tl-confirm',
  '.timeline-confirm',
  '.cavallo-category',
  '.cavallo-option',
  '.karaoke-buzz',
  '.karaoke-btn',
  'app-karaoke-remote button',
  '.wheel-letter',
  '.wheel-buzz',
  '.image-buzz',
  '.blur-buzz',
  '.music-buzz',
  '.azzardo-option',
];

interface GamePlan {
  type: string;
  kind: 'game' | 'bonus';
  slug: string;
  seconds: number;
  animated?: boolean;
  verdicts?: boolean;
  mancheEvery?: number;
  note?: string;
}

const PLANS: GamePlan[] = [
  { type: 'MUSIC', kind: 'game', slug: 'musica', seconds: 95, mancheEvery: 20 },
  { type: 'IMAGE_BLUR', kind: 'game', slug: 'indovina-chi', seconds: 100, verdicts: true, mancheEvery: 22 },
  { type: 'WHEEL_OF_FORTUNE', kind: 'game', slug: 'ruota', seconds: 85, verdicts: true, mancheEvery: 30 },
  { type: 'TIMELINE', kind: 'game', slug: 'timeline', seconds: 55 },
  { type: 'TIME_BUZZER', kind: 'game', slug: 'time-buzzer', seconds: 90 },
  { type: 'TENNIS_BATTLE', kind: 'game', slug: 'tennis', seconds: 75, animated: true },
  { type: 'ULTIMA_SPIAGGIA', kind: 'game', slug: 'ultima-spiaggia', seconds: 55 },
  { type: 'ARENA', kind: 'game', slug: 'arena', seconds: 60, animated: true },
  { type: 'SPEED_RUSH', kind: 'game', slug: 'speed-rush', seconds: 65, animated: true },
  { type: 'AZZARDO', kind: 'game', slug: 'azzardo', seconds: 100, mancheEvery: 25 },
  { type: 'BOMBA', kind: 'game', slug: 'bomba', seconds: 95, animated: true },
  { type: 'BIGLIE', kind: 'game', slug: 'biglie', seconds: 95, animated: true },
  { type: 'KARAOKE', kind: 'bonus', slug: 'karaoke', seconds: 90, verdicts: true, mancheEvery: 25 },
  { type: 'SETTE_E_MEZZO', kind: 'bonus', slug: 'sette-e-mezzo', seconds: 55 },
  { type: 'CACCIA', kind: 'bonus', slug: 'caccia', seconds: 100, animated: true },
  { type: 'CAVALLO', kind: 'bonus', slug: 'cavallo', seconds: 70 },
  { type: 'CASINO', kind: 'bonus', slug: 'casino', seconds: 110, mancheEvery: 20 },
];

function save(path: string, value: unknown): void {
  mkdirSync(DATA_ROOT, { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2));
}

async function snapshot(tv: Page, phone: Page, plan: GamePlan, phase: string, res: string) {
  await hideDebug(tv);
  await snap(tv, plan.slug, phase, 'tv', res);
  await snap(phone, plan.slug, phase, 'tel', res === 'tv' ? '390x844' : res);
}

/** Un giro di tocchi su tutti i telefoni, come quattro giocatori che provano. */
async function autoPlay(phones: Page[]): Promise<string[]> {
  const touched: string[] = [];
  for (const phone of phones) {
    for (const selector of SELECTORS) {
      if (await tap(phone, [selector], 2)) {
        touched.push(selector);
        break;
      }
    }
  }
  return touched;
}

async function adminCall(admin: Page, method: string, ...args: any[]): Promise<any> {
  return admin
    .evaluate(
      ({ name, params }) => {
        const component: any = (window as any).ng?.getComponent(
          document.querySelector('app-admin-component'),
        );
        if (typeof component?.[name] !== 'function') return false;
        component[name](...params);
        return true;
      },
      { name: method, params: args },
    )
    .catch(() => false);
}

test('CAMPAGNA: tutti i giochi e i bonus dal TEST LOCALE', async ({ browser }) => {
  test.setTimeout(1_500_000);
  const table: Table = await openTable(browser, ['ATLANTE', 'BOREALE', 'CENTAURO', 'DELFINO']);
  const results: any[] = [];
  const out = `${DATA_ROOT}/campagna.json`;
  try {
    const { tv, admin, phones } = table;
    await hideDebug(tv);

    for (const plan of PLANS) {
      const record: any = { ...plan, quando: new Date().toISOString(), fasi: [] };
      const startedAt = Date.now();
      try {
        const scoresBefore = await readScores(tv);
        record.puntiPrima = scoresBefore;
        const started = plan.kind === 'bonus' ? await startBonus(admin, plan.type) : await startTestGame(admin, plan.type);
        record.avvioInviato = started;
        if (plan.kind === 'bonus') {
          const deadline = Date.now() + 45_000;
          while (Date.now() < deadline) {
            const state = await readTv(tv);
            if (state.bonus && state.bonusType === plan.type) break;
            await tv.waitForTimeout(300);
          }
          record.modoVisto = (await readTv(tv)).bonusType;
        } else {
          await waitForTv(tv, plan.type, 60_000);
          record.modoVisto = plan.type;
        }
        record.msAvvio = Date.now() - startedAt;

        let lastTvText = '';
        let lastPhoneText = '';
        let shotIndex = 0;
        let nextMancheAt = Date.now() + (plan.mancheEvery ?? 1e9) * 1000;
        const phaseDeadline = Date.now() + plan.seconds * 1000;
        let lastDisplay: any = null;

        while (Date.now() < phaseDeadline) {
          const [state, phoneState] = await Promise.all([readTv(tv), readPhone(phones[0])]);
          const display = await readDisplay(tv);
          lastDisplay = display;
          const signature = `${state.mode}|${state.bonusType}|${state.phase}|${state.rolling}|${phoneState.gameState}|${phoneState.questionType}`;
          const tvText = state.text.slice(0, 220);
          const phoneText = phoneState.text.slice(0, 160);
          const phaseChanged = tvText !== lastTvText || phoneText !== lastPhoneText;
          if (phaseChanged && (shotIndex < 5 || /REVEAL|FINALE|RISULTATO|CLASSIFICA/i.test(tvText))) {
            const label = `fase${String(shotIndex + 1).padStart(2, '0')}`;
            record.fasi.push({
              n: shotIndex + 1,
              t: Date.now() - startedAt,
              mode: state.mode,
              bonusType: state.bonusType,
              phase: state.phase,
              paused: state.paused,
              rolling: state.rolling,
              display: display
                ? {
                    manche: display.manche,
                    totale: display.totalManches,
                    revealed: display.revealed,
                    phase: display.phase,
                    question: display.question ?? display.prompt ?? null,
                    options: Array.isArray(display.options) ? display.options.slice(0, 6) : null,
                    correctAnswer: display.currentManche?.correctAnswer ?? display.correctAnswer ?? null,
                  }
                : null,
              tvText,
              phone: {
                gameState: phoneState.gameState,
                questionType: phoneState.questionType,
                roundActive: phoneState.roundActive,
                blocked: phoneState.blockedReason,
                manche: phoneState.manche,
                text: phoneText,
              },
              tvShot: await snap(tv, plan.slug, `${label}-tv`, 'tv', '1280x720').catch(() => null),
              phoneShot: await snap(phones[shotIndex % phones.length], plan.slug, `${label}-tel`, 'tel', '390x844').catch(() => null),
            });
            if (shotIndex === 1) {
              // Il secondo fotogramma è quello buono per il giro 1920.
              await resizeTv(tv, 1920, 1080);
              await hideDebug(tv);
              record.shot1920 = await snap(tv, plan.slug, `${label}-1920`, 'tv', '1920x1080');
              record.layout1920 = await layoutReport(tv, 40);
              await resizeTv(tv, 1280, 720);
            }
            lastTvText = tvText;
            lastPhoneText = phoneText;
            shotIndex += 1;
          }

          const touched = await autoPlay(phones);
          if (touched.length) record.ultimiTocchi = [...new Set(touched)];
          if (plan.verdicts) {
            // Alterna giusto/sbagliato come un presentatore che decide.
            if (plan.type === 'KARAOKE') {
              await adminCall(admin, 'judgeKaraoke', shotIndex % 2 === 0 ? 'CORRECT' : 'WRONG');
            } else {
              await adminCall(admin, shotIndex % 2 === 0 ? 'confirmCorrect' : 'confirmWrong');
            }
          }
          if (plan.mancheEvery && Date.now() >= nextMancheAt) {
            await adminCall(admin, 'nextManche');
            record.manchePremute = (record.manchePremute ?? 0) + 1;
            nextMancheAt = Date.now() + plan.mancheEvery * 1000;
          }
          if (state.mode !== plan.type && !(state.bonus && state.bonusType === plan.type)) {
            // Il gioco è già passato oltre (finale automatico): si chiude il giro.
            break;
          }
          await tv.waitForTimeout(700);
        }

        // Telefoni piccoli e larghi sull'ultima scena in onda.
        const sizeReports: any[] = [];
        for (const size of [
          { label: '360x640', width: 360, height: 640 },
          { label: '320x568', width: 320, height: 568 },
          { label: '412x915', width: 412, height: 915 },
        ]) {
          await phones[1].setViewportSize({ width: size.width, height: size.height });
          await phones[1].waitForTimeout(500);
          sizeReports.push({
            size: size.label,
            layout: await layoutReport(phones[1], 16),
            shot: await snap(phones[1], plan.slug, 'telefono', 'tel', size.label),
          });
        }
        record.telefoni = sizeReports;
        await phones[1].setViewportSize({ width: 390, height: 844 });

        await resizeTv(tv, 1920, 1080);
        record.layoutTv1920 = await layoutReport(tv, 40);
        await resizeTv(tv, 1280, 720);
        record.layoutTv1280 = await layoutReport(tv, 40);
        record.style = await styleReport(tv);
        record.puntiDopo = await readScores(tv);
        record.displayFinale = lastDisplay
          ? {
              manche: lastDisplay.manche,
              phase: lastDisplay.phase,
              revealed: lastDisplay.revealed,
              scores: lastDisplay.scores ?? lastDisplay.teams ?? null,
            }
          : null;
        if (plan.animated) {
          const client = await tv.context().newCDPSession(tv);
          await client.send('Emulation.setCPUThrottlingRate', { rate: 4 }).catch(() => undefined);
          record.perf = await perf(tv, 4000);
          await client.send('Emulation.setCPUThrottlingRate', { rate: 1 }).catch(() => undefined);
        }
        record.esito = 'completato';
      } catch (error) {
        record.esito = 'errore';
        record.errore = String((error as Error)?.message ?? error);
      }
      results.push(record);
      save(out, { aggiornato: new Date().toISOString(), results });
      // Chiude il gioco in corso prima del prossimo: si riparte da fermo.
      await adminCall(admin, 'resumeGame').catch(() => false);
    }

    // --- Bonus CACCIA: la sua rotta telefono dedicata ---
    const caccia: any = { type: 'CACCIA-ROUTE', esito: 'da fare' };
    try {
      await startBonus(admin, 'CACCIA');
      await tv.waitForTimeout(2500);
      for (const [index, phone] of phones.entries()) {
        await phone.goto(`/caccia/play?game=${table.gameId}&player=CACCIA-${index + 1}`, {
          waitUntil: 'domcontentloaded',
        });
        await phone.getByRole('button', { name: 'DONNA' }).click({ timeout: 20_000 }).catch(() => undefined);
        await phone.getByRole('button', { name: 'ENTRA IN LOBBY' }).click({ timeout: 10_000 }).catch(() => undefined);
      }
      caccia.telefoniInLobby = true;
      await tv.waitForTimeout(1500);
      await hideDebug(tv);
      caccia.shotTv = await snap(tv, 'caccia', 'lobby-route', 'tv', '1280x720');
      caccia.shotTel = await snap(phones[0], 'caccia', 'lobby-route', 'tel', '390x844');
      caccia.layoutPhone = await layoutReport(phones[0], 16);
      caccia.esito = 'completato';
    } catch (error) {
      caccia.esito = 'errore';
      caccia.errore = String((error as Error)?.message ?? error);
    }
    results.push(caccia);
    save(out, { aggiornato: new Date().toISOString(), results });

    // Telemetria globale del giro.
    save(`${DATA_ROOT}/campagna-telemetria.json`, {
      consoleErrors: table.logs.console.filter((row) => row.type === 'error').slice(0, 200),
      consoleWarnings: table.logs.console.filter((row) => row.type === 'warning').slice(0, 100),
      pageErrors: table.logs.pageErrors.slice(0, 60),
      failed: table.logs.failed.slice(0, 60),
      wsSent: table.logs.wsSent.length,
      wsReceived: table.logs.wsReceived.length,
      wsSample: table.logs.wsReceived.slice(0, 5),
    });
  } finally {
    await closeTable(table);
  }
});
