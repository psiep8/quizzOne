import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brokenImages, brokenLinks, missingAudio, relativeLinks, scanDocs } from './docs.mjs';

/**
 * E — `check:docs`: i documenti vivi non puntano al vuoto.
 *
 * Il test prova il rilevatore su testi costruiti (link relativo, link esterno,
 * ancora, loop audio inesistente) e poi passa l'intero repository: se qualcuno
 * cancella un file o cita un audio rinominato, qui si vede.
 */
test('E: i documenti vivi non hanno link rotti, parole vietate o audio mancanti', () => {
  assert.deepEqual(scanDocs(), []);
});

test('E: il rilevatore distingue link relativi, esterni e ancore', () => {
  const links = relativeLinks('[a](README.md) [b](https://x.test) [c](#sezione) [d](docs/SETUP-LOCALE.md#6)');
  assert.deepEqual(links.map((link) => link.target), ['README.md', 'docs/SETUP-LOCALE.md']);
});

test('E: un link relativo che non esiste viene segnalato', () => {
  const broken = brokenLinks('README.md', 'testo [manca](docs/non-esiste.md)');
  assert.equal(broken.length, 1);
  assert.equal(broken[0].target, 'docs/non-esiste.md');
});

test('E: un’immagine citata ma assente viene segnalata', () => {
  assert.equal(brokenImages('README.md', '![foto](docs/screens/demo/quiz-1-guarda.png)').length, 0);
  const missing = brokenImages('README.md', '![foto](docs/screens/demo/non-esiste.png)');
  assert.equal(missing.length, 1);
  assert.equal(missing[0].target, 'docs/screens/demo/non-esiste.png');
  // Un URL esterno non è verificabile e non è un errore.
  assert.equal(brokenImages('README.md', '![foto](https://x.test/a.png)').length, 0);
});

test('E: un loop audio citato ma assente viene segnalato', () => {
  assert.equal(missingAudio('`loop/gioco-sette-e-mezzo.m4a`').length, 0);
  assert.equal(missingAudio('`loop/gioco-blackjack.m4a`').length, 1);
});
