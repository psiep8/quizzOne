import { expect, test, type Page } from 'playwright/test';
import { closeTable, openTable, startBonus, type Table } from './autotest/lib/bench';

/**
 * PP-02 — Karaoke: il testo cambia entro ±150 ms dal punto atteso.
 *
 * La clip di prova è un file audio versionato di 117 s; la manche arriva da
 * una rotta intercettata con righe a tempi noti (una ogni 1,5 s). La TV legge
 * `audio.currentTime` e aggiorna la riga attiva: il test misura il tempo
 * dell'audio quando il DOM cambia riga e lo confronta col tempo atteso.
 */
const CLIP = 'apps/frontend/public/assets/audio/loop/gioco-casino.m4a';
const CLIP_URL = '/media/music/prova-sync.m4a';
const TIMES_MS = [0, 1500, 3000, 4500, 6000, 7500, 9000, 10500, 12000, 13500, 15000, 16500];
const MANCHE = {
  manche: 1,
  punti: 100,
  titolo: 'PROVA SYNC',
  artista: 'BANCO E2E',
  anno: 2026,
  file: CLIP_URL,
  offsetMs: 0,
  syncOffsetMs: 0,
  syncVerified: true,
  testiPronti: true,
  righe: TIMES_MS.map((inizioMs, index) => ({
    indice: index + 1,
    inizioMs,
    testo: `RIGA ${index + 1} DI PROVA`,
  })),
  risposte: [
    { indice: TIMES_MS.length - 1, testo: `RIGA ${TIMES_MS.length - 1} DI PROVA` },
    { indice: TIMES_MS.length, testo: `RIGA ${TIMES_MS.length} DI PROVA` },
  ],
};

async function waitPlaying(tv: Page, timeoutMs = 40_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let state: any = null;
  while (Date.now() < deadline) {
    state = await tv.evaluate(() => {
      const host = document.querySelector('app-karaoke-bonus');
      const component: any = host ? (window as any).ng?.getComponent(host) : null;
      const audio: HTMLAudioElement | undefined = component?.audioEl;
      return {
        phase: component?.phase?.() ?? null,
        hasAudio: Boolean(audio),
        paused: audio?.paused ?? true,
        currentTime: Number(audio?.currentTime) || 0,
        audioBlocked: Boolean(component?.audioBlocked?.()),
      };
    }).catch(() => null);
    if (state?.phase === 'PLAYING' && state.hasAudio) {
      if (state.currentTime > 0.05 && !state.paused) return;
      const button = tv.locator('.karaoke-action');
      if (await button.isVisible().catch(() => false)) {
        await button.click({ force: true }).catch(() => undefined);
      }
    }
    await tv.waitForTimeout(120);
  }
  throw new Error(`Karaoke non parte in PLAYING: ${JSON.stringify(state)}`);
}

test('KARAOKE PP-02: il testo cambia entro ±150 ms dai tempi noti della clip', async ({ browser }) => {
  test.setTimeout(120_000);
  let table: Table | null = null;
  try {
    table = await openTable(browser, ['ATLANTE']);
    const { tv, admin } = table;

    await tv.route('**/media/music/*.m4a', (route) =>
      route.fulfill({ path: CLIP, contentType: 'audio/mp4' }));
    await tv.route('**/karaoke/manche*', (route) =>
      route.fulfill({ json: { manche: [MANCHE] } }));

    expect(await startBonus(admin, 'KARAOKE')).toBe(true);
    await tv.waitForFunction(() => {
      const component: any = (window as any).ng?.getComponent(document.querySelector('app-game-component'));
      return Boolean(component?.bonusActive?.()) && component?.bonusType?.() === 'KARAOKE';
    }, null, { timeout: 30_000 });
    await waitPlaying(tv);

    // Legge la riga attiva nel DOM e il tempo dell'audio fino alla quinta
    // riga (7,5 s): ogni cambio viene registrato col tempo della clip.
    const changes = await tv.evaluate(async () => {
      const host = document.querySelector('app-karaoke-bonus');
      const component: any = host ? (window as any).ng?.getComponent(host) : null;
      const audio: HTMLAudioElement | undefined = component?.audioEl;
      const samples: Array<{ text: string; timeMs: number; phase: string }> = [];
      let lastText = '';
      const deadline = performance.now() + 20_000;
      return await new Promise<typeof samples>((resolve) => {
        const timer = setInterval(() => {
          const phase = component?.phase?.() ?? '';
          const active = host?.querySelector('.karaoke-line.active')?.textContent ?? '';
          const text = active.replace(/\s+/g, ' ').trim();
          const timeMs = Math.round((audio?.currentTime ?? 0) * 1000);
          if (text && text !== lastText) {
            lastText = text;
            samples.push({ text, timeMs, phase });
          }
          const reached = samples.some((sample) => sample.text === 'RIGA 6 DI PROVA');
          if (reached || phase !== 'PLAYING' || performance.now() > deadline) {
            clearInterval(timer);
            resolve(samples);
          }
        }, 10);
      });
    });

    expect(changes.some((sample) => sample.phase === 'PLAYING'), 'la clip resti in ascolto')
      .toBe(true);
    // Le righe 2..6 cambiano ai tempi noti 1,5 / 3 / 4,5 / 6 / 7,5 s.
    for (let line = 2; line <= 6; line += 1) {
      const expectedMs = 1500 * (line - 1);
      const sample = changes.find((item) => item.text === `RIGA ${line} DI PROVA`);
      expect(sample, `cambio riga ${line} osservato`).toBeTruthy();
      const delta = Math.abs(sample!.timeMs - expectedMs);
      expect(
        delta,
        `riga ${line}: attesa ${expectedMs} ms, vista a ${sample!.timeMs} ms (scarto ${delta} ms)`,
      ).toBeLessThanOrEqual(150);
    }
  } finally {
    if (table) await closeTable(table);
  }
});
