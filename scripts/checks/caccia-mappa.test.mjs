import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { ASSETS, checkMappa, mapAbsent } from './caccia-mappa.mjs';

/** PNG finto ma con IHDR leggibile: basta al controllo di build. */
function png(width, height) {
  const buffer = Buffer.alloc(64);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buffer, 0);
  buffer.writeUInt32BE(13, 8);
  buffer.write('IHDR', 12, 'ascii');
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

function sha(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function workspace() {
  const root = mkdtempSync(join(tmpdir(), 'caccia-mappa-'));
  const base = join(root, ASSETS);
  const folder = join(base, 'palata');
  const phone = join(folder, 'phone');
  mkdirSync(phone, { recursive: true });

  const scene = Buffer.from(JSON.stringify({ checks: { passed: true }, start: { x: 10, y: 10 } }));
  const walk = Buffer.alloc(8);
  const map = png(420, 236);
  const chunk = png(512, 512);
  for (const [name, buffer] of [
    ['scene.json', scene],
    ['walk.bin', walk],
    ['map-tv.png', map],
    ['phone/chunk-00-00.png', chunk],
  ]) {
    writeFileSync(join(folder, name), buffer);
  }

  const manifest = {
    id: 'palata',
    name: 'Palata',
    width_m: 420,
    height_m: 236,
    scene: 'scene.json',
    walk: 'walk.bin',
    map: 'map-tv.png',
    phone: 'phone/',
    image_size_px: [420, 236],
    walk_grid: { width: 8, height: 8, size: 8, meter_per_cell: 1, encoding: 'bit', bytes: walk.length },
    phone_chunks: [
      {
        file: 'phone/chunk-00-00.png',
        row: 0,
        column: 0,
        x_px: 0,
        y_px: 0,
        width_px: 512,
        height_px: 512,
      },
    ],
    files: {
      'scene.json': sha(scene),
      'walk.bin': sha(walk),
      'map-tv.png': sha(map),
    },
  };
  writeFileSync(join(folder, 'manifest.json'), JSON.stringify(manifest));
  writeFileSync(
    join(base, 'index.json'),
    JSON.stringify({
      maps: [
        {
          id: 'palata',
          map: 'palata/map-tv.png',
          scene: 'palata/scene.json',
          walk: 'palata/walk.bin',
          manifest: 'palata/manifest.json',
          checks_passed: true,
        },
      ],
    }),
  );
  return { root, folder };
}

/**
 * Su un clone pulito gli asset della mappa non ci sono (li genera la build, o
 * la CI): lì il controllo che conta è quello di build, non questo test.
 */
const mappaPresente = existsSync(join(ASSETS, 'index.json'));

test(
  'C-4: la mappa Palata del repo è completa e coerente',
  { skip: !mappaPresente && 'asset generati assenti (clone pulito)' },
  () => {
    assert.deepEqual(checkMappa(), []);
  },
);

test('C-4: senza index.json la mappa risulta mai generata', () => {
  const root = mkdtempSync(join(tmpdir(), 'caccia-mappa-'));
  try {
    assert.equal(mapAbsent(root), true);
    const problems = checkMappa(root);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /index\.json: manca/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('C-4: con index.json la mappa non risulta assente', () => {
  const { root } = workspace();
  try {
    assert.equal(mapAbsent(root), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('C-4: una maschera diversa dal manifest blocca la build', () => {
  const { root, folder } = workspace();
  try {
    assert.equal(mapAbsent(root), false);
    const tampered = Buffer.alloc(8);
    tampered[0] = 1;
    writeFileSync(join(folder, 'walk.bin'), tampered);
    const problems = checkMappa(root);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /walk\.bin: non corrisponde all'hash del manifest/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('C-4: una scena non passata ai controlli blocca la build', () => {
  const { root, folder } = workspace();
  try {
    const scene = Buffer.from(JSON.stringify({ checks: { passed: false } }));
    writeFileSync(join(folder, 'scene.json'), scene);
    const manifest = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'));
    manifest.files['scene.json'] = sha(scene);
    writeFileSync(join(folder, 'manifest.json'), JSON.stringify(manifest));
    const problems = checkMappa(root);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /scene\.json: la scena non è passata ai controlli/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('C-4: un pezzo del telefono mancante blocca la build', () => {
  const { root, folder } = workspace();
  try {
    rmSync(join(folder, 'phone/chunk-00-00.png'));
    const problems = checkMappa(root);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /phone\/chunk-00-00\.png: pezzo del telefono mancante/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('C-4: un image_size_px sbagliato blocca la build', () => {
  const { root, folder } = workspace();
  try {
    const manifest = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'));
    manifest.image_size_px = [400, 236];
    writeFileSync(join(folder, 'manifest.json'), JSON.stringify(manifest));
    const problems = checkMappa(root);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /image_size_px non torna con map-tv\.png/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
