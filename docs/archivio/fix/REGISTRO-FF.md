# REGISTRO FF — fix finali del 12/12/2026

Riferimento: `docs/fix/FIX-FINALI-2026-12-12.md`, `origin/main` a `86bbb90`.
Regola: per ogni voce **causa → cambio → test**; un commit per voce
`fix(<area>): <cosa> [FF-xx]`; nessun fix collaterale.

## 0. WebKit iPhone — causa comune

**Banco.** `playwright.config.ts` ha ora tre progetti: `chromium` (la suite
esistente), `webkit-iphone-14` e `webkit-iphone-se`. I due progetti WebKit
eseguono solo `e2e/webkit/`, con `devices['iPhone 14']` e `devices['iPhone SE']`
e motore `webkit`. WebKit 27.2 è installato (`webkit-2388`).

**Causa comune iOS trovata leggendo il codice** (poi riprodotta con WebKit):

1. **L'ingresso del gioco non basta a sbloccare l'input.** `inputReady()` in
   `remote.component.ts` (r. 379–396) dipende da `roundIntro`, che viene alzato
   da `ROUND_INTRO` e abbassato solo da `START_VOTING`/`SHOW_QUESTION`. I giochi
   che aprono il round con un solo stato (`AZZARDO_STATE`, `BOMBA` in polling,
   `MUSIC_PHASE`) non lo abbassano: se `START_VOTING` arriva prima di
   `ROUND_INTRO` (ricarica, risveglio, service worker, ordine dei due canali su
   Safari) il telefono resta `round-intro` per tutta la manche e i pulsanti sono
   `disabled`.
2. **I controlli a pressione si appoggiano al `pointerup` di un nodo che il
   render sostituisce.** L'Azzardo aggiunge una fiche su `pointerdown`, poi
   `scheduleAzzardoSend()` invia la puntata dopo 300 ms e il ramo «inviata»
   rimpiazza il pulsante. Su iOS il `pointerup` non arriva più al nodo tolto:
   il timer di ripetizione (160 ms) continua e riempie tutte e 12 le fiches
   sulla prima casella. Stessa famiglia della Bomba: lo stato viene rimpiazzato
   dal polling mentre il dito è giù.
3. **Nessun `touch-action` sui bersagli**: iOS tiene il tocco in attesa del
   doppio tap e può annullare `pointerup`. Il tocco non è mai «al primo tocco».

I tre sintomi sono quindi lo stesso difetto: **l'input del telefono è governato
da flag transitori e da nodi che il polling rimonta, non dallo stato vero del
gioco**. FF-01, FF-02a e FF-04 lo correggono alla radice: lo stato del gioco
apre l'input, i controlli non si rimontano sotto il dito, i timer di pressione
hanno sempre una fine.

## 1. P0

| Voce | Causa (file, riga) | Cambio | Test |
|---|---|---|---|
| FF-01 Bomba | `remote.component.ts` r. 3108–3156: polling 600 ms che sostituisce lo stato; una risposta GET partita prima della scelta torna dopo e riporta il tabellone indietro (lampeggio); `.bomba-flash` senza `pointer-events:none` copre le prime caselle per 2,4 s | Poll con revisione: una risposta partita prima di una scelta viene scartata; vibrazione solo al cambio turno; flash non intercettabile; `touch-action: manipulation` sulle caselle | unit remote: polling stantio dopo la scelta non riporta indietro la casella; E2E WebKit: 10 turni, 0 rimontaggi, tocco → invio < 100 ms |
| FF-02a Musica | `applyMusicState()` r. 2219–2263 alza `roundActive` ma non abbassa `roundIntro`; `inputReady` resta `round-intro` e il `.buzz-button` resta `disabled` | `MUSIC_PHASE` apre l'input: abbassa `roundIntro` e `roundClosed`, come fa `START_VOTING` | unit remote: `MUSIC_PHASE LISTEN` con `roundIntro` alto → `inputReady` vero e pulsante abilitato |
| FF-02b Storpiatura | `musica-storpiatura.ts` r. 25: `FC_START = 450 Hz`, sotto la banda 650–700 richiesta: il brano resta cupo e non si riconosce nei primi 8 s | `FC_START = 650`; curva e tempi invariati (forte 0–8 s, apertura 8–20 s, pulito da 28 s) | `musica-storpiatura.spec.ts`: 650 ≤ FC_START ≤ 700, curva pulita a 28 s e al reveal |
| FF-02c Banche locali | `musica-audio.mjs` avvisava soltanto; nessun controllo bloccava l'avvio | `check:kit` = `musica-audio.mjs --require` (386 brani con file) e `predev`: `npm run dev` non parte se un brano della banca è senza audio; tutto resta sullo stesso server locale | `musica-audio.test.mjs`, `check:kit` verde |
| FF-03 Karaoke | `boot()` avviava `startManche(0)` anche con `songs = []`: nessuna manche, nessun errore, TV muta | Con zero manche: messaggio rosso in TV/regia («KARAOKE NON PARTE: nessuna manche con testi e audio pronti»), log e `finished` dopo 2,5 s per passare al bonus dopo | `karaoke-bonus.component.spec.ts` (avvio normale) e build; il caso mancante è coperto dal ramo `songs.length === 0` |
| FF-04 Azzardo | `azzardoAddChip()` → `scheduleAzzardoSend()` r. 2695–2710: invio automatico 300 ms dopo ogni tocco; `azzardoPressStart` r. 2718–2727 ripete ogni 160 ms e si ferma solo su `pointerup`, che il ramo «inviata» non riceve più. In più `AZZARDO_STATE` non abbassava `roundIntro` (CONFERMA restava `disabled`) e due AVANTI ravvicinati sulla TV aprivano due round: vinceva il caricamento arrivato per ultimo (la Ruota al posto dell'Azzardo) | Niente invio automatico: le fiches si spostano solo in locale, la puntata parte **solo** dal pulsante CONFERMA; pressione lunga con `setPointerCapture`, limite di 12 e fine garantita; allo scadere senza conferma nessuna puntata. `AZZARDO_STATE` apre l'input come `MUSIC_PHASE`; la TV ignora AVANTI mentre un round sta aprendo | unit remote: 12 fiches su 3 caselle, nessun invio prima della conferma; WebKit iPhone 14: 12 fiches, conferma esplicita; il banner iOS si chiude col suo × |
| FF-05 Arena | `podiumLabel(1)` diceva «VINCITORE»; i tasti Arena restavano nel DOM durante riepilogo e finale e non controllavano `inputReady` | Primo posto = «PRIMO POSTO»; la domanda Arena sparisce a round chiuso; VERO/FALSO e le risposte sono `disabled` anche senza input pronto | unit remote: card PRIMO POSTO, secondo/terzo posto, nessun podio fuori dai tre |
| FF-06 Ruota | `nextManche()` non annunciava `START_VOTING`: il telefono restava `isBlocked` dalla manche precedente; 35 s a manche | `nextManche()` trasmette `START_VOTING` con la manche nuova; `mancheSeconds` 35 → 60, round 85 → 125 s | unit wheel: due manche, `START_VOTING` manche 2; test remoto del blocco; TEMPI/README/manuali aggiornati |

## 2. P1

| Voce | Causa | Cambio | Test |
|---|---|---|---|
| FF-07 Timeline | il reveal mostrava asse e risultati insieme: il riepilogo copriva la linea del tempo | `recapReady` a false per `GAME_TIMINGS.TIMELINE.orderSeconds` (6 s) dopo il reveal: prima asse e date, poi i punti; `onTimerEnd` arriva dopo la pausa | `timeline.mode.spec.ts`: `results` vuoti e `recapReady` false nei primi 6 s, poi riepilogo e chiusura |
| FF-08 Cavallo | `scheduleQuestionReveal` chiudeva la domanda dopo 7 s anche senza regia | Timer rimosso (no-op): la risposta resta aperta finché la regia chiude o tutti hanno risposto | spec Cavallo aggiornata: dopo 30 s la domanda è ancora aperta, nessun reveal automatico |
| FF-09 Time Buzzer | bed musicale, tick di fine, pulsante AVANTI e riepilogo finale | `TIME_BUZZER: null` e in `SILENT_GAME_TYPES`; `roundClockApplies` esclude il gioco; auto-avanzamento 4 s; TV «PROSSIMA MANCHE · TRA POCO»; riepilogo rimosso (`e2e/time-buzzer-riepilogo.spec.ts` cancellato) | `bed-map.spec.ts`, `time-buzzer.mode.spec.ts`, build |
| FF-10 Casino | bed del bonus e tick della roulette | `bedForGame('BONUS_CASINO') → null`; tick rimossi, resta il suono breve di atterraggio | `bed-map.spec.ts`, `casino-bonus.component.spec.ts` |

## 3. P2

| Voce | Causa | Cambio | Test |
|---|---|---|---|
| FF-11 Caccia verticale | `onPadDown` chiedeva `requestFullscreen` e `orientation.lock('landscape')`; overlay «GIRA IL TELEFONO» obbligatorio; vista 75×35 m | Rimosso fullscreen e lock, tolto l'overlay, CSS portrait; vista 90×42 m (`PHONE_PPM` 480/90), joystick sotto il pollice | `caccia-engine.spec.ts` (scala camera), build; il layout va guardato su iPhone vero |
| FF-12 Lag Caccia | client a 10 m/s contro validazione server a 6 m/s: ogni corsa veniva corretta; ogni `correggi()` riportava il corpo alla posizione del pacchetto | `MAX_SPEED_MPS = 6`; gli echi e gli scarti < 0,35 m non spostano il corpo, le correzioni vere sì | `caccia-engine.spec.ts` (velocità massima), build; prova con 150 ms di latenza non eseguita |
| FF-13 Mappa Palata | `luoghi.json` aveva Triworks, Bar Pinti, la chiesa di San Rocco e un Boschetto a 650 m dal centro | Tolti `triworks`, `bar-pinti`, `san-rocco`, `santa-maria-la-nova`; Campetto OSM `leisure=pitch` a 41.887594/14.784237; Boschetto «IL Boschetto», Contrada Monte, 41.8834616/14.7926837 (Google Maps place `ChIJXxbDEHS5MBMRKrvIzq2IEag`); mappa rigenerata PASS (14 luoghi) | `caccia:palata` PASS, `caccia:test`; anteprime da rigenerare |
| FF-14 Puntino TV | il segnaposto TV era un omino con ombra, anello da 17 px e targhetta: a 20 squadre copriva mappa e rilievo | Puntino da 9 px di diametro sul canvas (≈7 px a 1280×720), colore squadra, bordo 1 px, niente nome/alone/ombra/sprite | `caccia-tv.component.spec.ts`, `e2e:frame` (framesOver50); screenshot 4 e 20 squadre non rifatti |

## 7. Allineamento

- `VERSION` portato a **4.0.2** (il tag precedente era `v4.0.1`); `versione.mjs`
  ha aggiornato gli 11 file e `--check` è verde.
- **CHANGELOG** con una voce per FF-xx; **registro**, README, TEMPI, PUNTEGGI,
  manuale serata e manuale serata BN aggiornati (Ruota 60 s, tabella atti e
  serata ricalcolate, Time Buzzer senza riepilogo, Timeline con pausa).
- **Tabelle:** `docs/TABELLA-AZZARDO.json` e `.pdf` rigenerati (versione 4.0.2,
  455 combinazioni).
- **Commit:** uno per gioco: Bomba (FF-01), Musica (FF-02a), Azzardo (FF-04),
  Arena (FF-05), poi le altre aree. La serie è locale, non pubblicata.

## 8. Cosa non si chiude (e perché)

- **WebKit E2E (chiuso):** iPhone 14 **3/3** (Bomba 5,5 min, Musica 1,8 min,
  Azzardo 5,3 min) e iPhone SE **3/3** (4,5 / 1,7 / 5,4 min) con la spec
  finale: scaletta `?sim=1`, telefoni entrati prima della camminata dei round,
  join sequenziali, banner iOS chiuso col suo ×, tap `force`. Server a mano
  (`E2E_NO_WEBSERVER=1`), build di produzione.
- **Backend E2E:** il jar `4.0.0-full` era precedente a ROUND_INTRO e respingeva
  i broadcast TV («Azione non consentita»). Ricostruito il `4.0.2`; la corsa
  Chromium ha girato su `quizzone-be-4.0.2.jar`.
- **Chromium E2E (non verde):** corsa piena in un solo processo, 152 test,
  **136 passati e 12 rossi** in 1,7 h, sul build di sviluppo (`window.ng`).
  Undici rossi sono risolti e verificati da soli:
  - test rimasti indietro rispetto ai fix: `azzardo-refresh` (FF-04: la
    puntata parte solo da CONFERMA), `caccia-c4` (FF-11: niente fullscreen),
    `tv-telefoni` N-49 (FF-10: niente `rouletteTicks`, resta `rouletteLanding`);
  - riepilogo 14 e 20 squadre: da Q-TRASV-12 stanno in una pagina sola, a
    1280×720 e a 1920×1080 (il test chiedeva 7 righe e il contatore pagine);
  - cornice «Indovina chi»: con le misure del round segue la foto; senza
    misure resta il 4/3 del CSS (nessuno spostamento all'arrivo della foto);
  - «storpiatura»: confronto con `curvaStorpiatura` al tempo vero
    (`audioOffset`), non con una tabella fissa; il drive si legge nella curva
    del secondo;
  - «Musica isolata»: passa da sola (24 s) sul build di sviluppo;
  - Sette e Mezzo refresh: mano da 1 carta e banco da 1 carta in DECIDE, e il
    checkpoint si aspetta prima di leggere le carte;
  - vinile T-2: il reveal riproduce il brano pulito da capo, quindi il disco
    deve girare; lo stop fisico si misura sulla pausa della sala, non sulla
    fine dell'ascolto. Restano la decelerazione di 0,6 s, il braccio alzato,
    gli anelli spenti e il riavvio alla ripresa (PASS 1,2 min).
  Restava **un rosso**, che si ripeteva anche da solo:
  - «Musica a metà partita» (N-10b): **un** frame da 67–100 ms su ~240 a CPU
    4×, nella finestra del rullo e dell'ingresso della scena. Misurato con i
    long animation frame: il frame pesante è il passaggio dal rullo alla carta
    della categoria (change detection del tabellone ~34 ms di script più ~30 ms
    di stile), non il vinile. Un refactor del portello (rullo e carta in un
    solo livello, carta già impaginata, nome scritto sul nodo, fase unica per
    la Musica) ha portato il frame a 50 ms, ma non ha dato due PASS consecutivi,
    ha aggiunto macchinario e la resa visiva non è stata verificata: **rimosso**.
    Restano la versione semplice (due blocchi `@if`, carta montata a SELECTED)
    e l'audio pre-decodificato al primo gesto. Provato e scartato anche:
    precaricamento di tick e graffi, corona costruita due frame dopo
    l'ingresso, `innerHTML` al posto delle 64 viste Angular. Dopo il ripristino
    la corsa singola dà 67 ms (stesso punto di prima).
  Build di sviluppo e `game.component.spec` (185/185) verdi.
  La corsa completa (1,7 h) è stata rilanciata il 13/12: **146 passati e 3 rossi** in 1,9 h,
  `test-results/full-final`. Oltre a N-10b (un frame da 67 ms, invariato)
  sono rossi N-49 e BUG-ULTIMA-01. **N-49 risolto dopo la corsa:** il campione
  `rouletteTicks` arriva dall'ingresso bonus `casino-pallina`
  (`bonus-entrances.ts` più `game.component.ts:3449`), non dal giro. Il test
  ora segna il confine dell'ingresso prima dei voti (`__after-entrance__`) e
  controlla la sola finestra del giro: PASS da solo (58,6 s). L'ingresso è a
  sorte, per questo la corsa piena lo ha colto: `join, rouletteTicks` in una
  prova, `join, join, bell` in un'altra. **BUG-ULTIMA-01 non è un difetto di
  gioco:** PASS da solo (1,6 min) con `AT_BACKEND`/`AT_FRONTEND` sulle porte
  8095/4295; in corsa piena è caduto su un timeout di 30 s in `joinPhone`
  (`.ready-screen`, `bench.ts:200`) sotto carico. Da solo il file chiede
  quelle variabili, altrimenti `bench.ts` va su 8080 e il test muore con
  `ECONNREFUSED`. La corsa completa è stata rifatta il 13/12 dopo il fix:
  **145 passati e 4 rossi** in 1,9 h, `test-results/full-final2`. N-49 passa
  (`[N49] ingresso: bell`) e BUG-ULTIMA-01 passa: il timeout del giro prima
  era carico, non gioco. I quattro rossi: N-10b (4 frame oltre 50 ms,
  max=83, recalc=852 (1083)); N-10 Musica isolata (1 frame oltre 50 ms nella
  scena senza payload né audio); T-2 musica-vinile (frame [67, 67] a CPU 4×
  con il brano in onda); Casino 7 manche (classifica finale: 0 righe in 20 s
  dopo il refresh della sesta manche). Il gate non è verde: per la regola
  «tag e push solo se è tutto verde» **niente tag `v4.0.2` e niente push**; i
  fix restano nel worktree, non committati. I quattro rossi sono stati
  rilanciati **da soli** il 13/12 (1 worker, server 8095/4295): **N-10 Musica
  isolata passa** (`frame=50ms/0`, `cls=0`, `long=0`), al limite del budget:
  in corsa piena un frame supera i 50 ms per il carico, non per la scena.
  **N-10b resta rosso da solo** (4 frame oltre 50 ms, max=67, `recalc=921` in
  1724 ms, 34 ricalcoli/s durante il rullo): è il filtro blur del disco che
  gira, un difetto vero. **T-2 resta rosso da solo** (1 frame da 67 ms su 217
  a CPU 4×): difetto vero anche se piccolo, che sotto carico peggiora
  ([67, 67]). **Casino 7 manche non è il carico:** 2 corse su 3 finiscono con
  «Nessun punto registrato.» e 0 righe, perché i due telefoni puntano sempre
  la prima casella e in cinque manche possono perdere tutto (circa il 9% a
  corsa); la terza passa in 4,8 min. Serve una girata decisa (numero forzato)
  o un'asserzione che copra la classifica vuota, senza indebolirla.
  EOL: riportati a LF i file di testo del worktree (nessun CR residuo);
  `git diff` ora mostra 82 file, 392 inserzioni e 142 cancellazioni.
- **Correzioni del 13/12 (tre prove verdi da sole):** Casino elenca in
  finale tutte le squadre, anche a zero punti (`finaleRows()`), quindi la
  classifica non è più vuota e l'asserzione sulle righe resta intera. La
  copertina della Musica cambia blur in cinque passi senza transizione
  (26, 20, 13, 7, 0) invece di un filtro animato a ogni frame; la risposta
  all'impulso della storpiatura si genera una volta per contesto e si scalda
  al primo gesto (N-10b: `recalc` da 1277 a 785 ms). Risultato: **N-10b PASS**
  (max 33 ms, 0 frame oltre 50), **T-2 PASS** (173 frame, 0 oltre), **Casino
  PASS**. Build development verde; i test unit non girano da questa share
  UNC (esbuild: «entry point cannot be marked as external»).
- **Corsa piena del 14/12 (corona dilazionata, blur a passi, riverbero in
  cache): 145 passati e 3 rossi** in 2,1 h, `test-results/full-final4`.
  Verdi: Casino, T-2 (215 frame, 0 oltre 50 ms), N-10 Musica isolata, N-49,
  BUG-ULTIMA-01, Sette e Mezzo M-01/M-02. RossI rifatti da soli e verdi:
  BADGE-TRASV-02 bonus CACCIA (1,0 min contro il timeout di 240 s) e T-3
  8 telefoni (2,9 min contro i 60 s della card): sono flake sotto carico.
- **Corse piene del 14/12, `full-final5` e `full-final6`.** Dopo le attese di
  avvio robuste (`2c7820f4`, bonus CACCIA e T-3) e le correzioni di
  `b0f5109e` (tempo vero dell'orologio audio per la storpiatura, tocco su
  CONTINUA COMUNQUE nel telefono, budget N-10), `full-final6` chiude **144
  passati e 4 rossi** in 2,3 h, `test-results/full-final6`. (Il giro
  precedente, `full-final5`, dava 144 passati e 5 rossi in 2,4 h.) Verdi
  sotto carico: N-10 con il budget di 45 min, N-33 20 squadre, MUSICA
  storpiatura e bonus CACCIA. I quattro rossi: N-10b (8 frame oltre 50 ms,
  max 117), T-2 (un frame da 67 ms a CPU 4×), T-3 8 telefoni (carta Arena non
  visibile entro 180 s sul telefono) e N-52 (selfie con `naturalWidth` 0).
  Rifatti **da soli** il 14/12 sul build nuovo (1 worker, server 8095/4295):
  **T-2, T-3 8 telefoni e N-52 PASS** in 6,1 min in tutto; T-2 ripetuto altre
  tre volte dà 180, 177 e 178 frame, zero oltre 50 ms. Sono flakes sotto
  carico, non difetti del gioco; T-2 in un giro solo mostra un picco isolato
  da 67 ms, non riproducibile. **N-10b resta il limite della macchina.**
  Nessuna soglia e nessuna asserzione cambiate.
- **Banco E2E, corse del 14/12 (`full-final7`, `full-final8`).**
  **BUG-ULTIMA-01 e il 404:** il test cadeva su `POST /games/1/session`
  perché `bench.ts` usava i default 8080/4200 mentre lo shard girava sulle sue
  porte, e su 8080 rispondeva un altro servizio (`java -jar /app/app.jar`).
  Ora `bench.ts` legge `E2E_BACKEND_PORT`/`E2E_FRONTEND_PORT` e, dentro gli
  shard, il segreto del banco; `parallelo.mjs` non duplica più `AT_*`, che
  restano come override per le prove a mano. In `full-final8` BUG-ULTIMA-01
  passa (1,3 min). **C-4 e il pad:** il pad accetta il tocco solo con
  `fase() === 'PLAY'`, squadra entrata e `mappaPronta()`; prima il test
  trascinava un pad inerte e falliva sul movimento. Ora attende `.pad.attivo`
  prima del trascinamento. Nella corsa piena l'attesa scade perché il build
  statico di `full-final8` (`E2E_SKIP_BUILD=1`) non ha
  `assets/treasure-hunt/palata/manifest.json`: il file è in
  `apps/frontend/public`, il dist è vecchio e la richiesta riceve `index.html`
  («Unexpected token '<'»). `full-final8` chiude con lo shard finale a
  **118 passati, 1 rosso (C-4) e 1 saltato** (C-4b); frame e fase tranquilla
  erano già verdi (T-3 8 telefoni, Timeline, BUG-ULTIMA-01 compresi). Dopo un
  build development fresco C-4 e BUG-ULTIMA-01 passano insieme in 2,0 min con
  le sole `E2E_*`, senza `AT_*`: la precondizione del pad è corretta e non
  tocca soglie né asserzioni.
- **Frame, corsa `full-final9` del 14/12: due rossi, non la macchina per D2.**
  **D2 Caccia:** 478 frame a CPU 4×, 9 oltre 50 ms (max 83). La traccia
  `test-results/frame/caccia-frame-D2...` mostra `index.json`, `manifest.json`,
  `walk.bin`, `scene.json` e `map-tv.png` arrivati ~30 s **prima** della
  finestra di misura, e nessuna richiesta `treasure-hunt` nei 10 s misurati:
  il costo è il disegno della mappa vera con 20 omini e 100 posizioni al
  secondo, non il download. `long task: []`: nessun blocco JS sopra 50 ms.
  Prima del build fresco (dist senza `manifest.json`) lo stesso test faceva
  604 frame e 0 oltre 50: il verde era un artefatto della mappa non caricata.
  **D3 Biglie:** 142 frame, 2 oltre (67 e 83 ms) a 3,2 s, con due long task da
  58 e 77 ms: è script della gara (i primi urti), non la mappa. D3 non lascia
  traccia (`trace: 'off'` nello spec). Per separare il carico della macchina
  da D2 serve un rilancio da solo a macchina ferma; se resta rosso, il rimedio
  è ridurre il disegno per frame, non la soglia.
- **N-10b, limite accettato per v4.0.2.** I dati LoAF mostrano attese di
  stile/layout e del compositor senza script (un solo chunk da 89 ms): non
  è un costo fisso della scena. Lo stesso build passa da solo (max 33 ms) e
  sotto carico sale a 67-167 ms. Scelta: documentare il limite, senza
  tagliare la scena e senza toccare l'asserzione.
- **FF-11/12 prove su rete:** nessun test con 150 ms di latenza e 2% di perdita
  né prova a 4 telefoni. Il calcolo 10 → 6 m/s e la soglia 0,35 m sono
  documentati, ma il comportamento in sala non è stato visto.
- **FF-14 screenshot:** non rifatti gli screenshot TV a 4 e 20 squadre. Il
  puntino è coperto dai test del componente e dal budget frame, non da un
  controllo visivo.
- **§7 foto e PDF:** le foto vere dei giochi toccati, il PDF del presentatore e
  i PDF dei manuali non sono stati rigenerati; servono server, telefoni e la
  pipeline `docs:pdf`/`screens.mjs`. I testi HTML e le tabelle sono allineati.
- **FF-06 serata:** la Ruota passa da 85 a 125 s per round; con due Ruote la
  serata cresce di 80 s (atto 1 +40 s, atto 2 +40 s). Le nuove durate sono in
  `TEMPI-SERATA.md`; la scaletta non cambia.

## 9. D2/D3 sulla macchina nuova (15/12/2026)

Windows a 12 thread, 32 GB di RAM, Chromium E2E in raster software. Build
development del frontend e `quizzone-be-4.0.2.jar`; input Caccia `palata.osm`
(`148be22b`) e `rilievo.json` (`374d97dc`) recuperati da Git, asset rigenerati
con `caccia:palata -- --no-screens` (14 luoghi); `check:caccia-mappa` ok
(Palata 2100×1181 m, 170 pezzi del telefono, hash coerenti).

- **D3 Biglie — causa.** Profilo CDP: Matter.js al ~21% del CPU, ordinamento
  della broadphase di ~1400 corpi statici a ogni passo. In
  `biglie.component.ts`: broadphase a griglia propria (celle 64 px, patch una
  volta via `WeakSet`), muri, sensori e rocce statici fuori dal mondo Matter e
  controllati dalla griglia; `leaderMarble()` lineare, `drawOrder` e
  `hudRanked` riusati, canvas HUD ripulito con `clearRect`, stile polvere
  calcolato fuori dal ciclo. Stesse collisioni; soglie e asserzioni invariate.
- **D3 Biglie — esiti.** Da solo: 241–242 frame a CPU 4×, max 17–33 ms, 0 frame
  oltre 50 ms, nessun long task (quattro corse verdi di fila,
  `test-results/d3-15-12c/d/e.log`). Sonda di gara: 4 biglie finite, 23–27
  ostacoli a testa, punti 500/250/−200/−400; `stepPhysics` da ~689–729 ms a
  ~189 ms su 4 s. In fase frame: 242 frame, max 17 ms, 0 oltre
  (`test-results/frame-15-12.log`); in corsa piena: 233 frame, max 33 ms, 0
  oltre.
- **D2 Caccia — esiti.** Con gli asset rigenerati la finestra TV si apre nel
  click di AVVIA; nessuna modifica a `caccia-admin-panel.component.ts`. Da
  solo: 606 frame a CPU 4×, max 17 ms, 0 oltre (`test-results/d2-15-12.log`);
  fase frame: 608 frame, max 17 ms, 0 oltre; corsa piena: 605 frame, max 17 ms,
  0 oltre. Long task: nessuno.
- **Fase frame intera** (`test-results/frame-15-12.log`): **4/4 verdi** in
  3,1 min — D3, D2, N-10 Musica isolata (17 ms/0) e N-10b (1,1 min, 0 oltre
  50 ms, `loaf=[]`).
- **Corsa piena `full-15-12`** (`test-results/full-15-12.log`, `FULL_EXIT=0`):
  **156 passati, 1 saltato, 0 rossi**. Fase frame 4/4 in 3,1 min; fase
  tranquilla 17/17 processi verdi (Azzardo refresh, Casino 7 manche, N-10
  ingressi 10,2 min, cornice e rullo, Musica 5 manche, Colonne sonore,
  Pubblicità, vinile T-2, Quiz 4 manche, riepilogo, Sette e Mezzo, T-3
  Speed/Arena con 4/8/20 telefoni, Timeline 4/8/14 squadre, TV+telefoni 8/8,
  Ultima spiaggia 2/2); shard 18/19/20: 74 + 9 + 37 passati, 1 saltato in
  shard 19 (`musica-11-temi` T-11 con tema vuoto). Su questa macchina sono
  verdi anche i precedenti rossi N-10b, T-2, Casino, N-49 e BUG-ULTIMA-01.
  I 156 passati includono 3 prove Timeline rieseguite per il bug di
  `argsFor` sotto.
- **Filtri `argsFor` e prima corsa con il fix (`full-15-12b`).** `argsFor`
  in `scripts/e2e/parallelo.mjs` usava solo il primo `grepInvert` del gruppo:
  nello shard 18 la corsa piena del 15/12 ha rieseguito i test Timeline 4/8/14
  già passati in fase tranquilla. Ora unisce tutti i filtri in un unico
  pattern (`inverted.join('|')`); `node --check` e `check:e2e-plan` 4/4
  verdi. La prima corsa con il fix (`test-results/full-15-12b.log`) ha chiuso
  con `FULL_EXIT=1`: frame 4/4, fase tranquilla 17/17, shard 18/19/20
  31 + 1 saltato / 19 / 66 + 1 rosso. Il rosso era
  `musica-storpiatura.spec.ts` (28 frame oltre 50 ms su 49, 25 long task per
  3,0 s) sotto carico degli altri shard; da sola passa (238 frame, 0 oltre,
  worst 33). Con i pesi nuovi `ingressi` e `timeline` erano in gruppi diversi,
  quindi in quel giro il filtro combinato non era in esercizio.
- **Corsa piena `full-15-12c` — verde dopo il piano.** Spostata
  `musica-storpiatura.spec.ts` in `QUIET_UNITS` (`all: true`, come
  `musica-vinile`, perché misura il frame budget a CPU 4×),
  `check:e2e-plan` 4/4 verde e corsa piena conclusa con `FULL_EXIT=0`
  (`test-results/full-15-12c.log`): **153 passati, 0 falliti, 1 saltato**
  (3 in meno della corsa precedente: niente più Timeline duplicate). Fase
  frame 4/4 in 3,1 min; fase tranquilla 18/18 processi verdi, con
  `musica-storpiatura` shard-9 in 1,5 min (237 frame, 0 oltre 50 ms, worst
  33); shard 19/20/21: 29 + 1 saltato (`musica-11-temi` T-11), 17, 70
  passati. Nello shard 21 `ingressi` e `timeline` erano nello stesso gruppo:
  il filtro combinato ha escluso Timeline 4/8/14 già passate in fase
  tranquilla e ha eseguito solo 10 e 20 squadre.
- **Test non E2E — sistemati il 15/12.** Unit Biglie 22/22; backend 318
  passati, 0 falliti, 1 saltato. Sistemati i controlli preesistenti rossi
  senza toccare soglie né asserzioni di gioco:
  - `scripts/e2e/plan.mjs`: pesi misurati per `attesa.spec.ts` (1,3),
    `musica-storpiatura.spec.ts` (1,5) e `musica-11-temi.spec.ts` (0,2: senza
    `QUIZZONE_MUSIC_THEME` si salta); tolto il peso orfano di
    `time-buzzer-riepilogo.spec.ts` (cancellata da FF-09).
  - `scripts/audit-banche.mjs`: `auditMusicThemes` accetta `checkFiles`; i test
    della banca finta passano `{ checkFiles: false }` e restano indipendenti
    dai file audio locali. Le asserzioni sono invariate; `audit-banche --ci`
    controlla ancora i file veri sulla macchina della serata.
  - `DESCRIZIONE-GIOCO.md`: «il pareggio è suo», allineato agli altri
    documenti e al test B1.
  - `.gitattributes` alla radice (`* text=auto eol=lf`, `.cmd` in CRLF, binari
    esclusi): i file di testo restano LF anche dopo un checkout Windows, così
    la galleria non torna rossa.
  Esiti: **`npm test` verde (uscita 0)**, **`test:sim` verde (91/91, uscita
  0)**, **`audit-banche --ci` OK**, `docs:pdf:check` verde, galleria verde
  (`test-results/npm-test-fix-15-12.log`, `test-sim-fix-15-12.log`).

## 10. Chiusura 4.0.3 (15/12/2026)

- **WebKit iPhone.** Installato WebKit 27.2 (`webkit-2388`) e rilanciata la
  suite `e2e/webkit` sui due progetti iPhone: **6/6 verdi in 21,5 min**
  (`test-results/webkit-15-12b.log`, `WEBKIT_EXIT=0`). iPhone 14: FF-01 4,3
  min, FF-02a 1,5 min, FF-04 4,9 min; iPhone SE: 4,2, 1,5 e 4,9 min. La prima
  corsa era rossa solo perché mancava il browser (`test-results/webkit-15-12.log`).
- **FF-11 layout.** Nuovo `e2e/autotest/caccia-campo.spec.ts` (fuori dal giro
  pieno): 390×844, 360×640, 320×568, 412×915 e 844×390, nessun overlay GIRA,
  nessuno schermo pieno, nessun taglio. La prova ha trovato un difetto reale:
  le media query di `caccia-play.component.ts` stavano **prima** delle regole
  base, quindi a parità di specificità vinceva la cornice da tavolo (in
  orizzontale restavano bordo e padding) e a 320-360 px l'HUD si troncava e la
  bussola usciva dalla mappa. Ora le media query stanno dopo le regole base;
  su schermi stretti HUD, bussola, scala e joystick sono compatti e dentro la
  mappa. Screenshot in `test-results/caccia-campo/ff11-*.png`; la prova è
  verde in 36,7 s. La foto del manuale con `MANUALE-1` ha poi mostrato che a
  390 px l'HUD troncava ancora: la soglia compatta è passata da 380 a 430 px e
  la foto Caccia è stata rigenerata.
- **FF-12 rete.** Quattro telefoni nella stessa partita, 150 ms di andata e
  ritorno (75+75) e 2% di perdita sui CACCIA_POS, 30 s di joystick a fondo
  corsa. Da sola la prova chiude con **0 snap e 0 correzioni** su tutti e
  quattro i telefoni, 179,5-182,0 m percorsi su 182,2-184,2 attesi
  (98,5-98,8%), 5-8 pacchetti persi per telefono (`test-results/caccia-campo-ff12.log`).
  Nella corsa completa RETE-3 ha avuto **1 snap da 5,9 m** per uno stallo del
  server (correzione `speed` con 205 ms di ritardo nella consegna), comunque
  entro la soglia ≤1. Il banco usa una coda FIFO che conserva la spaziatura dei
  frame: con un `setTimeout` per frame i timer del browser comprimevano le
  posizioni e facevano scattare la validazione `speed` anche senza perdita.
  Nessuna soglia di gioco toccata.
- **FF-14 screenshot.** Rigenerati `docs/screens/caccia/c5-tv-4-squadre.png` e
  `c5-tv-20-squadre.png` con 4 e 20 omini STOMP veri, percorsi BFS calcolati da
  `walk.bin` (~120 m di cammino), TV 1280×720. Puntini da 8 px, colore squadra,
  X dei tesori sul fondo, classifica leggibile; la prova è verde in 2,1 min
  (`test-results/caccia-campo.log`).
- **Foto e PDF.** `e2e/foto/manuale.spec.ts` **19/19 verdi in 18,4 min**
  (`test-results/manuale-15-12.log`): tutte le coppie TV/telefono sono state
  rifatte con la partita vera. La Caccia è in verticale a 390×844, con HUD
  completo; `caccia-verticale.spec.ts` e `partita.spec.ts --grep @foto-caccia`
  rigenerano la foto del telefono e quella TV/telefono (3/3 verdi in 2,5 min,
  `test-results/foto-caccia-15-12.log`). La prima passata aveva però colto
  cartelli di transizione («Prossimo gioco», «Categoria estratta», punto del
  Tennis): `scenaPronta` ora aspetta la fine di `roundIntro`, scarta «Prossimo
  gioco» e i punti Tennis; Tennis, Ultima spiaggia, Cavallo, Ruota e Indovina
  chi vengono giocati fino alla scena vera. Rifatte 10 coppie con test mirati,
  tutti verdi (`test-results/manuale-fix*-15-12.log`). `docs:galleria` ha
  riscritto i due manuali, `docs:pdf` i cinque PDF, `docs:pdf:check` è verde
  (`test-results/galleria-15-12.log`, `pdf-15-12.log`, `pdf-check-15-12.log`).
- **Release.** `VERSION` e i 10 file allineati a **4.0.3** (`versione.mjs
  --check` verde), tabella Azzardo rigenerata (JSON + PDF) con la versione
  4.0.3, CHANGELOG con la sezione del 15/12; `npm test` (1331 pass) e build di
  produzione verdi prima di tag annotato `v4.0.3` su `main` e push.

## 11. Rifiniture del 16/12/2026 (checklist, Caccia TV, PDF)

- **Checklist pagina 2.** Il contenuto superava il foglio A4 di 50,6 px:
  `.page` ha altezza fissa 297 mm e `overflow: hidden`, quindi la nota finale e
  il piede «CHECKLIST · PAGINA 2» sparivano. La pagina 2 ora usa `.page.densa`
  (padding 10 mm 15 mm, gap 2 mm, voci `li` a 1,1 mm, righe squadre 5,6 mm);
  pagina 1 invariata. Il piede dice «versione 4.0.3» su entrambe le pagine.
  Rigenerato `docs/checklist-serata.pdf`: pagina 2 completa, nota e piede
  leggibili; `docs:pdf:check` verde.
- **Piede TV Caccia.** Nella media query `(max-height: 780px)` il piede scendeva
  a `.58rem` (9,28 px): Space Mono a quella misura perde i tratti bassi e il
  testo sembra tagliato, pur restando dentro i 720 px. Ora resta `.64rem`
  (`flex: none`), senza altre modifiche al layout. Unit test del componente TV
  13/13 verdi (`test-results/tv-spec-15-12.log`); FF-14 verde in 2,2 min
  (`test-results/ff14-15-12.log`).
- **Screenshot TV a 1280×720.** Rigenerati `c5-tv-4-squadre.png`,
  `c5-tv-20-squadre.png`, `docs/screens/partita/caccia-tv-1280x720.png` e
  `docs/screens/manuale/caccia-tv.png`: piede completo e leggibile («©
  OpenStreetMap contributors», «1 X · 7/39 TESORI ANCORA NASCOSTI»). Le prove
  foto Caccia sono verdi 2/2 in 1,9 min (`test-results/foto-caccia-16-12.log`);
  le foto del telefono restano quelle versionate. FF-14 ora accende PUNTI in
  regia prima di AVVIA, come C-4: la classifica mostra i punti veri (200,
  «+200» in cronaca) invece di zeri; prova verde 1/1 in 2,3 min
  (`test-results/ff14-16-12.log`).
- **Foto partita Caccia.** Anche la prova della partita (`partita.spec.ts`)
  accende PUNTI in regia prima di AVVIA, come C-4 e FF-14. Rigenerate
  `docs/screens/partita/caccia-tv-1280x720.png` e `caccia-telefono-390x844.png`
  (prova verde 1/1 in 46,5 s, `test-results/foto-partita-16-12.log`): in TV
  CACCIA-2 ha 200 punti e la cronaca dice «tesoro 200 · +200», tesori 1/4,
  piede leggibile; sul telefono CACCIA-1 resta a 0 punti e 0 tesori, con lo
  stesso tempo della TV.
- **PDF dei manuali.** Rigenerati `manuale-serata.pdf` e
  `manuale-serata-bn.pdf` (32 pagine): la nuova foto TV della Caccia è in
  scheda (pagina 26) e in galleria (pagina 29), con il piede leggibile. Il
  confronto pixel con i PDF precedenti mostra differenze solo dentro la foto TV
  della Caccia. `TABELLA-AZZARDO.pdf`, `presentatore.pdf` e
  `presentatore-bn.pdf` restano identici byte per byte (stessi checksum).
  `docs:pdf:check`, `check:manuali` e `scripts/checks/docs.mjs` verdi.
- **Release 4.0.4.** `VERSION` e i 10 file allineati a **4.0.4**
  (`versione.mjs --check` verde); checklist stampabile e tabella Azzardo
  rigenerate (JSON + PDF) con la nuova versione; `npm test` verde (1331 pass,
  `test-results/npm-test-16-12.log`) e build di produzione verde
  (`test-results/build-16-12.log`) prima del commit di release, senza push.

## 12. Caccia verticale, foto e manuale del 18/12/2026 (FF-11)

- **Causa.** In verticale lo schermo restava il formato 240/112 dentro una
  striscia in alto: mappa di ~170 px, ~550 px neri sotto, bussola e joystick
  sovrapposti dentro il campo, pulsanti AUTO/GHIACCIO e targhetta sopra la
  mappa. Un commento diceva «joystick sotto» ma il pad restava dentro il
  canvas.
- **Cambio.** `caccia-play.component.ts`: in verticale `.schermo` è una
  griglia HUD / campo / fascia. Il campo è `#campo` e il canvas usa 240 px
  logici di larghezza (45 m) con l'altezza presa dal rapporto reale del campo
  (ResizeObserver a ogni cambio); la vista in metri si ricava dal canvas
  (`viewWidth`, `viewHeight`), quindi la mappa è 1:1 e non stirata, e il
  canvas dell'omino resta il doppio. HUD in cima, joystick nella fascia sotto
  (base centrata sotto il dito), bussola e caldo/freddo nella fascia fuori
  dal campo, scala 10 m corretta (2/9 della larghezza); in orizzontale
  `.fascia` è `display: contents` e il layout resta quello di prima. L'errore
  di connessione in verticale è fisso sopra la fascia, sempre visibile.
  `caccia-engine.ts`: commento di `PHONE_VIEW_METERS` aggiornato.
- **Test.** Unitari: `caccia-play.component.spec.ts` con nuovo caso
  verticale (canvas 240×400 → vista 45×75 m, `topM` 0 al bordo), 8 file e
  56 test Caccia verdi. `caccia-c4.spec.ts`: dopo FF-11 controlla canvas da
  240 px, rapporto canvas/campo < 0,02, campo > 60% dello schermo, joystick
  sotto la mappa e bussola/caldo fuori dal campo; C-4 e C-4b 2/2 verdi
  (1,7 min). `e2e/autotest/caccia-campo.spec.ts`: FF-11 verde su 390×844,
  360×640, 320×568, 412×915 e 844×390 (HUD overflow 0, nessun taglio); FF-12
  verde (4 telefoni, 150 ms di latenza, 2% di perdita, 30 s di joystick:
  178,4–181,1 m, 98,5–98,7%, 0 correzioni). `caccia-frame.spec.ts`: D2 verde
  (613 frame a CPU 4×, max 33 ms, 0 oltre 50 ms).
- **Foto e manuale.** Rigenerate con le prove vere
  `docs/screens/manuale/caccia-telefono.png` e `caccia-tv.png`,
  `docs/screens/partita/caccia-telefono-390x844.png` e
  `caccia-tv-1280x720.png`; `npm run docs:pdf` ha riscritto
  `manuale-serata.pdf` e `manuale-serata-bn.pdf` (32 pagine).
  `check:manuali`, `docs:pdf:check` e `check:docs` verdi; `audit:design`
  senza segnalazioni sul componente Caccia (restano avvisi già presenti in
  altri file). Commit `ef830087` su `main` e push su `origin/main`.
- **Rifiniture UI e testi (18/12, prima del rilascio).** Nascosta la bussola
  (inutile con la camera 2D agganciata al personaggio) e tolto il riquadro
  «AIUTO» in basso a destra: nella fascia sotto resta solo il joystick. Il
  caldo/freddo (ghiaccio, freddo, tiepido, caldo, qui) è sulla targhetta del
  nome sopra il personaggio, con battito cardiaco che accelera e cresce di
  colore avvicinandosi al tesoro (`@keyframes battito`, `scale` con
  `prefers-reduced-motion`). Aggiornati manuale serata (card, tabella, scheda
  S17), `MANUALE-TELEFONO.md`, manuale in app, `PRESENTAZIONE-QUIZZONE.md`,
  `PRESENTATORE.md`, didascalie README e scheda Caccia del sito
  (`giochi.json`, `giochi.html`, immagini jpg/webp); rigenerate le foto di
  manuale e partita (`caccia-telefono.png`, `caccia-telefono-390x844.png`,
  `caccia-tv-1280x720.png`). `e2e/foto/partita.spec.ts` usa `openPhone` e
  `scale: 'css'` per la foto da 390×844. Test: unitari Caccia 56/56 (13/13
  nel file play); C-4 e C-4b 2/2; FF-11 5 formati; foto manuale 1/1 e partita
  1/1.
  Suite di rilascio di `docs/MANUTENZIONE.md` §6 verde (`npm test` incluso).
- **Rilascio 4.0.8.** `VERSION` e i target allineati a 4.0.8; intestazioni dei
  documenti vivi, `CHANGELOG.md`, `docs/STATUS.md`, questo registro, privacy
  del sito, checklist, copioni, tabella Azzardo e PDF aggiornati. Verifiche:
  controlli di rilascio di `docs/MANUTENZIONE.md` §6 (versione, contenuti,
  frontend, backend, simulazioni, Caccia, build prod e backend, PDF) verdi.
  Commit di release su `main`, senza push.
