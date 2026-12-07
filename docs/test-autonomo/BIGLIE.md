# BIGLIE — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:47–23:35 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (biglie), `dati/serata-actions.jsonl` |
| Banco | quattro telefoni, regia, TEST LOCALE |

## Cosa è stato eseguito

- Round BIGLIE dal TEST LOCALE: scelta della biglia in ordine sorteggiato, due gare, punteggi cumulativi.
- Campagna completa con misura frame a CPU 4×, screenshot, layout, stile.
- Serata: 30 azioni bot.

## Bug

### BUG-BIGLIE-01 — ALTA — PRESTAZIONI
**Dove:** TV · **Riproduzione:** 1/1 (misura strumentata, CPU 4×).

**Passi:** avviare BIGLIE a 1280×720 con CPU 4× e campionare i frame per 4 s.

**Atteso:** `framesOver50 = 0` (vincolo N-10b del progetto).

**Osservato:** **27 frame su 27 oltre 50 ms**, **26 su 27 oltre 100 ms**, frame peggiore **184 ms**, **26 long task per 3.902 ms** totali. La scena è di fatto a scatti: la pista non è fluida e la TV perde il ritmo della gara. È il peggior risultato di tutti i giochi misurati.

**Evidenza:** `dati/campagna.json` → `biglie.perf`; screenshot `img/biglie/fase02-tv-1280x720.png`.

### BUG-BIGLIE-02 — MEDIA — TESTO/FLUSSO
**Dove:** telefono · **Riproduzione:** 1/1.

**Passi:** avviare BIGLIE e guardare il telefono nei primi 10 s.

**Atteso:** il telefono dice «In attesa della scelta della biglia».

**Osservato:** il telefono mostra «ROUND FINITO GUARDA LA TV» e «Prossima gara in…» mentre la TV è già dentro BIGLIE. Il messaggio «ROUND FINITO» è falso e resta per ~7 s, fino alla schermata di scelta.

**Evidenza:** `dati/campagna.json` → `biglie.fasi[0..3].phone.text`; screenshot `img/biglie/fase03-tel-390x844.png`.

### BUG-BIGLIE-03 — BASSA — FLUSSO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** la TV apre con «Gara 3/8» invece di «Gara 1/8» in un round appena avviato dal TEST LOCALE. **IPOTESI:** lo stato della gara viene ripreso da una sessione precedente invece di ripartire da zero; da confermare con due avvii consecutivi.

**Evidenza:** `dati/campagna.json` → `biglie.fasi[1..2].tvText`.

### BUG-BIGLIE-04 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** 5 nodi sotto i 40 px; la scena usa un gradiente di sfondo non token (`rgb(244,232,206)` è carta, il gradiente è un pattern). Nessuno scroll.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Scelta della biglia in ordine sorteggiato (4 telefoni) | OK |
| Biglia diversa per tavolo, mai condivisa | OK |
| Due gare e punteggi cumulativi: CENTAURO +250, BOREALE −400, DELFINO +500, ATLANTE −200 | OK (nei limiti delle regole) |
| Passaggio da una gara all'altra | OK |
| Layout senza scroll a tutte le risoluzioni | OK |
| Console senza errori | OK |

## Non verificato / non verificabile

- **Quattro round completi, 8 gare, classifica finale:** la campagna si è fermata alla scelta della prima biglia.
- **Punteggi esatti per posizione (500/…/−400):** i delta osservati sono compatibili ma non ho visto il traguardo di ogni gara; non posso attribuirli con certezza.
- **Frame dopo una correzione:** il bug prestazioni è misurato, non corretto (SOLO TEST).
