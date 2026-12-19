import { mkdirSync, writeFileSync } from 'node:fs';
import { test, type Page } from 'playwright/test';
import {
  closeTable,
  DATA_ROOT,
  hideDebug,
  layoutReport,
  openTable,
  readDisplay,
  readPhone,
  readScores,
  readTv,
  snap,
  startTestGame,
  waitForTv,
  type Table,
} from './lib/bench';

/**
 * Mirati sulle prenotazioni e sul Time Buzzer.
 *
 * Musica: due telefoni prenotano quasi insieme, chi vince, cosa vede chi
 * perde, prenotazione ripetuta, giusto/sbagliato, malus del secondo ascolto.
 * Indovina chi e Ruota: prenotazione, verdetto, punti proporzionali al tempo.
 * Time Buzzer: un telefono centra il bersaglio, uno tardi, uno presto, uno non
 * preme; confronto dei punti con la regola.
 */

function save(path: string, value: unknown): void {
  mkdirSync(DATA_ROOT, { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2));
}

async function clickBuzz(phone: Page): Promise<boolean> {
  const button = phone.locator('.buzz-button').first();
  if (!(await button.isVisible().catch(() => false))) return false;
  if (await button.isDisabled().catch(() => false)) return false;
  await button.click({ force: true }).catch(() => undefined);
  return true;
}

async function waitBuzzReady(phone: Page, timeoutMs = 15_000): Promise<boolean> {
  const button = phone.locator('.buzz-button').first();
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await button.isVisible().catch(() => false)
      && !(await button.isDisabled().catch(() => true))) {
      return true;
    }
    await phone.waitForTimeout(100);
  }
  return false;
}

async function waitDisplay(tv: Page, predicate: (display: any) => boolean, timeoutMs = 30_000): Promise<any> {
  const deadline = Date.now() + timeoutMs;
  let last: any = null;
  while (Date.now() < deadline) {
    last = await readDisplay(tv);
    if (last && predicate(last)) return last;
    await tv.waitForTimeout(100);
  }
  return last;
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

async function deltaScores(tv: Page, before: { playerName: string; totalPoints: number }[]): Promise<any[]> {
  const after = await readScores(tv);
  return after.map((team) => ({
    name: team.playerName,
    delta: team.totalPoints - (before.find((old) => old.playerName === team.playerName)?.totalPoints ?? 0),
    total: team.totalPoints,
  }));
}

test('PRENOTAZIONI: Musica, Indovina chi, Ruota', async ({ browser }) => {
  test.setTimeout(600_000);
  const record: any = { quando: new Date().toISOString(), musica: [], indovinaChi: [], ruota: [] };
  const table: Table = await openTable(browser, ['PREN-A', 'PREN-B', 'PREN-C', 'PREN-D']);
  try {
    const { tv, admin, phones } = table;
    await hideDebug(tv);

    // ---------------------------------------------------------------- MUSICA
    await startTestGame(admin, 'MUSIC');
    await waitForTv(tv, 'MUSIC', 60_000);
    for (let manche = 1; manche <= 5; manche += 1) {
      const row: any = { manche };
      // Musica non ha una fase «BUZZ»: il tasto è armato in LISTEN con
      // `buzzing` vero. Aspettare una fase inesistente faceva scadere
      // l'ascolto prima del clic.
      const buzzPhase = await waitDisplay(
        tv,
        (display) => display.phase === 'LISTEN' && display.buzzing === true
          && Number(display.manche) === manche,
        35_000,
      );
      row.fasePrenotazione = buzzPhase?.phase ?? null;
      row.puntiAscolto = buzzPhase?.points ?? null;
      row.ascolto = buzzPhase?.listen ?? buzzPhase?.listenIndex ?? null;
      const before = await readScores(tv);
      if (manche === 1) {
        // Due telefoni quasi insieme: 0 ms di scarto, entrambi col tasto armato.
        await Promise.all([waitBuzzReady(phones[0]), waitBuzzReady(phones[1])]);
        await Promise.all([clickBuzz(phones[0]), clickBuzz(phones[1])]);
        await tv.waitForTimeout(700);
        const afterBuzz = await readDisplay(tv);
        row.vincitore = afterBuzz?.buzzedPlayer ?? null;
        row.prenotazioniRegistrate = afterBuzz?.buzzedPlayer ? 1 : 0;
        // Chi perde passa alla schermata d'attesa: il pulsante sparisce.
        // Se resta in pagina, deve essere disabilitato.
        const loserBuzz = phones[1].locator('.buzz-button').first();
        row.perdenteBottoneDisabilitato = (await loserBuzz.count()) === 0
          ? true
          : await loserBuzz.isDisabled({ timeout: 1000 }).catch(() => null);
        // Prenotazione ripetuta dallo stesso telefono e dall'altro.
        row.ripetizioneVincitore = await clickBuzz(phones[0]);
        row.ripetizionePerdente = await clickBuzz(phones[2]);
        await tv.waitForTimeout(500);
        row.vincitoreDopoRipetizioni = (await readDisplay(tv))?.buzzedPlayer ?? null;
        await adminCall(admin, 'confirmWrong');
        await tv.waitForTimeout(1200);
        const secondListen = await waitDisplay(tv, (display) => display.phase === 'LISTEN', 12_000);
        row.dopoSbagliata = {
          phase: secondListen?.phase,
          points: secondListen?.points,
          buzzedPlayer: secondListen?.buzzedPlayer,
          wrongPlayers: secondListen?.wrongPlayers,
        };
        await hideDebug(tv);
        await snap(tv, 'musica', 'prenotazione-sbagliata', 'tv', '1280x720');
        row.deltaDopoSbagliata = await deltaScores(tv, before);
      } else if (manche === 2) {
        // Al secondo ascolto prenota il terzo telefono: giusto = +100.
        row.fase = (await readDisplay(tv))?.phase;
        await waitBuzzReady(phones[2]);
        row.prenotato = await clickBuzz(phones[2]);
        await tv.waitForTimeout(600);
        row.vincitore = (await readDisplay(tv))?.buzzedPlayer ?? null;
        await adminCall(admin, 'confirmCorrect');
        await tv.waitForTimeout(1500);
        row.deltaDopoGiusta = await deltaScores(tv, before);
        await hideDebug(tv);
        await snap(tv, 'musica', 'prenotazione-giusta', 'tv', '1280x720');
      } else if (manche === 3) {
        await waitBuzzReady(phones[3]);
        row.prenotato = await clickBuzz(phones[3]);
        await tv.waitForTimeout(600);
        row.vincitore = (await readDisplay(tv))?.buzzedPlayer ?? null;
        await adminCall(admin, 'confirmWrong');
        await tv.waitForTimeout(800);
        row.deltaDopoSbagliata = await deltaScores(tv, before);
      } else if (manche === 4) {
        // Nessuno prenota: si lascia scadere l'ascolto (max 12 s).
        row.nessunaPrenotazione = true;
        const beforeAbsent = await readScores(tv);
        await tv.waitForTimeout(16_000);
        row.deltaSenzaRisposta = await deltaScores(tv, beforeAbsent);
      } else {
        // Prenotazione e refresh del telefono mentre ha il microfono.
        await waitBuzzReady(phones[0]);
        row.prenotato = await clickBuzz(phones[0]);
        await tv.waitForTimeout(600);
        row.vincitore = (await readDisplay(tv))?.buzzedPlayer ?? null;
        await phones[0].reload({ waitUntil: 'domcontentloaded' });
        await phones[0].waitForTimeout(2500);
        row.dopoRefresh = await readPhone(phones[0]).then((state) => ({
          gameState: state.gameState,
          text: state.text.slice(0, 200),
        }));
        await adminCall(admin, 'confirmCorrect');
        await tv.waitForTimeout(1200);
        row.deltaDopoRefresh = await deltaScores(tv, before);
      }
      record.musica.push(row);
      save(`${DATA_ROOT}/mirati-musica.json`, record);
      // Avanza alla manche dopo, se il gioco non l'ha già fatto.
      if (manche < 5) {
        if (manche === 2) {
          // Dopo una risposta giusta la TV apre da sola la manche 3 alla fine
          // del reveal (NF-02: 16 s + 1,8 s di fade + 1,5 s di respiro): non
          // chiamare nextManche, o il timer del reveal manda uno START_VOTING
          // in ritardo e azzera la prenotazione della manche 3.
          await waitDisplay(
            tv,
            (display) => display.phase === 'LISTEN' && display.buzzing === true
              && Number(display.manche) === 3,
            30_000,
          );
          await tv.waitForTimeout(300);
        } else {
          await waitDisplay(
            tv,
            (display) => display.phase === 'LISTEN' && !display.buzzedPlayer,
            8_000,
          );
          await adminCall(admin, 'nextManche');
          await waitDisplay(
            tv,
            (display) => display.phase === 'LISTEN' && display.buzzing === true
              && Number(display.manche) === manche + 1,
            8_000,
          );
          await tv.waitForTimeout(300);
        }
      }
    }

    // ----------------------------------------------------------- INDOVINA CHI
    await startTestGame(admin, 'IMAGE_BLUR');
    await waitForTv(tv, 'IMAGE_BLUR', 60_000);
    for (let manche = 1; manche <= 4; manche += 1) {
      const row: any = { manche };
      const opened = await waitDisplay(
        tv,
        (display) => display.blurAmount !== undefined && Number(display.manche) === manche,
        25_000,
      );
      row.aperta = Boolean(opened);
      row.manchePoints = opened?.manchePoints ?? null;
      row.blurIniziale = opened?.blurAmount ?? null;
      const before = await readScores(tv);
      if (manche === 1) {
        // L'ingresso in scena fa 10 s di pre-gioco: il tasto si arma solo dopo.
        await waitBuzzReady(phones[0], 20_000);
        row.prenotato = await clickBuzz(phones[0]);
        await tv.waitForTimeout(500);
        row.vincitore = (await readDisplay(tv))?.buzzedPlayer ?? null;
        await adminCall(admin, 'confirmCorrect');
        await tv.waitForTimeout(1200);
        row.delta = await deltaScores(tv, before);
        await hideDebug(tv);
        await snap(tv, 'indovina-chi', 'buzz-giusto', 'tv', '1280x720');
      } else if (manche === 2) {
        await tv.waitForTimeout(5000);
        await waitBuzzReady(phones[1]);
        row.prenotato = await clickBuzz(phones[1]);
        await tv.waitForTimeout(500);
        row.vincitore = (await readDisplay(tv))?.buzzedPlayer ?? null;
        await adminCall(admin, 'confirmWrong');
        await tv.waitForTimeout(1200);
        row.delta = await deltaScores(tv, before);
      } else if (manche === 3) {
        await Promise.all([waitBuzzReady(phones[2]), waitBuzzReady(phones[3])]);
        await Promise.all([clickBuzz(phones[2]), clickBuzz(phones[3])]);
        await tv.waitForTimeout(700);
        row.vincitore = (await readDisplay(tv))?.buzzedPlayer ?? null;
        row.delta = await deltaScores(tv, before);
      } else {
        // Regia che conferma senza prenotazione: non deve assegnare nulla.
        await adminCall(admin, 'confirmCorrect');
        await tv.waitForTimeout(800);
        row.deltaSenzaPrenotazione = await deltaScores(tv, before);
      }
      record.indovinaChi.push(row);
      save(`${DATA_ROOT}/mirati-indovina-chi.json`, record);
      if (manche < 4) {
        if (manche === 1) {
          // Dopo la conferma giusta la TV passa da sola alla manche 2 dopo il
          // reveal (6 s): chiamare nextManche prima lascia un timer in ritardo
          // che salta alla manche 3 e falsa sfocatura e prenotazioni.
          await waitDisplay(
            tv,
            (display) => Number(display.manche) === 2 && display.blurAmount !== undefined,
            12_000,
          );
          await tv.waitForTimeout(300);
        } else {
          await waitDisplay(
            tv,
            (display) => Number(display.manche) === manche && !display.buzzedPlayer,
            6_000,
          );
          await adminCall(admin, 'nextManche');
          await waitDisplay(
            tv,
            (display) => Number(display.manche) === manche + 1 && display.blurAmount !== undefined,
            8_000,
          );
          await tv.waitForTimeout(300);
        }
      }
    }

    // ------------------------------------------------------------------ RUOTA
    await startTestGame(admin, 'WHEEL_OF_FORTUNE');
    await waitForTv(tv, 'WHEEL_OF_FORTUNE', 60_000);
    for (let manche = 1; manche <= 2; manche += 1) {
      const row: any = { manche };
      const opened = await waitDisplay(tv, (display) => display.phase !== undefined, 30_000);
      row.faseIniziale = opened?.phase ?? null;
      const before = await readScores(tv);
      await tv.waitForTimeout(2500);
      row.prenotato = await clickBuzz(phones[0]);
      await tv.waitForTimeout(600);
      row.vincitore = (await readDisplay(tv))?.buzzedPlayer ?? null;
      if (manche === 1) await adminCall(admin, 'confirmCorrect');
      else await adminCall(admin, 'confirmWrong');
      await tv.waitForTimeout(1400);
      row.delta = await deltaScores(tv, before);
      await hideDebug(tv);
      await snap(tv, 'ruota', 'prenotazione', 'tv', '1280x720');
      record.ruota.push(row);
      save(`${DATA_ROOT}/mirati-ruota.json`, record);
      if (manche < 2) {
        await adminCall(admin, 'nextManche');
        await tv.waitForTimeout(900);
      }
    }

    record.layoutFinale = await layoutReport(tv, 40);
    record.esito = 'completato';
  } catch (error) {
    record.esito = 'errore';
    record.errore = String((error as Error)?.message ?? error);
    throw error;
  } finally {
    save(`${DATA_ROOT}/mirati-prenotazioni.json`, record);
    await closeTable(table);
  }
});

test('TIME BUZZER: perfetto, tardi, presto, assente', async ({ browser }) => {
  test.setTimeout(420_000);
  const record: any = { quando: new Date().toISOString(), manche: [] };
  const table: Table = await openTable(browser, ['BUZ-A', 'BUZ-B', 'BUZ-C', 'BUZ-D']);
  try {
    const { tv, admin, phones } = table;
    await hideDebug(tv);
    await startTestGame(admin, 'TIME_BUZZER');
    await waitForTv(tv, 'TIME_BUZZER', 60_000);

    const readBuzz = (phone: Page) =>
      phone.evaluate(() => {
        const component: any = (window as any).ng?.getComponent(
          document.querySelector('app-remote-component'),
        );
        return {
          phase: component?.buzzPhase?.() ?? null,
          target: Number(component?.buzzTargetMs?.() ?? 0),
          manche: Number(component?.buzzManche?.() ?? 0),
          eliminated: Boolean(component?.buzzEliminated?.()),
        };
      });

    for (let manche = 1; manche <= 3; manche += 1) {
      const row: any = { manche };
      const running = await waitDisplay(tv, (display) => display.phase === 'running', 60_000);
      row.bersaglio = running?.targetMs ?? null;
      row.mancheTv = running?.manche ?? null;
      const before = await readScores(tv);
      // Il via sul telefono e l'istante di rilevazione: il perfetto si gioca
      // sul bersaglio dichiarato, con la latenza misurata qui.
      const detectedAt = Date.now();
      const states = await Promise.all(phones.map((phone) => readBuzz(phone)));
      row.statoTelefoni = states;
      if (manche === 1) {
        // A centra il bersaglio: attesa target meno il ritardo di rilevazione.
        const target = row.bersaglio ?? 10000;
        const elapsed = Date.now() - detectedAt;
        await tv.waitForTimeout(Math.max(0, target - elapsed - 20));
        await phones[0].locator('.buzz-btn').click({ force: true }).catch(() => undefined);
        // B arriva 400 ms dopo il bersaglio.
        await tv.waitForTimeout(420);
        await phones[1].locator('.buzz-btn').click({ force: true }).catch(() => undefined);
        // C si ferma 600 ms prima del bersaglio.
        row.prestoBersaglio = target;
      } else if (manche === 2) {
        const target = row.bersaglio ?? 10000;
        await tv.waitForTimeout(Math.max(0, target - 700));
        await phones[2].locator('.buzz-btn').click({ force: true }).catch(() => undefined);
        await tv.waitForTimeout(500);
        await phones[0].locator('.buzz-btn').click({ force: true }).catch(() => undefined);
      } else {
        // Manche 3: nessuno preme.
      }
      const reveal = await waitDisplay(tv, (display) => display.phase === 'reveal' || Boolean(display.reveal), 30_000);
      row.reveal = reveal?.reveal ?? null;
      row.guess = reveal?.guesses ?? null;
      row.delta = await deltaScores(tv, before);
      await hideDebug(tv);
      await snap(tv, 'time-buzzer', `manche${manche}-reveal`, 'tv', '1280x720');
      record.manche.push(row);
      save(`${DATA_ROOT}/mirati-time-buzzer.json`, record);
      if (manche < 3) {
        await adminCall(admin, 'nextManche');
        await tv.waitForTimeout(1200);
      }
    }
    record.esito = 'completato';
  } catch (error) {
    record.esito = 'errore';
    record.errore = String((error as Error)?.message ?? error);
    throw error;
  } finally {
    save(`${DATA_ROOT}/mirati-time-buzzer.json`, record);
    await closeTable(table);
  }
});
