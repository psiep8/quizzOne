import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { onRequestPost as requestCode } from '../functions/api/request-code.js';
import { onRequestPost as activate } from '../functions/api/activate.js';
import { onRequestGet as manifest } from '../functions/api/manifest.js';
import { onRequestPost as dispositivo } from '../functions/api/dispositivo.js';
import { onRequestGet as download } from '../functions/api/download.js';
import { onRequestGet as launcher } from '../functions/api/launcher.js';
import { onRequestPost as revoke } from '../functions/api/revoke.js';
import { onRequestPost as tunnel } from '../functions/api/tunnel.js';
import { creaTunnel } from '../functions/_lib/tunnel.js';
import { firmaDownload, firmaDispositivo } from '../functions/_lib/core.js';

const ORIGINE = 'http://127.0.0.1:4321';
const CONTENUTO = Buffer.from('contenuto di prova del pacchetto');
const SHA = createHash('sha256').update(CONTENUTO).digest('hex');
const LAUNCHER = Buffer.from('launcher di prova');

function kvFinto() {
  const mappa = new Map();
  return {
    mappa,
    async get(chiave, tipo) {
      const voce = mappa.get(chiave);
      if (!voce) return null;
      if (voce.scade && voce.scade < Date.now() / 1000) {
        mappa.delete(chiave);
        return null;
      }
      return tipo === 'json' ? JSON.parse(voce.valore) : voce.valore;
    },
    async put(chiave, valore, opzioni = {}) {
      mappa.set(chiave, {
        valore: String(valore),
        scade: opzioni.expirationTtl ? Date.now() / 1000 + Number(opzioni.expirationTtl) : null,
      });
    },
    async delete(chiave) {
      mappa.delete(chiave);
    },
  };
}

function r2Finto(file = {}) {
  const releaseX64 = 'releases/4.0.0-aaaaaaaaaaaaaaaa';
  const manifestBase = {
    schema: 1,
    version: '4.0.0',
    generatedAt: '2026-12-06T00:00:00.000Z',
    totalBytes: CONTENUTO.length,
    packages: [
      {
        id: 'core',
        name: 'Gioco e regia',
        what: 'Server e regia',
        required: true,
        bytes: CONTENUTO.length,
        files: [{ path: 'core/demo.bin', bytes: CONTENUTO.length, sha256: SHA }],
      },
    ],
  };
  const files = new Map(
    Object.entries({
      'manifest.json': JSON.stringify(manifestBase),
      [`${releaseX64}/manifest.json`]: JSON.stringify({ ...manifestBase, release: releaseX64 }),
      'core/demo.bin': CONTENUTO,
      'launcher/quizzone-launcher-4.0.0-win-x64.zip': LAUNCHER,
      'launcher/quizzone-launcher-4.0.0-win-arm64.zip': LAUNCHER,
      ...file,
    }).map(([chiave, valore]) => [chiave, Buffer.isBuffer(valore) ? valore : Buffer.from(valore)]),
  );
  return {
    files,
    async get(chiave, opzioni) {
      const dati = files.get(chiave);
      if (!dati) return null;
      const range = typeof opzioni?.range?.get === 'function' ? opzioni.range.get('range') : null;
      if (!range) {
        return {
          body: new Blob([dati]).stream(),
          size: dati.length,
          httpEtag: '"test"',
          text: async () => dati.toString('utf8'),
        };
      }
      const [, da, a] = /^bytes=(\d*)-(\d*)$/.exec(range) || [];
      const inizio = da ? Number(da) : 0;
      const fine = a ? Math.min(Number(a), dati.length - 1) : dati.length - 1;
      const parte = dati.subarray(inizio, fine + 1);
      return {
        body: new Blob([parte]).stream(),
        size: dati.length,
        range: { offset: inizio, length: parte.length },
        httpEtag: '"test"',
      };
    },
    async head(chiave) {
      const dati = files.get(chiave);
      return dati ? { size: dati.length } : null;
    },
  };
}

function ambiente(extra = {}) {
  const outbox = [];
  const kitKv = kvFinto();
  kitKv.mappa.set('kit-platforms', {
    valore: JSON.stringify({ 'windows:x64': 'releases/4.0.0-aaaaaaaaaaaaaaaa' }),
    scade: null,
  });
  return {
    SITO_DEV: '1',
    SITO_ENV: 'development',
    SITO_ORIGIN: ORIGINE,
    SIGNING_SECRET: 'segreto-di-prova-lungo-abbastanza-32',
    ADMIN_TOKEN: 'admin-di-prova-lungo-abbastanza',
    MAIL_FROM: 'quizzOne <test@localhost>',
    MAX_DEVICES: '3',
    CF_ACCOUNT_ID: 'account-di-prova',
    CF_API_TOKEN: 'token-di-prova',
    CF_ZONE_ID: 'zona-di-prova',
    KIT_ZONE: 'play.example.test',
    KIT_PORT: '8080',
    KIT_KV: kitKv,
    KIT: r2Finto(),
    __outbox: outbox,
    ...extra,
  };
}

async function chiama(gestore, env, { path = '/', method = 'POST', body, headers = {}, url } = {}) {
  const richiesta = new Request(url ?? `${ORIGINE}/api${path}`, {
    method,
    headers: { origin: ORIGINE, ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const risposta = await gestore({ request: richiesta, env, params: {}, next: async () => new Response('', { status: 404 }) });
  const testo = await risposta.text();
  return { status: risposta.status, dati: testo ? JSON.parse(testo) : null, headers: risposta.headers };
}

async function chiediCodice(env, email = 'prova@example.it') {
  const esito = await chiama(requestCode, env, { path: '/request-code', body: { email } });
  assert.equal(esito.status, 200, JSON.stringify(esito.dati));
  return env.__outbox.at(-1).code;
}

async function attiva(env, { email = 'prova@example.it', device = 'a'.repeat(32) } = {}) {
  const code = await chiediCodice(env, email);
  return chiama(activate, env, {
    path: '/activate',
    body: { email, code, deviceId: device, deviceName: 'PC di prova' },
  });
}

function linkManifest(dati, { path = 'core/demo.bin', release } = {}) {
  const query = new URLSearchParams({
    kit: dati.kitCode,
    device: 'a'.repeat(32),
    path,
    e: String(dati.download.e),
    s: dati.download.s,
  });
  if (release) query.set('release', release);
  return `${ORIGINE}/api/download?${query.toString()}`;
}

function manifestRelease(release, contenuto = CONTENUTO) {
  const sha256 = createHash('sha256').update(contenuto).digest('hex');
  return {
    schema: 1,
    version: '4.0.0',
    generatedAt: '2026-12-06T00:00:00.000Z',
    totalBytes: contenuto.length,
    release,
    packages: [
      {
        id: 'core',
        name: 'Gioco e regia',
        what: 'Server e regia',
        required: true,
        bytes: contenuto.length,
        files: [{ path: 'core/demo.bin', bytes: contenuto.length, sha256 }],
      },
    ],
  };
}

test('request-code valida l’e-mail e non la restituisce', async () => {
  const env = ambiente();
  assert.equal((await chiama(requestCode, env, { path: '/request-code', body: { email: 'non-una-email' } })).status, 400);
  const esito = await chiama(requestCode, env, { path: '/request-code', body: { email: 'Prova@Example.it' } });
  assert.equal(esito.status, 200);
  assert.deepEqual(esito.dati, { ok: true });
  assert.equal(env.__outbox.length, 1);
  assert.equal(env.__outbox[0].to, 'prova@example.it');
  assert.match(env.__outbox[0].code, /^\d{6}$/);
});

test('request-code ha un limite per e-mail', async () => {
  const env = ambiente();
  for (let i = 0; i < 5; i++) {
    assert.equal((await chiama(requestCode, env, { path: '/request-code', body: { email: 'limite@example.it' } })).status, 200);
  }
  const sesto = await chiama(requestCode, env, { path: '/request-code', body: { email: 'limite@example.it' } });
  assert.equal(sesto.status, 429);
  assert.equal(sesto.dati.code, 'rate-limit');
});

test('in produzione senza Turnstile configurato si fallisce chiusi', async () => {
  const env = ambiente({ SITO_DEV: '0', SITO_ENV: 'production', __outbox: [] });
  const esito = await chiama(requestCode, env, { path: '/request-code', body: { email: 'prod@example.it' } });
  assert.equal(esito.status, 503);
  assert.equal(esito.dati.code, 'turnstile-config');
});

test('l’attivazione rifiuta un codice sbagliato e poi accetta quello giusto', async () => {
  const env = ambiente();
  const code = await chiediCodice(env);
  const sbagliato = await chiama(activate, env, {
    path: '/activate',
    body: { email: 'prova@example.it', code: code === '000000' ? '111111' : '000000', deviceId: 'b'.repeat(32) },
  });
  assert.equal(sbagliato.status, 401);
  const giusto = await chiama(activate, env, {
    path: '/activate',
    body: { email: 'prova@example.it', code, deviceId: 'b'.repeat(32), deviceName: 'Portatile' },
  });
  assert.equal(giusto.status, 200);
  assert.match(giusto.dati.kitCode, /^[A-Z2-9]{6}$/);
  assert.equal(giusto.dati.devices, 1);
  assert.ok(giusto.dati.deviceToken.startsWith('d1.'));
  assert.equal(JSON.stringify(giusto.dati).includes('prova@example.it'), false);
});

test('dispositivo dà un token al Launcher senza e-mail e rispetta il limite', async () => {
  const env = ambiente();
  const attivazione = await attiva(env);
  const kitCode = attivazione.dati.kitCode;

  const sconosciuto = await chiama(dispositivo, env, {
    path: '/dispositivo',
    body: { kitCode: 'ZZZZZZ', deviceId: 'b'.repeat(32) },
  });
  assert.equal(sconosciuto.status, 404);
  assert.equal(
    (await chiama(dispositivo, env, { path: '/dispositivo', body: { kitCode, deviceId: 'non-un-id' } })).status,
    400,
  );

  // Lo stesso dispositivo non consuma un secondo posto e riceve un token nuovo.
  const stesso = await chiama(dispositivo, env, {
    path: '/dispositivo',
    body: { kitCode, deviceId: 'a'.repeat(32), deviceName: 'PC della TV' },
  });
  assert.equal(stesso.status, 200, JSON.stringify(stesso.dati));
  assert.equal(stesso.dati.devices, 1);
  assert.ok(stesso.dati.deviceToken.startsWith('d1.'));
  assert.equal(JSON.stringify(stesso.dati).includes('@'), false);

  // Un secondo e un terzo dispositivo entrano dal Launcher; il quarto no.
  for (const deviceId of ['b'.repeat(32), 'c'.repeat(32)]) {
    const esito = await chiama(dispositivo, env, {
      path: '/dispositivo',
      body: { kitCode, deviceId, deviceName: 'Launcher' },
    });
    assert.equal(esito.status, 200, JSON.stringify(esito.dati));
  }
  const quarto = await chiama(dispositivo, env, {
    path: '/dispositivo',
    body: { kitCode, deviceId: 'd'.repeat(32) },
  });
  assert.equal(quarto.status, 409);
  assert.equal(quarto.dati.code, 'limite-dispositivi');
});

test('il limite è tre dispositivi, e lo stesso dispositivo non consuma un posto', async () => {
  const env = ambiente();
  for (let i = 0; i < 3; i++) {
    const esito = await attiva(env, { device: String(i + 1).repeat(32).slice(0, 32) });
    assert.equal(esito.status, 200);
    assert.equal(esito.dati.devices, i + 1);
  }
  // Lo stesso dispositivo riattivato non aggiunge un quarto posto.
  const code = await chiediCodice(env);
  const riattiva = await chiama(activate, env, {
    path: '/activate',
    body: { email: 'prova@example.it', code, deviceId: '1'.repeat(32) },
  });
  assert.equal(riattiva.status, 200);
  assert.equal(riattiva.dati.devices, 3);

  const quartoCode = await chiediCodice(env);
  const quarto = await chiama(activate, env, {
    path: '/activate',
    body: { email: 'prova@example.it', code: quartoCode, deviceId: '4'.repeat(32) },
  });
  assert.equal(quarto.status, 409);
  assert.equal(quarto.dati.code, 'limite-dispositivi');
});

test('manifest richiede token e dispositivo, e firma i download', async () => {
  const env = ambiente();
  const attivazione = await attiva(env);
  const kitCode = attivazione.dati.kitCode;
  const deviceToken = attivazione.dati.deviceToken;

  assert.equal((await chiama(manifest, env, { path: '/manifest', method: 'GET' })).status, 404);

  const valido = await chiama(manifest, env, {
    method: 'GET',
    url: `${ORIGINE}/api/manifest?kit=${kitCode}&device=${'a'.repeat(32)}&token=${encodeURIComponent(deviceToken)}&os=windows&arch=x64`,
  });
  assert.equal(valido.status, 200, JSON.stringify(valido.dati));
  assert.equal(valido.dati.download.base, '/api/download');
  assert.ok(Number(valido.dati.download.e) > Math.floor(Date.now() / 1000));
  assert.match(valido.dati.download.s, /^[a-f0-9]{64}$/);
  assert.equal(JSON.stringify(valido.dati).includes('@'), false);

  for (const target of ['os=macos&arch=universal', 'os=windows&arch=arm64', 'os=linux&arch=x64']) {
    const nonDisponibile = await chiama(manifest, env, {
      method: 'GET',
      url: `${ORIGINE}/api/manifest?kit=${kitCode}&device=${'a'.repeat(32)}&token=${encodeURIComponent(deviceToken)}&${target}`,
    });
    assert.equal(nonDisponibile.status, 404, target);
  }
});

test('manifest seleziona la release associata a Windows ARM64', async () => {
  const env = ambiente();
  const attivazione = await attiva(env);
  const releaseArm = 'releases/4.0.0-bbbbbbbbbbbbbbbb';
  env.KIT.files.set(`${releaseArm}/manifest.json`, Buffer.from(JSON.stringify(manifestRelease(releaseArm))));
  const piattaforme = await env.KIT_KV.get('kit-platforms', 'json');
  piattaforme['windows:arm64'] = releaseArm;
  await env.KIT_KV.put('kit-platforms', JSON.stringify(piattaforme));

  const risposta = await chiama(manifest, env, {
    method: 'GET',
    url: `${ORIGINE}/api/manifest?kit=${attivazione.dati.kitCode}&device=${'a'.repeat(32)}&token=${encodeURIComponent(attivazione.dati.deviceToken)}&os=windows&arch=arm64`,
  });
  assert.equal(risposta.status, 200, JSON.stringify(risposta.dati));
  assert.equal(risposta.dati.release, releaseArm);
  assert.equal(risposta.dati.download.release, releaseArm);
});

test('download: firma, scadenza e appartenenza al manifest', async () => {
  const env = ambiente();
  const attivazione = await attiva(env);
  const kitCode = attivazione.dati.kitCode;
  const deviceId = 'a'.repeat(32);
  const scadenza = Math.floor(Date.now() / 1000) + 600;
  const firma = await firmaDownload(env, kitCode, deviceId, scadenza);

  const url = `${ORIGINE}/api/download?kit=${kitCode}&device=${deviceId}&path=core/demo.bin&e=${scadenza}&s=${firma}`;
  const risposta = await download({
    request: new Request(url),
    env,
    params: {},
  });
  assert.equal(risposta.status, 200);
  assert.deepEqual(Buffer.from(await risposta.arrayBuffer()), CONTENUTO);
  assert.equal(risposta.headers.get('content-type'), 'application/octet-stream');

  const fuori = new Request(`${url.replace('core/demo.bin', 'core/altro.bin')}`);
  assert.equal((await download({ request: fuori, env })).status, 404);

  const scaduto = await firmaDownload(env, kitCode, deviceId, 1);
  const vecchio = new Request(`${ORIGINE}/api/download?kit=${kitCode}&device=${deviceId}&path=core/demo.bin&e=1&s=${scaduto}`);
  assert.equal((await download({ request: vecchio, env })).status, 401);

  const manomesso = new Request(`${ORIGINE}/api/download?kit=${kitCode}&device=${deviceId}&path=core/demo.bin&e=${scadenza}&s=${'0'.repeat(64)}`);
  assert.equal((await download({ request: manomesso, env })).status, 401);
});

test('download usa la release immutabile e il manifest espone il pin', async () => {
  const env = ambiente();
  const attivazione = await attiva(env);
  const release = 'releases/4.0.0-aaaaaaaaaaaaaaaa';
  const nuovo = Buffer.from('contenuto della release nuova');
  const manifestNuovo = manifestRelease(release, nuovo);
  env.KIT.files.set('manifest.json', Buffer.from(JSON.stringify(manifestNuovo)));
  env.KIT.files.set(`${release}/manifest.json`, Buffer.from(JSON.stringify(manifestNuovo)));
  env.KIT.files.set(`${release}/core/demo.bin`, nuovo);

  const dati = await chiama(manifest, env, {
    method: 'GET',
    url: `${ORIGINE}/api/manifest?kit=${attivazione.dati.kitCode}&device=${'a'.repeat(32)}&token=${encodeURIComponent(attivazione.dati.deviceToken)}&os=windows&arch=x64`,
  });
  assert.equal(dati.status, 200, JSON.stringify(dati.dati));
  assert.equal(dati.dati.release, release);
  assert.equal(dati.dati.download.release, release);

  const risposta = await download({
    request: new Request(linkManifest(dati.dati, { release })),
    env,
  });
  assert.equal(risposta.status, 200);
  assert.deepEqual(Buffer.from(await risposta.arrayBuffer()), nuovo);

  const senzaPin = await download({
    request: new Request(linkManifest(dati.dati)),
    env,
  });
  assert.equal(senzaPin.status, 200);
  assert.deepEqual(Buffer.from(await senzaPin.arrayBuffer()), nuovo);
});

test('una release precedente resta scaricabile dopo lo switch del manifest', async () => {
  const env = ambiente();
  const attivazione = await attiva(env);
  const vecchia = 'releases/4.0.0-bbbbbbbbbbbbbbbb';
  const nuova = 'releases/4.0.0-cccccccccccccccc';
  const vecchioContenuto = Buffer.from('contenuto vecchio');
  const nuovoContenuto = Buffer.from('contenuto nuovo');
  const manifestVecchio = manifestRelease(vecchia, vecchioContenuto);
  const manifestNuovo = manifestRelease(nuova, nuovoContenuto);
  env.KIT.files.set(`${vecchia}/manifest.json`, Buffer.from(JSON.stringify(manifestVecchio)));
  env.KIT.files.set(`${vecchia}/core/demo.bin`, vecchioContenuto);
  env.KIT.files.set('manifest.json', Buffer.from(JSON.stringify(manifestNuovo)));
  env.KIT.files.set(`${nuova}/manifest.json`, Buffer.from(JSON.stringify(manifestNuovo)));
  env.KIT.files.set(`${nuova}/core/demo.bin`, nuovoContenuto);
  await env.KIT_KV.put('kit-platforms', JSON.stringify({ 'windows:x64': nuova }));

  const dati = await chiama(manifest, env, {
    method: 'GET',
    url: `${ORIGINE}/api/manifest?kit=${attivazione.dati.kitCode}&device=${'a'.repeat(32)}&token=${encodeURIComponent(attivazione.dati.deviceToken)}&os=windows&arch=x64`,
  });
  assert.equal(dati.status, 200, JSON.stringify(dati.dati));
  assert.equal(dati.dati.download.release, nuova);

  const vecchio = await download({
    request: new Request(linkManifest(dati.dati, { release: vecchia })),
    env,
  });
  assert.equal(vecchio.status, 200);
  assert.deepEqual(Buffer.from(await vecchio.arrayBuffer()), vecchioContenuto);

  const invalida = await download({
    request: new Request(linkManifest(dati.dati, { release: 'releases/../fuori' })),
    env,
  });
  assert.equal(invalida.status, 400);

  const assente = await download({
    request: new Request(linkManifest(dati.dati, { release: 'releases/4.0.0-dddddddddddddddd' })),
    env,
  });
  assert.equal(assente.status, 404);
  assert.equal((await assente.json()).code, 'release');
});

test('download supporta Range per la ripresa', async () => {
  const env = ambiente();
  const attivazione = await attiva(env);
  const kitCode = attivazione.dati.kitCode;
  const deviceId = 'a'.repeat(32);
  const scadenza = Math.floor(Date.now() / 1000) + 600;
  const firma = await firmaDownload(env, kitCode, deviceId, scadenza);
  const url = `${ORIGINE}/api/download?kit=${kitCode}&device=${deviceId}&path=core/demo.bin&e=${scadenza}&s=${firma}`;
  const risposta = await download({
    request: new Request(url, { headers: { range: 'bytes=0-9' } }),
    env,
  });
  assert.equal(risposta.status, 206);
  assert.equal(risposta.headers.get('content-range'), `bytes 0-9/${CONTENUTO.length}`);
  assert.equal((await risposta.arrayBuffer()).byteLength, 10);
});

test('il Launcher si scarica solo con un dispositivo valido', async () => {
  const env = ambiente();
  const attivazione = await attiva(env);
  const kitCode = attivazione.dati.kitCode;
  const deviceId = 'a'.repeat(32);
  const token = attivazione.dati.deviceToken;

  const esito = await chiama(launcher, env, {
    method: 'GET',
    url: `${ORIGINE}/api/launcher?kit=${kitCode}&device=${deviceId}&token=${encodeURIComponent(token)}&os=windows&arch=x64`,
  });
  assert.equal(esito.status, 200, JSON.stringify(esito.dati));
  assert.ok(esito.dati.url.startsWith('/api/download?'));
  assert.equal(esito.dati.os, 'windows');
  assert.equal(esito.dati.arch, 'x64');

  env.KIT.files.delete('launcher/quizzone-launcher-4.0.0-win-x64.zip');
  const senza = await chiama(launcher, env, {
    method: 'GET',
    url: `${ORIGINE}/api/launcher?kit=${kitCode}&device=${deviceId}&token=${encodeURIComponent(token)}&os=windows&arch=x64`,
  });
  assert.equal(senza.status, 404);
  assert.equal(senza.dati.code, 'launcher');
});

test('il Launcher non restituisce un binario di un sistema o processore diverso', async () => {
  const env = ambiente();
  const attivazione = await attiva(env);
  const kitCode = attivazione.dati.kitCode;
  const deviceId = 'a'.repeat(32);
  const token = attivazione.dati.deviceToken;

  const arm = await chiama(launcher, env, {
    method: 'GET',
    url: `${ORIGINE}/api/launcher?kit=${kitCode}&device=${deviceId}&token=${encodeURIComponent(token)}&os=windows&arch=arm64`,
  });
  assert.equal(arm.status, 200, JSON.stringify(arm.dati));
  assert.equal(new URL(arm.dati.url, ORIGINE).searchParams.get('path'), 'launcher/quizzone-launcher-4.0.0-win-arm64.zip');

  for (const target of ['os=windows', 'os=windows&arch=x86', 'os=macos&arch=universal']) {
    const esito = await chiama(launcher, env, {
      method: 'GET',
      url: `${ORIGINE}/api/launcher?kit=${kitCode}&device=${deviceId}&token=${encodeURIComponent(token)}&${target}`,
    });
    assert.notEqual(esito.status, 200, target);
  }
});

test('la revoca toglie il dispositivo e il manifest lo rifiuta', async () => {
  const env = ambiente();
  const attivazione = await attiva(env);
  const kitCode = attivazione.dati.kitCode;
  const deviceId = 'a'.repeat(32);
  const token = attivazione.dati.deviceToken;

  assert.equal(
    (await chiama(revoke, env, { path: '/revoke', body: { kitCode }, headers: { 'x-admin-token': 'sbagliato' } })).status,
    401,
  );
  const ok = await chiama(revoke, env, {
    path: '/revoke',
    body: { kitCode },
    headers: { 'x-admin-token': env.ADMIN_TOKEN },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.dati.devices, 0);

  const dopo = await chiama(manifest, env, {
    method: 'GET',
    url: `${ORIGINE}/api/manifest?kit=${kitCode}&device=${deviceId}&token=${encodeURIComponent(token)}&os=windows&arch=x64`,
  });
  assert.equal(dopo.status, 401);
});

function rispostaCloudflare(result, status = 200) {
  return new Response(JSON.stringify({ success: true, result }), { status });
}

test('il tunnel crea il DNS del kit e riusa host, tunnel e record', async () => {
  const chiamate = [];
  const risposte = [
    rispostaCloudflare([]),
    rispostaCloudflare({ id: 'tunnel-1', token: 'token-tunnel' }),
    rispostaCloudflare({}),
    rispostaCloudflare([]),
    rispostaCloudflare({
      id: 'dns-1',
      type: 'CNAME',
      name: 'abc234.play.example.test',
      content: 'tunnel-1.cfargotunnel.com',
      proxied: true,
    }),
    rispostaCloudflare({}),
    rispostaCloudflare([
      {
        id: 'dns-1',
        type: 'CNAME',
        name: 'abc234.play.example.test',
        content: 'tunnel-1.cfargotunnel.com',
        proxied: true,
      },
    ]),
  ];
  const fetchFinto = async (url, opzioni = {}) => {
    chiamate.push({ url, metodo: opzioni.method ?? 'GET', body: opzioni.body });
    return risposte.shift();
  };
  const env = ambiente({ __fetch: fetchFinto });
  const primo = await creaTunnel({ env, kitCode: 'ABC234' });
  assert.equal(primo.host, 'abc234.play.example.test');
  assert.equal(primo.token, 'token-tunnel');
  assert.equal(primo.dnsRecordId, 'dns-1');
  assert.equal(primo.zoneId, 'zona-di-prova');
  assert.equal(chiamate.length, 5);
  assert.match(chiamate[3].url, /\/zones\/zona-di-prova\/dns_records\?type=CNAME&name=abc234\.play\.example\.test/);
  assert.equal(chiamate[4].metodo, 'POST');
  assert.deepEqual(JSON.parse(chiamate[4].body), {
    type: 'CNAME',
    name: 'abc234.play.example.test',
    content: 'tunnel-1.cfargotunnel.com',
    proxied: true,
    ttl: 1,
  });

  const secondo = await creaTunnel({ env, kitCode: 'ABC234' });
  assert.equal(secondo.host, primo.host);
  assert.equal(secondo.dnsRecordId, 'dns-1');
  assert.equal(chiamate.length, 7, 'il secondo giro ricontrolla il DNS ma non ricrea il tunnel');
  assert.equal(
    chiamate.slice(5).some((chiamata) => chiamata.metodo === 'POST' || chiamata.url.includes('/cfd_tunnel?')),
    false,
  );

  const endpoint = await chiama(tunnel, env, {
    path: '/tunnel',
    body: { kit: 'ABC234', device: 'a'.repeat(32), token: await firmaDispositivo(env, 'ABC234', 'a'.repeat(32), Math.floor(Date.now() / 1000) + 600) },
  });
  assert.equal(endpoint.status, 404, 'il kit non esiste: il tunnel non si regala');
});

test('il tunnel aggiorna un DNS esistente con target sbagliato', async () => {
  const chiamate = [];
  const risposte = [
    rispostaCloudflare({}),
    rispostaCloudflare([
      {
        id: 'dns-vecchio',
        type: 'CNAME',
        name: 'abc234.play.example.test',
        content: 'tunnel-vecchio.cfargotunnel.com',
        proxied: true,
      },
    ]),
    rispostaCloudflare({ id: 'dns-vecchio', type: 'CNAME', name: 'abc234.play.example.test', content: 'tunnel-1.cfargotunnel.com', proxied: true }),
  ];
  const fetchFinto = async (url, opzioni = {}) => {
    chiamate.push({ url, metodo: opzioni.method ?? 'GET', body: opzioni.body });
    return risposte.shift();
  };
  const env = ambiente({ __fetch: fetchFinto });
  await env.KIT_KV.put('tunnel:ABC234', JSON.stringify({ id: 'tunnel-1', host: 'abc234.play.example.test', token: 'token-tunnel' }));

  const esito = await creaTunnel({ env, kitCode: 'ABC234' });
  assert.equal(esito.dnsRecordId, 'dns-vecchio');
  assert.equal(chiamate.length, 3);
  assert.equal(chiamate[2].metodo, 'PATCH');
  assert.match(chiamate[2].url, /\/dns_records\/dns-vecchio$/);
  assert.deepEqual(JSON.parse(chiamate[2].body), {
    content: 'tunnel-1.cfargotunnel.com',
    proxied: true,
  });
});

test('il tunnel ricava la zona dal suffisso se CF_ZONE_ID manca', async () => {
  const chiamate = [];
  const risposte = [
    rispostaCloudflare({}),
    rispostaCloudflare([]),
    rispostaCloudflare([{ id: 'zona-2', name: 'example.test' }]),
    rispostaCloudflare([]),
    rispostaCloudflare({ id: 'dns-2', type: 'CNAME', name: 'abc234.play.example.test', content: 'tunnel-1.cfargotunnel.com', proxied: true }),
  ];
  const fetchFinto = async (url, opzioni = {}) => {
    chiamate.push({ url, metodo: opzioni.method ?? 'GET', body: opzioni.body });
    return risposte.shift();
  };
  const env = ambiente({ __fetch: fetchFinto, CF_ZONE_ID: '' });
  await env.KIT_KV.put('tunnel:ABC234', JSON.stringify({ id: 'tunnel-1', host: 'abc234.play.example.test', token: 'token-tunnel' }));

  const esito = await creaTunnel({ env, kitCode: 'ABC234' });
  assert.equal(esito.zoneId, 'zona-2');
  assert.match(chiamate[1].url, /\/zones\?name=play\.example\.test$/);
  assert.match(chiamate[2].url, /\/zones\?name=example\.test$/);
  assert.equal(chiamate.length, 5);
});

test('senza configurazione Cloudflare il tunnel risponde 503', async () => {
  const env = ambiente();
  const attivazione = await attiva(env);
  env.CF_API_TOKEN = '';
  const esito = await chiama(tunnel, env, {
    path: '/tunnel',
    body: {
      kit: attivazione.dati.kitCode,
      device: 'a'.repeat(32),
      token: attivazione.dati.deviceToken,
    },
  });
  assert.equal(esito.status, 503);
  assert.equal(esito.dati.code, 'tunnel-config');
});
