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

## Cosa fa

- scambia il codice kit con un token dispositivo via `/api/dispositivo`;
- scarica i pacchetti a pezzi, con `Range`, `.part` e sha256;
- RIPARA riscarica solo i file che non tornano;
- GIOCA resta spento finché manifest, pacchetti, rete, server, spazio e le
  conferme audio/schermo non sono a posto;
- avvia il server Java del kit con il frontend esterno e il tunnel Cloudflare
  nominato del kit;
- apre la TV a schermo intero e mostra i QR di giocatori e regia;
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

Le scelte e i limiti sono in [`docs/LAUNCHER.md`](../../docs/LAUNCHER.md).
