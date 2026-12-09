# BIGLIE — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:47–23:35 |
| Fix | 8 dicembre 2026 — BUG-BIGLIE-01 corretto e misurato (`biglie-frame.spec.ts`); 9 dicembre 2026 — BUG-BIGLIE-02 corretto |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (biglie), `dati/serata-actions.jsonl` |
| Banco | quattro telefoni, regia, TEST LOCALE |

## Cosa è stato eseguito

- Round BIGLIE dal TEST LOCALE: scelta della biglia in ordine sorteggiato, due gare, punteggi cumulativi.
- Campagna completa con misura frame a CPU 4×, screenshot, layout, stile.
- Serata: 30 azioni bot.

## Bug

### BUG-BIGLIE-01 — ALTA — PRESTAZIONI — CORRETTO
**Dove:** TV · **Riproduzione:** 1/1 (misura strumentata, CPU 4×).

**Passi:** avviare BIGLIE a 1280×720 con CPU 4× e campionare i frame per 4 s.

**Atteso:** `framesOver50 = 0` (vincolo N-10b del progetto).

**Osservato:** **27 frame su 27 oltre 50 ms**, **26 su 27 oltre 100 ms**, frame peggiore **184 ms**, **26 long task per 3.902 ms** totali. La scena è di fatto a scatti: la pista non è fluida e la TV perde il ritmo della gara. È il peggior risultato di tutti i giochi misurati.

**Evidenza:** `dati/campagna.json` → `biglie.perf`; screenshot `img/biglie/fase02-tv-1280x720.png`.

**Causa e correzione (8 dicembre 2026).** A ogni frame la TV ricomponeva la
pista da zero: due `edgePoints` su 2025 nodi, un `Path2D` per il fondo e altri
tre per centro e bordi, i cordoli, 150 sassolini, gradienti nuovi per cielo,
terreno e ogni biglia, poi Matter con 1253 corpi. Ora la parte ferma della
pista (fondo, bordi, sassolini, cordoli, ostacoli e interazioni statiche) è
composta una volta in un livello fuori schermo e incollata 1:1 nella sola
porzione inquadrata; cielo, alone e terreno sono un solo blit; le colline si
riempiono in un tracciato per strato e le sfere sono sprite in cache. Onde,
ostacoli mobili e porte restano disegnati a ogni frame perché si muovono. Il
passo dei muri e la frequenza dello stato TV sono rimasti quelli di prima: una
prova A/B senza le due modifiche non ha cambiato la misura.

**Verifica:** `e2e/biglie-frame.spec.ts` (nuovo, `@frame`, CPU 4×, 1280×720,
quattro scelte vere; i quattro telefoni di prova chiudono dopo la scelta,
perché in serata stanno su altri dispositivi): **164–176 frame in 4 s, massimo
34 ms, 0 oltre 50 ms, nessun long task**. Prima: 27/27 oltre 50 ms, peggiore
184 ms. Unit Biglie **76/76**. La prova A/B senza le due modifiche scartate
(passo dei muri 8, stato TV 4/s) ha dato gli stessi frame: non servono.

### BUG-BIGLIE-02 — MEDIA — TESTO/FLUSSO — CORRETTO
**Dove:** telefono · **Riproduzione:** 1/1.

**Passi:** avviare BIGLIE e guardare il telefono nei primi 10 s.

**Atteso:** il telefono dice «In attesa della scelta della biglia».

**Osservato:** il telefono mostra «ROUND FINITO GUARDA LA TV» e «Prossima gara in…» mentre la TV è già dentro BIGLIE. Il messaggio «ROUND FINITO» è falso e resta per ~7 s, fino alla schermata di scelta.

**Evidenza:** `dati/campagna.json` → `biglie.fasi[0..3].phone.text`; screenshot `img/biglie/fase03-tel-390x844.png`.

**Causa e correzione (9 dicembre 2026).** Il timbro è globale e lo spegneva
solo il `START_VOTING` della TV; il primo `BIGLIE_STATE` lasciava il round
precedente chiuso. Ora ogni stato della gara azzera `roundClosed`. La fase
`INTRO` dice «In attesa della scelta della biglia» invece di «Prossima gara in
arrivo».

**Verifica:** unit `remote.component.spec.ts` **178/178**; sonda E2E con due
telefoni e stato Biglie vero: timbro forzato a schermo, poi azzerato dallo
stato, testo corretto a 390×844.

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
- **Frame a CPU 1×:** la misura vale a CPU 4× (vincolo N-10b); la resa a 60 Hz su una TV vera non è stata misurata.
