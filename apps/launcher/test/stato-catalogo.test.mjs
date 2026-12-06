import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { byteRichiesti, fileTotali, urlFile, validaManifest } from '../src/catalogo.mjs';
import {
  creaStato,
  leggiStato,
  pacchettiDaScaricare,
  prontoPerGiocare,
  registraPacchetto,
  scriviStato,
} from '../src/stato.mjs';

const SHA = 'a'.repeat(64);

function manifest(version = '4.0.0') {
  return {
    schema: 1,
    version,
    totalBytes: 15,
    download: { base: '/api/download', e: 1893456000, s: 'b'.repeat(64) },
    packages: [
      {
        id: 'core',
        name: 'Gioco e regia',
        what: 'Server e TV',
        required: true,
        bytes: 10,
        files: [{ path: 'core/a.bin', bytes: 10, sha256: SHA }],
      },
      {
        id: 'caccia',
        name: 'Caccia',
        what: 'Mappa',
        required: false,
        bytes: 5,
        files: [{ path: 'caccia/m.bin', bytes: 5, sha256: SHA }],
      },
    ],
  };
}

test('il manifest valido passa, quello con percorsi o hash sbagliati no', () => {
  assert.deepEqual(validaManifest(manifest()), { ok: true, problemi: [] });

  const traversale = manifest();
  traversale.packages[0].files[0].path = '../fuori.bin';
  assert.equal(validaManifest(traversale).ok, false);

  const hashCorto = manifest();
  hashCorto.packages[0].files[0].sha256 = 'abc';
  assert.equal(validaManifest(hashCorto).ok, false);

  const totaleSbagliato = manifest();
  totaleSbagliato.totalBytes = 99;
  assert.equal(validaManifest(totaleSbagliato).ok, false);

  const senzaFirma = manifest();
  delete senzaFirma.download;
  assert.equal(validaManifest(senzaFirma).ok, false);
});

test('i byte richiesti contano solo i pacchetti obbligatori', () => {
  const m = manifest();
  assert.equal(byteRichiesti(m), 10);
  assert.equal(fileTotali(m), 2);
});

test('urlFile costruisce un link firmato con kit, device, percorso e release', () => {
  const conRelease = manifest();
  conRelease.download.release = 'releases/4.0.0-aaaaaaaaaaaaaaaa';
  const url = new URL(
    urlFile(conRelease, { sito: 'https://quizzone.it', kit: 'ABC234', device: 'd'.repeat(32), path: 'core/a.bin' }),
  );
  assert.equal(url.origin, 'https://quizzone.it');
  assert.equal(url.pathname, '/api/download');
  assert.equal(url.searchParams.get('kit'), 'ABC234');
  assert.equal(url.searchParams.get('path'), 'core/a.bin');
  assert.equal(url.searchParams.get('e'), '1893456000');
  assert.equal(url.searchParams.get('release'), 'releases/4.0.0-aaaaaaaaaaaaaaaa');
});

test('GIOCA è spento finché i pacchetti obbligatori non sono registrati', () => {
  const m = manifest();
  const stato = creaStato();
  assert.deepEqual(prontoPerGiocare(stato, m), { ok: false, mancanti: ['core'] });
  assert.deepEqual(pacchettiDaScaricare(stato, m).map((p) => p.id), ['core']);

  registraPacchetto(stato, m, m.packages[0]);
  assert.deepEqual(prontoPerGiocare(stato, m), { ok: true, mancanti: [] });
  assert.deepEqual(pacchettiDaScaricare(stato, m), []);
});

test('un cambio di versione invalida lo stato dei pacchetti', () => {
  const m = manifest();
  const stato = creaStato();
  registraPacchetto(stato, m, m.packages[0]);
  const nuovo = manifest('4.1.0');
  assert.equal(prontoPerGiocare(stato, nuovo).ok, false);
  registraPacchetto(stato, nuovo, nuovo.packages[0]);
  assert.equal(stato.packs.core.version, '4.1.0');
  assert.equal(prontoPerGiocare(stato, nuovo).ok, true);
});

test('lo stato si scrive in modo atomico e si rilegge', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-stato-'));
  try {
    const percorso = join(cartella, 'stato.json');
    const stato = creaStato({ kitCode: 'ABC234', deviceId: 'd'.repeat(32) });
    registraPacchetto(stato, manifest(), manifest().packages[0]);
    await scriviStato(percorso, stato);
    const letto = await leggiStato(percorso);
    assert.equal(letto.kitCode, 'ABC234');
    assert.equal(letto.packs.core.files, 1);
    assert.equal(letto.manifestVersion, '4.0.0');
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});
