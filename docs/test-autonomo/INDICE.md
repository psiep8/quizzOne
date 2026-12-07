# INDICE — collaudo autonomo quizzOne

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026 |
| Report | 18 giochi/bonus + AUDIO + MAPPA-CACCIA + TRASVERSALI + STILE + PROGRESSO |
| Dati | `docs/test-autonomo/dati/` · immagini `docs/test-autonomo/img/` |

## Bug per gioco e gravità

| Gioco / area | BLOCCANTE | ALTA | MEDIA | BASSA | Totale |
|---|---|---|---|---|---|
| CACCIA | 1 | 2 | 1 | 1 | **5** |
| QUIZ | 0 | 1 | 1 | 3 | **5** |
| MUSICA | 0 | 1 | 1 | 2 | **4** |
| INDOVINA CHI | 0 | 1 | 1 | 2 | **4** |
| RUOTA | 0 | 0 | 1 | 2 | **3** |
| TIMELINE | 0 | 1 | 1 | 2 | **4** |
| TIME BUZZER | 0 | 0 | 1 | 3 | **4** |
| TENNIS BATTLE | 0 | 0 | 2 | 2 | **4** |
| ULTIMA SPIAGGIA | 0 | 1 | 0 | 1 | **2** |
| ARENA | 0 | 0 | 2 | 1 | **3** |
| SPEED RUSH | 0 | 0 | 2 | 2 | **4** |
| AZZARDO | 0 | 0 | 1 | 2 | **3** |
| BOMBA | 0 | 0 | 1 | 1 | **2** |
| BIGLIE | 0 | 1 | 1 | 2 | **4** |
| KARAOKE | 0 | 1 | 1 | 1 | **3** |
| SETTE E MEZZO | 0 | 0 | 1 | 3 | **4** |
| CAVALLO | 0 | 0 | 0 | 2 | **2** |
| CASINO | 0 | 0 | 1 | 1 | **2** |
| **Giochi** | **1** | **9** | **20** | **32** | **62** |
| TRASVERSALI | 0 | 1 | 2 | 1 | **4** |
| AUDIO | 0 | 0 | 1 | 1 | **2** |
| STILE (duplicati: 01=Arena, 02=Trasv.02, 04=Tennis, 05=Azzardo) | 0 | 0 | 2 | 3 | 5 (1 nuovo) |
| **Totale unico** | **1** | **10** | **23** | **35** | **69** |

Il totale unico conta i 62 bug dei giochi, i 4 trasversali e i 2 audio; dello STILE conta solo BUG-STILE-03 (soglie tipografiche), perché gli altri quattro sono già nei report di gioco. **Un bug = un blocco**: niente voci generiche.

## I 15 più gravi, in ordine

| # | ID | Gravità | Gioco | Cosa succede |
|---|---|---|---|---|
| 1 | BUG-CACCIA-01 | BLOCCANTE | CACCIA | Il bonus non parte dal TEST LOCALE della regia: `BONUS_STARTED` + `BONUS_ENDED` immediato, TV vuota. Funziona solo dal percorso E2E. |
| 2 | BUG-CACCIA-02 | ALTA | CACCIA | La lobby resta sopra l'intro della Caccia: QR e prove telefono coprono regole e titolo. |
| 3 | BUG-CACCIA-03 | ALTA | CACCIA | Telefono tagliato a destra di 10 px; scena alta 286 px con HUD a 9–11 px e grandi aree nere. |
| 4 | BUG-QUIZ-01 | ALTA | QUIZ | Tocco nella finestra di lettura → 409 `manche-stale`, risposta persa senza avviso (3/3 manche). |
| 5 | BUG-TRASV-01 | ALTA | Tutti | 5–9 s di ritardo del telefono a ogni cambio gioco, con «IN PAUSA»/«ROUND FINITO» falsi e input rifiutati. |
| 6 | BUG-BIGLIE-01 | ALTA | BIGLIE | 27/27 frame oltre 50 ms, 26 oltre 100 ms, peggiore 184 ms, 26 long task (3,9 s) a CPU 4×. |
| 7 | BUG-KARAOKE-01 | ALTA | KARAOKE | Prima manche con «TESTO NON DISPONIBILE»: il karaoke parte senza liriche. |
| 8 | BUG-INDOVINA-01 | ALTA | INDOVINA CHI | La TV mostra «IMMAGINE NON DISPONIBILE» in 4/4 manche: il gioco perde la sua immagine. |
| 9 | BUG-MUSICA-01 | ALTA | MUSICA | Il telefono dice «IN PAUSA» per tutta l'estrazione categoria, mentre la TV gioca. |
| 10 | BUG-ULTIMA-01 | ALTA | ULTIMA SPIAGGIA | Avviata mentre Tennis è in corso: i telefoni restano indietro e tutte le squadre pagano −100 senza giocare. |
| 11 | BUG-TIMELINE-02 | ALTA | TIMELINE | In serata `roundId/items` mancano 3/3: il round non è giocabile dal client (IPOTESI). |
| 12 | BUG-QUIZ-02 | MEDIA | QUIZ | Al reveal la TV non mostra i punti e il telefono non mostra né esito né punti: il punteggio si scopre solo in classifica. |
| 13 | BUG-TRASV-02 | MEDIA | Tutti | Il badge «● TV» da 168 px copre HUD in alto a destra (Tennis, Timeline, Speed Rush, Caccia). |
| 14 | BUG-ARENA-01 | MEDIA | ARENA | Glow, ombra morbida 50 px e gradiente libero sul campo: tre violazioni del linguaggio. |
| 15 | BUG-SETTE-01 | MEDIA | SETTE E MEZZO | Il bonus si apre con il titolo «BLACK JACK CONTRO IL BANCO». |

## I tre giochi messi peggio

1. **CACCIA** — 1 bloccante, 2 alte: non avviabile dalla regia, lobby sovrapposta, telefono tagliato. La mappa Palata però si disegna e i quattro telefoni entrano (dopo il retry).
2. **BIGLIE** — 1 alta di prestazioni: la TV è a scatti (184 ms di frame peggiore) e il telefono dice «ROUND FINITO» mentre si gioca.
3. **QUIZ** — 1 alta di flusso (risposte perse nella finestra di lettura) e un reveal che non mostra i punti: è il gioco più giocato della serata, quindi il difetto pesa più che altrove.

## Cosa non è stato possibile verificare (riassunto)

- Musica e Karaoke: **file assenti** (clip e liriche).
- Montecilfone: **BLOCCO** del generatore OSM (relazione incompleta); Termoli generata ma non giocata.
- Serata: Arena, Speed Rush e Timeline non hanno ricevuto input validi dal bot; non sono una prova di giocabilità in scaletta.
- Due squadre che prenotano nello stesso istante, latenza 300 ms/3G/offline, memoria su 40 round, due admin, espulsione, nome duplicato, finale/diploma, classifiche dettagliata e film: **non provati**.
