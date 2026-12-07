import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { comandoRuntime, costruisciPacchetto, MODULI_RUNTIME } from './pacchetto.mjs';
import { elencoZip, estraiVoce } from './zip.mjs';
import { verifyManifest } from './crea-manifest.mjs';

function fixture() {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-pacchetto-'));
  const jar = join(radice, 'target', 'quizzone-be-4.0.0.jar');
  const frontend = join(radice, 'dist', 'browser');
  const cloudflared = join(radice, 'cloudflared.exe');
  mkdirSync(join(radice, 'target'), { recursive: true });
  mkdirSync(frontend, { recursive: true });
  writeFileSync(jar, Buffer.from('jar vero finto'));
  writeFileSync(join(frontend, 'index.html'), '<!doctype html><title>quizzone</title>');
  writeFileSync(join(frontend, 'main.js'), 'console.log(1)');
  writeFileSync(cloudflared, 'binario finto');
  return { radice, jar, frontend, cloudflared };
}

function jlinkFinto({ outDir }) {
  mkdirSync(join(outDir, 'bin'), { recursive: true });
  mkdirSync(join(outDir, 'lib'), { recursive: true });
  writeFileSync(join(outDir, 'bin', process.platform === 'win32' ? 'java.exe' : 'java'), 'runtime');
  writeFileSync(join(outDir, 'lib', 'modules'), 'moduli');
  return { status: 0 };
}

test('lo zip del core contiene server, frontend, runtime e manifest', async () => {
  const { radice, jar, frontend, cloudflared } = fixture();
  const outDir = join(radice, 'out');
  try {
    const esito = await costruisciPacchetto({
      root: radice,
      versione: '4.0.0',
      jar,
      frontend,
      cloudflared,
      jlink: 'jlink-finto',
      eseguiJlink: jlinkFinto,
      outDir,
      staging: join(radice, 'staging'),
      richiediContenuti: false,
    });
    assert.ok(existsSync(esito.zipPath));
    const zip = readFileSync(esito.zipPath);
    const nomi = elencoZip(zip).map((voce) => voce.nome);
    assert.ok(nomi.includes('core/server/quizzone-be-4.0.0.jar'));
    assert.ok(nomi.includes('core/frontend/index.html'));
    assert.ok(nomi.includes('core/runtime/bin/' + (process.platform === 'win32' ? 'java.exe' : 'java')));
    assert.ok(nomi.includes('core/tools/cloudflared.exe'));
    assert.ok(nomi.includes('manifest.json'));
    assert.ok(nomi.includes('core/LEGGIMI.txt'));

    const manifest = JSON.parse(estraiVoce(zip, 'manifest.json').toString());
    assert.equal(manifest.version, '4.0.0');
    assert.equal(manifest.packages.length, 1);
    assert.equal(manifest.packages[0].id, 'core');
    const esitoVerifica = await verifyManifest({ root: join(radice, 'staging'), manifest });
    assert.deepEqual(esitoVerifica.problems, []);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('il runtime usa la lista di moduli dichiarata', () => {
  const comando = comandoRuntime({ jlink: 'C:/jdk/bin/jlink', outDir: 'C:/out' });
  assert.equal(comando.comando, 'C:/jdk/bin/jlink');
  assert.ok(comando.argomenti.includes(MODULI_RUNTIME.join(',')));
  assert.ok(MODULI_RUNTIME.includes('java.base'));
  assert.ok(MODULI_RUNTIME.includes('jdk.unsupported'));
});

test('senza jar il comando si ferma e dice cosa compilare', async () => {
  const { radice, frontend } = fixture();
  try {
    await assert.rejects(
      () => costruisciPacchetto({
        root: radice,
        versione: '4.0.0',
        jar: join(radice, 'manca.jar'),
        frontend,
        jlink: 'jlink-finto',
        eseguiJlink: jlinkFinto,
        outDir: join(radice, 'out'),
        staging: join(radice, 'staging'),
        richiediContenuti: false,
      }),
      /mvn\.mjs -DskipTests package/,
    );
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('senza frontend compilato il comando si ferma', async () => {
  const { radice, jar } = fixture();
  try {
    await assert.rejects(
      () => costruisciPacchetto({
        root: radice,
        versione: '4.0.0',
        jar,
        frontend: join(radice, 'dist', 'manca'),
        jlink: 'jlink-finto',
        eseguiJlink: jlinkFinto,
        outDir: join(radice, 'out'),
        staging: join(radice, 'staging'),
        richiediContenuti: false,
      }),
      /npm run build:prod/,
    );
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('--senza-runtime produce un pacchetto di prova senza runtime', async () => {
  const { radice, jar, frontend } = fixture();
  try {
    const esito = await costruisciPacchetto({
      root: radice,
      versione: '4.0.0',
      jar,
      frontend,
      jlink: null,
      senzaRuntime: true,
      outDir: join(radice, 'out'),
      staging: join(radice, 'staging'),
      richiediContenuti: false,
    });
    const nomi = elencoZip(readFileSync(esito.zipPath)).map((voce) => voce.nome);
    assert.ok(!nomi.some((nome) => nome.includes('/runtime/')));
    assert.match(estraiVoce(readFileSync(esito.zipPath), 'core/LEGGIMI.txt').toString(), /senza runtime/);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});
