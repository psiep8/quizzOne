# INDOVINA CHI (IMAGE_BLUR) — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:36–23:35 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (indovina-chi), `dati/mirati-prenotazioni.json` |
| Banco | quattro telefoni Playwright, regia abbinata, TEST LOCALE |

## Cosa è stato eseguito

- Quattro manche reali (arte/letteratura/storia/scienza, sport/motori, …) con un telefono che prenota e la regia che dà «sbagliato», gli altri in attesa.
- Campagna completa, misure di layout e stile, screenshot per lobby, domanda, reveal.
- Prova mirata di prenotazione (`mirati.spec.ts`): quattro manche, quattro telefoni.

## Bug

### BUG-INDOVINA-01 — ALTA — VISIVO — CORRETTO
**Dove:** TV · **Riproduzione:** 4/4 manche, 2/2 risoluzioni TV.

**Passi:** avviare IMAGE_BLUR dal TEST LOCALE e guardare la TV.

**Atteso:** la TV mostra la foto della celebrità (sfocata) con gli indizi.

**Osservato:** al posto della foto c'è un riquadro con «IMMAGINE NON DISPONIBILE» e un punto interrogativo. L'asset non è presente nel build locale; il fallback funziona ma il gioco resta senza la sua immagine principale. Le 4 manche sono giocabili solo con gli indizi testuali.

**Evidenza:** screenshot `img/indovina-chi/fase01-tv-1280x720.png`; `dati/campagna.json` → `indovina-chi.fasi[0].tvText` contiene «IMMAGINE NON DISPONIBILE».

**Correzione (8 dicembre 2026):** la banca volti copriva solo gli ambiti 2–4 (39 foto su 248 persone), quindi l'ambito 1 non aveva immagini e il pool sceglieva anche chi non ne aveva una. `scripts/banche/genera-volti.mjs` ha recuperato i 210 volti mancanti (banca a 249, nessuna persona con indizi senza foto) e `celebrityPayload` ora esclude chi non ha la foto locale quando la banca è installata. Verificato con `ImageBlurManchePayloadTest` (5 test, 0 rossi) e con la foto del manuale, che mostra il volto reale al posto del segnaposto.

### BUG-INDOVINA-02 — MEDIA — FLUSSO — CORRETTO
**Dove:** telefono · **Riproduzione:** 1/1.

**Passi:** nella manche 1, prenotare con un telefono e far dare «sbagliato» dalla regia.

**Atteso:** il telefono mostra l'esito e resta fuori dalla manche con un messaggio chiaro.

**Osservato:** il telefono mostra «❌ HAI SBAGLIATO! Sei fuori da questo round», corretto; ma resta in quello stato anche alla manche 4 (per ~80 s) mentre la TV è già alla manche 4 e gli altri telefoni possono prenotare. Non c'è un cartellino «in attesa della prossima manche» distinto dall'errore. Il telefono è corretto nella sostanza (lockout), confuso nella forma.

**Evidenza:** `dati/campagna.json` → `indovina-chi.fasi[3..7].phone.text`; screenshot `img/indovina-chi/fase04-tel-390x844.png`.

**Correzione (9 dicembre 2026):** il cartellino «HAI SBAGLIATO» resta solo nella manche in cui il verdetto è arrivato. Quando `SHOW_QUESTION` apre una manche nuova, il telefono azzera `isBlocked` e riporta lo stato da `BLOCKED_ERROR` a `VOTING`; il pulsante PRENOTATI torna vivo. Un annuncio ripetuto della stessa manche non azzera un lockout già ricevuto. **Verifica:** caso dedicato in `remote.component.spec.ts`, 179/179.

### BUG-INDOVINA-03 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** 13 nodi di testo sotto i 40 px (indizi, «INDIZIO 1/4», «+500 PT», badge «TV»). Nessuno scroll, nessun elemento fuori viewport.

**Evidenza:** `dati/campagna.json` → `indovina-chi.layoutTv1280.smallText`.

### BUG-INDOVINA-04 — BASSA — VISIVO
**Dove:** telefono · **Riproduzione:** 4/4.

**Osservato:** nome squadra troncato («BOR…» per BOREALE) a 390 px e testo secondario a 9–13 px. Nessuno scroll.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Avvio TEST LOCALE e quattro manche | OK |
| Prenotazione dal telefono: il pulsante registra un solo vincitore | OK (1 manche, campagna) |
| Regia «sbagliato»: telefono bloccato con messaggio esplicito | OK |
| Altri telefoni restano in attesa durante la manche | OK |
| Passaggio alla manche successiva e sblocco della prenotazione | OK |
| Fallback immagine: nessun crash, testo alternativo leggibile | OK |
| Layout senza scroll a 1280×720, 390×844, 360×640, 320×568, 412×915 | OK |
| Console senza errori JS; nessuna soluzione nei payload dei telefoni | OK |

## Non verificato / non verificabile

- **Immagine reale della celebrità:** NON VERIFICABILE: asset assente nel build locale. Non ho potuto misurare il blur iniziale (40 px dichiarato) sull'immagine vera.
- **Due squadre prenotano quasi insieme:** la prova mirata non ha registrato due prenotazioni contemporanee (`prenotato:false` in 4/4 manche, banco fermato sulla Ruota).
- **Punteggi puliti:** le manche della campagna sono state influenzate dai verdetti automatici del banco (confirma giusto/sbagliato in rapida sequenza): i delta (−1233, −1712, −1756, −2378) non sono una misura valida delle regole ±500 scalate. Da rifare con verdetti umani.
