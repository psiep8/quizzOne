import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from 'playwright/test';
import { closeTable, openTable, startBonus, type Table } from './lib/bench';

/**
 * La scaletta del Karaoke è scelta dal seed: l'id della partita. Tre partite
 * diverse nello stesso backend devono ricevere tre scalette diverse.
 *
 * Il controllo apre davvero il bonus in ognuna delle tre partite e legge le
 * cinque manche caricate dal server, senza giocarle: qui interessa il seed,
 * non il flusso (coperto da karaoke.spec.ts).
 */
const PLAYERS = ['ATLANTE', 'BOREALE', 'CASSIOPEA', 'DRAGO'];

test('KARAOKE: tre id partita cambiano la scaletta', async ({ browser }) => {
  test.setTimeout(360_000);
  const giri: { gameId: number; scaletta: { manche: number; titolo: string; artista: string }[] }[] = [];

  for (let giro = 1; giro <= 3; giro += 1) {
    let table: Table | null = null;
    try {
      table = await openTable(browser, PLAYERS);
      expect(await startBonus(table.admin, 'KARAOKE'), `avvio bonus nel giro ${giro}`).toBe(true);
      await table.tv.locator('app-karaoke-bonus').waitFor({ state: 'attached', timeout: 30_000 });
      await table.tv.waitForFunction(() => {
        const host = document.querySelector('app-karaoke-bonus');
        if (!host) return false;
        const component: any = (window as any).ng?.getComponent(host);
        return (component?.songs?.length ?? 0) === 5;
      }, null, { timeout: 30_000 });
      const scaletta = await table.tv.evaluate(() => {
        const component: any = (window as any).ng?.getComponent(document.querySelector('app-karaoke-bonus'));
        return (component?.songs ?? []).map((song: any) => ({
          manche: Number(song?.manche ?? 0),
          titolo: String(song?.titolo ?? ''),
          artista: String(song?.artista ?? ''),
        }));
      });
      expect(scaletta, `cinque manche nel giro ${giro}`).toHaveLength(5);
      expect(scaletta.map((song) => song.manche), `ordine delle manche nel giro ${giro}`).toEqual([1, 2, 3, 4, 5]);
      expect(scaletta.every((song) => song.titolo && song.artista), `titoli pieni nel giro ${giro}`).toBe(true);
      giri.push({ gameId: table.gameId, scaletta });
    } finally {
      if (table) await closeTable(table);
    }
  }

  const ids = giri.map((giro) => giro.gameId);
  expect(new Set(ids).size, `id partita diversi: ${ids.join(', ')}`).toBe(3);
  for (let giro = 1; giro < giri.length; giro += 1) {
    const prima = giri[giro - 1].scaletta.map((song) => song.titolo);
    const dopo = giri[giro].scaletta.map((song) => song.titolo);
    expect(dopo, `scaletta diversa fra partita ${giri[giro - 1].gameId} e ${giri[giro].gameId}`).not.toEqual(prima);
  }

  mkdirSync('docs/test-autonomo/dati', { recursive: true });
  writeFileSync('docs/test-autonomo/dati/karaoke-scaletta.json', JSON.stringify({ quando: new Date().toISOString(), giri }, null, 2));
  for (const giro of giri) {
    console.log(`partita ${giro.gameId}: ${giro.scaletta.map((song) => `${song.manche}. ${song.titolo} (${song.artista})`).join(' · ')}`);
  }
});
