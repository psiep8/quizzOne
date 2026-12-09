# ARENA — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:42–23:35 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (arena), `dati/serata-actions.jsonl` |
| Banco | quattro telefoni, regia, TEST LOCALE |

## Cosa è stato eseguito

- Round ARENA con quattro squadre, domande vero/falso, risposte giuste e sbagliate, cerchio che si chiude.
- Campagna completa, screenshot, layout, stile, frame.
- Serata: 40 domande bot, 2 tentativi di risposta incrociata (respinti).

## Bug

### BUG-ARENA-01 — MEDIA — STILE — CORRETTO
**Dove:** TV · **Riproduzione:** 1/1.

**Passi:** avviare ARENA e ispezionare il campo di gioco.

**Atteso (AGENTS.md):** niente glow, niente ombre morbide, niente gradienti liberi; solo token `--grad-*` su fondi/superfici.

**Osservato:** il campo `.arena-battlefield` ha `border-radius: 50%`, `box-shadow: rgba(0,0,0,0.5) 0 0 50px inset` (ombra morbida interna, 50 px di blur) e un `linear-gradient(rgba(255,255,255,…))`. C'è un elemento `.circle-glow` e un alone radiale. Sono esattamente le tre cose vietate dal linguaggio (glow, blur, gradiente non token) su una superficie che non è un oggetto fisico.

**Correzione (9 dicembre 2026).** Il look originale resta: chip a pillola, etichette arrotondate, colori delle squadre e campo circolare. Sono stati tolti solo gli effetti vietati: l'alone `.circle-glow`, le ombre con blur (campo, cerchio, centro, gettone, etichetta), il `backdrop-filter` e i due gradienti CSS della griglia. La griglia ora è un disegno SVG con lo stesso segno. La scena è stata fotografata a 1280×720.

**Verifica (9 dicembre 2026):** `arena.component.spec.ts` 6/6; `npm run audit:design` non segnala più Arena fra gli anti-pattern (restano i due casi preesistenti in `remote.component.css`); screenshot reale a 1280×720 in `img/arena/dopo-fix-tv-1280x720.png`.

**Evidenza:** `dati/campagna.json` → `arena.style.blurryShadow` e `arena.style.radius`; screenshot `img/arena/fase02-tv-1280x720.png`.

### BUG-ARENA-02 — MEDIA — TESTO/FLUSSO — CORRETTO
**Dove:** telefono · **Riproduzione:** 1/1.

**Passi:** rispondere ad Arena quando il round sta chiudendosi; poi avviare SPEED RUSH.

**Atteso:** l'errore della risposta svanisce quando il round cambia.

**Osservato:** il telefono mostra per tutto il round successivo la striscia rossa «Risposta Arena non confermata: premi una risposta per ritentare «VERO»», anche se la TV è già su SPEED RUSH e la domanda Arena non esiste più. Il messaggio è un'azione impossibile.

**Correzione (9 dicembre 2026).** `invalidateArenaQuestion()` azzera la striscia quando la domanda Arena non esiste più; `ROUND_INTRO` e `ROUND_ENDED` passano da lì. Il nuovo round non eredita più un errore che riguarda una domanda chiusa.

**Verifica:** nuovo caso in `remote.component.spec.ts` («il round nuovo cancella la striscia di errore Arena del round vecchio»), 1/1.

**Evidenza:** screenshot `img/speed-rush/fase02-tel-390x844.png`; `dati/campagna.json` → `speed-rush.fasi[0..2].phone.text`.

### BUG-ARENA-03 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** 11 nodi sotto i 40 px; timer «0s» e «IN GARA: 0» per i primi ~6 s mentre i telefoni sono ancora sul gioco precedente. Nessuno scroll.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Quattro squadre in gara dopo il primo tap | OK (IN GARA: 4) |
| Timer 129 s e cerchio che si chiude | OK |
| +10 a risposta corretta: delta +10/+50/+50/+10 coerenti con 1/5/5/1 risposte giuste | OK |
| Posizioni ▲/▼ aggiornate in TV | OK |
| Telefono: domande vero/falso, «Rispondi per restare dentro» | OK |
| Risposta incrociata (Anna come Bruno) respinta con 403 | OK (serata) |
| Layout senza scroll a tutte le risoluzioni | OK |
| Frame TV: 0 frame > 50 ms, long task 0 | OK |

## Non verificato / non verificabile

- **Eliminazione, cerchio finale, piazzamento +1000/+500/−300:** la campagna si è fermata a 129 s con tutti in gara; il piazzamento non è stato osservato.
- **Retry 150 ms sotto latenza / tap spam:** non provati.
- **Due risposte contemporanee:** la serata ha inviato 40 domande, ma non ho misurato l'ordine di arrivo simultaneo.
