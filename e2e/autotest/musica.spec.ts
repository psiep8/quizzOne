import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from 'playwright/test';
import {
  closeTable,
  openTable,
  readDisplay,
  snap,
  startTestGame,
  waitForTv,
  type Table,
} from './lib/bench';

/**
 * MUSICA con la banca audio completa: cinque manche vere, prenotazione,
 * verdetto e reveal. La clip è quella che il server sceglie dal tema; il test
 * controlla che il file esista, che l'elemento audio lo carichi e che il tempo
 * avanzi durante il primo ascolto. Le clip mancanti della banca sono state
 * riempite da `scripts/autotest/genera-media-prova.mjs` (toni di prova).
 */
async function callAdmin(admin: Page, method: string, ...params: any[]): Promise<boolean> {
  return admin
    .evaluate(
      ({ name, args }) => {
        const component: any = (window as any).ng?.getComponent(
          document.querySelector('app-admin-component'),
        );
        if (typeof component?.[name] !== 'function') return false;
        component[name](...args);
        return true;
      },
      { name: method, args: params },
    )
    .catch(() => false);
}

async function songAudio(tv: Page): Promise<any> {
  return tv.evaluate(() => {
    const host = document.querySelector('app-song');
    const component: any = host ? (window as any).ng?.getComponent(host) : null;
    const element: HTMLAudioElement | undefined = component?.audio;
    return {
      ready: component?.audioReady?.() ?? false,
      playing: component?.isPlaying?.() ?? false,
      src: element?.src ?? '',
      duration: Number.isFinite(element?.duration) ? Number(element?.duration) : 0,
      currentTime: Number(element?.currentTime) || 0,
      paused: element?.paused ?? true,
      error: element?.error?.code ?? null,
      readyState: element?.readyState ?? 0,
    };
  });
}

async function waitAudio(tv: Page, timeoutMs = 20_000): Promise<any> {
  const deadline = Date.now() + timeoutMs;
  let last: any = null;
  while (Date.now() < deadline) {
    last = await songAudio(tv).catch(() => null);
    if (last?.duration >= 20 && last.currentTime > 0.2 && !last.paused && last.playing) {
      return last;
    }
    if (last?.paused) {
      // Un gesto sulla TV sblocca l'audio; il click sulla lobby non basta se il
      // contesto è stato sospeso fra il boot e il primo brano.
      await tv.mouse.click(640, 360).catch(() => undefined);
    }
    await tv.waitForTimeout(150);
  }
  throw new Error(`audio Musica non parte: ${JSON.stringify(last)}`);
}

test('MUSICA: cinque manche con clip audio e reveal', async ({ browser }) => {
  test.setTimeout(300_000);
  let table: Table | null = null;
  try {
    table = await openTable(browser, ['ATLANTE', 'BOREALE']);
    const { tv, admin, phones } = table;
    const media: Array<{ url: string; status: number }> = [];
    tv.on('response', (response) => {
      if (response.url().includes('/media/music/')) {
        media.push({ url: response.url().replace(/^https?:\/\/[^/]+/, ''), status: response.status() });
      }
    });

    expect(await startTestGame(admin, 'MUSIC')).toBe(true);
    await waitForTv(tv, 'MUSIC', 60_000);
    await expect(tv.locator('app-song .music-board')).toBeVisible({ timeout: 60_000 });

    const manche = tv.locator('.ledger-row').filter({ hasText: 'MANCA' }).locator('.ledger-value');
    const theme = ((await tv.locator('.music-ledger .ledger-theme').textContent()) ?? '').trim();
    const rows: any[] = [];
    const titles: string[] = [];
    let firstAudio: any = null;

    for (let step = 1; step <= 5; step += 1) {
      await expect(manche, `manche ${step} annunciata`).toHaveText(`${step}/5`, { timeout: 45_000 });
      if (step === 1) {
        await tv.waitForFunction(() => {
          const component: any = (window as any).ng?.getComponent(document.querySelector('app-game-component'));
          return component?.currentMode?.()?.getDisplayData?.().phase === 'LISTEN';
        }, null, { timeout: 60_000 });
        firstAudio = await waitAudio(tv);
        expect(firstAudio.src, 'sorgente del primo ascolto').toContain('/media/music/');
        expect(firstAudio.duration, 'durata della clip').toBeGreaterThan(20);
        expect(firstAudio.error, 'errore dell’elemento audio').toBeNull();
        await snap(tv, 'musica-media', '01-ascolto', 'tv', '1280x720');
      }

      const buzz = phones[0].locator('.buzz-button.music-theme');
      await expect(buzz, `prenotazione manche ${step}`).toBeEnabled({ timeout: 50_000 });
      await buzz.click({ force: true });
      await expect(tv.locator('.buzz-alert .alert-name')).toHaveText('ATLANTE', { timeout: 20_000 });
      await expect(admin.locator('.buzzed-player-name')).toContainText('ATLANTE', { timeout: 20_000 });
      expect(await callAdmin(admin, 'confirmCorrect')).toBe(true);

      await expect(tv.locator('.song-reveal')).toBeVisible({ timeout: 30_000 });
      const titleLocator = (await tv.locator('.song-reveal .reveal-work').count())
        ? tv.locator('.song-reveal .reveal-title-small')
        : tv.locator('.song-reveal .reveal-title');
      await expect(titleLocator).toHaveText(/\S/, { timeout: 20_000 });
      const title = ((await titleLocator.textContent()) ?? '').trim();
      const artist = ((await tv.locator('.song-reveal .reveal-artist').textContent()) ?? '').trim();
      expect(titles, `brano ripetuto nella manche ${step}`).not.toContain(title);
      titles.push(title);
      const display = await readDisplay(tv);
      const probe = await songAudio(tv);
      rows.push({
        manche: step,
        titolo: title,
        artista: artist,
        previewUrl: display?.previewUrl ?? probe.src.replace(/^https?:\/\/[^/]+/, ''),
        audio: probe,
      });
      await snap(tv, 'musica-media', `0${step}-reveal`, 'tv', '1280x720');
    }

    const errors = media.filter((row) => row.status >= 400);
    expect(errors, `file audio mancanti: ${JSON.stringify(errors)}`).toEqual([]);
    expect(titles.length, 'cinque brani distinti').toBe(new Set(titles).size);

    mkdirSync('docs/test-autonomo/dati', { recursive: true });
    writeFileSync('docs/test-autonomo/dati/musica-media.json', JSON.stringify({
      quando: new Date().toISOString(),
      tema: theme,
      manche: rows,
      media,
      primoAscolto: firstAudio,
    }, null, 2));
  } finally {
    if (table) await closeTable(table);
  }
});
