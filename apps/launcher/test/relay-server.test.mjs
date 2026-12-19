import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { avviaServer, comandoServer, fermaServer } from '../src/server.mjs';
import { creaRelay, estraiUrlTunnel } from '../src/relay.mjs';

function processoFinto(pid = 1234) {
  return { pid, exitCode: null, kill() { this.exitCode = 0; } };
}

test('cloudflared veloce: l’URL si legge dal log', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-relay-'));
  const log = join(cartella, 'cloudflared.log');
  let comando;
  try {
    const relay = creaRelay({
      binario: 'cloudflared',
      porta: 8080,
      cartellaLog: cartella,
      spawnImpl: (binario, args, opzioni) => {
        comando = { binario, args, opzioni };
        writeFileSync(log, 'INF Your quick Tunnel has been created! Visit it at https://casa-tua.trycloudflare.com\n');
        return processoFinto();
      },
      dormi: async () => {},
    });
    const esito = await relay.avvia();
    assert.equal(esito.url, 'https://casa-tua.trycloudflare.com');
    assert.equal(comando.binario, 'cloudflared');
    assert.deepEqual(comando.args, ['tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:8080']);
    assert.equal(relay.stato().attivo, true);
    await relay.ferma();
    assert.equal(relay.stato().attivo, false);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('tunnel nominato: il token va nell’ambiente, mai negli argomenti', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-relay-token-'));
  const log = join(cartella, 'cloudflared.log');
  let comando;
  try {
    const relay = creaRelay({
      binario: 'cloudflared',
      porta: 8080,
      token: 'token-segreto-del-tunnel',
      hostname: 'abc234.play.quizzone.it',
      cartellaLog: cartella,
      spawnImpl: (binario, args, opzioni) => {
        comando = { binario, args, opzioni };
        writeFileSync(log, 'INF Registered tunnel connection connIndex=0\n');
        return processoFinto();
      },
      dormi: async () => {},
    });
    const esito = await relay.avvia();
    assert.equal(esito.url, 'https://abc234.play.quizzone.it');
    assert.equal(comando.args.includes('token-segreto-del-tunnel'), false);
    assert.equal(comando.opzioni.env.TUNNEL_TOKEN, 'token-segreto-del-tunnel');
    assert.deepEqual(comando.args, ['tunnel', '--no-autoupdate', 'run']);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('un tunnel che non si collega scade e non lascia processi', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-relay-timeout-'));
  try {
    let processo;
    const relay = creaRelay({
      binario: 'cloudflared',
      porta: 8080,
      hostname: 'abc234.play.quizzone.it',
      cartellaLog: cartella,
      spawnImpl: () => {
        processo = processoFinto();
        return processo;
      },
      attesaMs: 5,
      dormi: async () => {},
    });
    await assert.rejects(() => relay.avvia(), (errore) => errore.code === 'relay-timeout');
    assert.equal(processo.exitCode, 0);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('estraiUrlTunnel ignora righe senza URL e host non validi', () => {
  assert.equal(estraiUrlTunnel('niente'), null);
  assert.equal(estraiUrlTunnel('https://abc.trycloudflare.com'), 'https://abc.trycloudflare.com');
});

test('il comando del server punta il frontend esterno e ascolta solo in locale', () => {
  const comando = comandoServer({
    java: 'C:/quizzone/runtime/bin/java.exe',
    jar: 'C:/quizzone/server/quizzone.jar',
    frontend: 'C:/quizzone/kit/frontend',
    dati: 'C:/quizzone/server/dati',
    porta: 9090,
    mediaBaseUrl: 'https://abc.play.quizzone.it',
  });
  assert.equal(comando.env.SERVER_ADDRESS, '127.0.0.1');
  assert.equal(comando.env.SERVER_PORT, '9090');
  assert.match(comando.env.SPRING_WEB_RESOURCES_STATIC_LOCATIONS, /^file:\/\/\//);
  assert.match(comando.env.SPRING_WEB_RESOURCES_STATIC_LOCATIONS, /\/$/);
  assert.match(comando.env.SPRING_WEB_RESOURCES_STATIC_LOCATIONS, /,classpath:\/static\/$/);
  assert.equal(comando.env.SPRING_MVC_STATIC_PATH_PATTERN, '/**');
  assert.match(comando.env.DB_URL, /quizzone;DB_CLOSE_DELAY=-1$/);
  assert.equal(comando.env.MEDIA_BASE_URL, 'https://abc.play.quizzone.it');
  assert.deepEqual(comando.args, [
    '-Dfile.encoding=UTF-8',
    `-Dquizzone.caccia.assets-root=${join('C:/quizzone/kit/frontend', 'assets', 'treasure-hunt')}`,
    '-jar',
    'C:/quizzone/server/quizzone.jar',
  ]);
  assert.equal(comando.tv, 'http://127.0.0.1:9090/tv');
});

test('il comando del server indica gli asset della Caccia dentro il frontend', () => {
  const frontend = join('C:/quizzone', 'kit', 'core', 'frontend');
  const comando = comandoServer({
    java: 'java',
    jar: 'quizzone.jar',
    frontend,
    dati: 'C:/quizzone/dati',
    porta: 9090,
  });
  const proprieta = comando.args.find((arg) => arg.startsWith('-Dquizzone.caccia.assets-root='));
  assert.equal(proprieta, `-Dquizzone.caccia.assets-root=${join(frontend, 'assets', 'treasure-hunt')}`);
});

test('il server è pronto solo quando /health risponde status ok', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-server-'));
  const comando = comandoServer({
    java: 'java',
    jar: 'quizzone.jar',
    frontend: join(cartella, 'frontend'),
    dati: join(cartella, 'dati'),
    porta: 18080,
  });
  let chiamate = 0;
  try {
    const avvio = await avviaServer({
      comando,
      porta: 18080,
      log: join(cartella, 'server.log'),
      spawnImpl: () => processoFinto(4321),
      fetchImpl: async () => {
        chiamate++;
        if (chiamate < 2) throw new Error('non ancora');
        return new Response(JSON.stringify({ status: 'ok' }), { status: 200 });
      },
      dormi: async () => {},
    });
    assert.equal(avvio.url, 'http://127.0.0.1:18080');
    assert.equal(chiamate, 2);
    await fermaServer(avvio.processo, { dormi: async () => {} });
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});

test('un server che non risponde viene fermato e segnalato', async () => {
  const cartella = mkdtempSync(join(tmpdir(), 'quizzone-server-timeout-'));
  const comando = comandoServer({
    java: 'java',
    jar: 'quizzone.jar',
    frontend: join(cartella, 'frontend'),
    dati: join(cartella, 'dati'),
    porta: 18081,
  });
  let processo;
  try {
    await assert.rejects(
      () =>
        avviaServer({
          comando,
          porta: 18081,
          log: join(cartella, 'server.log'),
          spawnImpl: () => {
            processo = processoFinto(4322);
            return processo;
          },
          fetchImpl: async () => {
            throw new Error('spento');
          },
          attesaMs: 5,
          dormi: async () => {},
        }),
      (errore) => errore.code === 'server-timeout',
    );
    assert.equal(processo.exitCode, 0);
  } finally {
    rmSync(cartella, { recursive: true, force: true });
  }
});
