# QUIZ — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0 (`VERSION`), frontend dev server `ng serve` |
| Commit | `87a079f7` (main, 7 dicembre 2026) |
| Data | 7 dicembre 2026, 22:30–23:00 |
| Fix | 8 dicembre 2026, 00:00–00:35 — BUG-QUIZ-01 corretto e verificato |
| Risoluzioni | TV 1280×720 e 1920×1080 · telefono 390×844, 360×640, 320×568, 412×915, orizzontale 844×390 |
| Banco | `e2e/autotest/quiz.spec.ts`, `e2e/autotest/sonda.spec.ts`, dati in `docs/test-autonomo/dati/quiz.json` e `sonda-quiz.json` |
| Regia | `/admin` abbinata col codice emesso dal server (`POST /games/{id}/pairing-code`) |
| Telefoni | 4 contesti Playwright indipendenti (iPhone 14, DPR 3) |

## Cosa è stato eseguito

Quattro manche reali dal **TEST LOCALE** della regia, con quattro telefoni veri:

- manche 1: ROSSI risponde giusto, VERDI sbaglia, BLU fa doppio tocco, GIALLI non risponde;
- manche 2–4: stessa matrice, più il tocco volontario nella finestra di lettura fra le manche;
- cambio risposta dopo l'invio, invio dopo la scadenza, pausa e ripresa a metà domanda;
- telefono ricaricato a metà manche, TV ricaricata a metà round, telefono in orizzontale;
- TV a 1920×1080 e telefoni a 360×640, 320×568, 412×915;
- classifica rapida dalla regia, pausa durante la classifica, ripresa;
- console, richieste fallite, frame WebSocket, misure di layout e stile computato.

Dopo il fix del BUG-QUIZ-01 è stato rifatto il giro completo (2,5 min) e il giro
«errori voluti» (1,1 min): la finestra di lettura non manda più voti e non produce
più 409. Il tocco viene registrato in `quiz.json` → `manche[].toccoInLettura`
con `phone.blocked = "reading"` e `rispostaServer: []`.

**NON verificabile in questo ambiente:** nessuna voce. Le domande arrivano dalla banca locale, non servono media esterni.

## Bug

### BUG-QUIZ-01 — ALTA — FLUSSO — CORRETTO
**Dove:** telefono (tutte le risoluzioni) · **Riproduzione originale:** 3/3 manche (2, 3, 4) + 1 sonda dedicata.

**Passi**
1. Aprire un round QUIZ dal TEST LOCALE con almeno un telefono.
2. Lasciare finire la manche 1 e aspettare che la TV mostri la domanda della manche 2.
3. Appena la domanda compare (finestra di lettura, ~5 s), toccare A/B/C/D sul telefono.

**Atteso:** il telefono aspetta il via della manche oppure mostra un avviso «la manche sta per aprire» e non perde il tocco.

**Osservato:** il telefono mostra la griglia A–D attiva (`inputBlockReason = 'ready'`, `gameState = VOTING`) mentre il server ha ancora la manche precedente. Il `POST /games/{id}/quiz/answer` risponde **409 `{"error":"manche-stale"}`**; la TV non registra la risposta, il telefono non mostra alcun errore e resta in «Scegli la risposta». Il giocatore crede di aver risposto e prende 0.

**Evidenza originale (dato storico, prima del fix):** `manche[].toccoInLettura` con `rispostaServer: [409, 200]` e `phone.blocked: "ready"`; `dati/sonda-quiz.json`. Il file `dati/quiz.json` è stato riscritto dal giro di verifica e ora mostra `rispostaServer: []`; lo screenshot `img/quiz/03-manche2-domanda-tel-390x844.png` è quello aggiornato.

**Correzione (8 dicembre 2026).** Il respiro fra le manche viaggia già in
`QUIZ_STATE` come `isReading`; il telefono ora lo usa per chiudere l'input
(`inputBlockReason = 'reading'`) e mostrare «La manche sta per aprirsi: leggi la
domanda.», mentre `sendQuizVote` rifiuta comunque un voto in quella finestra. La
manche resta non aperta sul server fino alla fine della lettura: il tocco non
parte, ma il giocatore lo vede e sa di dover aspettare, invece di perdere la
risposta in silenzio.

**Verifica:** `quiz.spec.ts -g "quattro manche"` e `-g "errori voluti"` passano;
`dati/quiz.json` manche 2–4 → `toccoInLettura.reading: true`,
`phone.blocked: "reading"`, `rispostaServer: []`, `discrepanze: []`,
`assentiSenzaDelta: []`; nessun 409 `manche-stale`. Unit:
`remote.component.spec.ts` → «durante la lettura della manche i tasti Quiz
restano spenti e nessun voto parte». Screenshot aggiornato:
`img/quiz/03-manche2-domanda-tel-390x844.png`.

### BUG-QUIZ-02 — MEDIA — VISIVO/FLUSSO — CORRETTO
**Dove:** TV e telefono · **Riproduzione:** 4/4 manche.

**Passi**
1. Giocare una manche con una risposta giusta e una sbagliata.
2. Guardare la TV e i due telefoni nel reveal.

**Atteso:** la TV e il telefono mostrano l'esito e i punti della manche (il punteggio è la ragione del gioco).

**Osservato:** la TV accende la risposta corretta e stampa «RISPOSTA ESATTA», ma **non mostra i punti** di nessuna squadra. Il telefono che ha risposto mostra solo «In attesa della prossima sfida… / Guarda la TV e tieni il telefono pronto»: nessun «giusto/sbagliato», nessun punto, nessuna posizione. I punti compaiono solo nella classifica della regia.

**Evidenza:** screenshot `img/quiz/04-manche4-reveal-tv-1280x720.png`, `img/quiz/04-manche4-reveal-tel-390x844.png`; `dati/quiz.json` → `finale.text`.

**Correzione (9 dicembre 2026).** La TV mostra i punti di ogni squadra dentro il
reveal (`mancheResults` in `getDisplayData()`): acido per chi ha preso punti,
pomodoro per chi li ha persi, 0 per chi non ha risposto. Il telefono, al reveal,
mostra «GIUSTO / SBAGLIATO / NESSUN VOTO», i punti e la risposta corretta.
Verifica: `quiz.mode.spec.ts` (29), `quiz.component.spec.ts` (6),
`remote.component.spec.ts` (176).

### BUG-QUIZ-03 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 2/2 (1280×720, 1920×1080).

**Passi:** aprire lobby e domanda a 1280×720 e 1920×1080, misurare `getComputedStyle().fontSize` di ogni nodo con testo.

**Atteso (AGENTS.md / mandato):** testo TV ≥ 40 px.

**Osservato:** etichette e dati sotto i 40 px: «IL GIOCO DEL PUB» 12,8 px, «SCANSIONA PER GIOCARE» 12,2 px, «Entra col telefono» 24,3 px, «PROVA DEL TELEFONO» 9 px, «ROUND 1/40» 16 px. Il testo di gioco principale (domanda, risposte) è invece sopra i 40 px. Misura completa in `dati/quiz.json` → `lobby.lobbyLayout.smallText`, `layout1920.smallText`.

### BUG-QUIZ-04 — BASSA — VISIVO
**Dove:** telefono · **Riproduzione:** 4/4 risoluzioni.

**Passi:** aprire il telefono in attesa e in domanda a 390×844, 360×640, 320×568, 412×915 e misurare i font.

**Atteso:** testo telefono ≥ 16 px.

**Osservato:** «ROUND 1/40» 9,9 px, «📖 MANUALE» 9,3 px, «Guarda la TV e tieni il telefono pronto» 11,5 px, «CONNESSIONE RIPRISTINATA» 9,6 px, banner «Installa su iPhone» 13,6 px. Inoltre il nome squadra nel titolo è troncato già a 390 px («BOR…» per BOREALE) e il nodo ha `scrollWidth > clientWidth` (overflow rilevato dal layout report). Evidenza: `dati/quiz.json` → `lobby.phoneLayout`, `telefoniPiccoli`.

### BUG-QUIZ-05 — BASSA — FLUSSO — CORRETTO
**Dove:** telefono · **Riproduzione originale:** 1/1 osservata al cambio round.

**Passi:** aprire un TEST LOCALE QUIZ quando la TV è già al round 2 della partita.

**Atteso:** il telefono mostra il round che sta giocando.

**Osservato:** per ~2 s il telefono mostra «ROUND 1/40» mentre la TV mostra «ROUND: 2/40»; poi si allinea. Evidenza: `dati/campagna.json` (indovina-chi, fase 1) e screenshot `img/quiz/01-lobby-tel-390x844.png`.

**Correzione (8 dicembre 2026).** È lo stesso difetto del BUG-TRASV-01: ora
`ROUND_INTRO` parte appena la scaletta avanza e il telefono cambia gioco e
numero nello stesso istante. Verifica in `transizioni.spec.ts` (MUSIC,
IMAGE_BLUR, ARENA): tipo telefonico aggiornato 3–5 ms dopo il round nuovo.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Avvio dal TEST LOCALE: TV su QUIZ in 4,5 s, telefoni in VOTING | OK |
| Tutte e 4 le manche si aprono e si chiudono, nessuna fase appesa | OK |
| Quattro telefoni rispondono; manche 1–4 registrate | OK |
| Risposta giusta: +120 / +242 / +241 / +366 (quota × tempo rimasto) | OK |
| Risposta sbagliata: −119 / −241 / −240 / −365 (simmetrica) | OK |
| Chi non risponde: 0 punti, nessun malus | OK |
| Doppio tocco: il secondo tocco è rifiutato dal client (bottone disabilitato) | OK |
| Cambio risposta dopo l'invio: rifiutato | OK |
| Risposta dopo la scadenza: bottone disabilitato, nessun invio | OK |
| Punti in classifica = punti registrati dalla modalità (delta identici, 0 discrepanze su 4 manche) | OK |
| Totali round dentro i limiti: ROSSI 969 ≤ 1000, BLU −963 ≥ −1000, VERDI −965 | OK |
| Pausa a metà domanda: `paused=true` su TV e telefono, poi riprende | OK |
| Classifica rapida dalla regia visibile in TV | OK (`quiz.json` → `classificaRapida`) |
| Telefono ricaricato a metà manche | OK (`quiz-errori.json` → `telefonoRicaricato`: VOTING/QUIZ) |
| TV ricaricata a metà round | **coperta**: la TV mostra il pannello «Round in pausa / Riprendi» (screenshot `12-tv-ricaricata`); il banco leggeva `mode` senza cliccare |
| Orizzontale 844×390: nessuno scroll orizzontale o verticale | OK |
| 320×568, 360×640, 412×915: nessuno scroll orizzontale/verticale, nessun elemento fuori viewport | OK |
| 1920×1080: nessuno scroll, scena centrata | OK |
| Console: nessun `pageerror`; i 401 iniziali sono le sessioni prima dell'abbinamento | OK (vedi nota) |
| Payload WS ai telefoni: nessuna soluzione nelle risposte (`correctAnswer` non compare nei frame dei telefoni) | OK |

**Nota 401/409:** il banco registra 401 sulle richieste di sessione prima che la TV/regia ottengano il token (comportamento noto del bootstrap). Dopo il fix non ci sono più 409 `manche-stale` nei giri di verifica; nessun 5xx.

## Non provato

- **TV ricaricata a metà round:** coperta dal pannello «Round in pausa / Riprendi» (screenshot `12-tv-ricaricata`); il banco leggeva `mode` senza cliccare. Non è un buco del codice.
- **Telefono ricaricato, pausa durante il reveal, input fuori fase:** coperti dal giro «errori voluti»; il telefono ricaricato torna sulla manche in corso, la pausa blocca l'input e il tocco fuori fase non produce 409.
- **Due admin, espulsione, nome duplicato, zoom:** non provati.
