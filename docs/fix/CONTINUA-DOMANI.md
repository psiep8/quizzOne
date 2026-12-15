# quizzOne — handoff per la prossima macchina

Data: 15 dicembre 2026. Versione di gioco 4.0.0. Stato: **main pushato**,
albero pulito.

## Prompt (da incollare all'agente sulla nuova macchina)

> Lavora sul repository quizzOne (main, ultimo commit dopo il 15 dicembre 2026).
> Obiettivo: chiudere D2 (Caccia TV, `framesOver50 === 0`) e D3 (Biglie TV,
> `framesOver50 === 0`) nella fase frame E2E, senza toccare soglie né
> asserzioni.
>
> 1. Rigenera gli asset della Caccia (mancano in questo clone): recupera
>    `data/caccia/palata/palata.osm` e `data/caccia/palata/rilievo.json` dalla
>    storia di Git, crea un Python 3.11-3.13 con `requirements.txt`, esegui
>    `npm run caccia:palata -- --no-screens`, poi `npm run check:caccia-mappa`
>    (deve dire «MAPPA — ok») e `npm run build:frontend`.
> 2. Lancia D2 da solo (`e2e/caccia-frame.spec.ts`) e D3 da solo
>    (`e2e/biglie-frame.spec.ts`). D2 non è mai stato misurato con la mappa
>    presente; la finestra TV ora si apre nel click di AVVIA
>    (`caccia-admin-panel.component.ts`, `preparaTv`/`mostraTv`/`chiudiTv`):
>    verifica che la pagina TV si apra e che il test arrivi alla misura.
> 3. D3 è ancora rosso sulla macchina vecchia (67 frame, 33 oltre 50 ms, max
>    300 ms). Misura D3 sulla nuova macchina; se resta rosso, profila il
>    disegno (`biglie.component.ts`: livello pista a strisce, sprite biglie con
>    emoji, HUD in cache) e riduci il lavoro per frame. Non toccare soglie né
>    asserzioni.
> 4. Lancia la fase frame intera: `E2E_OUTPUT_DIR=test-results/frame-<tag>
>    node scripts/e2e/run.mjs frame`. Poi i test del grande shard e, se tutto è
>    verde, aggiorna il registro (`docs/fix/REGISTRO-FF.md`) e committa.

## Cosa è cambiato su Windows (15 dicembre 2026)

Build development verificata (exit 0) con entrambe le modifiche; D2 e D3 **non
sono verdi** sulla macchina Windows usata (4 core, Chromium in raster software
SwiftShader, RAM libera oscillata fra 0,2 e 2,8 GB, altri processi in corso).

1. `apps/frontend/src/app/features/games/biglie/biglie.component.ts` (D3):
   - livello pista (`ensureTrackLayer`/`drawTrack`): ritaglio al rettangolo
     inquadrato (scena + shake), diviso in strisce da 2048 px, scala fino a
     `drawScale * raceDpr` con limiti 4096/height e 16M px, blit 1:1 a pixel
     interi; campo `trackLayer` con `tiles[]`, `pxWidth`, `pxHeight`;
   - emoji della biglia incollata nello sprite (`marbleSprite(color, radius,
     emoji)`, chiave con emoji);
   - HUD «ORDINE DI CORSA» in cache (`hudLayer`, ridisegnato solo se cambia).
2. `apps/frontend/src/app/features/caccia/admin/caccia-admin-panel.component.ts`
   (D2): in `avvia()` la finestra TV si apre subito, dentro il click
   (`preparaTv`, `about:blank`, `opener = null`), poi `mostraTv` la porta su
   `/caccia?game=…` dopo gli await; `chiudiTv` la chiude se non ci sono
   telefoni o se l'avvio fallisce. Se `window.open` torna null, si usa ancora
   `apriTv()`. Motivazione: dopo HTTP e WebSocket il browser può bloccare la
   finestra come popup.
3. Questa scheda aggiornata.

## Perché D2 non partiva su Windows

Il pannello mostrava «MAPPA · NESSUNA MAPPA» e `avvia()` usciva con «Scegli una
mappa generata.» prima di aprire la finestra TV. Causa: in questo clone mancano
gli asset generati della Caccia (ignorati da Git):
`apps/frontend/public/assets/treasure-hunt/index.json`,
`palata/map-tv.png` e `palata/phone/`. In `palata/` restano solo `manifest.json`,
`scene.json`, `walk.bin` e `personaggi/`, cioè un residuo incoerente.
Senza `index.json` `check:caccia-mappa` avvisa e la build prosegue; senza
`map-tv.png` la TV mostra «Immagine della mappa non disponibile.».
Mancano anche i due input locali `data/caccia/palata/palata.osm` e
`data/caccia/palata/rilievo.json` (ignorati da Git, righe 112–116).

## Rigenerare gli asset Caccia

I due input sono ancora nella storia di Git (dimensioni verificate):

- `data/caccia/palata/palata.osm`: 1.257.311 byte, commit `148be22b`
- `data/caccia/palata/rilievo.json`: 12.964 byte, commit `374d97dc`

Passi (Git Bash, dalla radice):

```bash
git show 148be22b:data/caccia/palata/palata.osm > data/caccia/palata/palata.osm
git show 374d97dc:data/caccia/palata/rilievo.json > data/caccia/palata/rilievo.json
```

Python con le dipendenze (`requirements.txt`: shapely 2.1.2, Pillow 12.0.0;
serve Python 3.11–3.13: su 3.15 shapely 2.1.2 non ha il pacchetto):

```bash
py install 3.13                                   # Windows, se manca 3.13
py -3.13 -m venv .tools/venv-caccia               # .tools/ è ignorata
.tools/venv-caccia/Scripts/python -m pip install -r requirements.txt
CACCIA_PYTHON="$PWD/.tools/venv-caccia/Scripts/python.exe" \
  npm run caccia:palata -- --no-screens
```

Su Linux/macOS: `python3.13 -m venv .tools/venv-caccia`,
`.tools/venv-caccia/bin/python -m pip install -r requirements.txt`,
`CACCIA_PYTHON="$PWD/.tools/venv-caccia/bin/python" npm run caccia:palata -- --no-screens`.

Il comando usa `data/caccia/palata/luoghi.json` (versionato) e centro/raggio di
`data/caccia/impostazioni.json`, senza rete; riscrive `scene.json`, `walk.bin`,
`map-tv.png`, `phone/`, `manifest.json` e `index.json`. In alternativa (serve
rete): `npm run caccia:configura -- "Palata, Campobasso"`.

Controllo e build:

```bash
npm run check:caccia-mappa    # atteso: «MAPPA — ok: Palata 2100×1181 m, … hash coerenti»
npm run build:frontend
```

## Esiti misurati il 15 dicembre 2026 (Windows, build development)

- D3 da solo (`test-results/d3-15-12f.log`, RAM libera all'avvio 0,7 GB):
  **rosso** — 67 frame in 4 s, max 300 ms, 33 frame oltre 50 ms, long task
  57–149 ms. Profilazione precedente: disegno JS ~7 ms/frame, fisica ~15–17
  ms/frame, il resto raster nativo/software. Con `--use-angle=d3d11` il
  Chromium di prova usa la GPU Intel Iris Xe (verificato con una sonda).
- D2 da solo (`test-results/d2-15-12.log`): **rosso**, timeout 30 s in attesa
  della pagina TV; causa reale asset mappa mancanti (vedi sopra). Non misurato
  con la mappa presente.
- Altre corse della tornata (`test-results/frame-15-12*.log`, `d3-15-12*.log`):
  D3 65–96 frame con 7–33 over, N-10 e N-10b alternati verdi/rossi secondo il
  carico; `frame-15-12.log` fallita per RAM libera 0,2 GB.

## Comandi E2E

```bash
export E2E_STATIC=1 E2E_SKIP_BUILD=1
export E2E_BACKEND_JAR=apps/backend/target/quizzone-be-4.0.2.jar
export E2E_FRONTEND_PORT=4595 E2E_BACKEND_PORT=8195
export E2E_MIN_FREE_RAM_GB=0.3
```

Se manca il jar: `npm run build:backend`. Build frontend development:
`npm run build --workspace quizzone-fe -- --configuration development`.

Test singolo (log **fuori** da `E2E_OUTPUT_DIR`, che Playwright svuota):

```bash
E2E_OUTPUT_DIR=test-results/d2-<tag> node node_modules/playwright/cli.js test e2e/caccia-frame.spec.ts --project=chromium --workers=1 > test-results/d2-<tag>.log 2>&1
E2E_OUTPUT_DIR=test-results/d3-<tag> node node_modules/playwright/cli.js test e2e/biglie-frame.spec.ts --project=chromium --workers=1 > test-results/d3-<tag>.log 2>&1
```

Fase frame intera (~3,4 min):
`E2E_OUTPUT_DIR=test-results/frame-<tag> node scripts/e2e/run.mjs frame`.
Esito atteso: tutte verdi, D2 e D3 con `oltre 50ms: 0`.

Test C-4 (demo Caccia):
`E2E_OUTPUT_DIR=test-results/c4-<tag> node node_modules/playwright/cli.js test e2e/caccia-c4.spec.ts --grep "avvio dalla regia" --project=chromium --workers=1`.
Porte alternative se occupate: 4596/8196 con `E2E_DB_NAME=quizzone-e2e-8196`.

## File rilevanti

- `apps/frontend/src/app/features/games/biglie/biglie.component.ts`: renderer
  della gara Biglie (modifiche D3 di questa tornata).
- `apps/frontend/src/app/features/caccia/admin/caccia-admin-panel.component.ts`:
  apertura finestra TV in `avvia()`.
- `apps/frontend/src/app/features/caccia/tv/caccia-tv.component.ts`: modifiche
  Caccia TV dei commit `9c5cece7` e `0fb8ed36` (fondo statico, X una per volta,
  mappa riscalata una volta).
- `e2e/caccia-frame.spec.ts` (D2), `e2e/biglie-frame.spec.ts` (D3),
  `e2e/autotest/lib/bench.ts` (porte e segreto da `E2E_*`), `e2e/caccia-c4.spec.ts`.
- `docs/fix/REGISTRO-FF.md`: registro dei fix e dei banchi E2E.
- `scripts/e2e/static-server.mjs`: serve `apps/frontend/dist/quizzone-fe/browser`
  (un file assente ricade su `index.html`).

## Note operative

- Non toccare soglie né asserzioni dei test; stile AGENTS.md; fine riga LF.
- Su macchine con poca RAM: `E2E_MIN_FREE_RAM_GB=0.3` e un test alla volta.
- I comandi SYNC lunghi vengono troncati (~120–140 s): usare processi in
  background e leggere il log.
- Screenshot demo: ripristinare con `git checkout -- docs/screens/demo` dopo le
  corse.
- Non pushare senza richiesta esplicita dell'utente.
