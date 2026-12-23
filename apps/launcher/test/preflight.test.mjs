import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { preflight } from '../src/preflight.mjs';
import { creaStato, registraPacchetto } from '../src/stato.mjs';

const SHA = 'a'.repeat(64);
const MANIFEST = {
  schema: 1,
  version: '4.0.0',
  totalBytes: 10,
  download: { base: '/api/download', e: 1_893_456_000, s: 'b'.repeat(64) },
  packages: [
    {
      id: 'core',
      required: true,
      bytes: 10,
      files: [{ path: 'core/a.bin', bytes: 10, sha256: SHA }],
    },
  ],
};

function pronto(extra = {}) {
  const stato = creaStato();
  registraPacchetto(stato, MANIFEST, MANIFEST.packages[0]);
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-preflight-'));
  mkdirSync(join(cartella, 'media'), { recursive: true });
  writeFileSync(join(cartella, 'media', 'mappa.png'), 'x');
  const sonde = {
    rete: async () => ({ ok: true, dettaglio: 'sito ok' }),
    server: async () => ({ ok: true, dettaglio: 'server ok' }),
    spazio: async () => ({ ok: true, dettaglio: 'spazio ok' }),
    media: async () => ({ ok: true, dettaglio: 'media ok' }),
    tunnel: async () => ({ ok: true, dettaglio: 'tunnel ok' }),
  };
  return preflight({
    manifest: MANIFEST,
    stato,
    cartella,
    porta: 8080,
    sito: 'https://quizzone.test',
    conferme: { audio: true, schermi: 2, tunnel: 'abc.play.quizzone.test' },
    sonde,
    ...extra,
  }).finally(() => rmSync(cartella, { recursive: true, force: true }));
}

test('tutto verificato: GIOCA può accendersi', async () => {
  const esito = await pronto();
  assert.equal(esito.pronto, true);
  assert.equal(esito.bloccanti.length, 0);
  assert.deepEqual(esito.checks.map((c) => c.id), ['manifest', 'pacchetti', 'rete', 'server', 'spazio', 'audio', 'schermo', 'media', 'tunnel']);
});

test('senza sonde.rete il preflight usa la sonda di rete interna', async () => {
  const url = [];
  const esito = await pronto({
    conferme: { audio: true, schermi: 2 },
    sonde: { server: async () => ({ ok: true, dettaglio: 'server ok' }) },
    fetchImpl: async (richiesta) => {
      url.push(String(richiesta));
      return { ok: true, status: 200, json: async () => ({ status: 'ok', version: '4.0.0' }) };
    },
  });
  assert.equal(esito.checks.find((c) => c.id === 'rete').stato, 'ok');
  assert.deepEqual(url, ['https://quizzone.test/api/health']);
});

test('senza conferma audio GIOCA resta disponibile e mostra un avviso', async () => {
  const stato = creaStato();
  registraPacchetto(stato, MANIFEST, MANIFEST.packages[0]);
  const esito = await preflight({
    manifest: MANIFEST,
    stato,
    cartella: tmpdir(),
    porta: 8080,
    sito: 'https://quizzone.test',
    conferme: { audio: false, schermi: 2 },
    sonde: {
      rete: async () => ({ ok: true, dettaglio: 'ok' }),
      server: async () => ({ ok: true, dettaglio: 'ok' }),
      spazio: async () => ({ ok: true, dettaglio: 'ok' }),
      media: async () => ({ ok: true, dettaglio: 'ok' }),
    },
  });
  assert.equal(esito.pronto, true);
  assert.equal(esito.bloccanti.some((c) => c.id === 'audio'), false);
  assert.equal(esito.checks.find((c) => c.id === 'audio').stato, 'attenzione');
});

test('rete, server e spazio mancanti sono errori bloccanti', async () => {
  const esito = await pronto({
    sonde: {
      rete: async () => ({ ok: false, dettaglio: 'sito giù' }),
      server: async () => ({ ok: false, dettaglio: 'server giù' }),
      spazio: async () => ({ ok: false, dettaglio: 'poco spazio' }),
      media: async () => ({ ok: true, dettaglio: 'ok' }),
      tunnel: async () => ({ ok: true, dettaglio: 'ok' }),
    },
  });
  assert.equal(esito.pronto, false);
  assert.deepEqual(esito.bloccanti.map((c) => c.id).sort(), ['rete', 'server', 'spazio']);
});

test('un solo schermo e media assenti avvisano ma non spengono il gioco', async () => {
  const esito = await pronto({
    conferme: { audio: true, schermi: 1 },
    sonde: {
      rete: async () => ({ ok: true, dettaglio: 'ok' }),
      server: async () => ({ ok: true, dettaglio: 'ok' }),
      spazio: async () => ({ ok: true, dettaglio: 'ok' }),
      media: async () => ({ ok: false, dettaglio: 'media da generare' }),
    },
  });
  assert.equal(esito.pronto, true);
  assert.equal(esito.checks.find((c) => c.id === 'schermo').stato, 'attenzione');
  assert.equal(esito.checks.find((c) => c.id === 'media').stato, 'attenzione');
});

test('un manifest rotto o pacchetti mancanti spengono tutto', async () => {
  const stato = creaStato();
  const esito = await preflight({
    manifest: { schema: 1, version: 'x', packages: [] },
    stato,
    cartella: tmpdir(),
    porta: 8080,
    sito: 'https://quizzone.test',
    conferme: { audio: true, schermi: 2 },
    sonde: {
      rete: async () => ({ ok: true, dettaglio: 'ok' }),
      server: async () => ({ ok: true, dettaglio: 'ok' }),
      spazio: async () => ({ ok: true, dettaglio: 'ok' }),
      media: async () => ({ ok: true, dettaglio: 'ok' }),
    },
  });
  assert.equal(esito.pronto, false);
  assert.equal(esito.checks[0].stato, 'errore');
  assert.equal(esito.checks[1].stato, 'errore');
});
