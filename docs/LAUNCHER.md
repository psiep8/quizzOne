# quizzOne — il Launcher (K-2)

> **Versione di gioco 4.0.0 — 7 dicembre 2026.** Architettura del kit in
> [`KIT.md`](KIT.md), sito e gate in [`SITO.md`](SITO.md), firma in
> [`FIRMA-RILASCIO.md`](FIRMA-RILASCIO.md), prove in
> [`REGISTRO-PROVE.md`](REGISTRO-PROVE.md).

Il Launcher è il pezzo che trasforma un codice kit in una serata che parte:
scarica, verifica, accende il server, apre la TV, pubblica il tunnel e tiene
GIOCA spento finché tutto non è a posto. Non contiene il gioco: contiene il
modo controllato di avviarlo.

## 1. Guscio: Electron, con motivazione

**Electron**, non Tauri:

- il kit è già Node + Java; Electron dà un solo processo principale con
  `fs`, `child_process`, `powerSaveBlocker` e `screen` per download, server
  Java, `cloudflared`, blocco sospensione e secondo schermo;
- il renderer è Chromium **uguale** su Windows, macOS e Linux: TV, fullscreen,
  audio e QR non hanno tre motori WebView diversi da collaudare;
- Tauri avrebbe WebView2, WKWebView e WebKitGTK, cioè tre comportamenti proprio
  sulle cose fragili della serata, più la toolchain Rust;
- il costo è la dimensione (~90–120 MB), piccola rispetto ai contenuti e
  riducibile con `asar` + electron-builder. Electron 38.8.6 è installato in
  locale; il guscio è stato avviato **headless** dal test CDP. Una finestra
  visibile, il fullscreen e il secondo schermo non sono stati collaudati.

Sicurezza del guscio:

- `contextIsolation: true`, `nodeIntegration: false`, renderer **sandboxed**,
  preload con una lista chiusa di canali IPC;
- nessun URL remoto nel renderer del Launcher: la TV e la regia si aprono in
  finestre Chromium separate, sul server locale;
- CSP del pannello senza `unsafe-inline`/`unsafe-eval`; font locali;
- il token del dispositivo e il segreto di regia non entrano mai nello stato
  inviato al renderer né nei log.

## 2. Flusso

```text
codice kit ──POST /api/dispositivo──▶ token dispositivo (30 giorni)
      │                                      │
      └──GET /api/manifest───────────────────┘
                    │
          download .part + Range + sha256
                    │
          stato.json: pacchetti verificati
                    │
      ┌─────────────┴─────────────┐
      │ pre-volo                  │
      │ rete · server · spazio    │
      │ audio · schermo · media   │
      │ tunnel                    │
      └─────────────┬─────────────┘
                    │
          server Java ──▶ tunnel nominato ──▶ TV + QR
```

1. **Codice kit** (6 caratteri) → `/api/dispositivo` sul sito. Niente seconda
   e-mail sul PC della TV: il codice è già la credenziale, il limite di 3
   dispositivi resta.
2. **Manifest** firmato dal sito; ogni file ha byte e sha256.
3. **Download** file per file: `.part`, `Range`, ripresa dopo rete caduta,
   sha256 alla fine, rename atomico. Un file corrotto non diventa mai
   definitivo. Un disco pieno ferma il download e **conserva** il `.part` per
   RIPARA.
4. **RIPARA** ricontrolla gli hash e riscarica solo i file diversi.
5. **Aggiornamenti** incrementali: nuovo manifest, solo file mancanti/cambiati;
   i file già validi non vengono richiesti. Mai a serata avviata.
6. **Pre-volo**: rete, server locale, spazio, audio TV (conferma), secondo
   schermo, media, tunnel. Rete/server/spazio sono misure; audio/schermo sono
   conferme esplicite. GIOCA resta spento se manca una conferma o se una
   misura fallisce.
7. **Avvio**: server Java con runtime `jlink` del kit, frontend esterno,
   `ALLOWED_ORIGINS` ristretti; `cloudflared` col token nell'ambiente (mai
   negli argomenti); TV fullscreen sul secondo schermo; QR giocatori; QR regia
   con codice.
8. **Serata**: `powerSaveBlocker` impedisce la sospensione; log in
   `log/server.log` e `log/cloudflared.log`.
9. **Chiusura**: ferma tunnel e server, salva un backup con rotazione (stato,
   manifest, configurazione, database H2, media).
10. **Diagnostica**: JSON + testo con stato, versioni, pre-volo e coda log;
    token, firme, segreti, codice kit ed e-mail sono redatti.

## 3. Struttura

```text
apps/launcher/
  main.mjs              Electron: IPC, finestre TV/regia, ciclo di vita
  preload.cjs          API ristretta al renderer
  cli.mjs              stesse operazioni senza display
  renderer/            pannello carta/inchiostro, nessun Node
  src/
    api.mjs             /api/dispositivo, manifest, tunnel
    archivio.mjs        download a pezzi, ripresa, sha256, spazio
    stato.mjs           stato atomico, gate GIOCA
    catalogo.mjs        validazione manifest, URL firmati
    sessione.mjs        attivazione, manifest, download/ripara completi
    preflight.mjs       rete, server, spazio, audio, schermo, media, tunnel
    relay.mjs           cloudflared nominato o rapido, token in ambiente
    server.mjs          comando Java, frontend esterno, /health, stop
    kitfiles.mjs        percorsi ricavati dal manifest
    regia.mjs           TV con segreto, QR admin con codice
    rete.mjs            IP LAN di riserva
    origini.mjs         ALLOWED_ORIGINS esatti, niente wildcard
    sospensione.mjs     comandi per Windows/macOS/Linux (ripiego CLI)
    backup.mjs          copia con rotazione
    diagnostica.mjs     redazione e salvataggio
    aggiornamenti.mjs   piano incrementale
  test/                 test Node, senza Electron
```

## 4. Dati e privacy

In `stato.json`, con permessi `0600` dove il sistema li applica:

```json
{
  "v": 1,
  "kitCode": "ABC234",
  "deviceId": "…",
  "deviceToken": "d1.…",
  "tokenExpiresAt": 1790000000,
  "manifestVersion": "4.0.0",
  "packs": { "core": { "version": "4.0.0", "files": 42, "bytes": 123 } },
  "controlSecret": "…"
}
```

- **Nessuna e-mail** nel Launcher: l'unico dato personale resta sul sito.
- `deviceToken`, `controlSecret` e token del tunnel non vengono mostrati al
  renderer, non finiscono nei log e non sono nella diagnostica.
- Il **codice kit** è l'unico dato del kit esposto al renderer: serve a
  precompilare il campo che l'utente ha già digitato. Non è un segreto di
  sessione e non compare nella diagnostica.
- I backup contengono il database della serata (nomi squadre, risposte): sono
  dati locali, non vengono caricati da nessuna parte.

## 5. Test

```bash
node --test apps/launcher/test/*.test.mjs
node --test apps/launcher/test-guscio/*.test.mjs
```

52 test del core, tutti verdi, più **1 test del guscio Electron headless**,
verde:

- manifest valido/rotto, percorsi traversal, hash;
- download completo, **rete tagliata a metà**, **riavvio dal `.part`**,
  **file corrotto**, **disco pieno**, spazio insufficiente;
- pacchetto che salta i file validi e RIPARA solo i guasti;
- stato atomico e gate GIOCA;
- sessione con token valido/scaduto, manifest non valido, rinnovo firma su 401;
- tunnel nominato (token in ambiente, host, timeout, uscita), server `/health`,
  stop;
- origini esatte senza wildcard;
- pre-volo con tutte le combinazioni di errori/avvisi/conferme;
- backup e rotazione, sospensione per sistema, diagnostica redatta;
- percorsi del kit ricavati dal manifest;
- pannello carta/inchiostro: nessun radius/blur/glow, nessuno stile o gestore
  inline, CSP, font locali e id usati dal renderer;
- guscio Electron: finestra nascosta, titolo/versione, pulsanti iniziali
  disabilitati, CSP, assenza di `require`/`process`/`module` nel renderer,
  bridge `window.quizzone`, stato senza token, IPC con porta invalida. Il test
  ricava il binario dal pacchetto `electron` (non da `electron.exe`) e ha
  Playwright tra le dipendenze del Launcher, quindi è portabile su Windows,
  macOS e Linux.

**Non eseguiti** in questa sessione: finestra Electron visibile, fullscreen e
secondo schermo; download reale di `cloudflared`; prova con 20 telefoni. I
motivi e i comandi sono nel [`REGISTRO-PROVE.md`](REGISTRO-PROVE.md).

## 6. Limiti dichiarati

- **Guscio confezionato, non firmato**: `npm run dist:win` in `apps/launcher`
  produce `dist/quizzone-launcher-4.0.0-win-x64.zip` (132.274.091 byte,
  sha256 `3b172e1a…`), pubblicato in R2 `launcher/…` con metadata KV. Non è
  firmato né notarizzato: Windows mostrerà l'avviso SmartScreen.
- **Download dal sito**: `/api/launcher` risponde 200 e restituisce il link
  firmato; download completo e `Range` sono stati verificati. Resta da
  provare l'avvio del pacchetto su un PC pulito e da aggiungere
  `core/tools/cloudflared.exe` al core, altrimenti il Launcher segnala il kit
  incompleto.
- **Firma**: il Launcher non è firmato né notarizzato. I passi sono in
  [`FIRMA-RILASCIO.md`](FIRMA-RILASCIO.md), non eseguiti.
- **Tunnel reale**: l'astrazione e l'API del sito sono testate con risposte
  simulate; la prova sul campo (20 telefoni, metà dati mobili, 40 round,
  riavvio forzato) richiede relay e telefoni veri.
- **Aggiornamento del Launcher stesso**: il piano incrementale copre il kit;
  l'aggiornamento del binario Electron richiede il canale firmato descritto in
  [`FIRMA-RILASCIO.md`](FIRMA-RILASCIO.md), non ancora costruito.
- **Media**: il pre-volo avvisa se la cartella `media` è vuota; la generazione
  on-device è documentata in [`KIT.md`](KIT.md) §5. Non si scaricano pacchetti
  musica/volti/karaoke dal sito.
