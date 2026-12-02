import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { SPRITES, checkPersonaggi, pngSize } from './caccia-personaggi.mjs';

/** PNG 120×128 finto ma con IHDR leggibile: basta al controllo di build. */
function png(width = 120, height = 128, bytes = 600) {
  const buffer = Buffer.alloc(Math.max(bytes, 33));
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buffer, 0);
  buffer.writeUInt32BE(13, 8);
  buffer.write('IHDR', 12, 'ascii');
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

const TEMI = { 'neon-cyberpunk': { palette: {} }, 'editorial-acid': { palette: {} } };

function workspace({ themes = TEMI, make = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'caccia-personaggi-'));
  mkdirSync(join(root, 'scripts/stickers'), { recursive: true });
  writeFileSync(join(root, 'scripts/stickers/temi.json'), JSON.stringify(themes));
  if (make) {
    const folder = join(root, SPRITES);
    mkdirSync(folder, { recursive: true });
    const names = Object.keys(themes);
    for (const theme of names) {
      writeFileSync(join(folder, `${theme}-uomo.png`), png());
      writeFileSync(join(folder, `${theme}-donna.png`), png());
    }
    writeFileSync(
      join(folder, 'personaggi.json'),
      JSON.stringify({
        cell: [24, 32],
        columns: ['fermo', 'passo-a', 'passo-b', 'passo-c', 'passo-d'],
        rows: ['giu', 'su', 'sinistra', 'destra'],
        feet_px: 30,
        temi: names,
      }),
    );
  }
  return root;
}

/* Il test lavora su una radice finta: il repository reale non viene toccato. */
test('C-4: i fogli personaggio del repo sono completi', () => {
  assert.deepEqual(checkPersonaggi(), []);
});

test('C-4: un foglio mancante blocca la build', () => {
  const root = workspace();
  try {
    rmSync(join(root, SPRITES, 'neon-cyberpunk-donna.png'));
    const problems = checkPersonaggi(root);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /neon-cyberpunk-donna\.png: manca/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('C-4: un foglio di dimensione sbagliata blocca la build', () => {
  const root = workspace();
  try {
    writeFileSync(join(root, SPRITES, 'editorial-acid-uomo.png'), png(24, 32));
    const problems = checkPersonaggi(root);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /24×32 px, atteso 120×128/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('C-4: senza la cartella dei fogli la build si ferma', () => {
  const root = workspace({ make: false });
  try {
    const problems = checkPersonaggi(root);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /cartella assente/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('C-4: pngSize legge solo PNG veri', () => {
  assert.deepEqual(pngSize(png()), { width: 120, height: 128 });
  assert.equal(pngSize(Buffer.from('non un png')), null);
});
