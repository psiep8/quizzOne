import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const QUI = dirname(fileURLToPath(import.meta.url));
const LAUNCHER = resolve(QUI, '..');
const requireDa = createRequire(import.meta.url);
// `electron` esporta il percorso del binario giusto per la piattaforma:
// electron.exe su Windows, Electron.app/... su macOS, electron su Linux.
const EXE = requireDa('electron');

function portaLibera() {
  return new Promise((risolvi, rifiuta) => {
    const server = createServer();
    server.once('error', rifiuta);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => risolvi(port));
    });
  });
}

async function attendiTarget(porta, figlio, leggiErrore) {
  const scadenza = Date.now() + 20_000;
  while (Date.now() < scadenza) {
    if (figlio.exitCode !== null) {
      throw new Error(`Electron è uscito con ${figlio.exitCode}: ${leggiErrore()}`);
    }
    try {
      const risposta = await fetch(`http://127.0.0.1:${porta}/json/list`);
      if (risposta.ok) {
        const target = (await risposta.json()).find((voce) => voce.type === 'page');
        if (target) return target;
      }
    } catch {
      /* il debugger non è ancora pronto */
    }
    await new Promise((risolvi) => setTimeout(risolvi, 200));
  }
  throw new Error(`Nessun target Electron dopo 20 s: ${leggiErrore()}`);
}

async function termina(figlio) {
  if (!figlio || figlio.exitCode !== null) return;
  figlio.kill();
  await Promise.race([
    new Promise((risolvi) => figlio.once('exit', risolvi)),
    new Promise((risolvi) => setTimeout(risolvi, 3000)),
  ]);
  if (figlio.exitCode === null) figlio.kill('SIGKILL');
}

/**
 * Prova il guscio vero, non il core: Electron avvia `main.mjs`, carica il
 * preload e il renderer, e la finestra resta nascosta. I dati vanno in una
 * cartella temporanea, così il test non legge né sporca `%LOCALAPPDATA%`.
 *
 * Playwright si collega via CDP invece di usare `_electron.launch`: su questo
 * Windows ARM64 l'avvio con `--inspect` di Playwright termina Electron con
 * STATUS_BREAKPOINT; il debugger Chromium, invece, vede il renderer reale.
 */
test('guscio Electron headless: preload, stato e renderer senza Node', { timeout: 60_000 }, async () => {
  const dati = await mkdtemp(join(tmpdir(), 'quizzone-guscio-'));
  const porta = await portaLibera();
  let figlio;
  let browser;
  let errore = '';
  try {
    figlio = spawn(
      EXE,
      [
        `--remote-debugging-port=${porta}`,
        '--disable-gpu',
        '--no-sandbox',
        '--disable-software-rasterizer',
        LAUNCHER,
      ],
      {
        cwd: dati,
        env: {
          ...process.env,
          QUIZZONE_HEADLESS: '1',
          LOCALAPPDATA: dati,
          APPDATA: join(dati, 'appdata'),
          // Su macOS/Linux Electron usa HOME/XDG_CONFIG_HOME per userData:
          // senza questi override il test scriverebbe nella configurazione vera.
          HOME: dati,
          XDG_CONFIG_HOME: join(dati, 'config'),
        },
        stdio: ['ignore', 'ignore', 'pipe'],
      },
    );
    figlio.stderr.on('data', (pezzo) => {
      errore += pezzo;
    });

    await attendiTarget(porta, figlio, () => errore);
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${porta}`, { timeout: 20_000 });
    const pagina = browser
      .contexts()
      .flatMap((contesto) => contesto.pages())
      .find((voce) => voce.url().includes('/renderer/index.html'));
    assert.ok(pagina, 'il renderer del Launcher non è comparso');

    await pagina.waitForFunction(
      () => document.querySelector('#versione')?.textContent?.includes('4.1.0'),
      undefined,
      { timeout: 15_000 },
    );

    assert.match(await pagina.title(), /quizzOne/);
    assert.equal(await pagina.locator('#versione').textContent(), 'versione 4.1.0');
    assert.equal(await pagina.locator('#attiva').isDisabled(), true);
    assert.equal(await pagina.locator('#scarica').isDisabled(), true);
    assert.equal(await pagina.locator('#gioca').isDisabled(), true);
    assert.equal(await pagina.locator('#prova-audio').isDisabled(), false);
    assert.match(await pagina.locator('#pacchetti').textContent(), /Nessun manifest/);
    assert.equal(
      await pagina.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'),
      "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'",
    );

    // Il preload è l'unico ponte: il renderer non deve vedere Node.
    const confine = await pagina.evaluate(() => ({
      require: typeof window.require,
      process: typeof window.process,
      module: typeof window.module,
      bridge: Object.keys(window.quizzone ?? {}).sort(),
    }));
    assert.deepEqual(confine, {
      require: 'undefined',
      process: 'undefined',
      module: 'undefined',
      bridge: [
        'apriCartella',
        'apriRegia',
        'apriSito',
        'apriTv',
        'attiva',
        'avvia',
        'backup',
        'confermaAudio',
        'configura',
        'diagnostica',
        'ferma',
        'gioca',
        'onProgresso',
        'preflight',
        'provaAudio',
        'ripara',
        'scarica',
        'stato',
      ].sort(),
    });

    const risposta = await pagina.evaluate(() => window.quizzone.stato());
    assert.equal(risposta.ok, true);
    assert.equal(risposta.stato.versione, '4.1.0');
    assert.equal(risposta.stato.kit.code, null);
    assert.equal(risposta.stato.kit.deviceId, null);
    assert.doesNotMatch(JSON.stringify(risposta), /deviceToken|controlSecret|@/);

    // Un IPC reale che non tocca la rete: la porta fuori range viene rifiutata
    // dal main, non dal renderer.
    const invalida = await pagina.evaluate(() =>
      window.quizzone.configura('http://127.0.0.1:4321', 70000),
    );
    assert.equal(invalida.ok, false);
    assert.match(invalida.errore, /porta non valida/);
  } finally {
    if (browser) await browser.close().catch(() => undefined);
    await termina(figlio);
    await rm(dati, { recursive: true, force: true });
  }
});
