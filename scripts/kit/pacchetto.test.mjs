import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { comandoRuntime, costruisciPacchetto, MODULI_RUNTIME, trovaCloudflared, trovaJavaHome } from './pacchetto.mjs';
import { elencoZip, estraiVoce } from './zip.mjs';
import { verifyManifest } from './crea-manifest.mjs';

function fixture() {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-pacchetto-'));
  const jar = join(radice, 'target', 'quizzone-be-4.0.0.jar');
  const frontend = join(radice, 'dist', 'browser');
  const cloudflared = join(radice, `cloudflared${process.platform === 'win32' ? '.exe' : ''}`);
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

function scriviPe(percorso, arch) {
  const machine = { ia32: 0x014c, x64: 0x8664, arm64: 0xaa64 }[arch];
  const dati = Buffer.alloc(70);
  dati.write('MZ', 0, 'ascii');
  dati.writeUInt32LE(64, 0x3c);
  dati.write('PE\u0000\u0000', 64, 'binary');
  dati.writeUInt16LE(machine, 68);
  writeFileSync(percorso, dati);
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
    assert.ok(nomi.includes(`core/tools/cloudflared${process.platform === 'win32' ? '.exe' : ''}`));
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

test('seleziona il JDK della piattaforma target e non quello host', () => {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-jdks-'));
  const javaHomeOriginale = process.env.JAVA_HOME;
  delete process.env.JAVA_HOME;
  try {
    for (const [nome, binari] of [
      ['jdk-linux', ['java', 'jlink']],
      ['jdk-windows', ['java.exe', 'jlink.exe']],
      ['jdk-windows-arm', ['java.exe', 'jlink.exe']],
    ]) {
      const bin = join(radice, '.tools', nome, 'bin');
      mkdirSync(bin, { recursive: true });
      for (const eseguibile of binari) {
        if (nome === 'jdk-windows-arm' && eseguibile === 'java.exe') {
          scriviPe(join(bin, eseguibile), 'arm64');
        } else if (nome === 'jdk-windows' && eseguibile === 'java.exe') {
          scriviPe(join(bin, eseguibile), 'x64');
        } else {
          writeFileSync(join(bin, eseguibile), '');
        }
      }
    }
    assert.equal(trovaJavaHome(radice, 'win32', 'x64'), join(radice, '.tools', 'jdk-windows'));
    assert.equal(trovaJavaHome(radice, 'linux'), join(radice, '.tools', 'jdk-linux'));
    assert.equal(trovaJavaHome(radice, 'win32', 'arm64'), join(radice, '.tools', 'jdk-windows-arm'));
  } finally {
    if (javaHomeOriginale === undefined) delete process.env.JAVA_HOME;
    else process.env.JAVA_HOME = javaHomeOriginale;
    rmSync(radice, { recursive: true, force: true });
  }
});

test('sceglie cloudflared per l’architettura Windows target', () => {
  const radice = mkdtempSync(join(tmpdir(), 'quizzone-cloudflared-'));
  try {
    const tools = join(radice, '.tools');
    mkdirSync(tools, { recursive: true });
    const x64 = join(tools, 'cloudflared.exe');
    const arm64 = join(tools, 'cloudflared-arm64.exe');
    scriviPe(x64, 'x64');
    scriviPe(arm64, 'arm64');
    assert.equal(trovaCloudflared(radice, 'win32', 'x64'), x64);
    assert.equal(trovaCloudflared(radice, 'win32', 'arm64'), arm64);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});

test('non confeziona un runtime host dentro un kit Windows', async () => {
  const { radice, jar, frontend, cloudflared } = fixture();
  try {
    await assert.rejects(
      () => costruisciPacchetto({
        root: radice,
        versione: '4.0.0',
        jar,
        frontend,
        cloudflared,
        piattaforma: 'win32',
        arch: 'x64',
        jlink: 'jlink-finto',
        eseguiJlink: jlinkFinto,
        outDir: join(radice, 'out'),
        staging: join(radice, 'staging'),
        richiediContenuti: false,
      }),
      /Il runtime creato non è per win32/,
    );
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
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
