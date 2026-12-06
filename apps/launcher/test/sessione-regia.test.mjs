import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { confrontaVersioni, pianoAggiornamento } from '../src/aggiornamenti.mjs';
import { creaSegretoRegia, chiediCodiceRegia, leggiGiocoAttivo, urlGiocatori, urlRegia, urlTv } from '../src/regia.mjs';
import { indirizziLan, urlRiserva } from '../src/rete.mjs';
import { apriSessione, scaricaTutto } from '../src/sessione.mjs';
import { creaStato, registraPacchetto } from '../src/stato.mjs';

const SHA = 'a'.repeat(64);
const SITO = 'https://quizzone.test';
const MANIFEST = (versione = '4.0.0', scadenza = Math.floor(Date.now() / 1000) + 600) => ({
  schema: 1,
  version: versione,
  totalBytes: 10,
  download: { base: '/api/download', e: scadenza, s: 'f'.repeat(64) },
  packages: [
    {
      id: 'core',
      name: 'Gioco',
      required: true,
      bytes: 10,
      files: [{ path: 'core/a.bin', bytes: 10, sha256: SHA }],
    },
  ],
});

function rispondi(dati, status = 200) {
  return new Response(JSON.stringify(dati), { status, headers: { 'content-type': 'application/json' } });
}

test('la sessione scambia il codice con un token, salva manifest e stato', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-sessione-'));
  const percorsoStato = join(cartella, 'stato.json');
  const percorsoManifest = join(cartella, 'manifest.json');
  const chiamate = [];
  const fetchFinto = async (url) => {
    const indirizzo = new URL(url);
    chiamate.push(indirizzo.pathname);
    if (indirizzo.pathname === '/api/dispositivo') {
      return rispondi({ deviceToken: 'd1.999.firma', expiresAt: Math.floor(Date.now() / 1000) + 900, devices: 1, maxDevices: 3 });
    }
    return rispondi(MANIFEST());
  };
  try {
    const esito = await apriSessione({
      sito: SITO,
      kitCode: 'abc234',
      percorsoStato,
      percorsoManifest,
      fetchImpl: fetchFinto,
    });
    assert.equal(esito.stato.kitCode, 'ABC234');
    assert.equal(esito.stato.deviceToken, 'd1.999.firma');
    assert.equal(esito.stato.manifestVersion, '4.0.0');
    assert.equal(existsSync(percorsoStato), true);
    assert.equal(existsSync(percorsoManifest), true);
    assert.match(readFileSync(percorsoManifest, 'utf8'), /"version": "4.0.0"/);
    assert.deepEqual(chiamate, ['/api/dispositivo', '/api/manifest']);

    // Con un token ancora valido non si richiede un altro dispositivo.
    chiamate.length = 0;
    await apriSessione({
      sito: SITO,
      kitCode: 'ABC234',
      percorsoStato,
      percorsoManifest,
      stato: esito.stato,
      fetchImpl: fetchFinto,
    });
    assert.deepEqual(chiamate, ['/api/manifest']);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('un manifest non valido non viene salvato', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-sessione-rotta-'));
  const percorsoStato = join(cartella, 'stato.json');
  const percorsoManifest = join(cartella, 'manifest.json');
  const fetchFinto = async (url) => {
    if (new URL(url).pathname === '/api/dispositivo') {
      return rispondi({ deviceToken: 'd1.1.x', expiresAt: Math.floor(Date.now() / 1000) + 900 });
    }
    return rispondi({ schema: 1, version: 'x', packages: [] });
  };
  try {
    await assert.rejects(
      () =>
        apriSessione({
          sito: SITO,
          kitCode: 'ABC234',
          percorsoStato,
          percorsoManifest,
          fetchImpl: fetchFinto,
        }),
      (errore) => errore.code === 'manifest',
    );
    assert.equal(existsSync(percorsoManifest), false);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('il download registra il pacchetto e rinnova la firma su 401', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-scarica-'));
  const stato = creaStato({ kitCode: 'ABC234', deviceId: 'a'.repeat(32) });
  let manifest = MANIFEST('4.0.0', Math.floor(Date.now() / 1000) + 600);
  let chiamateManifest = 0;
  let tentativi = 0;
  const fetchFinto = async () => {
    chiamateManifest++;
    manifest = MANIFEST('4.0.0', Math.floor(Date.now() / 1000) + 600);
    return rispondi(manifest);
  };
  const pacchettoFinto = async ({ urlPerFile }) => {
    tentativi++;
    const url = urlPerFile('core/a.bin');
    assert.match(url, /\/api\/download\?/);
    assert.match(url, /s=f{64}/);
    if (tentativi === 1) return { ok: false, file: 0, errori: [{ path: 'core/a.bin', code: 'autorizzazione' }] };
    return { ok: true, file: 1, bytes: 10, errori: [] };
  };
  try {
    const esito = await scaricaTutto({
      sito: SITO,
      percorsi: { kit: cartella, manifest: join(cartella, 'manifest.json'), stato: join(cartella, 'stato.json') },
      stato,
      manifest,
      fetchImpl: fetchFinto,
      scaricaPacchettoImpl: pacchettoFinto,
    });
    assert.equal(esito.ok, true);
    assert.equal(chiamateManifest, 1);
    assert.equal(tentativi, 2);
    assert.equal(stato.packs.core.files, 1);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('regia: TV col segreto, admin col codice, nessun codice inventato', async () => {
  assert.match(creaSegretoRegia({ bytes: () => Buffer.alloc(24, 1) }), /^[a-f0-9]{48}$/);
  assert.equal(urlTv('http://127.0.0.1:8080/', 'segreto').includes('regia=segreto'), true);
  assert.equal(urlRegia('http://127.0.0.1:8080/', '123456').includes('pair=123456'), true);
  assert.equal(urlGiocatori('http://127.0.0.1:8080/'), 'http://127.0.0.1:8080/play');

  const richieste = [];
  const fetchFinto = async (url, opzioni = {}) => {
    richieste.push({ url: String(url), metodo: opzioni.method, segreto: opzioni.headers?.['x-control-secret'] });
    if (String(url).endsWith('/games/active')) return rispondi({ gameId: 7 });
    return rispondi({ code: '654321', ttlSeconds: 300, expiresAt: Date.now() + 300000 });
  };
  assert.equal(await leggiGiocoAttivo({ base: 'http://127.0.0.1:8080', fetchImpl: fetchFinto }), 7);
  const codice = await chiediCodiceRegia({
    base: 'http://127.0.0.1:8080',
    gameId: 7,
    segreto: 'segreto-regia',
    fetchImpl: fetchFinto,
  });
  assert.equal(codice.code, '654321');
  assert.equal(richieste[1].segreto, 'segreto-regia');
  assert.equal(richieste[1].metodo, 'POST');

  const codiceBrutto = async () => rispondi({ code: 'abc' });
  await assert.rejects(
    () => chiediCodiceRegia({ base: 'http://127.0.0.1:8080', gameId: 7, segreto: 'x', fetchImpl: codiceBrutto }),
    (errore) => errore.code === 'regia',
  );
});

test('la rete di riserva esclude loopback e link-local', () => {
  const indirizzi = indirizziLan({
    'Wi-Fi': [
      { family: 'IPv4', address: '192.168.1.20', internal: false },
      { family: 'IPv4', address: '127.0.0.1', internal: true },
      { family: 'IPv4', address: '169.254.10.3', internal: false },
    ],
    Ethernet: [{ family: 4, address: '10.0.0.5', internal: false }],
  });
  assert.deepEqual(indirizzi.map((v) => v.indirizzo), ['10.0.0.5', '192.168.1.20']);
  assert.equal(urlRiserva('192.168.1.20', 8080), 'http://192.168.1.20:8080/play');
});

test('gli aggiornamenti guardano solo i pacchetti mancanti', () => {
  assert.equal(confrontaVersioni('4.0.0', '4.1.0'), -1);
  assert.equal(confrontaVersioni('4.1.0', '4.1.0'), 0);
  const stato = creaStato({ manifestVersion: '4.0.0' });
  assert.equal(pianoAggiornamento(stato, MANIFEST('4.1.0')).disponibile, true);
  registraPacchetto(stato, MANIFEST('4.1.0'), MANIFEST('4.1.0').packages[0]);
  assert.equal(pianoAggiornamento(stato, MANIFEST('4.1.0')).disponibile, false);
});
