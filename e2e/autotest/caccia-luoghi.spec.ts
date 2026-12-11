import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from 'playwright/test';
import {
  BACKEND,
  DATA_ROOT,
  cacciaBegin,
  cacciaHand,
  closeTable,
  openTable,
  snap,
  type Table,
} from './lib/bench';

/** Apre una partita CACCIA vera e aspetta il via della TV. */
async function apriCaccia(browser: any, nomi: string[]) {
  const table = await openTable(browser, nomi);
  const gameId = table.gameId;
  for (const phone of table.phones) await phone.setViewportSize({ width: 844, height: 390 });
  await cacciaHand(gameId, nomi);
  for (let i = 0; i < table.phones.length; i += 1) {
    const phone = table.phones[i];
    await phone.goto(`/caccia/play?game=${gameId}&player=${encodeURIComponent(nomi[i])}`);
    const donna = phone.getByRole('button', { name: /DONNA/i });
    await donna.waitFor({ state: 'visible', timeout: 20_000 }).catch(() => undefined);
    await donna.click({ force: true }).catch(() => undefined);
    const entra = phone.getByRole('button', { name: /ENTRA IN LOBBY/i });
    for (let tentativo = 0; tentativo < 16; tentativo += 1) {
      await entra.click({ force: true, timeout: 2000 }).catch(() => undefined);
      const passato = await phone
        .evaluate(() => {
          const el = document.querySelector('app-caccia-play');
          const component: any = el ? (window as any).ng?.getComponent(el) : null;
          return component?.entrato?.() === true;
        })
        .catch(() => false);
      if (passato) break;
      await phone.waitForTimeout(500);
    }
  }
  const begin = await cacciaBegin(gameId);
  expect(begin).toBe(200);
  await table.tv.waitForFunction(() => {
    const host = document.querySelector('app-caccia-tv');
    const component: any = host ? (window as any).ng?.getComponent(host) : null;
    return component?.fase?.() === 'PLAY';
  }, null, { timeout: 30_000 });
  return { table, gameId };
}

/** Posizione e aiuto autorevoli del server per un giocatore. */
async function statoServer(phone: any, gameId: number, player: string): Promise<any> {
  const token = await phone.evaluate(
    (id: number) => localStorage.getItem(`quizzone.session.${id}.REMOTE`),
    gameId,
  );
  expect(token, 'token REMOTE assente').toBeTruthy();
  const response = await fetch(
    `${BACKEND}/games/${gameId}/caccia/state?player=${encodeURIComponent(player)}`,
    { headers: { 'X-Session-Token': String(token) } },
  );
  expect(response.ok, `stato server: ${response.status}`).toBeTruthy();
  return response.json();
}

/**
 * La strada più lontana dai luoghi, nella parte centrale della mappa: una via
 * sola, non un viale della piazza. Cambia da sola se cambiano scene.json.
 */
function stradaSolitario(scene: any): { x: number; y: number; d: number; road: string } | null {
  const minX = scene.width_m * 0.25;
  const maxX = scene.width_m * 0.8;
  const minY = scene.height_m * 0.15;
  const maxY = scene.height_m * 0.85;
  let best: { x: number; y: number; d: number; road: string } | null = null;
  for (const road of scene.roads ?? []) {
    for (let i = 0; i < road.points.length - 1; i += 1) {
      const [ax, ay] = road.points[i];
      const [bx, by] = road.points[i + 1];
      for (let t = 0; t <= 1; t += 0.25) {
        const x = ax + (bx - ax) * t;
        const y = ay + (by - ay) * t;
        if (x < minX || x > maxX || y < minY || y > maxY) continue;
        const d = Math.min(...scene.places.map((p: any) => Math.hypot(p.x - x, p.y - y)));
        if (!best || d > best.d) best = { x, y, d, road: road.name || road.id };
      }
    }
  }
  return best;
}

/**
 * Rigenera le schermate del telefono nei luoghi della mappa.
 *
 * <p>La posizione è locale (il server non si sposta) ma l'aiuto CALDO/TIEPIDO/
 * FREDDO e la bussola sono calcolati dai tesori veri del round: si replica il
 * sorteggio del server con lo stesso seme, la stessa maschera calpestabile e
 * lo stesso numero di giocatori. Quando cambia la mappa, luoghi e strada
 * solitaria si leggono da scene.json.</p>
 */
test('CACCIA: schermate dei luoghi', async ({ browser }) => {
  test.setTimeout(240_000);
  let table: Table | null = null;
  const out: any = { luoghi: [] };
  try {
    const nomi = ['LUOGO-1', 'LUOGO-2', 'LUOGO-3', 'LUOGO-4'];
    const { table: aperta, gameId } = await apriCaccia(browser, nomi);
    table = aperta;
    const phone = table.phones[0];
    await phone.waitForFunction(() => {
      const el = document.querySelector('app-caccia-play');
      const c: any = el ? (window as any).ng?.getComponent(el) : null;
      return c?.mappaPronta?.() === true;
    }, null, { timeout: 30_000 });

    const scene = JSON.parse(
      readFileSync('apps/frontend/public/assets/treasure-hunt/palata/scene.json', 'utf8'),
    );
    const byId = new Map<string, any>(scene.places.map((p: any) => [p.id, p]));
    const scelte: Array<[string, string]> = [
      ['piazza-san-rocco', 'piazza-san-rocco'],
      ['bar-el-rancho', 'bar-el-rancho'],
      ['panchina-gigante', 'panchina-gigante'],
      ['villetta-comunale', 'villetta'],
      ['vecchio-frantoio', 'frantoio'],
      ['nuovo-comune', 'nuovo-comune'],
      ['santa-maria-la-nova', 'santa-maria-la-nova'],
      ['campo-sportivo-monte', 'campo-sportivo'],
    ];
    const luoghi = scelte.map(([id, slug]) => {
      const place = byId.get(id);
      expect(place, `luogo ${id} assente in scene.json`).toBeTruthy();
      return { id, slug, x: place.x, y: place.y };
    });
    const strada = stradaSolitario(scene);
    expect(strada, 'strada solitaria non trovata').toBeTruthy();
    luoghi.push({
      id: 'strada-solitaria',
      slug: 'strada-solitaria',
      x: strada!.x,
      y: strada!.y,
    });
    out.strada = strada;

    const startServer = await statoServer(phone, gameId, nomi[0]);
    out.startServer = startServer.hint ?? null;

    // Stesso calcolo del server: seme, numero di tesori, maschera e distanze.
    const calcola = ({ x, y, gameId: id, players }: any) => {
      const el = document.querySelector('app-caccia-play');
      const c: any = (window as any).ng.getComponent(el);
      c.ws.disconnect();
      const map = c.map;
      const start = map.start;

      class Rng {
        seed: bigint;
        constructor(seed: number) {
          this.seed = BigInt.asUintN(48, BigInt(seed) ^ 0x5deece66dn);
        }
        next(bits: number): number {
          this.seed = (this.seed * 0x5deece66dn + 0xbn) & ((1n << 48n) - 1n);
          return Number(this.seed >> BigInt(48 - bits));
        }
        nextDouble(): number {
          return ((this.next(26) * 2 ** 27) + this.next(27)) / 2 ** 53;
        }
        nextInt(bound: number): number {
          if ((bound & -bound) === bound) return Math.floor((bound * this.next(31)) / 2 ** 31);
          let bits: number;
          let val: number;
          do {
            bits = this.next(31);
            val = bits % bound;
          } while (bits - val + (bound - 1) < 0);
          return val;
        }
      }

      const dist = (ax: number, ay: number, bx: number, by: number) =>
        Math.hypot(ax - bx, ay - by);
      // Stesso sorteggio del server (`generateTreasures`), con i soli
      // interruttori E2E spenti come nel banco: doppio dei partecipanti, un
      // forziere per cella di una griglia larga, premio per quartili di
      // lontananza dal luogo nominato più vicino (la partenza vale come piazza).
      const target = Math.min(40, Math.max(3, players * 2));
      const places: any[] = map.scene?.places ?? [];
      const remoteness = (px: number, py: number) => {
        let nearest = dist(px, py, start.x, start.y);
        for (const place of places) nearest = Math.min(nearest, dist(px, py, place.x, place.y));
        return nearest;
      };
      const rng = new Rng(0x5cacc1a + id * 31);
      const spacingIniziale = Math.max(
        12,
        Math.min(30, Math.sqrt((map.widthM * map.heightM) / Math.max(1, target)) * 0.6),
      );
      const spots: Array<[number, number]> = [];
      const accept = (px: number, py: number, spacing: number) => {
        if (!map.isWalkable(px, py)) return false;
        if (dist(px, py, start.x, start.y) < 40) return false;
        return !spots.some(([sx, sy]) => dist(px, py, sx, sy) < spacing);
      };
      // Griglia: una cella per forziere, in ordine mescolato come `Collections.shuffle`.
      let spacing = spacingIniziale;
      const cols = Math.max(1, Math.round(Math.sqrt(target * (map.widthM / map.heightM))));
      const rows = Math.max(1, Math.ceil(target / cols));
      const cellW = map.widthM / cols;
      const cellH = map.heightM / rows;
      const cells: Array<[number, number]> = [];
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < cols; col += 1) cells.push([col, row]);
      }
      for (let i = cells.length; i > 1; i -= 1) {
        const j = rng.nextInt(i);
        const scambio = cells[i - 1];
        cells[i - 1] = cells[j];
        cells[j] = scambio;
      }
      for (const [col, row] of cells) {
        if (spots.length >= target) break;
        for (let attempt = 0; attempt < 12; attempt += 1) {
          const tx = col * cellW + 2 + rng.nextDouble() * Math.max(1, cellW - 4);
          const ty = row * cellH + 2 + rng.nextDouble() * Math.max(1, cellH - 4);
          if (accept(tx, ty, spacing)) {
            spots.push([tx, ty]);
            break;
          }
        }
      }
      // Mappa stretta o molto costruita: la distanza minima si stringe.
      for (let giro = 0; spots.length < target && giro < 5; giro += 1) {
        if (giro > 0) spacing = Math.max(10, spacing * 0.85);
        let attempts = 0;
        while (spots.length < target && attempts < 20_000) {
          attempts += 1;
          const tx = 2 + rng.nextDouble() * Math.max(1, map.widthM - 4);
          const ty = 2 + rng.nextDouble() * Math.max(1, map.heightM - 4);
          if (accept(tx, ty, spacing)) spots.push([tx, ty]);
        }
      }
      // Premio per quartili: vicino ai posti famosi 50, sperduto 300.
      const ordine = spots.map((_, index) => index);
      ordine.sort((a, b) => {
        const cmp = remoteness(...spots[a]) - remoteness(...spots[b]);
        return cmp !== 0 ? cmp : a - b;
      });
      const valori = [50, 100, 200, 300];
      const tags = new Array<number>(spots.length);
      ordine.forEach((index, rank) => {
        tags[index] = valori[Math.min(valori.length - 1, Math.floor((rank * valori.length) / spots.length))];
      });
      const treasures: any[] = spots.map(([tx, ty], index) => ({
        id: index + 1,
        x: tx,
        y: ty,
        value: tags[index],
        found: false,
      }));

      let pos = { x, y };
      outer: for (let r = 0; r <= 40; r += 0.5) {
        for (let a = 0; a < 32; a += 1) {
          const px = x + Math.cos((a / 32) * Math.PI * 2) * r;
          const py = y + Math.sin((a / 32) * Math.PI * 2) * r;
          if (map.isWalkable(px, py)) {
            pos = { x: px, y: py };
            break outer;
          }
        }
      }

      const hidden = treasures.filter((t) => !t.found);
      let nearest: any = null;
      for (const t of hidden) {
        const d = dist(pos.x, pos.y, t.x, t.y);
        if (!nearest || d < nearest.d) nearest = { ...t, d };
      }
      let hotCold = 'cold';
      let compass = 'E';
      if (nearest) {
        hotCold = nearest.d <= 10 ? 'hot' : nearest.d <= 25 ? 'warm' : 'cold';
        const angle = (Math.atan2(nearest.y - pos.y, nearest.x - pos.x) * 180) / Math.PI;
        let sector = Math.floor(angle / 45 + 0.5);
        if (sector < 0) sector += 8;
        compass = ['E', 'SE', 'S', 'SO', 'O', 'NO', 'N', 'NE'][sector % 8];
      }

      c.leggiHint({ hotCold, compass });
      c.body.x = pos.x;
      c.body.y = pos.y;
      c.body.vx = 0;
      c.body.vy = 0;
      c.camera.x = pos.x;
      c.camera.y = pos.y - 3;
      c.render(map);
      return { pos, hint: { hotCold, compass }, nearest, treasures };
    };

    const startCalc = await phone.evaluate(calcola, {
      x: scene.start.x,
      y: scene.start.y,
      gameId,
      players: nomi.length,
    });
    out.startCalcolato = startCalc.hint;
    expect(startCalc.hint).toEqual(startServer.hint);

    for (let i = 0; i < luoghi.length; i += 1) {
      const luogo = luoghi[i];
      const dati = await phone.evaluate(calcola, {
        x: luogo.x,
        y: luogo.y,
        gameId,
        players: nomi.length,
      });
      await phone.waitForTimeout(1500);
      out.luoghi.push({ ...luogo, ...dati });
      await snap(phone, 'caccia', `${String(i + 9).padStart(2, '0')}-${luogo.slug}`, 'tel', '844x390');
    }

    // Un premio vero: il tesoro nascosto più vicino alla partenza. L'aiuto
    // deve passare a CALDO, così la schermata mostra anche la banda calda.
    const nascosti = out.luoghi[0].treasures.filter((t: any) => !t.found);
    const premio = nascosti.reduce((best: any, t: any) => {
      const d = Math.hypot(t.x - scene.start.x, t.y - scene.start.y);
      return !best || d < best.d ? { ...t, d } : best;
    }, null);
    expect(premio, 'tesoro nascosto assente').toBeTruthy();
    const datiPremio = await phone.evaluate(calcola, {
      x: premio.x,
      y: premio.y,
      gameId,
      players: nomi.length,
    });
    await phone.waitForTimeout(1500);
    out.premio = { ...premio, ...datiPremio };
    await snap(phone, 'caccia', '18-premio', 'tel', '844x390');
    writeFileSync(`${DATA_ROOT}/caccia-luoghi.json`, JSON.stringify(out, null, 1));
  } catch (error: any) {
    out.errore = String(error?.message || error).slice(0, 1000);
    writeFileSync(`${DATA_ROOT}/caccia-luoghi.json`, JSON.stringify(out, null, 1));
    throw error;
  } finally {
    if (table) await closeTable(table);
  }
});
