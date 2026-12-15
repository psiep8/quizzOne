import { existsSync, mkdirSync } from 'node:fs';
import { devices, expect, test, type Browser, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from '../ports';
import { bootstrapTvToken, joinPhone, openAdminTab, openTv, pairAdmin, pairingCode } from '../tv-bootstrap';
import { SCHEDULE, scheduledModes } from '../../apps/frontend/src/app/shared/schedule';
import { BONUS_LABELS, BONUS_TYPES } from '../../apps/frontend/src/app/shared/enums/bonus-type';

/**
 * Foto vere del manuale — una TV e un telefono per OGNI gioco e per OGNI bonus.
 *
 * Non si recita: la partita si gioca davvero, con la scaletta vera, la regia
 * accoppiata e un telefono iPhone 14 a 390×844 nello stesso istante. Niente
 * route `/demo`, niente fixture: le foto sono quelle che il pubblico vede.
 *
 * Come `partita.spec.ts` sta in `e2e/foto/`, fuori dal giro pieno.
 *
 *   E2E_STATIC=1 E2E_SKIP_BUILD=1 npx playwright test e2e/foto/manuale.spec.ts
 *
 * Le foto finiscono in `docs/screens/manuale/` con nomi stabili:
 * `<voce>-tv.png`, `<voce>-telefono.png` e, dove il flusso lo mostra,
 * `<voce>-reveal.png`. Il test fallisce se una voce di `scheduledModes()` o di
 * `BONUS_TYPES` non ha le sue due foto su disco.
 */
const OUT = 'docs/screens/manuale';
const BACKEND = `http://127.0.0.1:${BACKEND_PORT}`;
/** Lo stesso segreto della regia: apre gli endpoint E2E del banco. */
const CONTROL_SECRET = 'e2e-control-secret-0000000000000000';

/** Banco E2E: le chiamate che la regia non può fare (il suo socket cade). */
function chiamaE2e(gameId: number, percorso: string, corpo?: unknown): Promise<Response | null> {
  return fetch(`${BACKEND}/e2e/games/${gameId}/${percorso}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Control-Secret': CONTROL_SECRET },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  }).catch(() => null);
}

/** Il telefono della Caccia è in gioco, non sul cartello «PRONTI» d'attesa. */
async function attendiCacciaInGioco(phone: Page): Promise<void> {
  await phone
    .waitForFunction(() => {
      const host = document.querySelector('app-caccia-play');
      if (!host) return false;
      const componente: any = (window as any).ng?.getComponent(host);
      return componente?.fase?.() === 'PLAY';
    }, null, { timeout: 60_000 })
    .catch(() => undefined);
}

test.use({ viewport: { width: 1280, height: 720 } });

/** Nome del file per ogni voce: stabile, leggibile, senza accenti. */
const SLUGS: Record<string, string> = {
  QUIZ: 'quiz',
  MUSIC: 'musica',
  IMAGE_BLUR: 'indovina-chi',
  WHEEL_OF_FORTUNE: 'ruota-della-fortuna',
  TIMELINE: 'timeline',
  TIME_BUZZER: 'time-buzzer',
  BOMBA: 'bomba',
  TENNIS_BATTLE: 'tennis-battle',
  ULTIMA_SPIAGGIA: 'ultima-spiaggia',
  AZZARDO: 'azzardo',
  ARENA: 'arena',
  SPEED_RUSH: 'speed-rush',
  BIGLIE: 'biglie',
  KARAOKE: 'karaoke',
  SETTE_E_MEZZO: 'sette-e-mezzo',
  CACCIA: 'caccia',
  CAVALLO: 'cavallo',
  CASINO: 'casino',
};

function slug(key: string): string {
  const value = SLUGS[key];
  expect(value, `manca il nome file per ${key}`).toBeTruthy();
  return value!;
}

async function createGame(): Promise<number> {
  const token = await bootstrapTvToken();
  const response = await fetch(`${BACKEND}/games`, {
    method: 'POST',
    headers: { 'X-Session-Token': token },
  });
  expect(response.ok, `POST /games ha risposto ${response.status}`).toBeTruthy();
  const id = Number((await response.json())?.id ?? 0);
  expect(id).toBeGreaterThan(0);
  return id;
}

async function openPhone(browser: Browser, contexts: BrowserContext[]): Promise<Page> {
  const context = await browser.newContext({
    ...devices['iPhone 14'],
    viewport: { width: 390, height: 844 },
  });
  contexts.push(context);
  return context.newPage();
}

/** Fuori dalle foto ciò che non è gioco: dock di debug, pannello bonus, popup. */
async function senzaDebug(page: Page): Promise<void> {
  await page.addStyleTag({
    content: '.tv-dock, .bonus-debug, .result-popup { display: none !important; }',
  });
}

async function chiudiBanner(page: Page): Promise<void> {
  for (const sel of ['.pwa-banner .banner-btn.dismiss', '.pwa-banner .banner-btn.update']) {
    const button = page.locator(sel).first();
    if (await button.isVisible().catch(() => false)) {
      await button.click({ force: true }).catch(() => undefined);
    }
  }
  await page.waitForTimeout(250);
}

async function foto(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: `${OUT}/${name}`, animations: 'disabled' });
}

/** Tavolo vero: partita, TV in lobby, regia accoppiata, telefoni entrati. */
async function tavolo(browser: Browser, contexts: BrowserContext[], telefoni = 1) {
  const gameId = await createGame();
  const tv = await (await browser.newContext()).newPage();
  contexts.push(tv.context());
  await openTv(tv, gameId);
  const code = await pairingCode(gameId);
  const admin = await (await browser.newContext()).newPage();
  contexts.push(admin.context());
  await pairAdmin(admin, gameId, code);
  const phones: Page[] = [];
  for (let index = 1; index <= telefoni; index += 1) {
    const phone = await openPhone(browser, contexts);
    await joinPhone(phone, gameId, `MANUALE-${index}`);
    phones.push(phone);
  }
  return { gameId, tv, admin, phones };
}

/** La scena in onda sulla TV, letta dal componente vero. */
function typeOf(tv: Page): Promise<string | null> {
  return tv.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(document.querySelector('app-game-component'));
    // Durante un bonus non c'è un round in onda: la scena è il bonus stesso.
    if (component?.bonusActive?.()) return `BONUS_${component?.bonusType?.()}`;
    return (component?.currentMode?.()?.type as string) ?? null;
  });
}

async function pressAdvance(tv: Page): Promise<boolean> {
  const button = tv.locator('.dock-btn.advance');
  const ready = await button.evaluate((el) => !(el as HTMLButtonElement).disabled).catch(() => false);
  if (!ready) return false;
  await button.evaluate((el) => (el as HTMLButtonElement).click());
  return true;
}

/**
 * Il round lo apre il presentatore dal pannello regia: `nextRound()` è
 * l'unico comando che muove anche i telefoni. La dock della TV è un comando
 * di servizio e lascia i telefoni indietro.
 */
/**
 * Porta la scaletta sulla modalità richiesta, avanzando di round in round.
 *
 * I round lontani (Bomba è il 36°) costano qualche minuto: si preme appena la
 * regia riabilita il pulsante e si guarda subito la scena, senza aspettare
 * l'animazione intera a ogni passo.
 */
/**
 * Le azioni che sbloccano un round: senza un tocco i giochi che aspettano le
 * squadre non finiscono mai e la scaletta si ferma lì.
 */
const AZIONI = [
  '.speed-tap-btn',
  '.speed-options button',
  '.buzz-button',
  '.azzardo-chip-stack',
  '.azzardo-stake',
  '.casino-cell',
  '.biglie-card',
  '.tennis-option',
  '.vote-btn',
  '.cavallo-category',
  '.cavallo-option',
  '.casino-stand',
  '.bomba-cell',
  'app-karaoke-remote button',
];

async function autoGioca(phones: Page[]): Promise<void> {
  for (const phone of phones) await tocca(phone, AZIONI);
}

/**
 * Salto al round, istantaneo.
 *
 * La scaletta la conosce la TV: `restoreRound(n-1)` riporta il suo cursore al
 * round prima del bersaglio, poi `adminNextRound()` apre il round vero (modalità
 * dalla scaletta, stato sul server, telefoni compresi). Passare da `POST
 * /round` non va: quella chiamata crea sempre un round QUIZ e costa una
generazione di domanda per ogni passo.
 */
async function saltaAlRound(tv: Page, target: number): Promise<boolean> {
  return tv
    .evaluate((n) => {
      const componente: any = (window as any).ng?.getComponent(
        document.querySelector('app-game-component'),
      );
      if (!componente?.roundManager?.restoreRound || !componente?.adminNextRound) return false;
      componente.roundManager.restoreRound(n - 1);
      componente.adminNextRound();
      return true;
    }, target)
    .catch(() => false);
}

async function raggiungi(tv: Page, admin: Page, phones: Page[], mode: string): Promise<void> {
  // Prima il salto diretto: se il round giusto esiste, ci si arriva in pochi
  // secondi anche per Bomba (round 36).
  const target = (SCHEDULE as readonly string[]).indexOf(mode) + 1;
  if (target > 0) {
    const saltato = await saltaAlRound(tv, target);
    if (saltato) {
      for (let wait = 0; wait < 40; wait += 1) {
        if ((await typeOf(tv)) === mode) return;
        await tv.waitForTimeout(250);
      }
    }
  }
  // Rete di sicurezza: la regia, come ai tempi in cui funzionava.
  for (let step = 0; step < 60; step += 1) {
    if ((await typeOf(tv)) === mode) return;
    const prima = await typeOf(tv);
    const premuto = await admin.evaluate(() => {
      const componente: any = (window as any).ng?.getComponent(
        document.querySelector('app-admin-component'),
      );
      if (!componente?.nextRound) return false;
      componente.nextRound();
      return true;
    });
    if (!premuto) {
      await tv.waitForTimeout(300);
      continue;
    }
    let ora = await typeOf(tv);
    let fine = Date.now() + 4_000;
    while (Date.now() < fine && (!ora || ora === prima)) {
      await tv.waitForTimeout(120);
      ora = await typeOf(tv);
    }
    // Il metodo del componente può non arrivare al server (regia appena
    // accoppiata): in quel caso si usa il pulsante vero, che è sempre attivo.
    if (!ora || ora === prima) {
      const bottone = admin.getByRole('button', { name: /PARTI|PROSSIMO ROUND/ }).first();
      if (await bottone.isVisible().catch(() => false)) {
        await bottone.click({ force: true }).catch(() => undefined);
      }
      fine = Date.now() + 4_000;
      while (Date.now() < fine) {
        ora = await typeOf(tv);
        if (ora && ora !== prima) break;
        await tv.waitForTimeout(120);
      }
    }
    // Se un round chiede comunque i telefoni, un tocco lo sblocca.
    await autoGioca(phones);
  }
  expect(await typeOf(tv), `la scaletta non ha mai mostrato ${mode}`).toBe(mode);
}

/** Il telefono è nella sua scena della partita: il round è arrivato anche lì. */
async function telefonoPronto(phone: Page): Promise<void> {
  await phone.locator('.header-round').waitFor({ state: 'visible', timeout: 20_000 });
  await phone.waitForTimeout(400);
}

/**
 * Il rullo della categoria è finito e la scena vera è in onda: fotografare
 * durante «ESTRAZIONE IN CORSO» darebbe una foto che non spiega il gioco.
 */
async function attendiScena(tv: Page, phone: Page): Promise<void> {
  // Solo il rullo: la domanda è già in scena per tutti i giochi che non
  // aspettano una prenotazione, e il round non si può consumare aspettando.
  await tv.waitForFunction(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    return component?.slotRolling?.() === false;
  }, null, { timeout: 12_000 }).catch(() => undefined);
  await telefonoPronto(phone).catch(() => undefined);
}

/**
 * Parole che dicono «non ancora»: pausa, attesa, rullo, preparazione. Una foto
 * scattata mentre una di queste è a schermo non spiega il gioco.
 */
const NON_ANCORA = /IN PAUSA|IN ATTESA|ESTRAZIONE IN CORSO|PREPARAZIONE|CARICAMENTO|PUNTO AVVERSARIO|PUNTO!|HAI SBAGLIATO/i;

/**
 * TV e telefono devono stare **entrambi** nella scena, e restarci: la pausa
 * arriva sul telefono quando il round nuovo sostituisce il vecchio, quindi
 * aspettare una volta sola non basta.
 */
async function scenaPronta(tv: Page, phone: Page, maxMs = 25_000): Promise<void> {
  // La pausa compare sul telefono quando la TV ha già estratto la categoria:
  // si aspetta che sparisca **e** che la TV non sia più sul rullo, altrimenti
  // si fotografa «IN PAUSA» o «CATEGORIA ESTRATTA». Se il round cambia, la
  // foto la scarta `scatta`.
  const scadenza = Date.now() + maxMs;
  let quietaDa = 0;
  while (Date.now() < scadenza) {
    const [tvTesto, telefonoTesto, intro] = await Promise.all([
      tv.evaluate(() => document.body.innerText).catch(() => 'x'),
      phone.evaluate(() => document.body.innerText).catch(() => 'x'),
      phone.evaluate(() => {
        const host = document.querySelector('app-remote-component');
        const componente: any = host ? (window as any).ng?.getComponent(host) : null;
        return componente?.roundIntro ? componente.roundIntro() === true : false;
      }).catch(() => true),
    ]);
    // «Prossimo gioco» e il cartello dei round sono stati di passaggio: la
    // foto del manuale deve mostrare il gioco vero, non l'attesa.
    if (!intro && !NON_ANCORA.test(tvTesto)
        && !/IN PAUSA|IN ATTESA|PROSSIMO GIOCO|prossima sfida/i.test(telefonoTesto)) {
      quietaDa += 200;
      if (quietaDa >= 600) return;
    } else {
      quietaDa = 0;
    }
    await tv.waitForTimeout(200);
  }
}

/** Primo elemento abilitato di una lista di selettori: il tocco che serve. */
async function tocca(phone: Page, selettori: string[]): Promise<boolean> {
  for (const selettore of selettori) {
    const locator = phone.locator(selettore);
    const count = await locator.count().catch(() => 0);
    for (let index = 0; index < Math.min(count, 6); index += 1) {
      const item = locator.nth(index);
      if (!(await item.isVisible().catch(() => false))) continue;
      if (await item.isDisabled().catch(() => false)) continue;
      await item.click({ force: true }).catch(() => undefined);
      await phone.waitForTimeout(400);
      return true;
    }
  }
  return false;
}

/**
 * Il tocco che rende vera la scena, gioco per gioco.
 *
 * Ogni gioco ha il suo modo di partire: Speed Rush vuole i tap dei tavoli,
 * Ultima spiaggia il livello, Azzardo una fiche, il Cavallo la categoria, il
 * Sette e mezzo «STAI», il Casino la casella, la Biglia la biglia. Senza quel
 * tocco la TV mostra «IN ATTESA DELLE SQUADRE» e la foto non spiega niente.
 */
async function gioca(mode: string, tv: Page, phones: Page[], admin: Page): Promise<void> {
  const phone = phones[0];
  switch (mode) {
    case 'TENNIS_BATTLE': {
      // Il servizio è di un tavolo alla volta: appena il telefono ha la
      // domanda si risponde (max 15 s), poi la foto va presa subito, prima che
      // il round scada e la TV passi al gioco dopo.
      const scadenza = Date.now() + 15_000;
      while (Date.now() < scadenza) {
        for (const each of phones) await tocca(each, ['.tennis-option']);
        if (!(await tv.evaluate(() => /In attesa delle squadre/i.test(document.body.innerText)))) return;
        await tv.waitForTimeout(500);
      }
      return;
    }
    case 'ARENA':
      await tocca(phone, ['.arena-grid .vote-btn', '.vote-btn']);
      return;
    case 'TIME_BUZZER': {
      // «ATTENDI» è il momento morto prima del via: la foto buona è col
      // cronometro che corre e il telefono su STOP.
      const stop = phone.locator('.buzz-btn').filter({ hasText: 'STOP' });
      await stop.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => undefined);
      await tv.waitForTimeout(600);
      return;
    }
    case 'BOMBA': {
      // Il primo mezzo minuto è la lettura dell'argomento: si aspetta il turno
      // e si apre una casella, così la TV mostra il tabellone in gioco.
      const casella = phone.locator('.bomba-cell:not([disabled])').first();
      await casella.waitFor({ state: 'visible', timeout: 45_000 }).catch(() => undefined);
      await casella.click({ force: true }).catch(() => undefined);
      await tv.waitForTimeout(1_200);
      return;
    }
    case 'CACCIA': {
      // Il bonus apre le regole, poi la mappa: la foto vera è la mappa con il
      // personaggio dentro, e la partita si avvia dal pannello della regia.
      const avvia = admin.locator('.caccia-panel').getByRole('button', { name: 'AVVIA' });
      if (await avvia.isVisible().catch(() => false)) {
        await avvia.click().catch(() => undefined);
      }
      await tv.locator('.caccia-tv').waitFor({ state: 'visible', timeout: 90_000 }).catch(() => undefined);
      await phone.waitForTimeout(1_500);
      return;
    }
    case 'SPEED_RUSH': {
      // La corsa parte al primo tap: si risponde una volta e si lascia correre
      // qualche secondo, così la foto mostra la pista con le squadre avanti.
      const scadenza = Date.now() + 25_000;
      while (Date.now() < scadenza) {
        await tocca(phone, [
          '.speed-tap-btn',
          '.speed-options .emoji-btn',
          '.speed-options button',
          '.speed-intruder button',
        ]);
        const avanzata = await tv.evaluate(() => {
          const testo = document.body.innerText;
          return !/IN ATTESA DELLE SQUADRE/i.test(testo) && !/AL VIA CON LA PRIMA RISPOSTA/i.test(testo);
        });
        if (avanzata) break;
        await tv.waitForTimeout(600);
      }
      await tv.waitForTimeout(1_500);
      return;
    }
    case 'ULTIMA_SPIAGGIA': {
      // Prima il cartello «Categoria estratta», poi la scelta del livello da
      // parte del telefono: si continua a scegliere finché la TV non mostra
      // la domanda vera.
      const scadenza = Date.now() + 30_000;
      while (Date.now() < scadenza) {
        await tocca(phone, ['.azzardo-stake']);
        const [cartello, domanda] = await Promise.all([
          tv
            .evaluate(() => /CATEGORIA ESTRATTA|SCELTA SUL TELEFONO/i.test(document.body.innerText))
            .catch(() => true),
          phone.locator('.cavallo-question').count().catch(() => 0),
        ]);
        if (!cartello && domanda > 0) return;
        await tv.waitForTimeout(700);
      }
      return;
    }
    case 'AZZARDO': {
      // Le fiche si possono mettere solo a input pronto: si riprova finché il
      // tavolo non ha almeno una fiche sopra.
      for (let attempt = 0; attempt < 12; attempt += 1) {
        await tocca(phone, ['.azzardo-chip-stack']);
        if (await phone.locator('.azzardo-chip-row.filled').count().catch(() => 0)) return;
        await phone.waitForTimeout(800);
      }
      return;
    }
    case 'CAVALLO':
      await tocca(phone, ['.cavallo-category']);
      return;
    case 'SETTE_E_MEZZO':
      await tocca(phone, ['.casino-stand', '.casino-hit']);
      return;
    case 'CASINO':
      await tocca(phone, ['.casino-cell']);
      return;
    case 'BIGLIE': {
      // La scelta della biglia è solo l'antipasto: la foto del manuale deve
      // mostrare la gara. Si sceglie a turno su entrambi i telefoni finché la
      // pista non va in onda.
      const scadenza = Date.now() + 60_000;
      while (Date.now() < scadenza) {
        if (await tv.locator('.racing-overlay').count()) return;
        for (const each of phones) await tocca(each, ['.biglie-card']);
        await tv.waitForTimeout(600);
      }
      return;
    }
    case 'KARAOKE':
      await tocca(phone, ['.karaoke-buzz', '.karaoke-btn', 'app-karaoke-remote button']);
      return;

    default:
      return;
  }
}

async function scatta(tv: Page, phone: Page, key: string, extra = ''): Promise<void> {
  // Il round scade: se la TV è già passata al gioco dopo, la foto sarebbe
  // giusta di forma e sbagliata di sostanza.
  const stato = await tv
    .evaluate(() => {
      const componente: any = (window as any).ng?.getComponent(
        document.querySelector('app-game-component'),
      );
      return {
        attivo: componente?.bonusActive?.() ?? false,
        tipo: componente?.bonusType?.() ?? null,
        manuale: componente?.manualHand?.() ?? false,
        resto: document.body.innerText.replace(/\s+/g, ' ').slice(0, 200),
      };
    })
    .catch(() => null);
  expect(
    [key, `BONUS_${key}`],
    `la TV non è più su ${key}: foto non valida · stato=${JSON.stringify(stato)}`,
  ).toContain(await typeOf(tv));
  await senzaDebug(tv);
  await chiudiBanner(phone);
  await foto(tv, `${slug(key)}-tv${extra}.png`);
  await foto(phone, `${slug(key)}-telefono${extra}.png`);
}

for (const mode of scheduledModes()) {
  test(`${mode}: TV e telefono in gioco @manuale`, async ({ browser }) => {
    test.setTimeout(600_000);
    const contexts: BrowserContext[] = [];
    try {
      const { tv, admin, phones } = await tavolo(browser, contexts, 2);
      await raggiungi(tv, admin, phones, mode);
      await attendiScena(tv, phones[0]);
      await gioca(mode, tv, phones, admin);
      // Tennis e Ultima spiaggia sono già stati giocati in `gioca`: un altro
      // tocco farebbe partire il punto o cambierebbe il livello scelto.
      if (mode !== 'TENNIS_BATTLE' && mode !== 'ULTIMA_SPIAGGIA') await autoGioca(phones);
      await scenaPronta(tv, phones[0]);
      await scatta(tv, phones[0], mode);
    } finally {
      for (const context of contexts) await context.close().catch(() => undefined);
    }
  });
}

for (const bonus of BONUS_TYPES) {
  test(`Bonus ${BONUS_LABELS[bonus]}: TV e telefono @manuale`, async ({ browser }) => {
    // La Caccia carica mappa e scena sul telefono: è l'unico bonus sopra i 5 minuti.
    test.setTimeout(bonus === 'CACCIA' ? 480_000 : 300_000);
    const contexts: BrowserContext[] = [];
    try {
      // Caccia e Sette e Mezzo vogliono due telefoni: la Caccia per la lobby, il
      // Sette e Mezzo perché la mano attiva deve avere il suo telefono. Senza il
      // secondo, il tavolo chiamato non ha nessuno che mostri le carte.
      const dueTelefoni = bonus === 'CACCIA' || bonus === 'SETTE_E_MEZZO';
      const { gameId, tv, admin, phones } = await tavolo(browser, contexts, dueTelefoni ? 2 : 1);

      const scenaBonus =
        'app-karaoke-bonus, app-sette-e-mezzo-bonus, .caccia-live, app-cavallo-bonus, app-casino-bonus';
      // La mano la crea il server e la spinge via WebSocket: la TV riceve
      // `ADMIN_START_BONUS` con le carte già pronte, così la scena non si chiude
      // subito come succedeva partendo senza mano. Niente round aperto: non
      // c'è il cartello «MODALITÀ ESTRATTA» sopra il tavolo.
      // Il Sette e Mezzo si avvia dalla regia, come in serata: la mano la crea
      // la TV dai tavoli in lobby e lo stato arriva anche ai telefoni.
      // L'endpoint E2E creava la mano sul server ma i telefoni restavano muti.
      const avvioDaAdmin = bonus === 'SETTE_E_MEZZO';
      // Il bonus si avvia dal tab SERATA: negli altri tab il bottone è nascosto.
      if (avvioDaAdmin) await openAdminTab(admin, 'serata');
      let avviato = false;
      for (let tentativo = 0; tentativo < 3 && !avviato; tentativo += 1) {
        if (avvioDaAdmin) {
          const etichetta = bonus === 'SETTE_E_MEZZO' ? /BONUS SETTE E MEZZO/ : /CACCIA AL TESORO/;
          await admin
            .getByRole('button', { name: etichetta })
            .first()
            .click({ force: true })
            .catch(() => undefined);
        } else {
          const risposta = await chiamaE2e(gameId, `bonus/${bonus}/hand`, {
            players: ['MANUALE-1', 'MANUALE-2'],
          });
          const corpo = risposta ? await risposta.text().catch(() => '') : '';
          expect(
            risposta?.ok,
            `la mano di ${bonus} non è partita (${risposta?.status ?? 'rete'}): ${corpo}`,
          ).toBe(true);
        }
        // `attached`, non `visible`: alcuni bonus montano un host a 0×0 finché
        // non hanno la mano.
        avviato = await tv
          .locator(scenaBonus)
          .first()
          .waitFor({ state: 'attached', timeout: 10_000 })
          .then(() => true)
          .catch(() => false);
        if (!avviato) await tv.waitForTimeout(1_200);
      }
      const stato = await tv
        .evaluate(() => {
          const componente: any = (window as any).ng?.getComponent(
            document.querySelector('app-game-component'),
          );
          return {
            guardia: componente?.bonusGuardReason?.() ?? 'n/d',
            ultima: componente?.lastBonusAction?.() ?? 'n/d',
            attivo: componente?.bonusActive?.() ?? false,
          };
        })
        .catch(() => null);
      expect(
        avviato,
        `bonus ${bonus} non avviato: guardia=${stato?.guardia} · ultima=${stato?.ultima}` +
          ` · attivo=${stato?.attivo}`,
      ).toBe(true);

      if (bonus === 'CACCIA') {
        for (const [indice, phone] of phones.entries()) {
          // La Caccia ha la sua schermata telefono: senza questa rotta i
          // pulsanti della lobby non ci sono proprio.
          await phone.goto(`/caccia/play?game=${gameId}&player=MANUALE-${indice + 1}`, {
            waitUntil: 'domcontentloaded',
          });
          await phone.getByRole('button', { name: 'DONNA' }).click({ timeout: 30_000 });
          await phone.getByRole('button', { name: 'ENTRA IN LOBBY' }).click({ timeout: 15_000 });
        }
        // Con i tavoli in lobby la Caccia parte dal server, come dalla regia.
        const avvio = await chiamaE2e(gameId, 'caccia/begin');
        expect(avvio?.ok, `la Caccia non è partita (${avvio?.status ?? 'rete'})`).toBe(true);
        for (const phone of phones) {
          await attendiCacciaInGioco(phone);
          // Il join può cadere mentre il socket si apre: la riga rossa «Join non
          // inviato» non deve finire nel manuale. Un ricaricamento la toglie.
          if (await phone.getByText('Join non inviato').isVisible().catch(() => false)) {
            await phone.reload({ waitUntil: 'domcontentloaded' });
            await attendiCacciaInGioco(phone);
          }
        }
        await tv.waitForTimeout(1_500);
      }

      await tv.locator(scenaBonus).first().waitFor({ state: 'attached', timeout: 60_000 });
      // Il Cavallo si sblocca col voto della categoria dal telefono: senza, la
      // TV resta sul cartello «Preparazione...» e la foto è un momento morto.
      if (bonus === 'CAVALLO') {
        const categoria = phones[0].locator('.cavallo-category').first();
        await categoria.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => undefined);
        await categoria.click({ force: true }).catch(() => undefined);
        await tv.waitForTimeout(2_500);
        // Dopo il voto il telefono deve uscire dal cartello «Prossimo gioco»
        // e mostrare la domanda del Cavallo.
        await scenaPronta(tv, phones[0]);
      }

      if (bonus === 'SETTE_E_MEZZO') {
        // La mano dura 15 secondi: si fotografa appena il tavolo è disegnato.
        // Il bonus parte dal fondo classifica, quindi il tavolo al banco è
        // MANUALE-2: è il suo telefono a mostrare le carte.
        const telefono = phones[1] ?? phones[0];
        await tv.locator('.bj-table').waitFor({ state: 'visible', timeout: 30_000 });
        await telefono.locator('.casino-hand').waitFor({ state: 'visible', timeout: 30_000 });
        await tv.waitForTimeout(700);
        await senzaDebug(tv);
        await chiudiBanner(telefono);
        await foto(tv, `${slug(bonus)}-tv.png`);
        await foto(telefono, `${slug(bonus)}-telefono.png`);
      } else {
        // La mano del bonus arriva dal server: senza, il componente si chiude in
        // pochi secondi. Si aspetta che l'ingresso sia finito e che il tavolo sia
        // disegnato: fotografare durante il cartello «MODALITÀ ESTRATTA» dava un
        // fotogramma di transizione, non la scena.
        for (let attesa = 0; attesa < 20; attesa += 1) {
          const pronta = await tv
            .evaluate(() => {
              const componente: any = (window as any).ng?.getComponent(
                document.querySelector('app-game-component'),
              );
              return Boolean(componente?.bonusActive?.()) && !componente?.bonusEntrance?.();
            })
            .catch(() => false);
          const cartello = await tv
            .locator('.round-intro, .round-overlay, .mode-reveal')
            .first()
            .isVisible()
            .catch(() => false);
          if (pronta && !cartello) break;
          await tv.waitForTimeout(1_000);
        }
        // FF-11: la Caccia si gioca in verticale, come il telefono in sala.
        // La foto del manuale resta 390×844, senza schermo pieno forzato.
        await tv.waitForTimeout(1_500);
        await scatta(tv, phones[0], bonus);
      }
    } finally {
      for (const context of contexts) await context.close().catch(() => undefined);
    }
  });
}

/** Il test che tiene in piedi il manuale: nessuna voce senza le sue due foto. */
test('ogni gioco e ogni bonus ha le sue due foto @manuale', () => {
  mkdirSync(OUT, { recursive: true });
  const mancanti: string[] = [];
  const chiavi = [...scheduledModes(), ...BONUS_TYPES];
  for (const key of chiavi) {
    for (const suffisso of ['tv', 'telefono']) {
      const file = `${OUT}/${slug(key)}-${suffisso}.png`;
      if (!existsSync(file)) mancanti.push(file);
    }
  }
  expect(mancanti, `foto mancanti: ${mancanti.join(', ')}`).toEqual([]);
  expect(chiavi.length, 'giochi e bonus attesi').toBe(scheduledModes().length + BONUS_TYPES.length);
});
