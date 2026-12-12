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
| FF-04 Azzardo | `azzardoAddChip()` → `scheduleAzzardoSend()` r. 2695–2710: invio automatico 300 ms dopo ogni tocco; `azzardoPressStart` r. 2718–2727 ripete ogni 160 ms e si ferma solo su `pointerup`, che il ramo «inviata» non riceve più | Niente invio automatico: le fiches si spostano solo in locale, la puntata parte **solo** dal pulsante CONFERMA; pressione lunga con `setPointerCapture`, limite di 12 e fine garantita; allo scadere senza conferma nessuna puntata | unit remote: 12 fiches su 3 caselle, nessun invio prima della conferma; WebKit: tocco singolo = 1 fiche, 20 manche |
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

- **WebKit E2E:** la spec `e2e/webkit/ff-01-02-04.spec.ts` esiste e gira su
  WebKit Windows con i server avviati a mano. Su iPhone 14: FF-01 Bomba PASS,
  FF-02a Musica PASS, FF-04 Azzardo rosso (il round scivola alla Ruota prima
  delle fiches). iPhone SE e la suite completa non sono state eseguite.
- **Backend E2E:** il jar `4.0.0-full` era precedente a ROUND_INTRO e respingeva
  i broadcast TV («Azione non consentita»). Ricostruito il `4.0.2`.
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
