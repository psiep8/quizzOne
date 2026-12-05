import { existsSync, mkdirSync } from 'node:fs';
import { devices, expect, test, type Browser, type BrowserContext, type Page } from 'playwright/test';
import { BACKEND_PORT } from '../ports';
import { bootstrapTvToken, joinPhone, openTv, pairAdmin } from '../tv-bootstrap';
import { scheduledModes } from '../../apps/frontend/src/app/shared/schedule';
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

const BONUS_BUTTON: Record<string, RegExp> = {
  KARAOKE: /KARAOKE/i,
  SETTE_E_MEZZO: /SETTE E MEZZO/i,
  CACCIA: /CACCIA/i,
  CAVALLO: /CAVALLO/i,
  CASINO: /CASINO/i,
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
  const code = (await tv.locator('.pairing-code').innerText()).replace(/\D/g, '');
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
async function prossimoRound(admin: Page): Promise<boolean> {
  const button = admin.getByRole('button', { name: /PARTI|PROSSIMO ROUND/ }).first();
  if (!(await button.isVisible().catch(() => false))) return false;
  if (await button.isDisabled().catch(() => false)) return false;
  await button.click({ force: true });
  return true;
}

/** Porta la scaletta sulla modalità richiesta, avanzando di round in round. */
async function raggiungi(tv: Page, admin: Page, mode: string): Promise<void> {
  for (let step = 0; step < 45; step += 1) {
    if ((await typeOf(tv)) === mode) return;
    if (!(await prossimoRound(admin))) break;
    for (let wait = 0; wait < 60; wait += 1) {
      if ((await typeOf(tv)) === mode) return;
      await tv.waitForTimeout(250);
    }
  }
  expect(await typeOf(tv), `la scaletta non ha mai mostrato ${mode}`).toBe(mode);
}

/** Il telefono è nella sua scena della partita: il round è arrivato anche lì. */
async function telefonoPronto(phone: Page): Promise<void> {
  await phone.locator('.header-round').waitFor({ state: 'visible', timeout: 60_000 });
  await phone.waitForTimeout(1_200);
}

/**
 * Il rullo della categoria è finito e la scena vera è in onda: fotografare
 * durante «ESTRAZIONE IN CORSO» darebbe una foto che non spiega il gioco.
 */
async function attendiScena(tv: Page, phone: Page): Promise<void> {
  await tv.waitForFunction(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    return component?.slotRolling?.() === false;
  }, null, { timeout: 60_000 });
  // Il round passa da rullo, categoria e bolle: la domanda è in scena quando
  // il componente alza `showQuestion()`. Solo allora il telefono si sblocca.
  await tv.waitForFunction(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-game-component'),
    );
    return component?.showQuestion?.() === true;
  }, null, { timeout: 120_000 }).catch(() => undefined);
  // Il telefono riceve il round dallo stato del server e resta «IN PAUSA»
  // finché la domanda non parte: la foto si scatta a pausa finita.
  await phone.waitForFunction(
    () => !/IN PAUSA/i.test(document.body.innerText),
    null,
    { timeout: 60_000 },
  ).catch(() => undefined);
  await telefonoPronto(phone);
  await tv.waitForTimeout(800);
}

async function scatta(tv: Page, phone: Page, key: string, extra = ''): Promise<void> {
  await senzaDebug(tv);
  await chiudiBanner(phone);
  await foto(tv, `${slug(key)}-tv${extra}.png`);
  await foto(phone, `${slug(key)}-telefono${extra}.png`);
}

for (const mode of scheduledModes()) {
  test(`${mode}: TV e telefono in gioco @manuale`, async ({ browser }) => {
    test.setTimeout(240_000);
    const contexts: BrowserContext[] = [];
    try {
      const { tv, admin, phones } = await tavolo(browser, contexts, 1);
      await raggiungi(tv, admin, mode);
      await attendiScena(tv, phones[0]);
      await scatta(tv, phones[0], mode);
    } finally {
      for (const context of contexts) await context.close().catch(() => undefined);
    }
  });
}

for (const bonus of BONUS_TYPES) {
  test(`Bonus ${BONUS_LABELS[bonus]}: TV e telefono @manuale`, async ({ browser }) => {
    test.setTimeout(300_000);
    const contexts: BrowserContext[] = [];
    try {
      const { tv, admin, phones } = await tavolo(browser, contexts, bonus === 'CACCIA' ? 2 : 1);
      const button = admin.getByRole('button', { name: BONUS_BUTTON[bonus] }).first();
      await expect(button, `la regia non ha il pulsante del bonus ${bonus}`).toBeVisible({
        timeout: 30_000,
      });
      await button.click({ force: true });

      if (bonus === 'CACCIA') {
        for (const phone of phones) {
          const donna = phone.getByRole('button', { name: 'DONNA' });
          await expect(donna).toBeVisible({ timeout: 30_000 });
          await donna.click();
          const entra = phone.getByRole('button', { name: 'ENTRA IN LOBBY' });
          await expect(entra).toBeVisible({ timeout: 15_000 });
          await entra.click();
        }
      }

      await tv.locator('.caccia-tv, .casino-manche, app-karaoke, app-sette-e-mezzo, app-cavallo').first()
        .waitFor({ state: 'visible', timeout: 60_000 });
      await telefonoPronto(phones[0]);
      await attendiScena(tv, phones[0]);
      await scatta(tv, phones[0], bonus);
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
