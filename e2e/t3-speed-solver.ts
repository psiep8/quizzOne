import type { Page } from 'playwright/test';

import { SPEED_CITIES, SPEED_ENGLISH, SPEED_FLAGS, SPEED_MIXES, SPEED_PROVERBS, SPEED_WORDS } from './t3-speed-answers';

/**
 * T-3 — risolve le microprove di Speed Rush dal telefono vero.
 *
 * Il server non espone la soluzione: il test legge la prova pubblica dal
 * componente e usa le stesse mappe della banca (`SpeedRushService`), poi chiama
 * i metodi che i pulsanti chiamerebbero. Serve a portare una squadra al
 * traguardo in pochi secondi, senza un endpoint di test nel prodotto.
 */

interface SpeedState {
  task: any | null;
  outcome: any | null;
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
    // Con venti telefoni la TV impiega più di otto secondi a servire il cambio
    // del compito quando la macchina è carica: si aspetta, non si fallisce.
  }, taskId, { timeout: 30_000 });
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
    const mixed = SPEED_MIXES[String(task.target ?? '')];
    if (!mixed) throw new Error(`colore misto non riconosciuto: ${task.target}`);
    for (const color of mixed) await call(page, 'speedPickColor', [color]);
    return;
  }
  if (kind === 'proverb') {
    const answer = SPEED_PROVERBS[String(task.prompt ?? '')];
    if (!answer) throw new Error(`proverbio non riconosciuto: ${task.prompt}`);
    await call(page, 'speedPickProverb', [answer]);
    return;
  }
  if (kind === 'flag') {
    const answer = SPEED_FLAGS[String(task.emoji ?? '')];
    if (!answer) throw new Error(`bandiera non riconosciuta: ${task.emoji}`);
    await call(page, 'speedPickFlag', [answer]);
    return;
  }
  if (kind === 'words') {
    const pair = SPEED_WORDS[String(task.prompt ?? '')];
    if (!pair) throw new Error(`parola non riconosciuta: ${task.prompt}`);
    const answer = task.relation === 'SINONIMO' ? pair[0] : pair[1];
    await call(page, 'speedPickWord', [answer]);
    return;
  }
  if (kind === 'geo') {
    const city = String(task.prompt ?? '').match(/«(.+)»/)?.[1] ?? '';
    const answer = SPEED_CITIES[city];
    if (!answer) throw new Error(`città non riconosciuta: ${city}`);
    await call(page, 'speedPickGeo', [answer]);
    return;
  }
  if (kind === 'translate') {
    const answer = SPEED_ENGLISH[String(task.prompt ?? '')];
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
  // Il budget è il tempo, non il numero di giri: fra una prova e la successiva
  // il componente resta senza `task` per qualche frame, e contare quei giri
  // come passi consumava i quarantacinque tentativi mentre la corsa era ancora
  // in corso (sotto carico la corsa si chiudeva con «Speed Rush non chiusa»).
  const deadline = Date.now() + 180_000;
  let answered = 0;
  while (Date.now() < deadline) {
    const state = await readState(page);
    if (!state) throw new Error('componente telefono non disponibile');
    if (state.outcome?.finished) return;
    if (!state.task) {
      await page.waitForTimeout(120);
      continue;
    }
    const taskId = String(state.task.taskId ?? '');
    await answer(page, state.task);
    answered += 1;
    await waitForTaskChange(page, taskId);
  }
  const state = await readState(page);
  throw new Error(`Speed Rush non chiusa dopo ${answered} risposte: ${JSON.stringify(state)}`);
}
