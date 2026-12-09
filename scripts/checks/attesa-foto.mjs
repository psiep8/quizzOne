#!/usr/bin/env node
/**
 * Fotografie delle attese a 320, 360, 390 e 412 px, un giocattolo per volta.
 * Uso: node scripts/checks/attesa-foto.mjs [baseUrl]
 * Le immagini finiscono in docs/AUDIT-GRAFICO/attese/.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { CATALOGO } from '../../apps/frontend/src/app/features/remote/attesa/attesa-catalogo.ts';

const qui = dirname(fileURLToPath(import.meta.url));
const radice = resolve(qui, '../..');
const uscita = resolve(radice, 'docs/AUDIT-GRAFICO/attese');
mkdirSync(uscita, { recursive: true });

const base = process.argv[2] || 'http://127.0.0.1:4300';
const misure = [
  [320, 568],
  [360, 640],
  [390, 844],
  [412, 915],
];

const browser = await chromium.launch();
const problemi = [];
for (const [width, height] of misure) {
  const page = await browser.newPage({ viewport: { width, height } });
  for (const g of CATALOGO) {
    await page.goto(`${base}/attesa-demo?attesa=${g.id}&tinta=acid`, { waitUntil: 'networkidle' });
    const attesa = page.locator('app-attesa').first();
    await attesa.waitFor();
    await page.waitForTimeout(900);
    const scatola = await attesa.boundingBox();
    if (!scatola) problemi.push(`${width}x${height} ${g.id}: nessuna scatola`);
    else if (scatola.x < -1 || scatola.x + scatola.width > width + 1) {
      problemi.push(`${width}x${height} ${g.id}: esce in larghezza (${scatola.x}..${scatola.x + scatola.width})`);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    if (overflow) problemi.push(`${width}x${height} ${g.id}: pagina che scorre in orizzontale`);
    await attesa.screenshot({ path: resolve(uscita, `${width}x${height}-${g.id}.png`) });
  }
  await page.close();
}
await browser.close();

if (problemi.length) {
  console.error('Problemi:');
  for (const p of problemi) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`attesa-foto OK — ${misure.length * CATALOGO.length} immagini in docs/AUDIT-GRAFICO/attese/`);
