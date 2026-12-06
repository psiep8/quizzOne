import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { creaZip, elencoZip, estraiVoce, percorsoZip } from './zip.mjs';

test('un archivio creato si rilegge, con i byte esatti', () => {
  const zip = creaZip([
    { nome: 'core/LEGGIMI.txt', dati: 'ciao', modo: 0o644 },
    { nome: 'core/runtime/bin/java', dati: Buffer.from([1, 2, 3]), modo: 0o755 },
  ]);
  const voci = elencoZip(zip);
  assert.deepEqual(voci.map((voce) => voce.nome), ['core/LEGGIMI.txt', 'core/runtime/bin/java']);
  assert.equal(estraiVoce(zip, 'core/LEGGIMI.txt').toString(), 'ciao');
  assert.deepEqual([...estraiVoce(zip, 'core/runtime/bin/java')], [1, 2, 3]);
  assert.equal(voci[1].modo, 0o755);
});

test('due archivi con gli stessi byte sono identici (data fissa)', () => {
  const voci = [{ nome: 'a.txt', dati: 'a' }, { nome: 'b/c.txt', dati: 'c' }];
  assert.deepEqual(creaZip(voci), creaZip(voci));
});

test('un percorso con .. viene rifiutato', () => {
  assert.throws(() => percorsoZip('../fuori.txt'), /non valido/);
  assert.throws(() => percorsoZip('/assoluto.txt'), /non valido/);
});

test('un file grande resta leggibile', () => {
  const dati = Buffer.alloc(300_000, 7);
  const zip = creaZip([{ nome: 'grande.bin', dati }]);
  assert.equal(estraiVoce(zip, 'grande.bin').length, dati.length);
});

test('si può scrivere e rileggere da disco', () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-zip-'));
  try {
    const percorso = join(cartella, 'prova.zip');
    writeFileSync(percorso, creaZip([{ nome: 'x.txt', dati: 'contenuto' }]));
    const voci = elencoZip(readFileSync(percorso));
    assert.equal(voci.length, 1);
    assert.equal(estraiVoce(readFileSync(percorso), 'x.txt').toString(), 'contenuto');
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('un archivio che non è zip viene rifiutato', () => {
  assert.throws(() => elencoZip(Buffer.from('non è uno zip')), /fine archivio/);
});
