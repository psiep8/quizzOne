import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { apiJson, apriTunnel, attivaKit, ErroreApi, piattaformaHost, scaricaManifest } from '../src/api.mjs';
import {
  cartellaDati,
  configurazionePredefinita,
  leggiConfigurazione,
  percorsi,
  scriviConfigurazione,
  validaConfigurazione,
} from '../src/config.mjs';

const SITO = 'https://quizzone.test';
const DEVICE = 'a'.repeat(32);

test('le cartelle dati seguono il sistema, non la cartella corrente', () => {
  assert.match(cartellaDati({ env: { LOCALAPPDATA: 'C:/Users/x/AppData/Local' }, piattaforma: 'win32' }), /quizzOne$/);
  assert.equal(
    cartellaDati({ env: {}, piattaforma: 'darwin', casa: '/Users/x' }),
    join('/Users/x', 'Library', 'Application Support', 'quizzOne'),
  );
  assert.equal(cartellaDati({ env: { XDG_DATA_HOME: '/dati' }, piattaforma: 'linux' }), join('/dati', 'quizzOne'));
  assert.equal(percorsi('/base').stato, join('/base', 'stato.json'));
});

test('la configurazione rifiuta http non locale e porte impossibili', () => {
  assert.equal(validaConfigurazione(configurazionePredefinita()).ok, true);
  assert.equal(validaConfigurazione({ v: 1, sito: 'http://esempio.it', porta: 8080 }).ok, false);
  assert.equal(validaConfigurazione({ v: 1, sito: 'http://127.0.0.1:4321', porta: 8080 }).ok, true);
  assert.equal(validaConfigurazione({ v: 1, sito: SITO, porta: 0 }).ok, false);
  assert.equal(validaConfigurazione({ v: 1, sito: SITO, porta: 70000 }).ok, false);
});

test('la configurazione si scrive con permessi stretti e si rilegge', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-config-'));
  try {
    const percorso = join(cartella, 'config.json');
    await scriviConfigurazione(percorso, { v: 1, sito: SITO, porta: 9090 });
    const letto = await leggiConfigurazione(percorso);
    assert.deepEqual(letto, { v: 1, sito: SITO, porta: 9090 });
    await assert.rejects(() => scriviConfigurazione(join(cartella, 'x.json'), { v: 1, sito: 'ftp://x', porta: 1 }));
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('apiJson non espone il corpo di un errore e conserva il codice', async () => {
  const fetchFinto = async () =>
    new Response(JSON.stringify({ error: 'Link scaduto', code: 'scaduto' }), {
      status: 401,
      headers: { 'content-type': 'application/json' },
    });
  await assert.rejects(
    () => apiJson({ sito: SITO, percorso: '/api/manifest', fetchImpl: fetchFinto }),
    (errore) => errore instanceof ErroreApi && errore.status === 401 && errore.code === 'scaduto',
  );
});

test('attivaKit manda il codice e accetta solo un token d1', async () => {
  let visto;
  const fetchFinto = async (url, opzioni) => {
    visto = { url: String(url), corpo: JSON.parse(opzioni.body) };
    return new Response(JSON.stringify({ deviceToken: 'd1.1.abc', devices: 1 }), { status: 200 });
  };
  const esito = await attivaKit({
    sito: SITO,
    kitCode: 'abc234',
    deviceId: DEVICE,
    deviceName: 'PC TV',
    fetchImpl: fetchFinto,
  });
  assert.equal(esito.deviceToken, 'd1.1.abc');
  assert.equal(visto.url, `${SITO}/api/dispositivo`);
  assert.deepEqual(visto.corpo, { kitCode: 'ABC234', deviceId: DEVICE, deviceName: 'PC TV' });

  const senzaToken = async () => new Response(JSON.stringify({ ok: true }), { status: 200 });
  await assert.rejects(
    () => attivaKit({ sito: SITO, kitCode: 'ABC234', deviceId: DEVICE, fetchImpl: senzaToken }),
    (errore) => errore.code === 'token',
  );
});

test('manifest e tunnel usano query e corpi previsti', async () => {
  const richieste = [];
  const fetchFinto = async (url, opzioni = {}) => {
    richieste.push({ url: String(url), metodo: opzioni.method, corpo: opzioni.body && JSON.parse(opzioni.body) });
    if (String(url).includes('/api/manifest')) {
      return new Response(JSON.stringify({ schema: 1, version: '4.0.0', packages: [] }), { status: 200 });
    }
    return new Response(JSON.stringify({ host: 'abc234.play.quizzone.it', token: 'tunnel-token' }), { status: 200 });
  };
  await scaricaManifest({
    sito: SITO,
    kitCode: 'ABC234',
    deviceId: DEVICE,
    token: 'd1.1.abc',
    platform: 'win32',
    arch: 'x64',
    fetchImpl: fetchFinto,
  });
  const urlManifest = new URL(richieste[0].url);
  assert.equal(urlManifest.pathname, '/api/manifest');
  assert.deepEqual(Object.fromEntries(urlManifest.searchParams), {
    kit: 'ABC234',
    device: DEVICE,
    token: 'd1.1.abc',
    os: 'windows',
    arch: 'x64',
  });

  const tunnel = await apriTunnel({
    sito: SITO,
    kitCode: 'ABC234',
    deviceId: DEVICE,
    token: 'd1.1.abc',
    fetchImpl: fetchFinto,
  });
  assert.equal(tunnel.url, 'https://abc234.play.quizzone.it');
  assert.deepEqual(richieste[1].corpo, { kit: 'ABC234', device: DEVICE, token: 'd1.1.abc' });

  const hostStrano = async () =>
    new Response(JSON.stringify({ host: '../altro', token: 'x' }), { status: 200 });
  await assert.rejects(
    () => apriTunnel({ sito: SITO, kitCode: 'ABC234', deviceId: DEVICE, token: 'd1.1.abc', fetchImpl: hostStrano }),
    (errore) => errore.code === 'tunnel',
  );
});

test('il Launcher rileva il sistema e la CPU del processo', () => {
  assert.deepEqual(piattaformaHost({ platform: 'win32', arch: 'arm64' }), { os: 'windows', arch: 'arm64' });
  assert.deepEqual(piattaformaHost({ platform: 'win32', arch: 'x64' }), { os: 'windows', arch: 'x64' });
  assert.deepEqual(piattaformaHost({ platform: 'darwin', arch: 'arm64' }), { os: 'macos', arch: 'universal' });
  assert.deepEqual(piattaformaHost({ platform: 'linux', arch: 'x64' }), { os: 'linux', arch: 'x64' });
});
