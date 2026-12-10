# INDICE — collaudo autonomo quizzOne

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` + fix e media dell'8 dicembre 2026 |
| Data | 7 dicembre 2026 (collaudo) · 8–9 dicembre 2026 (fix, media, E2E) |
| Report | 18 giochi/bonus + AUDIO + MAPPA-CACCIA + TRASVERSALI + STILE + PROGRESSO |
| Dati | `docs/test-autonomo/dati/` · immagini `docs/test-autonomo/img/` |

## Bug aperti per gioco e gravità

| Gioco / area | BLOCCANTE | ALTA | MEDIA | BASSA | Totale aperti |
|---|---|---|---|---|---|
| CACCIA | 0 | 0 | 0 | 1 | **1** |
| QUIZ | 0 | 0 | 0 | 2 | **2** |
| MUSICA | 0 | 0 | 0 | 2 | **2** |
| INDOVINA CHI | 0 | 0 | 0 | 2 | **2** |
| RUOTA | 0 | 0 | 0 | 2 | **2** |
| TIMELINE | 0 | 0 | 0 | 2 | **2** |
| TIME BUZZER | 0 | 0 | 0 | 1 | **1** |
| TENNIS BATTLE | 0 | 0 | 0 | 2 | **2** |
| ULTIMA SPIAGGIA | 0 | 0 | 0 | 1 | **1** |
| ARENA | 0 | 0 | 0 | 1 | **1** |
| SPEED RUSH | 0 | 0 | 0 | 2 | **2** |
| AZZARDO | 0 | 0 | 0 | 1 | **1** |
| BOMBA | 0 | 0 | 0 | 1 | **1** |
| BIGLIE | 0 | 0 | 0 | 2 | **2** |
| KARAOKE | 0 | 1 | 0 | 0 | **1** |
| SETTE E MEZZO | 0 | 0 | 0 | 2 | **2** |
| CAVALLO | 0 | 0 | 0 | 2 | **2** |
| CASINO | 0 | 0 | 0 | 1 | **1** |
| **Giochi** | **0** | **1** | **0** | **27** | **28** |
| TRASVERSALI | 0 | 0 | 0 | 1 | **1** |
| AUDIO | 0 | 0 | 0 | 1 | **1** |
| STILE (solo BUG-STILE-03; gli altri sono duplicati) | 0 | 0 | 0 | 1 | **1** |
| **Totale unico** | **0** | **1** | **0** | **30** | **31** |

La tabella conta solo i bug aperti. Il riepilogo completo è qui sotto: in tutto i bug unici sono **71**, con **40 chiusi** e **31 aperti**. Dello STILE conta solo BUG-STILE-03 (soglie tipografiche), perché gli altri quattro sono già nei report di gioco. **Un bug = un blocco**: niente voci generiche.

| Gravità | Aperti | Chiusi | Totale |
|---|---|---|---|
| BLOCCANTE | 0 | 1 | **1** |
| ALTA | 1 | 10 | **11** |
| MEDIA | 0 | 23 | **23** |
| BASSA | 30 | 6 | **36** |
| **Totale** | **31** | **40** | **71** |

### Fix dell'8–9 dicembre 2026

| ID | Prima | Correzione | Verifica |
|---|---|---|---|
| BUG-CACCIA-01 | BLOCCANTE | Il FINE vuoto letto prima di `/caccia/start` non chiude più il bonus | `caccia-sonda.spec.ts`, `caccia.spec.ts`, unit Caccia TV |
| BUG-QUIZ-01 | ALTA | La finestra di lettura spegne i tasti Quiz (`reading`) e non manda voti | `quiz.spec.ts` ×2, `quiz.json`, unit remote |
| BUG-TRASV-01 | ALTA | `ROUND_INTRO` ai telefoni appena la scaletta avanza | `transizioni.spec.ts`, unit remote/game, whitelist backend |
| BUG-QUIZ-05 | BASSA | Duplicato di BUG-TRASV-01: numero e tipo cambiano subito | `transizioni.spec.ts`, `remote.component.spec.ts` |
| BUG-MUSICA-04 | MEDIA | Duplicato di BUG-TRASV-01: il telefono resta sul gioco vecchio al cambio | `transizioni.spec.ts`, `musica.spec.ts` |
| BUG-KARAOKE-04 | ALTA (nuovo) | Il cronometro del verdetto non si fermava dopo il CORRETTO: «VERDETTO NON ARRIVATO» un secondo dopo e una manche saltata | `karaoke.spec.ts` 5/5, unit Karaoke 12/12 |
| BUG-KARAOKE-03 | BASSA | Il finale mostrava titolo, liriche e punti della manche 5 accanto alla classifica | `karaoke.spec.ts` aggiornato, audit karaoke 0 finding |
| BUG-INDOVINA-01 | ALTA | La selezione pescava anche le 209 persone senza volto: l'ambito 1 non aveva foto | `genera-volti.mjs` (249 volti), guardia in `celebrityPayload`, `ImageBlurManchePayloadTest` 5/5, foto manuale |
| BUG-CACCIA-02 | ALTA | L'ingresso del bonus parte prima di `bonusActive` e la lobby (z-index 9999) copriva l'intro della Caccia | Lobby nascosta anche con `bonusEntrance`, asserzione in `caccia-sonda.spec.ts`, screenshot dell'ingresso |
| BUG-CACCIA-03 | ALTA | `100vw` su una pagina con 10 px di padding: telefono a x=10..400 su 390 e HUD a 7–12 px | `width: 100%`, HUD in px fissi 16/11, pannelli a 40 px, misura E2E 10..380 |
| BUG-CACCIA-04 | MEDIA | Il join fallito lasciava «Join non inviato» per tutta la partita e non riprovava da solo | Retry del join ogni 700 ms e alla connessione, avviso azzerato; unit 10/10, E2E quattro telefoni senza avviso |
| BUG-BIGLIE-01 | ALTA | La pista veniva ricomposta a ogni frame (2025 nodi, 1253 corpi): 27/27 frame oltre 50 ms, peggiore 184 ms | Livello pista e fondale precomposti, sprite delle sfere, niente `clearRect`; `biglie-frame.spec.ts` 0 frame oltre 50 ms in 4 s |
| BUG-MUSICA-01 | ALTA | La pausa tecnica dell'introduzione (rullo categoria) arrivava al telefono come pausa della sala | Il telefono applica lo snapshot `paused` solo con `announced`; la pausa vera resta da `GAME_PAUSED`; unit remote, `musica-5-manche.spec.ts` senza «IN PAUSA» |
| BUG-ULTIMA-01 | ALTA | Tennis in gioco, avvio di ULTIMA dal TEST LOCALE: i telefoni restavano su Tennis e nessuno sceglieva il livello, tutte le squadre a −100 | Già coperto da BUG-TRASV-01 (`ROUND_INTRO`) e BUG-MUSICA-01 (niente pausa tecnica); regressione in `ultima-penalita.spec.ts` |
| BUG-TIMELINE-02 | ALTA | La serata simulata leggeva `/current-round` a 3 s, prima che la TV aprisse il round: 404 e round saltato 3/3 | `waitForTimelineRound` rilegge fino a 20 s; API corretta (200 con `roundId` e 8 carte a round aperto); test in `scripts/sim/timeline-round.test.mjs` |

### Fix del 9 dicembre 2026

| ID | Prima | Correzione | Verifica |
|---|---|---|---|
| BUG-ARENA-01 / BUG-STILE-01 | MEDIA | Campo Arena con glow, blur e gradienti liberi | Look originale conservato (chip, etichette, colori); rimossi glow, blur, `backdrop-filter` e gradienti CSS, griglia in SVG | `arena.component.spec.ts` 6/6; foto 1280×720; `audit:design` senza nuove violazioni |
| BUG-ARENA-02 | MEDIA | La striscia «Risposta Arena non confermata» restava nel round dopo | `invalidateArenaQuestion()` la cancella; ci passano `ROUND_INTRO` e `ROUND_ENDED` | nuovo caso in `remote.component.spec.ts` |
| BUG-SETTE-01 | MEDIA | La TV apriva con «BLACK JACK CONTRO IL BANCO» | Il tavolo è Sette e Mezzo anche prima del primo stato; solo un payload `BLACKJACK` esplicito tiene la vecchia veste | `sette-e-mezzo-tavolo.component.spec.ts` 6/6 |
| BUG-SETTE-02 | BASSA | «TAVOLO 0 / 0» all'avvio | «TAVOLO IN PREPARAZIONE» finché il totale non è noto | stesso spec, caso sul contatore |
| BUG-TIME-01 | MEDIA | La TV chiedeva START, il telefono ha solo STOP | «Aspetta il via, poi tocca STOP…» | `time-buzzer.component.spec.ts` 5/5 |
| BUG-TIME-02 | BASSA | «00:28:63» sembrava 28 minuti e 63 | Formato `mm:ss.cc`: «00:28.63» | stesso spec, caso sul formato |
| BUG-TIME-03 | BASSA | «0 / 0 TEMPI REGISTRATI» all'avvio | «IN ATTESA DEI TAVOLI», poi tempi registrati e in attesa | stesso spec, caso sul contatore |
| BUG-AZZARDO-02 / BUG-STILE-05 | BASSA | `radial-gradient` non token sulla fiche | Faccia piena in token, bordo `--coal`, cerchio tratteggiato interno | `azzardo.component.spec.ts` 4/4; audit senza gradienti Azzardo |
| BUG-TRASV-03 | MEDIA | Errore del round vecchio scritto nel nuovo | Join Caccia con retry (8/12); errore Arena cancellato a `ROUND_INTRO`/`ROUND_ENDED` (9/12) | unit Caccia 10/10 e caso dedicato in `remote.component.spec.ts` |
| BUG-RUOTA-01 | MEDIA | La TV non mostrava il timer della manche | Il cerchio dell'orologio è visibile per tutta la manche e si spegne solo al reveal | `wheel-fortune.component.spec.ts` 4/4 |
| BUG-TENNIS-01 / BUG-TENNIS-02 | MEDIA | Il 3-2-1 copriva regole, timer e punteggio del campo; la badge copriva «SI PARTE» | Durante il conto testata e campi riservano la colonna a destra; la badge resta nella fascia alta | Screenshot reale con 4 squadre in 2 campi: `img/tennis/countdown-quattro-tv-1280x720.png` |
| BUG-TIMELINE-01 | MEDIA | La badge «● TV» copriva la card della categoria in alto a destra | La badge sta nella fascia alta a 16 px; testata e carte Timeline partono sotto | Screenshot 1280×720 con 4 telefoni: `img/timeline/badge-check-tv-1280x720.png` |
| BUG-TIMELINE-05 | MEDIA | La legenda Timeline era tagliata sotto le 8 carte lunghe a 720p | La scena Timeline ha il tetto a `calc(100vh - 72px)`; carte, bordi e tipografia invariati | Screenshot `img/timeline/legend-after-tv-1280x720.png` |
| BUG-BIGLIE-02 | MEDIA | Il telefono mostrava «ROUND FINITO» sopra la gara Biglie già in scena | `BIGLIE_STATE` toglie il timbro e la fase INTRO dice «In attesa della scelta della biglia» | Unit remote 178/178; sonda E2E con stato Biglie vero e 2 telefoni |
| BUG-SPEED-01 | MEDIA | La badge «● TV» copriva il timer di Speed Rush | Duplicato di BUG-TRASV-02: la badge sta nella fascia alta, fuori dalla scena | Misura E2E a 1280×720: badge y=16..39, timer y=110..173, nessuna sovrapposizione |
| BUG-BOMBA-01 | MEDIA | La TV mostrava «TOCCA A —», «0s» e «0 / 0 USATE» per ~8 s prima del tabellone | `preload()` durante l'intro con server in pausa; al via `resume()` con 3 tentativi e fallback a un tabellone nuovo; stop e pausa durante il retry o il resume in volo non lasciano il server fuori fase; il `roundIndex` impedisce a uno start vecchio di sostituire il round nuovo; nessun reset da `onStop` o `runPreload`; schermata «TABELLONE IN ARRIVO / PREPARAZIONE DELLE CASELLE» | E2E due telefoni: tabellone a 4,66 s (prima 11,8 s), nessun valore finto, lettura 30 s, telefono `VOTING`; unit Bomba 20/20; backend `BombaTwoRoundsTest` 3/3 |
| BUG-INDOVINA-02 | MEDIA | Il telefono restava su «HAI SBAGLIATO / Sei fuori da questo round» anche alla manche successiva | `SHOW_QUESTION` di una manche nuova azzera `isBlocked` e riporta `BLOCKED_ERROR` a `VOTING`; un annuncio ripetuto della stessa manche non sblocca il lockout | caso dedicato in `remote.component.spec.ts`, 179/179 |
| BUG-AZZARDO-01 / BUG-SPEED-02 | MEDIA | Il telefono restava sul gioco precedente per 6–9 s e mostrava stati vecchi | Duplicati di BUG-TRASV-01: `ROUND_INTRO` porta il tipo nuovo prima della scena; BUG-ARENA-02 toglie la striscia Arena al cambio round | E2E `transizioni.spec.ts`: SPEED_RUSH dopo Arena in **13 ms**, AZZARDO dopo Speed Rush in **9 ms**; niente «ROUND FINITO» o «IN PAUSA» |
| BUG-KARAOKE-02 | MEDIA | Il pulsante «PRENOTA IL MICROFONO» non era visibile e il telefono non diceva «CHI CANTA?» | Non riprodotto con i media e il flusso attuali: pulsante visibile e cliccato in 5/5 manche | `karaoke.spec.ts`, screenshot `img/karaoke-media/01-steal-tel-390x844.png` |
| BUG-CASINO-01 | MEDIA | Il telefono sembrava anticipare il numero e la casella vincente | Non riprodotto: TV e telefono mostrano lo stesso reveal. Il testo «GIRATA 2/3» era la lista delle girate future | nuovo E2E `casino-sincronia.spec.ts`: due reveal, stessa manche, stesso numero e stessa casella; telefono mai in `REVEAL` con TV in `SPIN`/`PICK` |
| BUG-AUDIO-01 | MEDIA | Sette loop riavvolgevano anche la testa o la coda sotto −40 dB | `findLoopWindow` sceglie i punti dentro il segnale (20 ms di ricerca interna) con il salto minimo; `SoundPlayer` usa `loopStart`/`loopEnd` e riparte dentro la finestra. Nessun file ricodificato | `loop-window.spec.ts` 7/7, `sound-player.spec.ts` 7/7; misura PCM: lobby 0,72/0,56 s, bomba 2,85 s, casino 0,69 s, cavallo 1,45 s; salto massimo 0,0003 |

Restano **31 bug aperti su 71** (40 chiusi): nessun bloccante, **1 alto** (BUG-KARAOKE-01, non riprodotto con i media presenti), **0 medi**, **30 bassi**. In tutto i medi sono **23**: 23 chiusi e 0 aperti.

### Verifica media dell'8 dicembre 2026

| Prova | Esito |
|---|---|
| `genera-media-prova.mjs` | **395 clip sintetiche** create solo per i file mancanti: 372 Musica + 53 Karaoke, 30 s, AAC mono 32 kbps |
| `musica-audio.mjs --require` | **386/386** brani, 0 mancanti |
| `karaoke.mjs --require` | **64/64** brani, 64 con testi completi, 0 mancanti |
| `musica.spec.ts` | **1/1 passato (1,3 min)**: 5 manche, clip 30 s, `206`, nessun 404 |
| `karaoke.spec.ts` | **1/1 passato (3,2 min)**: 5 manche su quattro tavoli, testi 7–9 righe, finale a 4 righe 400/250/200/150 |
| Unit Karaoke | **12/12**, inclusi i due casi sul cronometro del verdetto |

Le clip sintetiche sono toni di prova (**395 file**, 372 riferimenti Musica + 53 Karaoke, 30 condivisi): caricamento e avvio verificati, qualità musicale non valutata. `static/media/` e `lyrics-bonus-it.json` sono in `.gitignore`: senza distribuirli, un ambiente nuovo ripresenta i 404 e i testi mancanti.

### Audit design dell'8 dicembre 2026

`npm run audit:design` ha scansionato **317 file** con **0 finding nel karaoke**; esce con codice **2** per due anti-pattern preesistenti in `remote.component.css` (`border-accent-on-rounded`, `design-system-font`), non introdotti da questa modifica, e 60 note advisory. Il controllo del solo `features/bonus/karaoke` esce **0**.

Audit renderizzato del finale a 1280×720: **16 anti-pattern iniziali**, fra cui kicker a 2,6:1 e testi a 9,98–10,88 px. Dopo il fix (kicker `--tomato-ink` a 4,63:1, testi del karaoke e badge globale `tv` ≥11,2 px) restano **2**, entrambi di stile: `nested-cards` e `kicker-above-heading`. Nessun contrasto o testo piccolo sotto soglia.

## I 15 più gravi, in ordine

| # | ID | Gravità | Gioco | Cosa succede |
|---|---|---|---|---|
| 1 | BUG-CACCIA-01 | BLOCCANTE → **CORRETTO** | CACCIA | Il bonus non parte dal TEST LOCALE della regia: `BONUS_STARTED` + `BONUS_ENDED` immediato, TV vuota. Ora parte e resta in scena. |
| 2 | BUG-CACCIA-02 | ALTA → **CORRETTO** | CACCIA | La lobby resta sopra l'intro della Caccia: QR e prove telefono coprono regole e titolo. Ora la lobby è nascosta anche durante l'ingresso scenografico. |
| 3 | BUG-CACCIA-03 | ALTA → **CORRETTO** | CACCIA | Telefono tagliato a destra di 10 px; scena alta 286 px con HUD a 9–11 px e grandi aree nere. Ora `.telefono` sta in 10..380 su 390 e l'HUD è 16/11 px. |
| 4 | BUG-QUIZ-01 | ALTA → **CORRETTO** | QUIZ | Tocco nella finestra di lettura → 409 `manche-stale`, risposta persa senza avviso (3/3 manche). Ora i tasti sono spenti e l'avviso è scritto. |
| 5 | BUG-TRASV-01 | ALTA → **CORRETTO** | Tutti | 5–9 s di ritardo del telefono a ogni cambio gioco, con «IN PAUSA»/«ROUND FINITO» falsi e input rifiutati. Ora il telefono cambia in 3–5 ms dal round nuovo. |
| 6 | BUG-BIGLIE-01 | ALTA → **CORRETTO** | BIGLIE | 27/27 frame oltre 50 ms, peggiore 184 ms, 26 long task a CPU 4×. Ora la pista ferma è un livello precomposto e le sfere sono sprite: 0 frame oltre 50 ms in 4 s. |
| 7 | BUG-KARAOKE-01 | ALTA → **APERTO (NON RIPRODOTTO CON I MEDIA)** | KARAOKE | Prima manche con «TESTO NON DISPONIBILE»: il karaoke parte senza liriche. Con `lyrics-bonus-it.json` presente, 5/5 manche hanno testo. |
| 8 | BUG-INDOVINA-01 | ALTA → **CORRETTO** | INDOVINA CHI | La TV mostra «IMMAGINE NON DISPONIBILE» in 4/4 manche: il gioco perde la sua immagine. Ora i 210 volti mancanti sono in banca (249) e la selezione esclude chi non ha foto. |
| 9 | BUG-MUSICA-01 | ALTA → **CORRETTO** | MUSICA | Il telefono dice «IN PAUSA» per tutta l'estrazione categoria, mentre la TV gioca. Ora non mostra la pausa tecnica dell'intro: aspetta il round, e la pausa vera arriva con `GAME_PAUSED`. |
| 10 | BUG-ULTIMA-01 | ALTA → **CORRETTO** | ULTIMA SPIAGGIA | Avviata mentre Tennis è in corso: i telefoni restano indietro e tutte le squadre pagano −100 senza giocare. Ora il telefono passa a ULTIMA con `ROUND_INTRO` e riceve i livelli; regressione E2E. |
| 11 | BUG-TIMELINE-02 | ALTA → **CORRETTO** | TIMELINE | Il client della serata leggeva `/current-round` a 3 s, prima che la TV aprisse il round (404), e lo saltava 3/3. Ora aspetta il payload; con TV vera: 200, `roundId` e 8 carte. |
| 12 | BUG-QUIZ-02 | MEDIA → **CORRETTO** | QUIZ | Al reveal la TV non mostrava i punti e il telefono non mostrava né esito né punti. Ora la TV elenca i punti di ogni squadra e il telefono mostra esito, punti e risposta. |
| 13 | BUG-TRASV-02 | MEDIA → **CORRETTO** | Tutti | Il badge «● TV» da 168 px copre HUD in alto a destra (Tennis, Timeline, Speed Rush, Caccia). Ora sta nella fascia alta a 16 px, con la dock affiancata a sinistra e la colonna riservata in intro e Caccia: l'HUD resta libero. |
| 14 | BUG-ARENA-01 | MEDIA → **CORRETTO** | ARENA | Glow, ombra morbida 50 px e gradiente libero sul campo: tre violazioni del linguaggio. Ora il look originale resta, senza glow, blur e gradienti CSS. |
| 15 | BUG-SETTE-01 | MEDIA → **CORRETTO** | SETTE E MEZZO | Il bonus si apre con il titolo «BLACK JACK CONTRO IL BANCO». Ora la prima schermata dice subito «SETTE E MEZZO». |

## I tre giochi messi peggio

1. **CACCIA** — 1 bloccante (corretto l'8/12), 2 alte: lobby sovrapposta, telefono tagliato. La mappa Palata però si disegna e i quattro telefoni entrano (dopo il retry).
2. **BIGLIE** — 1 alta di prestazioni (corretta l'8/12: 0 frame oltre 50 ms a CPU 4×, prima 184 ms) e il telefono diceva «ROUND FINITO» mentre si gioca (corretto il 9/12: lo stato della gara toglie il timbro).
3. **QUIZ** — 1 alta di flusso (risposte perse nella finestra di lettura, corretta l'8/12) e un reveal che non mostrava i punti (corretto il 9/12): è il gioco più giocato della serata, quindi il difetto pesava più che altrove.

## Cosa non è stato possibile verificare (riassunto)

- Musica e Karaoke: media presenti e provati in E2E (386/386, 64/64); 425 clip sono sintetiche, la qualità musicale non è valutata. I media non sono versionati e vanno distribuiti.
- Montecilfone: **BLOCCO** del generatore OSM (relazione incompleta); Termoli generata ma non giocata.
- Serata: Arena, Speed Rush e Timeline non hanno ricevuto input validi dal bot; non sono una prova di giocabilità in scaletta.
- Due squadre che prenotano nello stesso istante, latenza 300 ms/3G/offline, memoria su 40 round, due admin, espulsione, nome duplicato, finale/diploma, classifiche dettagliata e film: **non provati**.
