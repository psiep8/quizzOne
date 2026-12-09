# TRASVERSALI — lobby, pause, classifiche, regia, serata

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:30–23:35 |
| Fix | 8 dicembre 2026 — BUG-TRASV-01 corretto e verificato (`transizioni.spec.ts`) |
| Dati | `dati/serata.log`, `dati/serata-summary.json`, `dati/serata-actions.jsonl`, `dati/campagna.json`, `dati/quiz.json`, `dati/transizioni.json` |
| Serata | `ROUNDS_MODE=serata`, 40 round, 5 bonus, 5 giocatori, 8 min 50 s |

## Bug trasversali

### BUG-TRASV-01 — ALTA — FLUSSO — CORRETTO
**Dove:** telefono, tutte le transizioni · **Riproduzione originale:** 12/12 transizioni osservate.

**Passi**
1. Avviare un gioco dal TEST LOCALE mentre il precedente è ancora in corso (o aspettare il passaggio di round della serata).
2. Guardare i telefoni nei primi 10 s del nuovo gioco.

**Atteso:** il telefono passa al nuovo gioco quando la TV lo apre, oppure mostra «in attesa del via» senza accettare input.

**Osservato:** per 5–9 s il telefono resta sul gioco precedente, poi mostra «⏸️ IN PAUSA — Il presentatore riprende tra poco» o «ROUND FINITO GUARDA LA TV», mentre la TV è già nel nuovo gioco e il suo timer scorre. Esempi: MUSICA (telefono su QUIZ/IN PAUSA per 8 s), INDOVINA CHI (MUSIC/IN PAUSA per 15 s), SPEED RUSH (ARENA per 9 s), AZZARDO (SPEED RUSH per 6 s), BOMBA (AZZARDO per 8 s), ULTIMA SPIAGGIA (TENNIS/IN PAUSA per tutto il round), BIGLIE («ROUND FINITO» per 7 s). Durante la finestra il server rifiuta gli invii con **409** e il giocatore perde la risposta (Quiz: 3/3 manche).

**Evidenza originale:** `dati/campagna.json` (fasi 0–4 di ogni gioco), `dati/quiz.json`, `dati/sonda-quiz.json`; screenshot `img/musica/fase03-tel-390x844.png`, `img/speed-rush/fase02-tel-390x844.png`.

**Correzione (8 dicembre 2026).** La TV manda `ROUND_INTRO` appena
`roundManager.startNewRound()` sceglie il gioco, prima del reveal di 3 s e del
montaggio della scena. Il telefono lo tratta come cambio round: chiude la scena
precedente, azzera risposte e timer del gioco vecchio, mette `questionType` sul
nuovo tipo e resta in WAITING con `inputBlockReason = 'round-intro'` finché non
arriva `SHOW_QUESTION`. L'azione è nella whitelist TV del backend
(`WebSocketConfig.TV_ACTIONS`).

**Verifica:** nuovo `e2e/autotest/transizioni.spec.ts` (MUSIC, IMAGE_BLUR,
ARENA, due telefoni): passato in 30,1 s; il telefono cambia tipo **3 ms** dopo
l'avanzamento del round (`msDaRound`) e **111–768 ms** dopo il click della regia
(`msDaAvvio`); nessun «ROUND FINITO»/«IN PAUSA» e nessun input sul gioco
vecchio. Unit: `remote.component.spec.ts` → «ROUND_INTRO fa lasciare subito il
gioco precedente»; 366 test frontend passati (remote, Caccia TV, game TV) e
`WebSocketActionWhitelistTest` passato.

### BUG-TRASV-02 — MEDIA — VISIVO — CORRETTO
**Dove:** TV · **Riproduzione:** 4/4 giochi con HUD in alto a destra.

**Osservato:** `app-connection-badge` (168 px, sempre visibile) copre il chip «SI PARTE» di Tennis, la card categoria di Timeline, il timer di Speed Rush e la fase di Caccia. Dettaglio in `STILE.md` (BUG-STILE-02).

**Correzione (8 dicembre 2026):** il badge sta nella fascia alta a 16 px, la dock gli si affianca a sinistra e le testate riservano la colonna. Verificato negli screenshot di Timeline, Tennis e Speed Rush.

### BUG-TRASV-03 — MEDIA — TESTO/FLUSSO — CORRETTO
**Dove:** telefono · **Riproduzione:** 2/2.

**Osservato:** un errore di un round resta scritto nel successivo: «Risposta Arena non confermata: premi una risposta per ritentare «VERO»» persiste durante SPEED RUSH; «Join non inviato: attendi la connessione.» persiste per tutta la partita CACCIA anche dopo il join riuscito. Il messaggio propone un'azione che non esiste più.

**Correzione:** il join della Caccia ritenta e azzera l'avviso (8 dicembre 2026); l'errore Arena si cancella quando la domanda non esiste più, cioè a `ROUND_INTRO` e `ROUND_ENDED` (9 dicembre 2026).

**Verifica:** unit Caccia 10/10 e `remote.component.spec.ts` («il round nuovo cancella la striscia di errore Arena del round vecchio»).

**Evidenza:** `img/speed-rush/fase02-tel-390x844.png`, `dati/caccia.json` → `telefoni[]`.

### BUG-TRASV-04 — BASSA — CONSOLE
**Dove:** regia · **Riproduzione:** 5+ volte.

**Osservato:** la console della regia stampa `⚠️ Azione sconosciuta: ADMIN_START_BONUS`, `JOIN_GAME`, `SELECT_THEME`, `BONUS_STARTED`, `BONUS_ENDED`, `ADMIN_REQUEST_STATE`. Sono messaggi di debug del pannello, non errori; sporcano la console e rendono difficile vedere i problemi veri.

**Evidenza:** `dati/quiz.json` → `telemetria.consoleWarnings`; sonda CACCIA.

## Giro in scaletta completa (serata simulata)

| Voce | Esito |
|---|---|
| Round eseguiti | **40/40** (`MUSIC`, `QUIZ`, `WHEEL`, `TENNIS`, `IMAGE_BLUR`, `SPEED_RUSH`, `ULTIMA`, `AZZARDO`, `BIGLIE`, `TIMELINE`, `ARENA`, `BOMBA`) |
| Bonus | **5**: KARAOKE, SETTE_E_MEZZO, CASINO_FIVE, CAVALLO, CASINO_NUMBER |
| Azioni | 547 (338 inviate, 63 → 200, 138 → 409, 3 → 404, 2 → 403, 2 → 410) |
| Riconnessione Elena a metà serata | `elena-rejoin` inviato, nessun errore |
| Risposta incrociata (Anna come Bruno) | 2/2 respinte con **403** |
| Heartbeat con token invalido / body assente | 2/2 respinti con **410** |
| Timeline | 3/3 round **saltati** dal bot: `roundId/items` mancanti (vedi TIMELINE BUG-02, IPOTESI) |
| Speed Rush | 3 avvii **409**; 90/90 task **409** (il bot non ha aperto il round) |
| Arena | 40/40 domande **409** (il bot non ha aperto il round) |
| Time Buzzer | 2 avvii **409** |
| Durata | 8 min 50 s |

**Lettura onesta:** la serata dimostra che i 40 round si susseguono senza crash e che i bonus entrano ed escono, ma **non** è una prova che Arena, Speed Rush e Timeline siano giocabili in serata: i loro invii sono stati rifiutati perché il bot non ha eseguito l'apertura del round (3 s di attesa non bastano). Non lo conto come bug di gioco; lo conto come limite del banco.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Lobby: creazione partita, QR, 4 telefoni in 4 passi (nome, conferma, prova pulsanti, pronto) | OK (4/4 in ~5 s) |
| Telefono: ricarica a metà manche Quiz e rientro con la sessione | OK (dopo il secondo tentativo) |
| Pausa e ripresa dal Quiz | OK (`paused=true` → `false`, stessa fase) |
| Pausa e ripresa dalla Caccia | OK (timer fermo, telefoni in PAUSA) |
| Classifica rapida dalla regia | OK (visibile in TV) |
| Passaggio da un gioco all'altro senza crash della TV | OK (40 round) |
| Ingresso e uscita dai bonus (Karaoke, Sette, Casino, Cavallo) | OK |
| Riconnessione di un giocatore a metà serata | OK (`elena-rejoin`) |
| Rifiuto di una risposta per un'altra squadra | OK (403) |
| Heartbeat non valido | OK (410) |
| Console TV senza `pageerror` in tutte le campagne | OK |

## Non verificato / non verificabile

- **TV ricaricata a metà round:** il test `quiz.spec.ts -g "errori voluti"` è fallito sul rientro del telefono dopo il reload (banco); la TV ricaricata non è stata provata.
- **Due admin insieme, espulsione di una squadra, nome duplicato:** non provati.
- **Zoom del browser e schermo ruotato:** solo Quiz (844×390), non su tutti i giochi.
- **Classifica dettagliata e «film»:** non provate.
- **Finale, diploma/poster, premiazione:** non provati.
- **Memoria su 40 round:** non misurata.
- **CACCIA e CASINO 7 manche nella serata:** la scaletta del sim non li include (solo 5 bonus); coperti in TEST LOCALE, CACCIA solo via percorso E2E.
