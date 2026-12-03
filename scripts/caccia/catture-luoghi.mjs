/**
 * Catture dei luoghi: il telefono della caccia in prova, senza HUD, a 2×.
 *
 * <p>Apre `/caccia/prova` con lo spawn dell'anteprima (`?x=&y=&salta=1`) e
 * allarga il riquadro con `?vista=660` (82,5 × 38,5 m invece dei 60 × 28 m del
 * gioco), così la cattura mostra più paese intorno al personaggio. Il canvas si
 * legge a pixel nativi e si raddoppia con il nearest neighbour: la pixel art
 * resta nitida qualunque sia la dimensione della finestra.</p>
 *
 * <p>Uso: `node scripts/caccia/catture-luoghi.mjs http://127.0.0.1:4300`
 * (serve `ng serve` o `dist` sulla porta indicata).</p>
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://127.0.0.1:4300';
/** Larghezza del riquadro in px logici: multiplo di 15, così l'altezza è intera. */
const VISTA = 660;
const USCITA = 'docs/screens/caccia';

/** Stesse posizioni dei luoghi della mappa: coordinate in metri della scena. */
const LUOGHI = [
  { file: 'luogo-piazza.png', x: 800, y: 268 },
  { file: 'luogo-unicredit.png', x: 731, y: 449 },
  { file: 'luogo-rancho.png', x: 752, y: 492 },
  { file: 'luogo-villetta.png', x: 774.5, y: 568 },
  { file: 'luogo-campo-sportivo.png', x: 1900.5, y: 804 },
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });

await mkdir(USCITA, { recursive: true });

for (const luogo of LUOGHI) {
  const url =
    `${base}/caccia/prova?mappa=palata&x=${luogo.x}&y=${luogo.y}` +
    `&dir=giu&salta=1&vista=${VISTA}`;
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    (larghezza) => document.querySelector('app-caccia-phone canvas')?.width === larghezza,
    VISTA,
    { timeout: 45_000 },
  );
  // I pezzi della mappa e lo sprite arrivano a richiesta: si aspetta che il
  // canvas abbia chiesto i pezzi della vista e che li abbia disegnati.
  await page.waitForFunction(
    () =>
      performance
        .getEntriesByType('resource')
        .some((voce) => voce.name.includes('/phone/chunk-')),
    undefined,
    { timeout: 45_000, polling: 200 },
  );
  await page.waitForTimeout(1500);

  const dataUrl = await page.evaluate(() => {
    const src = document.querySelector('app-caccia-phone canvas');
    const out = document.createElement('canvas');
    out.width = src.width * 2;
    out.height = src.height * 2;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, 0, 0, out.width, out.height);
    return out.toDataURL('image/png');
  });
  await writeFile(`${USCITA}/${luogo.file}`, Buffer.from(dataUrl.split(',')[1], 'base64'));
  console.log(`${luogo.file} · ${VISTA}×${(VISTA * 224) / 480} px logici`);
}

await browser.close();
