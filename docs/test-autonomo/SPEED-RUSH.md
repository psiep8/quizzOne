# SPEED RUSH — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:43–23:35 |
| Fix | 9 dicembre 2026 — BUG-SPEED-01 chiuso (badge spostata da BUG-TRASV-02) |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (speed-rush), `dati/serata-actions.jsonl` |
| Banco | quattro telefoni, regia, TEST LOCALE |

## Cosa è stato eseguito

- Round SPEED_RUSH con quattro squadre, griglia di partenza, rete di sicurezza 150 s e conto alla rovescia 20 s al primo arrivo, attività «INTRUSO» sul telefono.
- Campagna completa, screenshot TV/telefono, layout, stile, frame.
- Serata: 90 task bot accettati, 3 task invalidi respinti, 3 avvii con 409.

## Bug

### BUG-SPEED-01 — MEDIA — VISIVO — CORRETTO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** il badge «● TV» copre la card del timer in alto a destra («0s AL TRAGUARDO» / «90s»): il numero resta sotto il badge. Stesso difetto di Timeline/Tennis (vedi `STILE.md`).

**Evidenza:** screenshot `img/speed-rush/fase02-tv-1280x720.png`.

**Causa e correzione (9 dicembre 2026).** È lo stesso badge globale di
BUG-TRASV-02: ora sta nella fascia alta a 16 px, sopra la scena. **Verifica:**
round Speed Rush vero a 1280×720; badge x=1096..1264, y=16..39; timer
x=1107..1241, y=110..173; nessuna sovrapposizione.

### BUG-SPEED-02 — MEDIA — FLUSSO — CHIUSO (duplicato di BUG-TRASV-01)
**Dove:** TV/telefono · **Riproduzione:** 1/1.

**Passi:** avviare SPEED RUSH subito dopo ARENA, senza aspettare la chiusura del round.

**Atteso:** i telefoni passano a Speed Rush e la prima risposta fa partire la corsa.

**Osservato:** per ~9 s la TV mostra «0s AL TRAGUARDO / IN ATTESA DELLE SQUADRE / GRIGLIA DI PARTENZA» e i telefoni restano su ARENA, con la striscia «Risposta Arena non confermata…». Solo dopo 9 s il telefono passa a SPEED_RUSH e il timer parte. Chi tocca durante l'attesa non fa partire nulla.

**Evidenza:** `dati/campagna.json` → `speed-rush.fasi[0..4]`; screenshot `img/speed-rush/fase02-tv-1280x720.png`, `img/speed-rush/fase02-tel-390x844.png`.

**Chiusura verificata (9 dicembre 2026):** è lo stesso difetto di BUG-TRASV-01. `ROUND_INTRO` porta i telefoni al gioco nuovo prima della scena; BUG-ARENA-02 cancella anche la striscia «Risposta Arena non confermata» al cambio round. E2E `transizioni.spec.ts`: SPEED_RUSH dopo Arena, `questionType` del telefono aggiornato **13 ms** dopo il round nuovo, nessun testo del gioco vecchio.

### BUG-SPEED-03 — BASSA — FLUSSO
**Dove:** server · **Riproduzione:** 3/3 nella serata simulata.

**Osservato:** `speed-rush start 409` per tre occorrenze: il comando di avvio viene rifiutato con 409 quando il round precedente non è ancora chiuso. Il bot prosegue, ma l'avvio non è idempotente.

**Evidenza:** `dati/serata.log`; `dati/serata-summary.json` → `byLabel['speed-rush-start'] = 3`.

### BUG-SPEED-04 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** 17 nodi sotto i 40 px (POS, SQUADRA, PISTA, FATTO, percentuali). Nessuno scroll.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Quattro squadre in griglia con lettere A/B/C/D | OK |
| Timer 150 s di rete di sicurezza e 20 s di conto alla rovescia al primo arrivo | OK |
| Attività «INTRUSO» sul telefono («Tocca l'intruso 🍋🍎🍎🍎») | OK |
| 90 task validi accettati in serata; 3 task invalidi respinti | OK |
| Nessun frame > 50 ms su 241, long task 0 | OK |
| Layout senza scroll a tutte le risoluzioni | OK |
| Console senza errori gravi | OK |

## Non verificato / non verificabile

- **Vittoria, traguardo e punti:** nessuna squadra ha completato la corsa (punteggi invariati); il traguardo non è stato osservato.
- **Spam di tap, latenza 300 ms, 3G, offline 5 s:** non provati.
- **Confronto posizione TV/telefono:** la TV mostra la classifica, ma nessuna corsa è avanzata: confronto non eseguibile.
- **Memoria su 40 round:** il test di crescita memoria non è stato eseguito.
