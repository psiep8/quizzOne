import type { Page } from 'playwright/test';

/**
 * T-3 — risolve le microprove di Speed Rush dal telefono vero.
 *
 * Il server non espone la soluzione: il test legge la prova pubblica dal
 * componente e usa le stesse mappe della banca (`SpeedRushService`), poi chiama
 * i metodi che i pulsanti chiamerebbero. Serve a portare una squadra al
 * traguardo in pochi secondi, senza un endpoint di test nel prodotto.
 */

const FLAGS: Record<string, string> = {
  '🇨🇲': 'CAMERUN', '🇸🇳': 'SENEGAL', '🇮🇹': 'ITALIA', '🇫🇷': 'FRANCIA',
  '🇩🇪': 'GERMANIA', '🇪🇸': 'SPAGNA', '🇵🇹': 'PORTOGALLO', '🇧🇷': 'BRASILE',
  '🇦🇷': 'ARGENTINA', '🇯🇵': 'GIAPPONE', '🇨🇦': 'CANADA', '🇲🇽': 'MESSICO',
  '🇳🇬': 'NIGERIA', '🇬🇭': 'GHANA', '🇧🇪': 'BELGIO', '🇳🇱': 'OLANDA',
  '🇸🇪': 'SVEZIA', '🇳🇴': 'NORVEGIA', '🇩🇰': 'DANIMARCA', '🇬🇷': 'GRECIA',
  '🇹🇷': 'TURCHIA', '🇪🇬': 'EGITTO', '🇲🇦': 'MAROCCO', '🇿🇦': 'SUDAFRICA',
  '🇦🇺': 'AUSTRALIA', '🇮🇳': 'INDIA', '🇨🇳': 'CINA', '🇰🇷': 'COREA DEL SUD',
  '🇨🇭': 'SVIZZERA', '🇦🇹': 'AUSTRIA', '🇵🇱': 'POLONIA', '🇺🇦': 'UCRAINA',
  '🇮🇪': 'IRLANDA', '🇺🇾': 'URUGUAY', '🇨🇱': 'CILE', '🇨🇴': 'COLOMBIA',
  '🇵🇪': 'PERÙ', '🇰🇪': 'KENIA', '🇪🇹': 'ETIOPIA', '🇹🇳': 'TUNISIA',
  '🇩🇿': 'ALGERIA', '🇮🇸': 'ISLANDA', '🇫🇮': 'FINLANDIA',
};

const PROVERBS: Record<string, string> = {
  "L'unione fa la...": 'FORZA',
  'Chi va piano va sano e va...': 'LONTANO',
  'Meglio un uovo oggi che una gallina...': 'DOMANI',
  'Chi dorme non piglia...': 'PESCI',
  'A caval donato non si guarda in...': 'BOCCA',
  "Tra il dire e il fare c'è di mezzo il...": 'MARE',
  "L'appetito vien...": 'MANGIANDO',
  'La notte porta...': 'CONSIGLIO',
  'Roma non è stata costruita in un...': 'GIORNO',
  'Chi trova un amico trova un...': 'TESORO',
  'Non è tutto oro quello che...': 'LUCCICA',
  'Tanto va la gatta al lardo che ci lascia lo...': 'ZAMPINO',
  'Il buongiorno si vede dal...': 'MATTINO',
  'Una rondine non fa...': 'PRIMAVERA',
  'Chi semina vento raccoglie...': 'TEMPESTA',
  'Acqua cheta...': 'ROVINA I PONTI',
  'Chi non risica non...': 'ROSICA',
  'Le bugie hanno le gambe...': 'CORTE',
  "Quando il gatto non c'è i topi...": 'BALLANO',
  'Ogni cosa a suo...': 'TEMPO',
};

const CITIES: Record<string, string> = {
  Roma: 'LAZIO', Milano: 'LOMBARDIA', Napoli: 'CAMPANIA', Torino: 'PIEMONTE',
  Firenze: 'TOSCANA', Venezia: 'VENETO', Bologna: 'EMILIA-ROMAGNA',
  Palermo: 'SICILIA', Genova: 'LIGURIA', Bari: 'PUGLIA',
  Verona: 'VENETO', Pisa: 'TOSCANA', Perugia: 'UMBRIA', Cagliari: 'SARDEGNA',
  Trieste: 'FRIULI-VENEZIA GIULIA', Trento: 'TRENTINO-ALTO ADIGE',
  Ancona: 'MARCHE', Pescara: 'ABRUZZO', 'Reggio Calabria': 'CALABRIA',
  Potenza: 'BASILICATA', Campobasso: 'MOLISE', Aosta: "VALLE D'AOSTA",
  Udine: 'FRIULI-VENEZIA GIULIA', Matera: 'BASILICATA', Treviso: 'VENETO',
  Bergamo: 'LOMBARDIA', Salerno: 'CAMPANIA', Lecce: 'PUGLIA', Sassari: 'SARDEGNA',
  Parma: 'EMILIA-ROMAGNA', Livorno: 'TOSCANA', 'La Spezia': 'LIGURIA',
  Novara: 'PIEMONTE', Catanzaro: 'CALABRIA', 'Ascoli Piceno': 'MARCHE',
  "L'Aquila": 'ABRUZZO', Foligno: 'UMBRIA', Ragusa: 'SICILIA',
  Oristano: 'SARDEGNA', Rovigo: 'VENETO', Biella: 'PIEMONTE', Sondrio: 'LOMBARDIA',
};

const WORDS: Record<string, [string, string]> = {
  BELLO: ['CARINO', 'BRUTTO'], VELOCE: ['RAPIDO', 'LENTO'],
  GRANDE: ['ENORME', 'PICCOLO'], FACILE: ['SEMPLICE', 'DIFFICILE'],
  CALDO: ['BOLLENTE', 'FREDDO'], INIZIARE: ['COMINCIARE', 'FINIRE'],
  PULITO: ['LINDO', 'SPORCO'], CORAGGIOSO: ['AUDACE', 'CODARDO'],
  RICCO: ['BENESTANTE', 'POVERO'], ANTICO: ['VECCHIO', 'MODERNO'],
  FELICE: ['CONTENTO', 'TRISTE'], BUIO: ['SCURO', 'LUMINOSO'],
  FORTE: ['ROBUSTO', 'DEBOLE'],
};

const ENGLISH: Record<string, string> = {
  DOG: 'CANE', CAT: 'GATTO', HORSE: 'CAVALLO', FISH: 'PESCE',
  HOUSE: 'CASA', SCHOOL: 'SCUOLA', CITY: 'CITTÀ', STREET: 'STRADA',
  BOOK: 'LIBRO', BREAD: 'PANE', WATER: 'ACQUA', SUN: 'SOLE', MOON: 'LUNA',
  SEA: 'MARE', MOUNTAIN: 'MONTAGNA', FLOWER: 'FIORE', FIRE: 'FUOCO',
  SNOW: 'NEVE', FRIEND: 'AMICO', NIGHT: 'NOTTE',
};

const MIXES: Record<string, string[]> = {
  VERDE: ['GIALLO', 'BLU'],
  ARANCIONE: ['ROSSO', 'GIALLO'],
  VIOLA: ['ROSSO', 'BLU'],
};

interface SpeedState {
  task: any | null;
  outcome: any | null;
  reaction: string | null;
}

function readState(page: Page): Promise<SpeedState | null> {
  return page.evaluate(() => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-remote-component'),
    );
    if (!component) return null;
    return {
      task: component.speedTask?.() ?? null,
      outcome: component.speedOutcome?.() ?? null,
      reaction: component.speedReactionState?.() ?? null,
    };
  }).catch(() => null);
}

async function waitForTaskChange(page: Page, taskId: string): Promise<void> {
  await page.waitForFunction((before) => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-remote-component'),
    );
    if (!component) return false;
    const outcome = component.speedOutcome?.();
    const task = component.speedTask?.();
    return !!outcome || !task || String(task.taskId ?? '') !== before;
  }, taskId, { timeout: 8_000 });
}

function mathAnswer(text: string): number {
  const match = String(text).match(/(\d+)\s*([+×])\s*(\d+)/);
  if (!match) throw new Error(`operazione Speed Rush non riconosciuta: ${text}`);
  return match[2] === '×' ? Number(match[1]) * Number(match[3])
    : Number(match[1]) + Number(match[3]);
}

function oddAnswer(options: string[]): string {
  const counts = new Map<string, number>();
  for (const option of options) counts.set(option, (counts.get(option) ?? 0) + 1);
  const odd = [...counts.entries()].find(([, count]) => count === 1)?.[0];
  if (!odd) throw new Error(`intruso non riconosciuto: ${JSON.stringify(options)}`);
  return odd;
}

async function call(page: Page, method: string, args: unknown[]): Promise<void> {
  await page.evaluate(({ method, args }) => {
    const component: any = (window as any).ng?.getComponent(
      document.querySelector('app-remote-component'),
    );
    const action = component?.[method];
    if (typeof action !== 'function') throw new Error(`metodo telefono assente: ${method}`);
    action.apply(component, args);
  }, { method, args });
}

async function answer(page: Page, task: any): Promise<void> {
  const kind = String(task?.kind ?? '');
  if (kind === 'math') {
    await call(page, 'speedPickMath', [mathAnswer(task.text)]);
    return;
  }
  if (kind === 'tap') {
    const target = Math.max(1, Number(task.target) || 1);
    await page.evaluate((count) => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-remote-component'),
      );
      for (let index = 0; index < count; index += 1) component.speedTap();
    }, target);
    return;
  }
  if (kind === 'odd') {
    await call(page, 'speedPickOdd', [oddAnswer(task.options ?? [])]);
    return;
  }
  if (kind === 'order') {
    const sorted = [...(task.options ?? [])].map(Number).sort((a, b) => a - b);
    for (const value of sorted) await call(page, 'speedPickOrder', [value]);
    return;
  }
  if (kind === 'colors') {
    const mixed = MIXES[String(task.target ?? '')];
    if (!mixed) throw new Error(`colore misto non riconosciuto: ${task.target}`);
    for (const color of mixed) await call(page, 'speedPickColor', [color]);
    return;
  }
  if (kind === 'proverb') {
    const answer = PROVERBS[String(task.prompt ?? '')];
    if (!answer) throw new Error(`proverbio non riconosciuto: ${task.prompt}`);
    await call(page, 'speedPickProverb', [answer]);
    return;
  }
  if (kind === 'flag') {
    const answer = FLAGS[String(task.emoji ?? '')];
    if (!answer) throw new Error(`bandiera non riconosciuta: ${task.emoji}`);
    await call(page, 'speedPickFlag', [answer]);
    return;
  }
  if (kind === 'words') {
    const pair = WORDS[String(task.prompt ?? '')];
    if (!pair) throw new Error(`parola non riconosciuta: ${task.prompt}`);
    const answer = task.relation === 'SINONIMO' ? pair[0] : pair[1];
    await call(page, 'speedPickWord', [answer]);
    return;
  }
  if (kind === 'geo') {
    const city = String(task.prompt ?? '').match(/«(.+)»/)?.[1] ?? '';
    const answer = CITIES[city];
    if (!answer) throw new Error(`città non riconosciuta: ${city}`);
    await call(page, 'speedPickGeo', [answer]);
    return;
  }
  if (kind === 'translate') {
    const answer = ENGLISH[String(task.prompt ?? '')];
    if (!answer) throw new Error(`traduzione non riconosciuta: ${task.prompt}`);
    await call(page, 'speedPickTranslate', [answer]);
    return;
  }
  if (kind === 'reaction') {
    await page.waitForFunction(() => {
      const component: any = (window as any).ng?.getComponent(
        document.querySelector('app-remote-component'),
      );
      return component?.speedReactionState?.() === 'go';
    }, undefined, { timeout: 6_000 });
    await call(page, 'speedReactionTap', []);
    return;
  }
  throw new Error(`prova Speed Rush non riconosciuta: ${JSON.stringify(task)}`);
}

/**
 * Porta la squadra oltre il traguardo. La posizione è quella del server: il
 * test non la calcola e non la corregge.
 */
export async function finishSpeedRush(page: Page): Promise<void> {
  for (let step = 0; step < 45; step += 1) {
    const state = await readState(page);
    if (!state) throw new Error('componente telefono non disponibile');
    if (state.outcome?.finished) return;
    if (!state.task) {
      await page.waitForTimeout(120);
      continue;
    }
    const taskId = String(state.task.taskId ?? '');
    await answer(page, state.task);
    await waitForTaskChange(page, taskId);
  }
  const state = await readState(page);
  throw new Error(`Speed Rush non chiusa: ${JSON.stringify(state)}`);
}
