import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { frontendCompleto, percorsoDaManifest, percorsiEsecuzione, trovaFile } from '../src/kitfiles.mjs';

const MANIFEST = {
  schema: 1,
  version: '4.0.0',
  packages: [
    {
      id: 'core',
      required: true,
      files: [
        { path: 'core/server/quizzone-be-4.0.0.jar', bytes: 1, sha256: 'a'.repeat(64) },
        { path: 'core/frontend/index.html', bytes: 1, sha256: 'a'.repeat(64) },
        { path: 'core/runtime/bin/java.exe', bytes: 1, sha256: 'a'.repeat(64) },
        { path: 'core/tools/cloudflared.exe', bytes: 1, sha256: 'a'.repeat(64) },
      ],
    },
  ],
};

test('i percorsi del kit si ricavano dal manifest, non da nomi fissi', () => {
  const percorsi = percorsiEsecuzione({ manifest: MANIFEST, cartella: 'C:/dati/kit', piattaforma: 'win32' });
  assert.equal(percorsi.jar, join('C:/dati/kit', 'core', 'server', 'quizzone-be-4.0.0.jar'));
  assert.equal(percorsi.frontend, join('C:/dati/kit', 'core', 'frontend'));
  assert.equal(percorsi.java, join('C:/dati/kit', 'core', 'runtime', 'bin', 'java.exe'));
  assert.equal(percorsi.cloudflared, join('C:/dati/kit', 'core', 'tools', 'cloudflared.exe'));
  assert.deepEqual(percorsi.mancanti, []);
});

test('non usa un runtime Java creato per un altro sistema operativo', () => {
  const manifestLinux = {
    packages: [{
      files: [
        { path: 'core/runtime/bin/java', bytes: 1, sha256: 'a'.repeat(64) },
      ],
    }],
  };
  const percorsi = percorsiEsecuzione({
    manifest: manifestLinux,
    cartella: 'C:/dati/kit',
    piattaforma: 'win32',
  });
  assert.equal(percorsi.java, null);
  assert.deepEqual(percorsi.mancanti, ['core/server/*.jar', 'core/frontend/index.html', 'core/runtime/bin/java.exe', 'core/tools/cloudflared']);
});

test('il frontend è completo solo se ci sono tutti i file dichiarati nel manifest', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-frontend-'));
  const manifest = {
    packages: [
      {
        id: 'core',
        files: [
          { path: 'core/frontend/index.html', bytes: 1, sha256: 'a'.repeat(64) },
          { path: 'core/frontend/assets/app.js', bytes: 1, sha256: 'a'.repeat(64) },
          { path: 'core/server/quizzone.jar', bytes: 1, sha256: 'a'.repeat(64) },
        ],
      },
    ],
  };
  try {
    assert.equal(await frontendCompleto({ manifest, cartella }), false);
    mkdirSync(join(cartella, 'core', 'frontend'), { recursive: true });
    writeFileSync(join(cartella, 'core', 'frontend', 'index.html'), 'ok');
    assert.equal(await frontendCompleto({ manifest, cartella }), false, 'senza app.js è incompleto');
    mkdirSync(join(cartella, 'core', 'frontend', 'assets'), { recursive: true });
    writeFileSync(join(cartella, 'core', 'frontend', 'assets', 'app.js'), 'ok');
    assert.equal(await frontendCompleto({ manifest, cartella }), true);
    assert.equal(await frontendCompleto({ manifest: { packages: [] }, cartella }), false);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('un manifest senza eseguibili dice cosa manca', () => {
  const percorsi = percorsiEsecuzione({ manifest: { packages: [] }, cartella: '/kit' });
  assert.deepEqual(percorsi.mancanti, [
    'core/server/*.jar',
    'core/frontend/index.html',
    'core/runtime/bin/java',
    'core/tools/cloudflared',
  ]);
  assert.equal(percorsoDaManifest('/kit', 'core/a/b'), join('/kit', 'core', 'a', 'b'));
  assert.equal(trovaFile(MANIFEST, /index\.html$/i), 'core/frontend/index.html');
});
