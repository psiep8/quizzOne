# BOMBA — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:45–23:35 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (bomba), `dati/serata-actions.jsonl` |
| Banco | quattro telefoni, regia, TEST LOCALE |

## Cosa è stato eseguito

- Round BOMBA dal TEST LOCALE: lettura argomento, caselle, turni, scoppio.
- Campagna completa, screenshot, layout, stile, frame.
- Serata: 30 letture di stato e 30 scelte di casella del bot.

## Bug

### BUG-BOMBA-01 — MEDIA — FLUSSO — CORRETTO
**Dove:** TV/telefono · **Riproduzione:** 1/1.

**Passi:** avviare BOMBA subito dopo AZZARDO.

**Atteso:** la TV mostra la scena Bomba con i turni e i telefoni sono pronti.

**Osservato:** per ~8 s la TV mostra «💣 BOMBA / TOCCA A — / 0s / Tabellone in arrivo… / CASCELLE 0/0 USATE» e i telefoni sono ancora su AZZARDO. Poi compare «TOCCA A BOREALE» con il conto alla rovescia (27 s) e il telefono passa a BOMBA. La finestra morta è di ~8 s e il tabellone «0/0» è un valore transitorio fuorviante.

**Evidenza:** `dati/campagna.json` → `bomba.fasi[0..4]`; screenshot `img/bomba/fase01-tv-1280x720.png`.

**Correzione (9/12):** la modalità espone `preload()`: la TV chiede il tabellone appena monta la scena, durante l'intro, e mette il server in pausa. Al via del round fa `resume()` invece di un secondo `start()`, così la lettura dei 30 s non perde secondi. Se `resume()` fallisce per rete, riprova fino a 3 volte (attese 250 e 500 ms); se fallisce ancora, `start()` crea un tabellone nuovo e la lettura riparte, così il round non resta in pausa. Se l'apertura si annulla durante il retry, il via si ferma; se arriva una pausa della sala, aspetta `onResume()` senza forzare il server. La scena non mostra più «TOCCA A —», il timer o «0 / 0»: finché il tabellone non c'è, dice «TABELLONE IN ARRIVO / PREPARAZIONE DELLE CASELLE» con la barra paper/ink.

Se l'apertura si annulla, non parte nessun reset: né da `onStop` né da `runPreload()`. Un reset lento potrebbe arrivare dopo lo start del round successivo e cancellarlo. Una risposta di preload che arriva dopo l'annullamento viene ignorata; il tabellone preparato resta sul server e il prossimo `start()` lo sostituisce.

Ogni start porta anche il `roundIndex` del round della scaletta. Il server lo salva nel tabellone e ignora uno start con indice inferiore al round corrente, restituendo lo stato già aperto. Così una richiesta partita prima dell'annullamento non può sostituire il round nuovo; lo stesso indice può invece ripartire nel fallback.

**Verifica (9/12):** Bomba avviata subito dopo un round precedente, due telefoni. Il tabellone vero compare a **4,66 s** (prima 11,8 s, **−7,2 s**), con «TOCCA A ANNA», «30s» e «LEGGI L'ARGOMENTO · SI PARTE FRA 30s»; nessun «0 / 0», nessun «TOCCA A —», nessun timer finto. Al via la lettura parte da 30 s e il telefono passa a `VOTING` con «Tocca una casella al tuo turno». Con la risposta del server ritardata di 6 s, la schermata di preparazione resta pulita (`.bb-loading`, nessun `.bb-clock`, nessuna cella). Backend `BombaTwoRoundsTest` **3/3**: start vecchio ignorato dal servizio e `roundIndex` passato dal controller. Unit Bomba **20/20**, inclusi retry riuscito, fallback dopo tre errori, stop e pausa durante il retry o il resume in volo, cleanup con preload lento e nessun reset da `onStop` o `runPreload`; build frontend verde. Il fallimento di rete è simulato nel test, non su una rete vera.

**Evidenza dopo il fix:** `img/bomba/board-during-intro-tv-1280x720.png`, `img/bomba/reading-after-intro-tv-1280x720.png`, `img/bomba/reading-after-intro-tel-390x844.png`, `img/bomba/loading-fix-tv-1280x720.png`.

### BUG-BOMBA-02 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** 22 nodi sotto i 40 px (nomi, «CASCELLE», timer). La scena non ha scroll né overflow.

**Stato:** aperto. La schermata di preparazione del fix BUG-BOMBA-01 usa 14–20 px solo per kicker e didascalia mono; il difetto tipografico del tabellone vero resta da valutare a parte.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Argomento e caselle mostrati in TV | OK |
| Turno con nome della squadra e countdown | OK |
| Telefono: «Tocca una casella al tuo turno» | OK |
| Scoppio: −500 a DELFINO e ATLANTE (da −1962 a −2462, da −3168 a −3668) | OK, coerente con il malus |
| 30 scelte di casella del bot accettate in serata | OK |
| Frame TV: 0 frame > 50 ms su 240, long task 0 | OK |
| Layout senza scroll a tutte le risoluzioni | OK |
| Console senza errori | OK |

## Non verificato / non verificabile

- **Tabellone completo, turni di tutte e quattro le squadre, rivelazione delle risposte:** la campagna ha catturato solo lettura e countdown; il malus prova che almeno due turni sono avvenuti, ma il reveal non è stato visto.
- **Scoppio immediato alla prima casella e tempo residuo:** non misurato.
- **Quattro telefoni che scelgono quasi insieme:** non misurato.
- **Audio dello scoppio:** file presente, ma non ascoltato in browser (vedi AUDIO.md).
