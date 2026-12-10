import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from 'playwright/test';
const frontendPort = Number(process.env.E2E_FRONTEND_PORT) || 4295;
const backendPort = Number(process.env.E2E_BACKEND_PORT) || 8095;
process.env.AT_FRONTEND = `http://127.0.0.1:${frontendPort}`;
process.env.AT_BACKEND = `http://127.0.0.1:${backendPort}`;
// Il backend avviato dalla suite Playwright usa il segreto E2E.
process.env.AT_SECRET = 'e2e-control-secret-0000000000000000';
const { closeTable, openTable, perf, startTestGame, waitForTv } = require('./autotest/lib/bench');

/**
 * Musica — la storpiatura si misura sul grafo vero, non sul file.
 *
 * La stessa clip viene suonata per 30 s. A 0/4/8/14/20/28 s si leggono i
 * valori correnti dei nodi Web Audio: il filtro deve restare a 450 Hz nei
 * primi 8 s, aprirsi gradualmente e arrivare a 18 kHz con wet=0 a 28 s.
 * Intanto si registra l'uscita del compressore e si controlla il frame budget
 * a CPU 4x. La curva è la stessa per tutti i temi: non c'è un ramo per tema.
 */
const ATTESI = [
  { t: 0, fc: 450, q: 1.6, shelfDb: 9, wet: 0.65, wobble: 1, drive: 4 },
  { t: 4, fc: 450, q: 1.6, shelfDb: 8.5, wet: 0.625, wobble: 1, drive: 3.5 },
  { t: 8, fc: 450, q: 1.6, shelfDb: 8, wet: 0.6, wobble: 1, drive: 3 },
  { t: 14, fc: 1254.99, q: 1.25, shelfDb: 5.5, wet: 0.39, wobble: 0.5, drive: 2 },
  { t: 20, fc: 3500, q: 0.9, shelfDb: 3, wet: 0.18, wobble: 0, drive: 1 },
  { t: 28, fc: 18000, q: 0.7, shelfDb: 0, wet: 0, wobble: 0, drive: 0 },
];

test('MUSICA: curva, grafo e frame budget a 0/4/8/14/20/28 s', async ({ browser }) => {
  test.setTimeout(180_000);
  const table = await openTable(browser, ['STORPIA']);
  try {
    expect(await startTestGame(table.admin, 'MUSIC')).toBe(true);
    await waitForTv(table.tv, 'MUSIC', 60_000);
    await expect(table.tv.locator('app-song .music-board')).toBeVisible({ timeout: 60_000 });
    await table.tv.mouse.click(640, 360);
    await table.tv.waitForFunction(() => {
      const song: any = (window as any).ng?.getComponent(document.querySelector('app-song'));
      return Boolean(song?.audioReady?.()) && Boolean(song?.isPlaying?.());
    }, null, { timeout: 30_000 });

    const registrazione = await table.tv.evaluate(() => {
      const song: any = (window as any).ng?.getComponent(document.querySelector('app-song'));
      const ctx: AudioContext = song?.audioContext;
      const compressor: DynamicsCompressorNode = song?.compressor;
      if (!ctx || !compressor || typeof MediaRecorder === 'undefined') return false;
      const dest = ctx.createMediaStreamDestination();
      compressor.connect(dest);
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(dest.stream, { mimeType: 'audio/webm;codecs=opus' });
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.start(500);
      (window as any).__storpiaturaRec = { recorder, chunks, dest };
      return true;
    });
    expect(registrazione, 'MediaRecorder disponibile').toBe(true);

    const misure: any[] = [];
    for (const atteso of ATTESI) {
      await table.tv.waitForFunction((seconds) => {
        const game: any = (window as any).ng?.getComponent(document.querySelector('app-game-component'));
        const data = game?.currentMode?.()?.getDisplayData?.() ?? {};
        return (Number(data.audioOffset) || 0) >= seconds - 0.15;
      }, atteso.t, { timeout: 40_000 });
      const riga = await table.tv.evaluate(() => {
        const host = document.querySelector('app-song');
        const song: any = host ? (window as any).ng?.getComponent(host) : null;
        const game: any = (window as any).ng?.getComponent(document.querySelector('app-game-component'));
        const data = game?.currentMode?.()?.getDisplayData?.() ?? {};
        return {
          offset: Number(data.audioOffset) || 0,
          state: song?.statoStorpiatura?.() ?? null,
        };
      });
      expect(riga.state?.attiva, `stato a ${atteso.t} s`).toBe(true);
      expect(Math.abs(riga.state.fc - atteso.fc) / atteso.fc).toBeLessThan(0.03);
      expect(Math.abs(riga.state.q - atteso.q)).toBeLessThan(0.02);
      expect(Math.abs(riga.state.shelfDb - atteso.shelfDb)).toBeLessThan(0.1);
      expect(Math.abs(riga.state.wet - atteso.wet)).toBeLessThan(0.02);
      expect(Math.abs(riga.state.wobble - atteso.wobble)).toBeLessThan(0.02);
      expect(Math.abs(riga.state.drive - atteso.drive)).toBeLessThan(0.05);
      misure.push({ ...atteso, ...riga });
    }
    console.log('MUSICA stati', JSON.stringify(misure));

    await table.tv.waitForTimeout(2_000);
    const audioBase64 = await table.tv.evaluate(async () => {
      const rec: any = (window as any).__storpiaturaRec;
      if (!rec) return '';
      await new Promise<void>((done) => {
        rec.recorder.onstop = () => done();
        rec.recorder.stop();
      });
      const blob = new Blob(rec.chunks, { type: 'audio/webm' });
      return await new Promise<string>((done) => {
        const reader = new FileReader();
        reader.onload = () => done(String(reader.result).split(',')[1] ?? '');
        reader.readAsDataURL(blob);
      });
    });
    expect(audioBase64.length, 'registrazione non vuota').toBeGreaterThan(1000);
    mkdirSync('exports', { recursive: true });
    writeFileSync('exports/storpiatura-uscita.webm', Buffer.from(audioBase64, 'base64'));

    const cdp = await table.tv.context().newCDPSession(table.tv);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const frame = await perf(table.tv, 4_000);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }).catch(() => undefined);
    console.log('MUSICA frame', JSON.stringify(frame));
    expect(frame.framesOver50, 'frame oltre 50 ms durante la Musica').toBe(0);

    mkdirSync('exports', { recursive: true });
    writeFileSync('exports/storpiatura-stati.json', JSON.stringify({ misure, frame }, null, 2));
  } finally {
    await closeTable(table);
  }
});
