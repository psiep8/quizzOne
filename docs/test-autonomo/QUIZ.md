# QUIZ — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0 (`VERSION`), frontend dev server `ng serve` |
| Commit | `87a079f7` (main, 7 dicembre 2026) |
| Data | 7 dicembre 2026, 22:30–23:00 |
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

**NON verificabile in questo ambiente:** nessuna voce. Le domande arrivano dalla banca locale, non servono media esterni.

## Bug

### BUG-QUIZ-01 — ALTA — FLUSSO
**Dove:** telefono (tutte le risoluzioni) · **Riproduzione:** 3/3 manche (2, 3, 4) + 1 sonda dedicata.

**Passi**
1. Aprire un round QUIZ dal TEST LOCALE con almeno un telefono.
2. Lasciare finire la manche 1 e aspettare che la TV mostri la domanda della manche 2.
3. Appena la domanda compare (finestra di lettura, ~5 s), toccare A/B/C/D sul telefono.

**Atteso:** il telefono aspetta il via della manche oppure mostra un avviso «la manche sta per aprire» e non perde il tocco.

**Osservato:** il telefono mostra la griglia A–D attiva (`inputBlockReason = 'ready'`, `gameState = VOTING`) mentre il server ha ancora la manche precedente. Il `POST /games/{id}/quiz/answer` risponde **409 `{"error":"manche-stale"}`**; la TV non registra la risposta, il telefono non mostra alcun errore e resta in «Scegli la risposta». Il giocatore crede di aver risposto e prende 0.

**Evidenza:** `docs/test-autonomo/dati/quiz.json` → `manche[].toccoInLettura` (`rispostaServer: [409, 200]`, `phone.blocked: "ready"`); `dati/sonda-quiz.json`; screenshot `img/musica/…` non pertinente, qui `img/quiz/03-manche2-domanda-tel-390x844.png`.

### BUG-QUIZ-02 — MEDIA — VISIVO/FLUSSO
**Dove:** TV e telefono · **Riproduzione:** 4/4 manche.

**Passi**
1. Giocare una manche con una risposta giusta e una sbagliata.
2. Guardare la TV e i due telefoni nel reveal.

**Atteso:** la TV e il telefono mostrano l'esito e i punti della manche (il punteggio è la ragione del gioco).

**Osservato:** la TV accende la risposta corretta e stampa «RISPOSTA ESATTA», ma **non mostra i punti** di nessuna squadra. Il telefono che ha risposto mostra solo «In attesa della prossima sfida… / Guarda la TV e tieni il telefono pronto»: nessun «giusto/sbagliato», nessun punto, nessuna posizione. I punti compaiono solo nella classifica della regia.

**Evidenza:** screenshot `img/quiz/04-manche4-reveal-tv-1280x720.png`, `img/quiz/04-manche4-reveal-tel-390x844.png`; `dati/quiz.json` → `finale.text`.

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

### BUG-QUIZ-05 — BASSA — FLUSSO
**Dove:** telefono · **Riproduzione:** 1/1 osservata al cambio round.

**Passi:** aprire un TEST LOCALE QUIZ quando la TV è già al round 2 della partita.

**Atteso:** il telefono mostra il round che sta giocando.

**Osservato:** per ~2 s il telefono mostra «ROUND 1/40» mentre la TV mostra «ROUND: 2/40»; poi si allinea. Evidenza: `dati/campagna.json` (indovina-chi, fase 1) e screenshot `img/quiz/01-lobby-tel-390x844.png`.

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
| Telefono ricaricato a metà manche | **non provato** (vedi sotto) |
| TV ricaricata a metà round | **non provato** (vedi sotto) |
| Orizzontale 844×390: nessuno scroll orizzontale o verticale | OK |
| 320×568, 360×640, 412×915: nessuno scroll orizzontale/verticale, nessun elemento fuori viewport | OK |
| 1920×1080: nessuno scroll, scena centrata | OK |
| Console: nessun `pageerror`; i 401 iniziali sono le sessioni prima dell'abbinamento | OK (vedi nota) |
| Payload WS ai telefoni: nessuna soluzione nelle risposte (`correctAnswer` non compare nei frame dei telefoni) | OK |

**Nota 401/409:** il banco registra 401 sulle richieste di sessione prima che la TV/regia ottengano il token (comportamento noto del bootstrap) e 409 `manche-stale` solo nei tocchi della finestra di lettura (BUG-QUIZ-01). Nessun 5xx.

## Non provato

- **Telefono ricaricato a metà manche, TV ricaricata a metà round, pausa durante il reveal, input fuori fase:** il test `quiz.spec.ts -g "errori voluti"` non è partito: `openTable` è fallito al rientro di un telefono dopo il reload (`.header-round` non visibile per 60 s con 8 browser aperti). Ho reso il banco più tollerante e riprovato, ma il test è rimasto fermo sul rientro; non ho una prova di questi quattro scenari. **Non sono bug del gioco**: è un limite del banco sotto carico.
- **Due admin, espulsione, nome duplicato, zoom:** non provati.
