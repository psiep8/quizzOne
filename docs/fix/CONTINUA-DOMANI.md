# quizzOne — handoff per la prossima macchina

Data: 14 dicembre 2026. Stato: **push completato**, albero pulito, HEAD = `0fb8ed36`.

## Cosa è già fatto (commits su `main`, pushati)

1. `47dd133d` — Banco E2E: porte e segreto da `E2E_*`, C-4 attende il pad attivo (`await expect(pad).toHaveClass(/attivo/)` in `walkWithJoystick`).
2. `9c5cece7` — Caccia TV: X e tesori sul canvas statico `fondo` (sotto i puntini); `puntini`/`anelli` separati; `preparaBase` riscalata una volta per slug + `scaldaBase()` nel `load` dell'immagine; `disegnaPuntino`; `segnaPuntino`/`segnaAnello`/`rettangolo`; `soloImpulso` ridisegna solo l'anello e rimette il puntino coperto.
3. `0fb8ed36` — Caccia TV: le X si aggiungono una per volta sul fondo. A ogni tesoro non si ribatte più il quadro 1600×900: la X nuova si disegna sopra il fondo già composto, con la stessa regola di sovrapposizione delle etichette. Il fondo si ricompone solo quando cambiano mappa o tesori visibili. Soglie e asserzioni invariate.

## Esiti verdi già misurati (su build development, CPU 4×)

- D2 Caccia da solo: 596 frame / 0 oltre / max 50 ms (prima del commit `0fb8ed36`); dopo il commit `0fb8ed36`: 605 frame / 0 oltre / max 33 ms e 596 frame / 0 oltre / max 50 ms. Nessun long task.
- D3 Biglie da solo: 141 frame, 0 oltre, max 50 ms, nessun long task.
- C-4: 41,0 s; C-4b: 43,8 s; demo Caccia: 10,7 s.
- 28 test del grande shard (ingressi, liste-squadre, musica-11-temi, musica-storpiatura, sette-mezzo-refresh, telefono-avvio, timeline-b5-n23, senza `@frame`): 28/28 verdi, EXIT=0.
- Anello dell'impulso: verificato a 720p con la TV in primo piano. Si disegna (cerchi blu e verde attorno ai puntini). La mancata visione precedente era perché si accendeva solo la squadra rossa, il cui anello cadeva sopra la X rossa.

## Da fare domani

1. **Rilanciare la fase frame intera sul build attuale** (dopo il commit `0fb8ed36`). L'ultima corsa intera (`test-results/frame-final.log`) è **1 verde, 3 rossi**:
   - D3: 1 frame a 50 ms (153 frame totali).
   - D2: 7 frame lenti tra 3,0 e 5,8 s, max 167 ms, long task 86 ms.
   - N-10b: 4 frame (67–117 ms, solo style/render).
   - N-10 verde.
   
   Il commit `0fb8ed36` toglie il blit 1600×900 a ogni tesoro, che era il sospetto per D2 3,0–5,8 s. Va verificato che ora passi. Se passa, D2/D3 verdi e la suite Chromium è chiusa.
   
2. Se D2 o D3 restano rossi: profilare i blocchi (D2 3,0–5,8 s; D3 50 ms a ~3,9 s) e ridurre il lavoro per frame. Non toccare soglie né asserzioni.

3. Se tutto verde: nessun altro test da rilanciare (i 28 del grande shard sono già verdi).

## Comandi (WSL, da `/home/peppa/code/quizzOne`)

Variabili d'ambiente comuni:
```
export JAVA_HOME="$HOME/.sdkman/candidates/java/25.0.5.0+8-tem"
export PATH="$HOME/.nvm/versions/node/v26.15.0/bin:$JAVA_HOME/bin:$PATH"
export E2E_STATIC=1 E2E_SKIP_BUILD=1
export E2E_BACKEND_JAR=apps/backend/target/quizzone-be-4.0.2.jar
export E2E_FRONTEND_PORT=4595 E2E_BACKEND_PORT=8195
export E2E_MIN_FREE_RAM_GB=0.3
```

Build development (richiesto dopo ogni modifica al frontend):
```
npm run build --workspace quizzone-fe -- --configuration development
```
Verifica: exit 0 e `manifest.json` in `apps/frontend/dist/quizzone-fe`.

Fase frame intera (~3,4 min):
```
E2E_OUTPUT_DIR=test-results/frame-<tag> node scripts/e2e/run.mjs frame
```
Log fuori da `E2E_OUTPUT_DIR` (Playwright svuota la cartella). Risultato atteso: tutte le fasi verdi. D2 e D3 devono avere `oltre 50ms: 0`.

Test singolo (es. D2):
```
E2E_OUTPUT_DIR=test-results/d2-<tag> node node_modules/playwright/cli.js test e2e/caccia-frame.spec.ts --project=chromium --workers=1
```

Test C-4 (demo Caccia):
```
E2E_OUTPUT_DIR=test-results/c4-<tag> node node_modules/playwright/cli.js test e2e/caccia-c4.spec.ts --grep "avvio dalla regia" --project=chromium --workers=1
```
Porte alternative se 4595/8195 occupate: 4596/8196 con `E2E_DB_NAME=quizzone-e2e-8196`.

## File rilevanti

- `apps/frontend/src/app/features/caccia/tv/caccia-tv.component.ts`: tutte le modifiche Caccia TV (commit `9c5cece7` + `0fb8ed36`).
- `e2e/caccia-c4.spec.ts`: `await expect(pad).toHaveClass(/attivo/)` in `walkWithJoystick` (commit `47dd133d`).
- `e2e/autotest/lib/bench.ts`: porte e segreto da `E2E_*` (commit `47dd133d`).
- `docs/fix/REGISTRO-FF.md`: voci banco E2E e frame.
- `e2e/biglie-frame.spec.ts`: D3, misura 4 s a CPU 4×, `framesOver50 === 0`.
- `apps/frontend/src/app/features/games/biglie/biglie.component.ts`: renderer della gara (backdrop, niente `clearRect`), non toccato.

## Note operative

- Macchina: 9,1 GB RAM. Usare `E2E_MIN_FREE_RAM_GB=0.3` e non lanciare più di un test alla volta su questa macchina (il grande shard gira in sequenza).
- I comandi SYNC lunghi vengono cancellati a ~5 min e uccidono i processi in background: usare poll corti (2–4 min) e leggere il log.
- Playwright svuota `E2E_OUTPUT_DIR`: tenere i log fuori dalla cartella.
- Screenshot demo: ripristinare con `git checkout -- docs/screens/demo` dopo ogni corsa.
- Non pushare da parte dell'assistente senza richiesta esplicita (qui l'utente ha chiesto il push, fatto).
- Non toccare soglie né asserzioni; stile AGENTS.md; fine riga LF.

## Decisioni prese (per non rifarle)

- D2: dirty rect (opzione A scelta dall'utente), poi anello da solo durante l'impulso e mappa riscalata una volta per slug.
- X e tesori visibili sul canvas statico `fondo`, sotto i puntini.
- Commit in due parti (poi tre): banco E2E/C-4/REGISTRO e Caccia TV (due commit).
- Spec C-4 modificata solo in modo temporaneo per le foto dell'anello, poi ripristinata (non committare modifiche temporanee).