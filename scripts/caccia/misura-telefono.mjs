#!/usr/bin/env node
/**
 * Misura i frame del telefono in `/caccia/prova?misura=1`.
 *
 * La pagina muove da sola il joystick per 60 secondi e lascia il risultato in
 * `window.__cacciaFrameStats`; qui si aspetta la fine e si stampa il JSON, così
 * la tabella della C-1 si rifà con lo stesso comando. Serve una build servita
 * in locale e Chromium di Playwright installato.
 *
 * Uso: `npm run caccia:misura -- http://127.0.0.1:4300/caccia/prova?misura=1`
 */
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://127.0.0.1:4300/caccia/prova?misura=1';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 844, height: 1010 } });
const logs = [];
page.on('console', (message) => logs.push(`${message.type()}: ${message.text()}`));
await page.bringToFront();
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => window.__cacciaFrameStats?.live === true, null, { timeout: 30000 });
await page.waitForFunction(() => window.__cacciaFrameStats?.live === false, null, { timeout: 90000 });
const stats = await page.evaluate(() => window.__cacciaFrameStats);
console.log(JSON.stringify({ stats, logs }, null, 2));
await browser.close();
