#!/usr/bin/env node
/**
 * Server di sviluppo del sito, senza wrangler.
 *
 * <p>Serve `public/` e monta le stesse Pages Functions con un KV in memoria e
 * un R2 locale in `.dev-kit/`. Non è un emulatore Cloudflare: serve a provare
 * il flusso (codice, attivazione, manifest, download) e a far girare
 * Playwright senza rete né credenziali.</p>
 *
 * <p>La posta finta resta in memoria e in `.cache/sito-mail.json`; l'endpoint
 * `/api/dev-mail` esiste solo qui, mai su Pages.</p>
 */

import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { onRequest as middleware } from './functions/_middleware.js';
import { onRequestPost as requestCode } from './functions/api/request-code.js';
import { onRequestPost as activate } from './functions/api/activate.js';
import { onRequestPost as dispositivo } from './functions/api/dispositivo.js';
import { onRequestGet as manifest } from './functions/api/manifest.js';
import { onRequestGet as download } from './functions/api/download.js';
import { onRequestGet as launcher } from './functions/api/launcher.js';
import { onRequestPost as revoke } from './functions/api/revoke.js';
import { onRequestPost as tunnel } from './functions/api/tunnel.js';
import { onRequestGet as pingBytes } from './functions/api/ping-bytes.js';
import { onRequestGet as health } from './functions/api/health.js';

const QUI = dirname(fileURLToPath(import.meta.url));
const RADICE = resolve(QUI, '..', '..');
const PUBBLICO = join(RADICE, 'apps', 'sito', 'public');
const DEV_KIT = join(RADICE, 'apps', 'sito', '.dev-kit');
const POSTA = join(RADICE, '.cache', 'sito-mail.json');
const PORTA = Number((process.argv.includes('--port') && process.argv[process.argv.indexOf('--port') + 1]) || process.env.PORT || 4321);

class KvMemoria {
  #valori = new Map();

  async get(chiave, tipo) {
    const voce = this.#valori.get(chiave);
    if (!voce) return null;
    if (voce.scade && voce.scade < Date.now() / 1000) {
      this.#valori.delete(chiave);
      return null;
    }
    if (tipo === 'json') {
      try {
        return JSON.parse(voce.valore);
      } catch {
        return null;
      }
    }
    return voce.valore;
  }

  async put(chiave, valore, opzioni = {}) {
    this.#valori.set(chiave, {
      valore: String(valore),
      scade: opzioni.expirationTtl ? Date.now() / 1000 + Number(opzioni.expirationTtl) : null,
    });
  }

  async delete(chiave) {
    this.#valori.delete(chiave);
  }
}

class R2Memoria {
  constructor(radice) {
    this.radice = resolve(radice);
  }

  #percorso(chiave) {
    const percorso = resolve(this.radice, chiave);
    if (percorso !== this.radice && !percorso.startsWith(this.radice + sep)) {
      throw new Error('Chiave R2 fuori dalla radice');
    }
    return percorso;
  }

  async head(chiave) {
    const percorso = this.#percorso(chiave);
    if (!existsSync(percorso) || !statSync(percorso).isFile()) return null;
    return { size: statSync(percorso).size };
  }

  async get(chiave, opzioni) {
    const percorso = this.#percorso(chiave);
    if (!existsSync(percorso) || !statSync(percorso).isFile()) return null;
    const tutti = readFileSync(percorso);
    let inizio = 0;
    let fine = tutti.length - 1;
    const intestazione =
      typeof opzioni?.range?.get === 'function' ? opzioni.range.get('range') : null;
    if (intestazione) {
      const trovato = /^bytes=(\d*)-(\d*)$/.exec(intestazione);
      if (!trovato) throw new Error('Range non valido');
      inizio = trovato[1] ? Number(trovato[1]) : 0;
      fine = trovato[2] ? Number(trovato[2]) : tutti.length - 1;
      if (inizio > fine || inizio >= tutti.length) throw new Error('Range non valido');
      fine = Math.min(fine, tutti.length - 1);
    }
    const dati = tutti.subarray(inizio, fine + 1);
    return {
      body: new Blob([dati]).stream(),
      size: tutti.length,
      range: intestazione ? { offset: inizio, length: dati.length } : undefined,
      httpEtag: '"dev"',
      text: async () => tutti.toString('utf8'),
    };
  }
}

function semina() {
  mkdirSync(join(DEV_KIT, 'core'), { recursive: true });
  mkdirSync(join(DEV_KIT, 'launcher'), { recursive: true });

  const demo = Buffer.alloc(4096, 7);
  writeFileSync(join(DEV_KIT, 'core', 'demo.bin'), demo);
  const sha = createHash('sha256').update(demo).digest('hex');
  const manifest = {
    schema: 1,
    version: '4.0.0',
    generatedAt: new Date().toISOString(),
    totalBytes: demo.length,
    packages: [
      {
        id: 'core',
        name: 'Gioco e regia',
        what: 'Server, frontend, TV e telefono (demo di sviluppo)',
        required: true,
        bytes: demo.length,
        files: [{ path: 'core/demo.bin', bytes: demo.length, sha256: sha }],
      },
    ],
  };
  writeFileSync(join(DEV_KIT, 'manifest.json'), JSON.stringify(manifest, null, 2));

  const meta = {};
  for (const [sistema, nome] of [
    ['windows', 'win-x64.zip'],
    ['macos', 'mac-universal.zip'],
    ['linux', 'linux-x64.tar.gz'],
  ]) {
    const contenuto = Buffer.from(`launcher demo per ${sistema}`);
    const percorso = `launcher/quizzone-launcher-4.0.0-${nome}`;
    writeFileSync(join(DEV_KIT, percorso), contenuto);
    meta[sistema] = {
      path: percorso,
      bytes: contenuto.length,
      sha256: createHash('sha256').update(contenuto).digest('hex'),
    };
  }
  return { manifest, launcher: meta };
}

const semi = semina();
const kv = new KvMemoria();
kv.put('launcher', JSON.stringify(semi.launcher));

const outbox = [];
const env = {
  SITO_DEV: '1',
  SITO_ENV: 'development',
  SITO_ORIGIN: `http://127.0.0.1:${PORTA}`,
  SIGNING_SECRET: 'sviluppo-segreto-firma-lungo-abbastanza',
  ADMIN_TOKEN: 'sviluppo-admin-token-lungo-abbastanza',
  MAIL_FROM: 'quizzOne <dev@localhost>',
  MAX_DEVICES: '3',
  KIT_ZONE: 'play.quizzone.test',
  KIT_PORT: '8080',
  KIT_KV: kv,
  KIT: new R2Memoria(DEV_KIT),
  __outbox: outbox,
};

const rotte = new Map([
  ['/api/request-code', { POST: requestCode }],
  ['/api/activate', { POST: activate }],
  ['/api/dispositivo', { POST: dispositivo }],
  ['/api/manifest', { GET: manifest }],
  ['/api/download', { GET: download }],
  ['/api/launcher', { GET: launcher }],
  ['/api/revoke', { POST: revoke }],
  ['/api/tunnel', { POST: tunnel }],
  ['/api/ping-bytes', { GET: pingBytes }],
  ['/api/health', { GET: health }],
]);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function fileStatico(url) {
  const percorso = decodeURIComponent(url.pathname);
  const relativo = percorso === '/' ? 'index.html' : percorso.replace(/^\/+/, '');
  const assoluto = resolve(PUBBLICO, relativo);
  if (assoluto !== PUBBLICO && !assoluto.startsWith(PUBBLICO + sep)) return null;
  if (!existsSync(assoluto) || !statSync(assoluto).isFile()) return null;
  return assoluto;
}

function salvaPosta() {
  try {
    mkdirSync(join(RADICE, '.cache'), { recursive: true });
    writeFileSync(POSTA, `${JSON.stringify(outbox.slice(-20), null, 2)}\n`);
  } catch {
    /* la posta finta non deve fermare il server */
  }
}

async function leggiCorpo(request) {
  if (request.method === 'GET' || request.method === 'HEAD') return undefined;
  const pezzi = [];
  for await (const pezzo of request) pezzi.push(pezzo);
  return Buffer.concat(pezzi);
}

async function gestisci(request) {
  const url = new URL(request.url);
  if (url.pathname === '/api/dev-mail') {
    if (request.method !== 'GET') return new Response('Metodo non ammesso', { status: 405 });
    return new Response(JSON.stringify({ messages: outbox.slice(-10) }), {
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  const rotta = rotte.get(url.pathname);
  if (rotta) {
    const gestore = rotta[request.method];
    if (!gestore) return new Response(JSON.stringify({ error: 'Metodo non ammesso' }), { status: 405 });
    const risposta = await gestore({ request, env, params: {}, next: async () => new Response('', { status: 404 }) });
    salvaPosta();
    return middleware({ request, next: async () => risposta });
  }

  if (url.pathname.startsWith('/api/')) {
    return new Response(JSON.stringify({ error: 'Rotta non trovata' }), {
      status: 404,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }

  const file = fileStatico(url);
  if (!file) {
    return new Response('<!doctype html><meta charset="utf-8"><title>404</title><p>Pagina non trovata. <a href="/">Torna alla home</a>.', {
      status: 404,
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
  const dati = readFileSync(file);
  const risposta = new Response(dati, {
    headers: {
      'content-type': MIME[extname(file).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store',
    },
  });
  return middleware({ request, next: async () => risposta });
}

const server = createServer(async (richiesta, risposta) => {
  try {
    const url = `http://127.0.0.1:${PORTA}${richiesta.url}`;
    // Il corpo va letto una volta sola: la Request del gestore nasce dai byte.
    const corpo = await leggiCorpo(richiesta);
    const webRequest = new Request(url, {
      method: richiesta.method,
      headers: richiesta.headers,
      body: corpo,
    });
    const esito = await gestisci(webRequest);
    await scrivi(risposta, esito);
  } catch (errore) {
    console.error(`[sito] ${errore.stack || errore.message}`);
    risposta.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    risposta.end('Errore interno del server di sviluppo.');
  }
});

async function scrivi(risposta, esito) {
  const intestazioni = Object.fromEntries(esito.headers.entries());
  risposta.writeHead(esito.status, intestazioni);
  if (esito.status === 204 || esito.status === 304) {
    risposta.end();
    return;
  }
  const corpo = Buffer.from(await esito.arrayBuffer());
  risposta.end(corpo);
  console.log(`${esito.status} ${corpo.length} B`);
}

server.listen(PORTA, '127.0.0.1', () => {
  console.log(`SITO — http://127.0.0.1:${PORTA} (sviluppo, KV in memoria, posta in ${POSTA})`);
});
