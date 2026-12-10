import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from 'playwright/test';
import {
  closeTable,
  openTable,
  readPhone,
  snap,
  startBonus,
  type Table,
} from './lib/bench';

/**
 * KARAOKE con i testi e le clip veri: la TV carica la canzone scelta dal seed,
 * la clip da 30 s arriva al momento dello stop, il telefono prenota il
 * microfono, la regia assegna il gettone e la manche dopo riparte. Cinque
 * manche fino alla classifica del bonus.
 */
async function karaokeState(tv: Page): Promise<any> {
  return tv.evaluate(() => {
    const host = document.querySelector('app-karaoke-bonus');
    const component: any = host ? (window as any).ng?.getComponent(host) : null;
    const element: HTMLAudioElement | undefined = component?.audioEl;
    return {
      phase: component?.phase?.(),
      manche: component?.manche?.() ?? 0,
      title: component?.song?.()?.titolo ?? '',
      artist: component?.song?.()?.artista ?? '',
      points: component?.song?.()?.punti ?? 0,
      lines: component?.song?.()?.righe?.length ?? 0,
      stopIndex: component?.stopIndex?.() ?? -1,
      stopAtMs: component?.stopAtMs ?? 0,
      src: element?.src ?? '',
      duration: Number.isFinite(element?.duration) ? Number(element?.duration) : 0,
      currentTime: Number(element?.currentTime) || 0,
      paused: element?.paused ?? true,
      error: element?.error?.code ?? null,
      audioBlocked: Boolean(component?.audioBlocked?.()),
      micPlayer: component?.micPlayer?.() ?? null,
      blocked: component?.blocked?.() ?? [],
      scores: component?.totals?.() ?? [],
    };
  });
}

async function waitPhase(tv: Page, phase: string, timeoutMs = 45_000): Promise<any> {
  const deadline = Date.now() + timeoutMs;
  let last: any = null;
  while (Date.now() < deadline) {
    last = await karaokeState(tv).catch(() => null);
    if (last?.phase === phase) return last;
    await tv.waitForTimeout(120);
  }
  throw new Error(`Karaoke non arriva a ${phase}: ${JSON.stringify(last)}`);
}

async function callAdmin(admin: Page, method: string, ...args: any[]): Promise<boolean> {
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

const PLAYERS = ['ATLANTE', 'BOREALE', 'CASSIOPEA', 'DRAGO'];

test('KARAOKE: cinque manche su quattro tavoli, testo, clip e gettone', async ({ browser }) => {
  test.setTimeout(360_000);
  let table: Table | null = null;
  try {
    table = await openTable(browser, PLAYERS);
    const { tv, admin, phones } = table;
    const totals = new Map<string, number>();
    const media: Array<{ url: string; status: number }> = [];
    tv.on('response', (response) => {
      if (response.url().includes('/media/music/')) {
        media.push({ url: response.url().replace(/^https?:\/\/[^/]+/, ''), status: response.status() });
      }
    });

    expect(await startBonus(admin, 'KARAOKE')).toBe(true);
    await tv.waitForFunction(() => {
      const component: any = (window as any).ng?.getComponent(document.querySelector('app-game-component'));
      return Boolean(component?.bonusActive?.()) && component?.bonusType?.() === 'KARAOKE';
    }, null, { timeout: 30_000 });

    const rows: any[] = [];
    let firstAudio: any = null;

    for (let step = 1; step <= 5; step += 1) {
      // Quattro tavoli: le prime quattro manche vanno a un tavolo diverso, la
      // quinta torna al primo. Il finale deve reggere quattro righe.
      const winnerIndex = step <= 4 ? step - 1 : 0;
      const winner = PLAYERS[winnerIndex];
      const winnerPhone = phones[winnerIndex];
      const playing = await waitPhase(tv, 'PLAYING', 40_000);
      expect(playing.manche, `manche ${step}`).toBe(step);
      expect(playing.title, `titolo manche ${step}`).not.toBe('');
      expect(playing.lines, `righe della manche ${step}`).toBeGreaterThan(3);
      // Il titolo è la soluzione della manche: deve essere a schermo in tutte
      // le manche, non solo nella prima.
      await expect(tv.locator('.karaoke-song h2'), `titolo a schermo nella manche ${step}`).toHaveText(playing.title);

      // La clip parte da sola; se il browser la blocca, il pulsante della TV
      // è il gesto che la sblocca. Vale per ogni manche: una clip muta dopo la
      // prima è un bug, non una politica del browser.
      const button = tv.locator('.karaoke-action');
      for (let attempt = 0; attempt < 30; attempt += 1) {
        const state = await karaokeState(tv);
        if (state.currentTime > 0.2 && !state.paused) break;
        if (await button.isVisible().catch(() => false)) await button.click({ force: true }).catch(() => undefined);
        await tv.waitForTimeout(200);
      }
      const clipState = await karaokeState(tv);
      if (step === 1) firstAudio = clipState;
      expect(clipState.src, `sorgente della clip nella manche ${step}`).toContain('/media/music/');
      expect(clipState.duration, `durata della clip nella manche ${step}`).toBeGreaterThan(20);
      expect(clipState.currentTime, `la clip avanza nella manche ${step}`).toBeGreaterThan(0.2);
      expect(clipState.paused, `la clip è in riproduzione nella manche ${step}`).toBe(false);
      expect(clipState.error, `errore audio nella manche ${step}`).toBeNull();
      expect(clipState.audioBlocked, `clip bloccata nella manche ${step}`).toBe(false);
      await expect(tv.locator('.karaoke-lyrics .karaoke-line').first()).toBeVisible();
      await expect(tv.locator('.karaoke-empty')).toHaveCount(0);
      if (step === 1) {
        await snap(tv, 'karaoke-media', '01-ascolto', 'tv', '1280x720');
        await snap(winnerPhone, 'karaoke-media', '01-ascolto', 'tel', '390x844');
      }

      const steal = await waitPhase(tv, 'STEAL', 40_000);
      expect(steal.stopAtMs, 'stop scelto dentro la clip').toBeGreaterThanOrEqual(5_000);
      expect(steal.stopIndex, 'riga di stop').toBeGreaterThanOrEqual(0);
      expect(steal.paused, 'la clip è ferma al silenzio').toBe(true);
      await expect(tv.locator('.karaoke-box.steal')).toBeVisible();
      await expect(tv.locator('.karaoke-lyrics .karaoke-line').first()).toBeVisible();
      await expect(tv.locator('.karaoke-empty')).toHaveCount(0);
      await snap(tv, 'karaoke-media', `0${step}-steal`, 'tv', '1280x720');
      await snap(winnerPhone, 'karaoke-media', `0${step}-steal`, 'tel', '390x844');

      const phoneState = await readPhone(winnerPhone);
      expect(phoneState.questionType, `telefono di ${winner} nel bonus`).toBe('BONUS_KARAOKE');
      const buzz = winnerPhone.locator('.kr-buzz');
      await expect(buzz, `pulsante microfono di ${winner}`).toBeVisible({ timeout: 15_000 });
      await expect(buzz).toBeEnabled({ timeout: 15_000 });
      await buzz.click({ force: true });

      const judge = await waitPhase(tv, 'JUDGE', 20_000);
      expect(judge.micPlayer, 'microfono al tavolo che ha prenotato').toBe(winner);
      await expect(tv.locator('.karaoke-box.judge')).toContainText(`SUL PALCO: ${winner}`);
      await admin.waitForFunction((expected) => {
        const component: any = (window as any).ng?.getComponent(document.querySelector('app-admin-component'));
        return component?.karaokeState?.()?.micPlayer === expected;
      }, winner, { timeout: 15_000 });
      const adminKaraoke = await admin.evaluate(() => {
        const component: any = (window as any).ng?.getComponent(document.querySelector('app-admin-component'));
        const state = component?.karaokeState?.() ?? {};
        return { title: state.title ?? '', artist: state.artist ?? '', manche: state.manche ?? 0 };
      });
      expect(adminKaraoke.title, `titolo in regia nella manche ${step}`).toBe(playing.title);
      expect(adminKaraoke.artist, `artista in regia nella manche ${step}`).toBe(playing.artist);
      expect(adminKaraoke.manche, `manche in regia nella manche ${step}`).toBe(step);
      expect(await callAdmin(admin, 'judgeKaraoke', 'CORRECT')).toBe(true);

      totals.set(winner, (totals.get(winner) ?? 0) + playing.points);
      const expectedScores = [...totals.entries()]
        .map(([playerName, score]) => ({ playerName, score }))
        .sort((a, b) => b.score - a.score);
      const reveal = await waitPhase(tv, 'REVEAL', 20_000);
      expect(reveal.manche, `reveal della manche ${step}`).toBe(step);
      expect(reveal.scores, 'gettone assegnato').toEqual(expectedScores);
      await expect(tv.locator('.karaoke-box.reveal')).toContainText(`CORRETTO · +${playing.points} A ${winner}`, { timeout: 5_000 });
      await expect(tv.locator('.karaoke-reveal-row')).toContainText(winner);
      // La soluzione resta a schermo nel reveal: titolo e artista del brano.
      await expect(tv.locator('.karaoke-song h2'), `titolo nel reveal della manche ${step}`).toHaveText(playing.title);
      await expect(tv.locator('.karaoke-song-kicker'), `artista nel reveal della manche ${step}`).toContainText(playing.artist);
      await snap(tv, 'karaoke-media', `0${step}-reveal`, 'tv', '1280x720');
      rows.push({
        manche: step,
        titolo: playing.title,
        artista: playing.artist,
        punti: playing.points,
        righe: playing.lines,
        stopAtMs: steal.stopAtMs,
        stopIndex: steal.stopIndex,
        clip: {
          src: clipState.src.replace(/^https?:\/\/[^/]+/, ''),
          duration: clipState.duration,
          currentTime: clipState.currentTime,
          paused: clipState.paused,
          error: clipState.error,
        },
        regia: adminKaraoke,
        audio: firstAudio && step === 1 ? firstAudio : undefined,
        verdetto: 'CORRECT',
        micPlayer: judge.micPlayer,
        scores: reveal.scores,
      });
    }

    const finale = await waitPhase(tv, 'FINALE', 60_000);
    await expect(tv.locator('.karaoke-box.finale')).toContainText('KARAOKE CHIUSO');
    await expect(tv.locator('.karaoke-box.finale')).toContainText('1. ATLANTE');
    expect(finale.scores, 'quattro tavoli in classifica').toEqual([
      { playerName: 'ATLANTE', score: 400 },
      { playerName: 'DRAGO', score: 250 },
      { playerName: 'CASSIOPEA', score: 200 },
      { playerName: 'BOREALE', score: 150 },
    ]);
    await expect(tv.locator('.karaoke-finale-rows p'), 'quattro righe').toHaveCount(4);
    // Il finale non deve più mostrare la coda della manche 5: né titolo, né
    // liriche, né i punti del brano appena chiuso.
    await expect(tv.locator('.karaoke-song')).toHaveCount(0);
    await expect(tv.locator('.karaoke-lyrics')).toHaveCount(0);
    await expect(tv.locator('.karaoke-points')).toHaveCount(0);
    const lastTitle = rows[rows.length - 1]?.titolo;
    expect(lastTitle, 'titolo della manche 5').toBeTruthy();
    await expect(tv.getByText(lastTitle!, { exact: true })).toHaveCount(0);
    await expect(tv.locator('.karaoke-rule')).toContainText('Cinque manche chiuse');
    await expect(tv.locator('.karaoke-stage.finale')).toBeVisible();
    await snap(tv, 'karaoke-media', '06-finale', 'tv', '1280x720');

    const errors = media.filter((row) => row.status >= 400);
    expect(errors, `file audio mancanti: ${JSON.stringify(errors)}`).toEqual([]);

    mkdirSync('docs/test-autonomo/dati', { recursive: true });
    writeFileSync('docs/test-autonomo/dati/karaoke-media.json', JSON.stringify({
      quando: new Date().toISOString(),
      manche: rows,
      finale,
      media,
    }, null, 2));
  } finally {
    if (table) await closeTable(table);
  }
});
