import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { raccogliDiagnostica, redigi, salvaDiagnostica } from '../src/diagnostica.mjs';

test('la redazione toglie token, firme ed e-mail anche dentro URL e log', () => {
  const ripulito = redigi({
    deviceToken: 'd1.123.abc',
    email: 'persona@example.it',
    download: { s: 'firma-lunga', e: 123 },
    nota: 'Vai su https://x.test/api/download?kit=ABC&token=abc123&s=firma',
    log: 'Authorization: Bearer abc.def\nScrivi a persona@example.it',
    tunnel: { host: 'abc.play.test', token: 'token-tunnel' },
  });
  const testo = JSON.stringify(ripulito);
  assert.equal(testo.includes('persona@example.it'), false);
  assert.equal(testo.includes('abc123'), false);
  assert.equal(testo.includes('firma-lunga'), false);
  assert.equal(testo.includes('d1.123.abc'), false);
  assert.equal(testo.includes('token-tunnel'), false);
  assert.equal(testo.includes('abc.play.test'), true);
});

test('la diagnostica raccoglie solo ciò che serve e non contiene segreti', async () => {
  const dati = await raccogliDiagnostica({
    versione: '4.0.0',
    stato: { kitCode: 'ABC234', deviceToken: 'd1.x.y', packs: { core: { files: 3 } }, email: 'x@y.it' },
    manifest: { version: '4.0.0', packages: [{ id: 'core', required: true, files: [{}, {}], bytes: 10 }] },
    spazio: { libero: 123456, serve: 1000 },
    salute: { ok: true, dettaglio: 'server ok' },
    relay: { url: 'https://abc.play.test', token: 'non-deve-uscire' },
    log: 'token=abc\npersona@example.it\n',
    ora: new Date('2026-12-06T00:00:00Z'),
  });
  const testo = JSON.stringify(dati);
  assert.equal(testo.includes('non-deve-uscire'), false);
  assert.equal(testo.includes('persona@example.it'), false);
  assert.equal(testo.includes('d1.x.y'), false);
  assert.equal(dati.stato.kitCode, '[omesso]');
  assert.equal(dati.manifest.pacchetti[0].file, 2);
  assert.equal(dati.generato, '2026-12-06T00:00:00.000Z');
});

test('la diagnostica si salva in JSON e in testo leggibile', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-diagnostica-'));
  try {
    const percorso = join(cartella, 'diagnostica.json');
    const dati = await raccogliDiagnostica({ stato: { kitCode: 'ABC234' }, salute: { ok: true } });
    const file = await salvaDiagnostica({ percorso, dati });
    const json = readFileSync(file.json, 'utf8');
    const txt = readFileSync(file.txt, 'utf8');
    assert.match(json, /\[omesso\]/);
    assert.equal(json.includes('ABC234'), false);
    assert.match(txt, /quizzOne — diagnostica/);
    assert.match(txt, /Salute: ok/);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});
