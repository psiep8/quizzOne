import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { percorsoDaManifest, percorsiEsecuzione, trovaFile } from '../src/kitfiles.mjs';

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
