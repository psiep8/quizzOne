import { app, BrowserWindow, ipcMain, powerSaveBlocker, screen, shell } from 'electron';
import QRCode from 'qrcode';
import { promises as fs } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { leggiCodaLog, raccogliDiagnostica, salvaDiagnostica } from './src/diagnostica.mjs';
import { apriTunnel } from './src/api.mjs';
import { creaBackup } from './src/backup.mjs';
import { validaManifest } from './src/catalogo.mjs';
import {
  cartellaDati,
  configurazionePredefinita,
  leggiConfigurazione,
  percorsi,
  scriviConfigurazione,
  validaConfigurazione,
} from './src/config.mjs';
import { frontendCompleto, percorsiEsecuzione } from './src/kitfiles.mjs';
import { originiConsentite } from './src/origini.mjs';
import { preflight } from './src/preflight.mjs';
import { chiediCodiceRegia, creaSegretoRegia, leggiGiocoAttivo, urlGiocatori, urlRegia, urlTv } from './src/regia.mjs';
import { apriBrowserTv } from './src/tv-browser.mjs';
import { creaRelay } from './src/relay.mjs';
import { indirizziLan, urlRiserva } from './src/rete.mjs';
import { apriSessione, scaricaTutto, riparaTutto } from './src/sessione.mjs';
import { avviaServer, comandoServer, fermaServer } from './src/server.mjs';
import { leggiStato, prontoPerGiocare, scriviStato } from './src/stato.mjs';
import { tokenValido } from './src/sessione.mjs';

const QUI = dirname(fileURLToPath(import.meta.url));
const VERSIONE = '4.1.0';
const HEADLESS = process.env.QUIZZONE_HEADLESS === '1';

if (HEADLESS) {
  // Il test gira senza display e senza sandbox di Chromium: la GPU separata
  // non parte su questa macchina e farebbe terminare Electron.
  app.disableHardwareAcceleration();
  app.commandLine.appendSwitch('disable-gpu');
  app.commandLine.appendSwitch('no-sandbox');
}

let config = configurazionePredefinita();
let percorsiApp = percorsi(cartellaDati());
let stato = null;
let manifest = null;
let server = null;
let relay = null;
let tvWindow = null;
let tvBrowser = null;
let adminWindow = null;
let bloccoSospensione = null;
let preflightEsito = null;
let codiceRegia = null;
let qr = { giocatori: null, regia: null };
let conferme = { audio: false };
let occupato = false;
let mainWindow = null;
let timerQr = null;
let chiusura = false;
const avvisi = [];

function nota(messaggio) {
  avvisi.push({ at: new Date().toISOString(), messaggio: String(messaggio).slice(0, 500) });
  if (avvisi.length > 30) avvisi.shift();
}

function pulisciErrore(errore) {
  return String(errore?.message || errore || 'Errore')
    .replace(/([?&](?:token|s|secret)=)[^&\s]+/gi, '$1[omesso]')
    .replace(/(TUNNEL_TOKEN[=:]\s*)\S+/gi, '$1[omesso]')
    .replace(/(--token\s+)\S+/gi, '$1[omesso]');
}

function tvIsOpen() {
  return Boolean(
    (tvBrowser && tvBrowser.exitCode === null)
    || (tvWindow && !tvWindow.isDestroyed()),
  );
}

function statoPubblico() {
  const gate = manifest ? prontoPerGiocare(stato, manifest) : { ok: false, mancanti: ['manifest'] };
  return {
    versione: VERSIONE,
    config: { sito: config.sito, porta: config.porta },
    cartella: percorsiApp.radice,
    kit: stato
      ? {
          code: stato.kitCode ?? null,
          deviceId: stato.deviceId ?? null,
          tokenScade: stato.tokenExpiresAt ?? null,
          manifestVersion: stato.manifestVersion ?? null,
          packs: Object.keys(stato.packs ?? {}),
        }
      : null,
    manifest: manifest
      ? {
          version: manifest.version,
          totalBytes: manifest.totalBytes,
          packages: (manifest.packages ?? []).map((pacchetto) => ({
            id: pacchetto.id,
            name: pacchetto.name,
            what: pacchetto.what,
            required: Boolean(pacchetto.required),
            bytes: pacchetto.bytes,
            files: pacchetto.files?.length ?? 0,
          })),
        }
      : null,
    gate,
    preflight: preflightEsito,
    qr,
    codiceRegia,
    rete: indirizziLan().map((voce) => ({ ...voce, url: urlRiserva(voce.indirizzo, config.porta) })),
    conferme,
    servizi: {
      server: Boolean(server),
      tv: tvIsOpen(),
      relay: relay?.stato() ?? null,
      sospensione: Boolean(bloccoSospensione),
    },
    avvisi,
    occupato,
  };
}

async function carica() {
  await fs.mkdir(percorsiApp.radice, { recursive: true });
  config = await leggiConfigurazione(percorsiApp.config);
  stato = await leggiStato(percorsiApp.stato);
  try {
    const letto = JSON.parse(await fs.readFile(percorsiApp.manifest, 'utf8'));
    if (validaManifest(letto).ok) manifest = letto;
    else nota('Il manifest salvato non è valido: premi Scarica o RIPARA.');
  } catch {
    manifest = null;
  }
  conferme = { audio: Boolean(stato?.conferme?.audio) };
}

async function salvaStato() {
  await scriviStato(percorsiApp.stato, stato);
}

async function ricaricaManifest() {
  try {
    const letto = JSON.parse(await fs.readFile(percorsiApp.manifest, 'utf8'));
    if (validaManifest(letto).ok) manifest = letto;
  } catch {
    /* resta quello in memoria */
  }
}

async function eseguiPreflight() {
  if (!manifest) return null;
  preflightEsito = await preflight({
    manifest,
    stato,
    cartella: percorsiApp.radice,
    porta: config.porta,
    sito: config.sito,
    conferme: {
      audio: Boolean(conferme.audio),
      schermi: screen.getAllDisplays().length,
      tunnel: relay?.host ?? null,
    },
  });
  return preflightEsito;
}

async function attivaKit(kitCode) {
  if (occupato) throw new Error('C’è già un’operazione in corso.');
  occupato = true;
  try {
    const esito = await apriSessione({
      sito: config.sito,
      kitCode,
      percorsoStato: percorsiApp.stato,
      percorsoManifest: percorsiApp.manifest,
      stato: stato ?? undefined,
      deviceName: `PC ${hostname()}`.slice(0, 40),
    });
    stato = esito.stato;
    manifest = esito.manifest;
    await eseguiPreflight();
    return statoPubblico();
  } finally {
    occupato = false;
  }
}

async function conFrontendLocale(azione) {
  // Il kit può avere un frontend corretto localmente. RIPARA/AGGIORNA non
  // deve riportare i file ufficiali vecchi sopra questa copia. Una copia
  // incompleta (download interrotto) non è una copia locale da proteggere:
  // resta al suo posto e il download la riempie con i file verificati.
  const frontend = join(percorsiApp.kit, 'core', 'frontend');
  const copia = `${frontend}.override`;
  let spostato = false;
  try {
    const info = await fs.stat(frontend).catch(() => null);
    if (info?.isDirectory() && (await frontendCompleto({ manifest, cartella: percorsiApp.kit }))) {
      await fs.rm(copia, { recursive: true, force: true });
      await fs.rename(frontend, copia);
      spostato = true;
    }
  } catch (errore) {
    nota(`Frontend locale non protetto: ${pulisciErrore(errore)}`);
  }
  try {
    return await azione();
  } finally {
    if (spostato) {
      try {
        await fs.rm(frontend, { recursive: true, force: true });
        await fs.rename(copia, frontend);
      } catch (errore) {
        nota(`Frontend locale da ripristinare a mano: ${pulisciErrore(errore)}`);
      }
    }
  }
}

async function scarica() {
  if (occupato) throw new Error('C’è già un’operazione in corso.');
  if (!manifest || !stato?.kitCode) throw new Error('Prima attiva il kit con il codice.');
  occupato = true;
  let ultimo = 0;
  try {
    const esito = await conFrontendLocale(() => scaricaTutto({
      sito: config.sito,
      percorsi: percorsiApp,
      stato,
      manifest,
      onProgress: (dato) => {
        const adesso = Date.now();
        if (adesso - ultimo < 250) return;
        ultimo = adesso;
        mainWindow?.webContents.send('launcher:progresso', {
          file: dato.file,
          ricevuti: dato.ricevuti,
          totali: dato.totali,
        });
      },
    }));
    await ricaricaManifest();
    await eseguiPreflight();
    if (!esito.ok) {
      const errori = esito.pacchetti.flatMap((p) => p.errori ?? []).map((e) => `${e.path}: ${e.messaggio}`);
      throw new Error(`Download incompleto. ${errori.slice(0, 3).join(' · ')}`);
    }
    const totali = (manifest?.packages ?? []).reduce(
      (somma, pacchetto) =>
        somma + (pacchetto.files ?? []).reduce((t, file) => t + (Number(file.bytes) || 0), 0),
      0,
    );
    if (totali > 0) {
      mainWindow?.webContents.send('launcher:progresso', { file: null, ricevuti: totali, totali });
    }
    return statoPubblico();
  } finally {
    occupato = false;
  }
}

async function ripara() {
  if (occupato) throw new Error('C’è già un’operazione in corso.');
  if (!manifest || !stato?.kitCode) throw new Error('Prima attiva il kit con il codice.');
  occupato = true;
  try {
    const esito = await conFrontendLocale(() => riparaTutto({
      sito: config.sito,
      percorsi: percorsiApp,
      stato,
      manifest,
    }));
    await ricaricaManifest();
    await eseguiPreflight();
    if (!esito.ok) throw new Error('RIPARA non è riuscito: controlla la connessione e riprova.');
    return statoPubblico();
  } finally {
    occupato = false;
  }
}

async function caricaTv(finestra, base) {
  const sessione = finestra.webContents.session;
  // Il frontend del kit viene aggiornato sostituendo i file: senza pulire la
  // cache una vecchia finestra TV può continuare a mostrare round e URL.
  try {
    await sessione.clearCache();
    await sessione.clearStorageData({ storages: ['serviceworkers', 'cachestorage'] });
  } catch {
    // La pulizia è best-effort: il caricamento deve avvenire comunque.
  }
  await finestra.loadURL(urlTv(base, stato.controlSecret));
}

function apriFinestraTv() {
  if (!server) throw new Error('Prima avvia il server.');
  // Con il tunnel aperto la TV stessa deve usare l'origine pubblica: così il
  // QR dei telefoni non punta a 127.0.0.1. Senza tunnel resta il locale.
  const base = relay?.url || server.url;
  if (tvBrowser && tvBrowser.exitCode === null) {
    return tvBrowser;
  }
  const schermi = screen.getAllDisplays();
  const bersaglio = schermi[1] ?? screen.getPrimaryDisplay();
  // PP-08: la TV è una finestra browser app separata (Chrome/Edge) con profilo
  // proprio e flag che impediscono occlusion tracking, backgrounding e
  // throttling. La regia resta un'altra finestra/processo.
  const esito = apriBrowserTv({
    url: urlTv(base, stato.controlSecret),
    cartella: percorsiApp.radice,
    schermo: bersaglio.bounds,
  });
  if (esito.ok) {
    tvBrowser = esito.figlio;
    tvBrowser.on?.('exit', () => {
      if (tvBrowser === esito.figlio) tvBrowser = null;
    });
    tvBrowser.on?.('error', (errore) => {
      nota(`Browser TV non avviato: ${pulisciErrore(errore)}`);
      if (tvBrowser === esito.figlio) tvBrowser = null;
    });
    return tvBrowser;
  }
  nota(`${esito.motivo} Apro la TV nella finestra Electron.`);
  if (tvWindow && !tvWindow.isDestroyed()) {
    tvWindow.setFullScreen(true);
    tvWindow.focus();
    void caricaTv(tvWindow, base).catch((errore) => {
      nota(`La TV non si è ricaricata: ${pulisciErrore(errore)}`);
    });
    return tvWindow;
  }
  tvWindow = new BrowserWindow({
    x: bersaglio.bounds.x,
    y: bersaglio.bounds.y,
    width: bersaglio.bounds.width,
    height: bersaglio.bounds.height,
    fullscreen: true,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: '#111109',
    title: 'quizzOne — TV',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  tvWindow.setFullScreen(true);
  tvWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  tvWindow.webContents.on('will-navigate', (evento, url) => {
    try {
      if (new URL(url).origin !== new URL(base).origin) evento.preventDefault();
    } catch {
      evento.preventDefault();
    }
  });
  tvWindow.on('closed', () => {
    tvWindow = null;
  });
  void caricaTv(tvWindow, base).catch((errore) => {
    nota(`La TV non si è aperta: ${pulisciErrore(errore)}`);
  });
  return tvWindow;
}

function apriFinestraRegia() {
  if (!server) throw new Error('Prima avvia il server.');
  if (!codiceRegia?.code) throw new Error('Il codice della regia non è ancora pronto: la TV deve essere in lobby.');
  if (adminWindow && !adminWindow.isDestroyed()) {
    adminWindow.focus();
    return adminWindow;
  }
  adminWindow = new BrowserWindow({
    width: 1180,
    height: 900,
    minWidth: 900,
    minHeight: 700,
    backgroundColor: '#f1e4c9',
    title: 'quizzOne — Regia',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  adminWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  adminWindow.on('closed', () => {
    adminWindow = null;
  });
  adminWindow.loadURL(urlRegia(server.url, codiceRegia.code)).catch((errore) => {
    nota(`La regia non si è aperta: ${pulisciErrore(errore)}`);
  });
  return adminWindow;
}

async function aggiornaQr() {
  if (!server) return;
  const lan = indirizziLan();
  const base = relay?.url || (lan[0] ? urlRiserva(lan[0].indirizzo, config.porta) : server.url);
  const giocatori = urlGiocatori(base);
  const opzioni = {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 360,
    color: { dark: '#15150f', light: '#f1e4c9' },
  };
  qr.giocatori = { url: giocatori, dataUrl: await QRCode.toDataURL(giocatori, opzioni) };
  if (!tvIsOpen()) {
    qr.regia = { errore: 'La TV non è ancora aperta: premi GIOCA.' };
    return;
  }

  try {
    let gameId = await leggiGiocoAttivo({ base: server.url });
    for (let i = 0; i < 8 && !gameId; i++) {
      await new Promise((risolvi) => setTimeout(risolvi, 500));
      gameId = await leggiGiocoAttivo({ base: server.url });
    }
    if (!gameId) throw new Error('La TV non ha ancora aperto una partita.');
    codiceRegia = await chiediCodiceRegia({
      base: server.url,
      gameId,
      segreto: stato.controlSecret,
    });
    const regia = urlRegia(base, codiceRegia.code);
    qr.regia = { url: regia, dataUrl: await QRCode.toDataURL(regia, opzioni), code: codiceRegia.code };
  } catch (errore) {
    qr.regia = { errore: pulisciErrore(errore) };
    nota(`QR regia non disponibile: ${pulisciErrore(errore)}`);
  }
}

async function avviaInfrastruttura() {
  if (server) {
    await eseguiPreflight();
    return statoPubblico();
  }
  if (!manifest || !stato?.kitCode) throw new Error('Prima attiva il kit e scarica i pacchetti.');

  // Il token del dispositivo dura 30 giorni: alla riapertura del Launcher può
  // essere scaduto. Si rinnova con il codice kit prima di controllare il gate,
  // perché il rinnovo può portare un manifest nuovo.
  if (!tokenValido(stato)) {
    const rinnovo = await apriSessione({
      sito: config.sito,
      kitCode: stato.kitCode,
      percorsoStato: percorsiApp.stato,
      percorsoManifest: percorsiApp.manifest,
      stato,
      deviceName: `PC ${hostname()}`.slice(0, 40),
    });
    stato = rinnovo.stato;
    manifest = rinnovo.manifest;
  }
  if (!prontoPerGiocare(stato, manifest).ok) throw new Error('GIOCA è spento: mancano pacchetti verificati.');

  const esec = percorsiEsecuzione({ manifest, cartella: percorsiApp.kit });
  if (esec.mancanti.length) {
    throw new Error(`Kit incompleto (${esec.mancanti.join(', ')}): premi RIPARA.`);
  }
  await fs.mkdir(percorsiApp.server, { recursive: true });
  await fs.mkdir(percorsiApp.log, { recursive: true });

  let tunnel = null;
  try {
    tunnel = await apriTunnel({
      sito: config.sito,
      kitCode: stato.kitCode,
      deviceId: stato.deviceId,
      token: stato.deviceToken,
    });
  } catch (errore) {
    nota(`Tunnel non disponibile: ${pulisciErrore(errore)}. Uso la rete locale.`);
  }

  if (!stato.controlSecret) {
    stato.controlSecret = creaSegretoRegia();
    await salvaStato();
  }

  const comando = comandoServer({
    java: esec.java,
    jar: esec.jar,
    frontend: esec.frontend,
    dati: percorsiApp.server,
    porta: config.porta,
    allowedOrigins: originiConsentite({
      tunnel: tunnel?.url,
      porta: config.porta,
      lan: indirizziLan().map((voce) => voce.indirizzo),
    }),
    controlSecret: stato.controlSecret,
  });

  server = await avviaServer({
    comando,
    porta: config.porta,
    log: join(percorsiApp.log, 'server.log'),
  });
  bloccoSospensione = powerSaveBlocker.start('prevent-display-sleep');
  // La TV si apre con GIOCA, non con AVVIA SERVER E TUNNEL.

  if (tunnel) {
    try {
      relay = creaRelay({
        binario: esec.cloudflared,
        porta: config.porta,
        token: tunnel.token,
        hostname: tunnel.host,
        cartellaLog: percorsiApp.log,
      });
      await relay.avvia();
    } catch (errore) {
      relay = null;
      nota(`Tunnel non avviato: ${pulisciErrore(errore)}. I telefoni possono usare la rete locale.`);
    }
  }

  await aggiornaQr();
  clearInterval(timerQr);
  timerQr = setInterval(() => {
    if (server && !chiusura) aggiornaQr().catch((errore) => nota(`Aggiornamento QR: ${pulisciErrore(errore)}`));
  }, 120_000);
  await eseguiPreflight();
  return statoPubblico();
}

async function fermaInfrastruttura() {
  clearInterval(timerQr);
  timerQr = null;
  if (relay) {
    await relay.ferma().catch(() => undefined);
    relay = null;
  }
  if (server) {
    await fermaServer(server).catch(() => undefined);
    server = null;
  }
  if (tvBrowser) {
    try {
      if (tvBrowser.exitCode === null) tvBrowser.kill();
    } catch {
      /* già chiuso */
    }
    tvBrowser = null;
  }
  for (const finestra of [tvWindow, adminWindow]) {
    if (finestra && !finestra.isDestroyed()) finestra.close();
  }
  tvWindow = null;
  adminWindow = null;
  qr = { giocatori: null, regia: null };
  codiceRegia = null;
  if (bloccoSospensione !== null) {
    try {
      powerSaveBlocker.stop(bloccoSospensione);
    } catch {
      /* già fermo */
    }
    bloccoSospensione = null;
  }
  preflightEsito = null;
}

async function backupChiusura() {
  try {
    return await creaBackup({ origine: percorsiApp.radice, destinazione: percorsiApp.backup });
  } catch (errore) {
    nota(`Backup non riuscito: ${pulisciErrore(errore)}`);
    return null;
  }
}

async function diagnostica() {
  const salute = await fetch(`http://127.0.0.1:${config.porta}/health`, {
    signal: AbortSignal.timeout(3000),
  })
    .then(async (r) => ({ ok: r.ok, dettaglio: (await r.json().catch(() => ({}))).status ?? r.status }))
    .catch((errore) => ({ ok: false, dettaglio: pulisciErrore(errore) }));
  const dati = await raccogliDiagnostica({
    versione: VERSIONE,
    stato: stato ?? {},
    manifest,
    spazio: { libero: null, cartella: percorsiApp.radice },
    salute,
    relay: relay?.stato() ?? null,
    log: [
      await leggiCodaLog(join(percorsiApp.log, 'server.log'), 80),
      await leggiCodaLog(join(percorsiApp.log, 'cloudflared.log'), 40),
    ].join('\n'),
  });
  const file = await salvaDiagnostica({ percorso: percorsiApp.diagnostica, dati });
  return { ...file, testo: dati };
}

function registraIpc() {
  const invoca = (canale, gestore) => {
    ipcMain.handle(canale, async (_evento, argomento) => {
      try {
        return { ok: true, stato: await gestore(argomento) };
      } catch (errore) {
        return { ok: false, errore: pulisciErrore(errore) };
      }
    });
  };

  ipcMain.handle('launcher:stato', () => ({ ok: true, stato: statoPubblico() }));
  invoca('launcher:attiva', (corpo) => attivaKit(corpo?.kitCode));
  invoca('launcher:scarica', () => scarica());
  invoca('launcher:ripara', () => ripara());
  invoca('launcher:avvia', () => avviaInfrastruttura());
  invoca('launcher:preflight', async () => {
    await eseguiPreflight();
    return statoPubblico();
  });
  invoca('launcher:conferma-audio', async (corpo) => {
    conferme.audio = Boolean(corpo?.audio);
    if (stato) {
      stato.conferme = { ...(stato.conferme ?? {}), audio: conferme.audio };
      await salvaStato();
    }
    await eseguiPreflight();
    return statoPubblico();
  });
  invoca('launcher:gioca', async () => {
    if (!preflightEsito?.pronto) throw new Error('Pre-volo non superato: GIOCA resta spento.');
    apriFinestraTv();
    // La TV crea la partita: appena è pronta serve il codice regia corretto.
    await aggiornaQr();
    return statoPubblico();
  });
  invoca('launcher:apri-regia', async () => {
    apriFinestraRegia();
    return statoPubblico();
  });
  invoca('launcher:apri-tv', async () => {
    apriFinestraTv();
    return statoPubblico();
  });
  invoca('launcher:ferma', async () => {
    await fermaInfrastruttura();
    return statoPubblico();
  });
  invoca('launcher:diagnostica', async () => ({ ...(await diagnostica()), stato: statoPubblico() }));
  invoca('launcher:backup', async () => {
    const esito = await backupChiusura();
    return { ...esito, stato: statoPubblico() };
  });
  invoca('launcher:configura', async (corpo) => {
    if (server) throw new Error('Ferma il server prima di cambiare sito o porta.');
    const nuova = { v: 1, sito: String(corpo?.sito ?? config.sito), porta: Number(corpo?.porta ?? config.porta) };
    const valido = validaConfigurazione(nuova);
    if (!valido.ok) throw new Error(valido.problemi.join('; '));
    await scriviConfigurazione(percorsiApp.config, nuova);
    config = nuova;
    return statoPubblico();
  });
  ipcMain.handle('launcher:prova-audio', () => {
    shell.beep();
    return { ok: true };
  });
  ipcMain.handle('launcher:apri-cartella', async () => {
    await shell.openPath(percorsiApp.radice);
    return { ok: true };
  });
  ipcMain.handle('launcher:apri-sito', async () => {
    if (!/^https?:\/\//.test(config.sito)) return { ok: false, errore: 'Sito non valido' };
    await shell.openExternal(config.sito);
    return { ok: true };
  });
}

function creaFinestra() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 840,
    minWidth: 900,
    minHeight: 680,
    show: !HEADLESS,
    backgroundColor: '#f1e4c9',
    title: 'quizzOne — Launcher',
    webPreferences: {
      preload: join(QUI, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (evento, url) => {
    if (!url.startsWith('file://')) evento.preventDefault();
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
  // `loadFile` costruisce un file URL con i backslash: su un percorso UNC
  // Windows lo rifiuta. `pathToFileURL` produce l'URL corretto anche lì.
  mainWindow.loadURL(pathToFileURL(join(QUI, 'renderer', 'index.html')).href).catch((errore) => {
    console.error(`[launcher] pannello non caricato: ${pulisciErrore(errore)}`);
  });
}

app
  .whenReady()
  .then(async () => {
    await carica();
    registraIpc();
    creaFinestra();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) creaFinestra();
    });
  })
  .catch((errore) => {
    console.error(`[launcher] avvio non riuscito: ${pulisciErrore(errore)}`);
    app.quit();
  });

app.on('window-all-closed', () => {
  app.quit();
});

app.on('before-quit', (evento) => {
  if (chiusura) return;
  evento.preventDefault();
  chiusura = true;
  (async () => {
    await fermaInfrastruttura();
    await backupChiusura();
    app.quit();
  })();
});
