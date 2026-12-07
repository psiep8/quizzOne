import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { buildManifest, verifyManifest, sha256File } from './crea-manifest.mjs';

function fixture() {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-manifest-'));
  mkdirSync(join(radice, 'core', 'server'), { recursive: true });
  mkdirSync(join(radice, 'banche'), { recursive: true });
  writeFileSync(join(radice, 'core', 'server', 'gioco.jar'), Buffer.from('jar finto'));
  writeFileSync(join(radice, 'core', 'LEGGIMI.txt'), 'istruzioni');
  writeFileSync(join(radice, 'banche', 'quiz.json'), Buffer.from('{"domande":1}'));
  writeFileSync(join(radice, 'banche', 'timeline.json'), Buffer.from('{"timeline":1}'));
  return radice;
}

test('sha256 del file coincide con crypto', async () => {
  const radice = fixture();
  try {
    const atteso = createHash('sha256').update(readFileSync(join(radice, 'banche', 'quiz.json'))).digest('hex');
    assert.equal(await sha256File(join(radice, 'banche', 'quiz.json')), atteso);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('ogni file del kit entra nel manifest, con byte e hash veri', async () => {
  const radice = fixture();
  try {
    const manifest = await buildManifest({ root: radice, version: '4.0.0', now: new Date('2026-12-06T10:00:00Z') });
    assert.equal(manifest.schema, 1);
    assert.equal(manifest.version, '4.0.0');
    assert.equal(manifest.packages.length, 2);

    const percorsi = manifest.packages.flatMap((pacchetto) => pacchetto.files.map((file) => file.path)).sort();
    assert.deepEqual(percorsi, ['banche/quiz.json', 'banche/timeline.json', 'core/LEGGIMI.txt', 'core/server/gioco.jar']);

    const jar = manifest.packages.find((pacchetto) => pacchetto.id === 'core').files.find((file) => file.path.endsWith('.jar'));
    assert.equal(jar.bytes, Buffer.byteLength('jar finto'));
    assert.equal(jar.sha256, createHash('sha256').update('jar finto').digest('hex'));
    assert.equal(
      manifest.totalBytes,
      Buffer.byteLength('jar finto') +
        Buffer.byteLength('istruzioni') +
        Buffer.byteLength('{"domande":1}') +
        Buffer.byteLength('{"timeline":1}'),
    );
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('il manifest è deterministico con la stessa data', async () => {
  const radice = fixture();
  try {
    const data = new Date('2026-12-06T10:00:00Z');
    const uno = await buildManifest({ root: radice, version: '4.0.0', now: data });
    const due = await buildManifest({ root: radice, version: '4.0.0', now: data });
    assert.equal(JSON.stringify(uno), JSON.stringify(due));
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('il manifest di una mappa annidata entra nel download', async () => {
  const radice = fixture();
  try {
    mkdirSync(join(radice, 'core', 'frontend', 'assets', 'treasure-hunt', 'palata'), { recursive: true });
    writeFileSync(join(radice, 'core', 'frontend', 'assets', 'treasure-hunt', 'palata', 'manifest.json'), '{"map":1}');
    const manifest = await buildManifest({ root: radice, version: '4.0.0' });
    const percorsi = manifest.packages.flatMap((pacchetto) => pacchetto.files.map((file) => file.path));
    assert.ok(percorsi.includes('core/frontend/assets/treasure-hunt/palata/manifest.json'));
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('un file aggiunto dopo la build viene segnalato', async () => {
  const radice = fixture();
  try {
    const manifest = await buildManifest({ root: radice, version: '4.0.0' });
    writeFileSync(join(radice, 'banche', 'nuovo.json'), '{}');
    const esito = await verifyManifest({ root: radice, manifest });
    assert.equal(esito.ok, false);
    assert.ok(esito.problems.some((problema) => problema.kind === 'mancante' && problema.path === 'banche/nuovo.json'));
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('un hash sbagliato ferma la verifica', async () => {
  const radice = fixture();
  try {
    const manifest = await buildManifest({ root: radice, version: '4.0.0' });
    writeFileSync(join(radice, 'core', 'LEGGIMI.txt'), 'istruzioni cambiate');
    const esito = await verifyManifest({ root: radice, manifest });
    assert.equal(esito.ok, false);
    assert.ok(esito.problems.some((problema) => problema.kind === 'dimensione' && problema.path === 'core/LEGGIMI.txt'));
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('un file rimosso dal disco viene segnalato', async () => {
  const radice = fixture();
  try {
    const manifest = await buildManifest({ root: radice, version: '4.0.0' });
    rmSync(join(radice, 'banche', 'quiz.json'));
    const esito = await verifyManifest({ root: radice, manifest });
    assert.equal(esito.ok, false);
    assert.ok(esito.problems.some((problema) => problema.kind === 'in-più' && problema.path === 'banche/quiz.json'));
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('un file sciolto nella radice è un errore esplicito', async () => {
  const radice = fixture();
  try {
    writeFileSync(join(radice, 'dimenticato.bin'), 'x');
    await assert.rejects(
      () => buildManifest({ root: radice, version: '4.0.0' }),
      /File fuori da un pacchetto: dimenticato\.bin/,
    );
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('un symlink non entra nel kit', async (t) => {
  if (process.platform === 'win32') {
    t.skip('symlink non affidabili su Windows senza privilegi');
    return;
  }
  const radice = fixture();
  try {
    symlinkSync(join(radice, 'core', 'LEGGIMI.txt'), join(radice, 'banche', 'link.txt'));
    await assert.rejects(() => buildManifest({ root: radice, version: '4.0.0' }), /Symlink non ammesso/);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('la versione deve essere semver', async () => {
  const radice = fixture();
  try {
    await assert.rejects(() => buildManifest({ root: radice, version: '4.0' }), /Versione non valida/);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('un pacchetto vuoto non passa silenziosamente', async () => {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-manifest-'));
  try {
    mkdirSync(join(radice, 'core'));
    writeFileSync(join(radice, 'core', 'a.txt'), 'a');
    mkdirSync(join(radice, 'vuoto'));
    await assert.rejects(() => buildManifest({ root: radice, version: '4.0.0' }), /nessun file/);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});
