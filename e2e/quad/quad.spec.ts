import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from 'playwright/test';
import {
  closeTable,
  createGame,
  emptyLogs,
  hideDebug,
  issuePairingCode,
  openTv,
  pairAdmin,
  readDisplay,
  readPhone,
  readTv,
  startBonus,
  startTestGame,
  tap,
  waitForTv,
  watch,
  type Table,
} from '../autotest/lib/bench';

/**
 * Sonda della regia quad.
 *
 * Apre le stesse cinque superfici di `apps/frontend/public/quad.html` — TV
 * 1280×720, regia 1280×800, tre telefoni 390×844 — sulle rotte vere, e misura
 * quello che `quad.html` non può mostrare: errori e avvisi a console, errori di
 * pagina, richieste fallite. Scrive il referto in `docs/quad/<data>/`.
 *
 * Differenza dichiarata da quad.html: la regia qui è già accoppiata (serve per
 * avviare un gioco) e ogni telefono ha un contesto separato invece del
 * sottodominio `anna.localhost`. Rotte, viewport e flusso sono gli stessi.
 *
 * Uso:
 *   npm run quad:sonda                      → solo lobby
 *   QUAD_GIOCO=QUIZ npm run quad:sonda      → avvia il gioco dal TEST LOCALE
 *   QUAD_BONUS=CAVALLO npm run quad:sonda   → avvia il bonus
 *
 * Esce con codice 1 se una superficie ha un errore a console o un pageerror.
 * Gli avvisi sono registrati, non fanno fallire: sono la lista di lavoro.
 */

const ROOT = 'docs/quad';

/** Tocchi generici sui telefoni durante un gioco: gli stessi selettori della campagna. */
const SELECTORS = [
  '.quiz-grid .vote-btn',
  '.speed-tap-btn',
  '.speed-options button',
  '.buzz-button',
  '.buzz-btn',
  '.tennis-option',
  '.arena-grid .vote-btn',
  '.vote-btn',
  '.biglie-card',
  '.azzardo-chip-stack',
  '.azzardo-stake',
  '.casino-cell',
  '.bomba-cell',
  '.tl-confirm',
  '.timeline-confirm',
  '.cavallo-category',
  '.cavallo-option',
  '.karaoke-buzz',
  '.wheel-letter',
  '.wheel-buzz',
];

interface Superficie {
  nome: 'tv' | 'regia' | 'anna' | 'bruno' | 'carlo';
  etichetta: string;
  viewport: string;
}

const SUPERFICI: Superficie[] = [
  { nome: 'tv', etichetta: 'TV', viewport: '1280x720' },
  { nome: 'regia', etichetta: 'ADMIN', viewport: '1280x800' },
  { nome: 'anna', etichetta: 'REMOTE · Anna', viewport: '390x844' },
  { nome: 'bruno', etichetta: 'REMOTE · Bruno', viewport: '390x844' },
  { nome: 'carlo', etichetta: 'REMOTE · Carlo', viewport: '390x844' },
];

function stamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

/**
 * Prova del telefono: TOCCA QUI, «SÌ», PRONTO. Senza, il primo round resta
 * fermo per tutte le squadre (lo dice anche la regia). In quad.html la fa
 * l'utente, quindi la sonda la fa per lui.
 */
async function completaProva(page: Page): Promise<void> {
  const tocca = page.getByRole('button', { name: 'TOCCA QUI' });
  if (await tocca.waitFor({ state: 'visible', timeout: 25_000 }).then(() => true).catch(() => false)) {
    await tocca.click({ force: true }).catch(() => undefined);
  }
  const si = page.getByRole('button', { name: /^SÌ$/ });
  if (await si.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true).catch(() => false)) {
    await si.click({ force: true }).catch(() => undefined);
  }
  await page.locator('.ready-screen').waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined);
}

test('SONDA quad: TV, regia e tre telefoni — console, pagina, rete', async ({ browser }) => {
  test.setTimeout(300_000);
  const cartella = `${ROOT}/${stamp()}`;
  mkdirSync(cartella, { recursive: true });

  const logs = emptyLogs();
  const contexts: any[] = [];
  const screenshot: string[] = [];
  const gameId = await createGame();

  const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  contexts.push(tvContext);
  const tv = await tvContext.newPage();
  watch(tv, logs, 'tv');
  await openTv(tv, gameId);

  const code = await issuePairingCode(gameId);

  const adminContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  contexts.push(adminContext);
  const admin = await adminContext.newPage();
  watch(admin, logs, 'regia');
  const adminConnected = await pairAdmin(admin, gameId, code);

  const phones: Record<string, any> = {};
  for (const nome of ['anna', 'bruno', 'carlo']) {
    // Come un riquadro di quad.html: 390×844 in un browser desktop, quindi
    // nessun emulatore iPhone e nessun tocco simulato.
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: false,
      hasTouch: false,
    });
    contexts.push(context);
    const page = await context.newPage();
    watch(page, logs, nome);
    await page.goto(`/play?quad=1&nickname=${nome.toUpperCase()}&game=${gameId}`);
    phones[nome] = page;
  }
  // Dopo l'ingresso arriva la prova del telefono: la sala vera è dopo.
  await Promise.all(['anna', 'bruno', 'carlo'].map((nome) => completaProva(phones[nome])));

  await hideDebug(tv);
  const scatta = async (page: any, nome: string, fase: string) => {
    const percorso = `${cartella}/${fase}-${nome}.png`;
    await page.screenshot({ path: percorso, animations: 'disabled', timeout: 20_000 }).catch(() => undefined);
    screenshot.push(percorso);
  };
  for (const s of SUPERFICI) {
    const page = s.nome === 'tv' ? tv : s.nome === 'regia' ? admin : phones[s.nome];
    await scatta(page, s.nome, 'lobby');
  }

  const tabella: Table = { gameId, tv, admin, phones: Object.values(phones), contexts, logs, adminConnected };

  const avvio = process.env.QUAD_GIOCO || '';
  const bonus = process.env.QUAD_BONUS || '';
  const esecuzione: any = { avvio: avvio || bonus || null, vite: null, errore: null };
  try {
    if (avvio || bonus) {
      const inviato = bonus ? await startBonus(admin, bonus) : await startTestGame(admin, avvio);
      esecuzione.inviato = inviato;
      if (bonus) {
        const scadenza = Date.now() + 45_000;
        while (Date.now() < scadenza) {
          const stato = await readTv(tv);
          if (stato.bonus && stato.bonusType === bonus) break;
          await tv.waitForTimeout(300);
        }
        esecuzione.visto = (await readTv(tv)).bonusType;
      } else {
        await waitForTv(tv, avvio, 60_000);
        esecuzione.visto = avvio;
      }
      for (const nome of ['anna', 'bruno', 'carlo']) {
        await phones[nome]
          .locator('.header-round')
          .waitFor({ state: 'visible', timeout: 20_000 })
          .catch(() => undefined);
      }
      // L'estrazione della manche e l'apertura dei tasti stanno dentro i primi
      // secondi: con una finestra corta i telefoni restano a «round-intro».
      const durata = (Number(process.env.QUAD_SECONDI) || 30) * 1_000;
      const inizio = Date.now();
      const fine = inizio + durata;
      const stati: any[] = [];
      while (Date.now() < fine) {
        for (const nome of ['anna', 'bruno', 'carlo']) {
          await tap(phones[nome], SELECTORS, 3).catch(() => undefined);
        }
        // Traccia di gioco: cosa vede la TV e cosa vede ogni telefono.
        const stato = await readTv(tv);
        const scena = await readDisplay(tv).catch(() => null);
        const riga: any = {
          t: Date.now() - inizio,
          tv: {
            fase: stato.phase,
            gioco: stato.mode,
            manche: scena?.manche ?? null,
            lettura: scena?.isReading ?? null,
            reveal: Boolean(scena?.revealed || scena?.mancheReveal),
            secondi: scena?.deadlineAt ? Math.max(0, Math.round((scena.deadlineAt - Date.now()) / 1000)) : null,
          },
          telefoni: {},
        };
        for (const nome of ['anna', 'bruno', 'carlo']) {
          const cella = await readPhone(phones[nome]).catch(() => null);
          riga.telefoni[nome] = cella
            ? { stato: cella.gameState, tipo: cella.questionType, attivo: cella.roundActive, blocco: cella.blockedReason }
            : null;
        }
        stati.push(riga);
        await tv.waitForTimeout(1_500);
      }
      esecuzione.stati = stati;
      await hideDebug(tv);
      for (const s of SUPERFICI) {
        const page = s.nome === 'tv' ? tv : s.nome === 'regia' ? admin : phones[s.nome];
        await scatta(page, s.nome, 'gioco');
      }
      esecuzione.vite = true;
      esecuzione.testoTv = (await readTv(tv)).text.slice(0, 240);
      esecuzione.telefoni = {};
      for (const nome of ['anna', 'bruno', 'carlo']) {
        esecuzione.telefoni[nome] = await phones[nome]
          .locator('body')
          .innerText()
          .then((testo: string) => testo.replace(/\s+/g, ' ').slice(0, 160))
          .catch(() => '');
      }
    }
  } catch (error) {
    esecuzione.errore = String((error as Error)?.message ?? error);
  }

  // --- Referto ---
  const perSuperficie = SUPERFICI.map((s) => {
    const console = logs.console.filter((riga) => riga.text.startsWith(`${s.nome}: `));
    const pageErrors = logs.pageErrors.filter((riga) => riga.startsWith(`${s.nome}: `));
    return {
      nome: s.nome,
      etichetta: s.etichetta,
      viewport: s.viewport,
      consoleErrori: console.filter((riga) => riga.type === 'error').length,
      consoleAvvisi: console.filter((riga) => riga.type === 'warning').length,
      pageErrors: pageErrors.length,
      richiesteFallite: logs.failed.filter((riga) => riga.url.startsWith(`${s.nome}: `)).length,
    };
  });

  const errori = [
    ...logs.console
      .filter((riga) => riga.type === 'error')
      .map((riga) => ({ tipo: 'console.error', testo: riga.text })),
    ...logs.pageErrors.map((testo) => ({ tipo: 'pageerror', testo })),
  ];
  const avvisi = logs.console
    .filter((riga) => riga.type === 'warning')
    .map((riga) => ({ tipo: 'console.warning', testo: riga.text }));

  const referto = {
    quando: new Date().toISOString(),
    partita: gameId,
    regiaAccoppiata: adminConnected,
    avvio,
    bonus,
    esecuzione,
    superfici: perSuperficie,
    errori,
    avvisi,
    richiesteFallite: logs.failed.slice(0, 100),
    screenshot,
  };
  writeFileSync(`${cartella}/report.json`, JSON.stringify(referto, null, 2));

  const riassunto = perSuperficie
    .map((s) => `${s.etichetta}: ${s.consoleErrori} errori, ${s.consoleAvvisi} avvisi, ${s.pageErrors} pageerror`)
    .join(' · ');
  console.log(`\nQUAD SONDA — ${cartella}\n${riassunto}`);
  if (avvisi.length) console.log(`Avvisi: ${JSON.stringify(avvisi.slice(0, 20), null, 2)}`);
  if (errori.length) console.log(`Errori: ${JSON.stringify(errori.slice(0, 20), null, 2)}`);

  await closeTable(tabella);
  expect(errori, `errori a console/pageerror: vedi ${cartella}/report.json`).toHaveLength(0);
});
