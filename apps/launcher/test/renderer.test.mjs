import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const QUI = join(process.cwd(), 'apps', 'launcher', 'renderer');
const HTML = readFileSync(join(QUI, 'index.html'), 'utf8');
const CSS = readFileSync(join(QUI, 'style.css'), 'utf8');
const JS = readFileSync(join(QUI, 'app.js'), 'utf8');

test('il pannello è carta e inchiostro, senza radius, blur o glow', () => {
  assert.equal(/border-radius\s*:/i.test(CSS), false);
  assert.equal(/backdrop-filter/i.test(CSS), false);
  assert.equal(/filter\s*:\s*blur/i.test(CSS), false);
  assert.equal(/box-shadow\s*:[^;]*(?:rgba?\([^)]*,\s*0?\.\d+\s*\)|\d+px\s+\d+px\s+\d+px\s+\d+px)/i.test(CSS), false);
  assert.match(CSS, /--paper:/);
  assert.match(CSS, /--coal:/);
});

test('il pannello non ha stili o gestori inline e rispetta la CSP', () => {
  assert.equal(/\sstyle\s*=/i.test(HTML), false);
  assert.equal(/\son(?:click|change|submit|load)\s*=/i.test(HTML), false);
  assert.equal(/\sonclick\s*=/i.test(JS), false);
  assert.match(HTML, /Content-Security-Policy/);
  assert.match(HTML, /script-src 'self'/);
  assert.equal(JS.includes('innerHTML'), false);
  assert.equal(/\bfetch\s*\(/.test(JS), false, 'il renderer non deve chiamare la rete');
  assert.equal(JS.includes("require('electron')"), false);
});

test('i font locali e gli script del pannello esistono', () => {
  for (const font of ['anton-latin.woff2', 'bricolage-grotesque-latin.woff2', 'space-mono-400-latin.woff2', 'space-mono-700-latin.woff2']) {
    assert.equal(existsSync(join(QUI, 'assets', 'fonts', font)), true, font);
  }
  assert.equal(existsSync(join(QUI, 'app.js')), true);
  // Gli id usati da app.js devono essere presenti nel markup.
  for (const id of ['codice', 'attiva', 'scarica', 'ripara', 'controlli', 'avvia', 'gioca', 'qr-giocatori', 'qr-regia', 'nota-rete', 'barra']) {
    assert.match(HTML, new RegExp(`id="${id}"`), id);
  }
});
