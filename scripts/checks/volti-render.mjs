#!/usr/bin/env node
/**
 * Renderizza ogni volto della banca Celebrità in Chromium e WebKit.
 *
 * Serve la cartella locale `apps/backend/src/main/resources/static/media/people`
 * su 127.0.0.1, apre un <img> per ogni file e aspetta che l'immagine sia
 * decodificata (`naturalWidth > 0` e `decode()` risolto). Non modifica nulla.
 *
 * Uso:
 *   node scripts/checks/volti-render.mjs [--browser=chromium|webkit|both]
 *                                        [--limit=N] [--json]
 *
 * Esce 1 se un volto non si carica o non si decodifica in almeno un browser.
 */
import { createServer } from 'node:http';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const qui = fileURLToPath(new URL('.', import.meta.url));
const radice = resolve(qui, '../..');
const voltiDir = resolve(radice, 'apps/backend/src/main/resources/static/media/people');

const args = process.argv.slice(2);
const browserArg = (args.find((a) => a.startsWith('--browser=')) ?? '--browser=both').split('=')[1];
const limitArg = args.find((a) => a.startsWith('--limit='));
const limit = limitArg ? Math.max(1, Number(limitArg.split('=')[1]) || 0) : 0;
const asJson = args.includes('--json');

if (!existsSync(voltiDir)) {
  console.error(`Cartella volti assente: ${voltiDir}`);
  console.error('Generala con: node scripts/banche/genera-volti.mjs');
  process.exit(1);
}

const tipi = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

let file = readdirSync(voltiDir)
  .filter((name) => tipi[extname(name).toLowerCase()])
  .sort();
if (limit) file = file.slice(0, limit);

if (file.length === 0) {
  console.error(`Nessun volto in ${voltiDir}`);
  process.exit(1);
}

const server = createServer((req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const name = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
    if (!name || name.includes('/') || name.includes('\\') || name.includes('..')) {
      res.writeHead(400).end('bad request');
      return;
    }
    const full = join(voltiDir, name);
    if (!existsSync(full) || !statSync(full).isFile()) {
      res.writeHead(404).end('not found');
      return;
    }
    const body = readFileSync(full);
    res.writeHead(200, {
      'Content-Type': tipi[extname(name).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': 'no-store',
    });
    res.end(body);
  } catch {
    res.writeHead(500).end('error');
  }
});

await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

const nomiBrowser = browserArg === 'both' ? ['chromium', 'webkit'] : [browserArg];
const motori = { chromium, webkit };
const risultati = {};
let errori = 0;

for (const nome of nomiBrowser) {
  const motore = motori[nome];
  if (!motore) {
    console.error(`Browser sconosciuto: ${nome} (usa chromium, webkit o both)`);
    process.exit(2);
  }
  const browser = await motore.launch();
  const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
  const falliti = [];
  let ok = 0;
  for (const name of file) {
    try {
      await page.setContent(
        `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#111}img{display:block;max-width:640px;max-height:640px}</style><img id="volto" alt="" src="${base}/${encodeURIComponent(name)}">`,
        { waitUntil: 'load', timeout: 15_000 },
      );
      const esito = await page.evaluate(async () => {
        const img = document.getElementById('volto');
        if (!img) return { ok: false, motivo: 'img assente' };
        try {
          await img.decode();
        } catch {
          // decode() può fallire su immagini già decodificate in alcuni motori:
          // decide naturalWidth sotto.
        }
        return {
          ok: img.complete && img.naturalWidth > 0 && img.naturalHeight > 0,
          larghezza: img.naturalWidth,
          altezza: img.naturalHeight,
        };
      });
      if (esito.ok) ok += 1;
      else falliti.push({ file: name, motivo: 'non decodificata', ...esito });
    } catch (error) {
      falliti.push({ file: name, motivo: String(error?.message ?? error) });
    }
  }
  await browser.close();
  risultati[nome] = { totale: file.length, ok, falliti };
  if (falliti.length) errori += falliti.length;
  if (!asJson) {
    console.log(`${nome}: ${ok}/${file.length} volti renderizzati`);
    for (const f of falliti.slice(0, 20)) console.log(`  - ${f.file}: ${f.motivo}`);
    if (falliti.length > 20) console.log(`  ... e altri ${falliti.length - 20}`);
  }
}

server.close();

if (asJson) {
  console.log(JSON.stringify({ volti: file.length, browser: risultati }, null, 2));
} else if (errori === 0) {
  console.log(`volti-render OK — ${file.length} volti × ${nomiBrowser.length} browser (${nomiBrowser.join(', ')})`);
}

process.exit(errori === 0 ? 0 : 1);
