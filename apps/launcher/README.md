# quizzOne — Launcher

Guscio desktop del kit. Il codice di gioco non è qui: qui c'è il pezzo che
scarica i file, verifica gli hash, accende server e tunnel, apre TV e regia.

## Avvio

```bash
cd apps/launcher
npm install          # scarica Electron e qrcode (una volta)
npm start            # apre il pannello
```

Senza display si usa la CLI:

```bash
node cli.mjs aiuto
node cli.mjs attiva ABC234
node cli.mjs scarica
node cli.mjs preflight --audio
```

I test del core non richiedono Electron:

```bash
node --test apps/launcher/test/*.test.mjs
```

## Confezionare per Windows

```bash
npm install
npm run dist:win       # Windows x64
npm run dist:win:arm64 # Windows ARM64
# -> dist/quizzone-launcher-4.1.0-win-{x64,arm64}.zip
```

I pacchetti Windows x64 e ARM64 sono non firmati: Windows mostrerà l'avviso
SmartScreen. Il download dal sito seleziona la CPU del Launcher; i rispettivi
artefatti sono registrati nel metadata `launcher` in KV.

## Cosa fa

- scambia il codice kit con un token dispositivo via `/api/dispositivo`;
- scarica i pacchetti a pezzi, con `Range`, `.part` e sha256;
- RIPARA riscarica solo i file che non tornano;
- GIOCA resta spento finché manifest, pacchetti, rete, server e spazio non
  sono a posto; la prova audio del PC e il secondo schermo sono avvisi, non
  bloccano l'avvio. L'audio TV si verifica dopo aver aperto GIOCA;
- avvia il server Java del kit con il frontend esterno e il tunnel Cloudflare
  nominato del kit;
- apre la TV a schermo intero in una finestra browser separata (Chrome o Edge, modalità app `--app=<url>/tv`, profilo `tv-profile` e flag anti-throttling/autoplay) e mostra i QR di giocatori e regia; se Chrome/Edge mancano usa una finestra Electron di ripiego;
- **Firefox non è supportato per la TV**: non accetta `--app`, `--user-data-dir` con questi flag né `--disable-features=CalculateNativeWinOcclusion`; per la TV servono Chrome o Edge (su Windows Edge è già presente);
- blocca la sospensione con `powerSaveBlocker`;
- alla chiusura ferma i processi e salva un backup con rotazione;
- la diagnostica redige token, firme, segreti ed e-mail.

## Struttura

```text
main.mjs              processo Electron, IPC, finestre TV/regia
preload.cjs          API ristretta al renderer
renderer/             carta e inchiostro, nessun Node
src/                 core testabile con Node
test/                test del core, senza display
```

Le scelte e i limiti sono in [`docs/PRODUZIONE-PUB.md`](../../docs/PRODUZIONE-PUB.md).
