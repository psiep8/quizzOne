# TIMELINE — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:39–23:35 |
| Fix | 9 dicembre 2026 — BUG-TIMELINE-01 chiuso; BUG-TIMELINE-05 corretto a 1280×720 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (timeline), `dati/serata-actions.jsonl` |
| Banco | quattro telefoni, regia, TEST LOCALE |

## Cosa è stato eseguito

- Round TIMELINE dal TEST LOCALE: 8 carte da ordinare, trascinamento sul telefono, timer.
- Campagna completa, screenshot TV/telefono, misure di layout e stile.
- Serata simulata: 3 occorrenze di TIMELINE; il bot ha saltato 3/3 perché `roundId/items` non erano nello stato letto (`timeline: roundId/items mancanti, salto`).

## Bug

### BUG-TIMELINE-01 — MEDIA — VISIVO — CORRETTO
**Dove:** TV · **Riproduzione:** 1/1 (visibile in tutte le schermate).

**Passi:** avviare TIMELINE dal TEST LOCALE e guardare l'angolo in alto a destra.

**Atteso:** le 8 carte e le categorie sono tutte leggibili.

**Osservato:** il badge di connessione «● TV» (168 px, sempre presente) copre la card della categoria in alto a destra; la card sotto si vede solo a metà. Il badge non è un elemento di debug: è il `app-connection-badge` della TV.

**Evidenza:** screenshot `img/timeline/fase02-tv-1280x720.png`; `game.component.html` riga 73 (`app-connection-badge`).

**Chiusura (9 dicembre 2026).** La badge «● TV» sta nella fascia alta a 16 px: misura 168×23 px, da y=16 a y=39. La testata Timeline parte a y=130 e le carte a y=274, quindi nessun testo entra nel rettangolo della badge. Verificato con quattro telefoni e 8 carte a 1280×720: screenshot `img/timeline/badge-check-tv-1280x720.png`.

### BUG-TIMELINE-02 — ALTA — FLUSSO — CORRETTO
**Dove:** client della serata simulata · **Riproduzione:** 3/3 nella serata simulata.

**Passi:** far girare una serata con `ROUNDS_MODE=serata` e arrivare a un round TIMELINE; il client bot legge lo stato del round e cerca `roundId` e `items`.

**Atteso:** lo stato espone `roundId` e le carte da ordinare, come per gli altri giochi.

**Osservato:** `timeline: roundId/items mancanti, salto` per 3 volte su 3. Il round parte in TV ma il bot non riceve i dati per giocarlo. Non ho potuto verificare se è un buco dell'API o del client di simulazione: **IPOTESI** (il gioco dal TEST LOCALE funziona e mostra le carte). Da riprodurre con un client vero.

**Evidenza:** `dati/serata.log` (3 righe `timeline: roundId/items mancanti, salto`); `dati/serata-summary.json` → `byLabel.timeline-round = 3`.

**Causa:** il client della simulazione leggeva `/current-round` una volta a 3 s dall'ordine di partenza. La TV apre il round dopo il reveal del tipo, quindi in quel momento l'API risponde **404** (non un payload senza `roundId`). Con una TV vera: 404 a 0,5 s e 3 s, poi **200 con `roundId` e 8 carte** a round aperto. L'API era corretta; il difetto era nel client, che saltava il round senza riprovare.

**Stato 8/12:** corretto. `full-match.mjs` ora usa `waitForTimelineRound`: rilegge fino a 20 s finché il round ha `roundId` e almeno due carte, poi manda gli ordini. Test unitari in `scripts/sim/timeline-round.test.mjs` (3/3). La serata completa non è stata rigiocata; la prova con TV vera conferma la risposta 200 e le 8 carte.

### BUG-TIMELINE-03 — BASSA — VISIVO
**Dove:** TV/telefono · **Riproduzione:** 1/1.

**Osservato:** 24 nodi TV sotto i 40 px (etichette delle carte, «0s», badge) e 5–7 nodi telefono sotto i 16 px («ROUND 1/40», «MANUALE», «Trascina…»). Nessuno scroll.

### BUG-TIMELINE-04 — BASSA — FLUSSO
**Dove:** telefono · **Riproduzione:** 1/1 al cambio gioco.

**Osservato:** all'avvio il telefono resta su WHEEL_OF_FORTUNE con «ROUND FINITO / IN PAUSA» per ~9 s mentre la TV è già su TIMELINE (BUG-TRASV-01).

### BUG-TIMELINE-05 — MEDIA — VISIVO — CORRETTO
**Dove:** TV · **Riproduzione:** 1/1 con 8 carte lunghe a 1280×720.

**Osservato:** con otto carte lunghe la griglia va su quattro righe e la legenda «8 CARTE = 8 POSIZIONI» finisce sotto il tetto di 80vh: si vede solo la metà alta del testo.

**Causa e correzione (9 dicembre 2026).** `.question-area` limita la scena a 80vh (576 px a 720p). Per TIMELINE la scena ora usa `calc(100vh - 72px)`, senza cambiare carte, bordi o tipografia. La legenda resta dentro anche nel caso peggiore di quattro righe. Verificato a 1280×720 con 8 carte a larghezza massima: screenshot `img/timeline/legend-after-tv-1280x720.png`.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Avvio TEST LOCALE e round Timeline | OK |
| Otto carte mostrate in TV con categorie | OK |
| Telefono con le carte da trascinare, senza scroll | OK |
| Timer del round visibile in TV | OK |
| Layout 1280×720 e tre risoluzioni telefono | OK |
| Legenda intera a 720p con 8 carte su quattro righe | OK (`img/timeline/legend-after-tv-1280x720.png`) |
| Stile: nessun gradiente/blur/radius fuori tema | OK (scanner) |
| Nessuna soluzione nei payload dei telefoni | OK |

## Non verificato / non verificabile

- **Punteggio Timeline:** la campagna non ha assegnato punti (delta 0 su tutti); la regia non ha dato un verdetto di ordine. Non è una prova di punteggio.
- **Serata completa dopo il fix:** non rigiocata. La lettura con TV vera dà 200 con `roundId` e 8 carte; il client ora aspetta il round invece di leggerlo a 3 s.
- **Due squadre che giocano insieme / trascinamento reale:** solo un telefono ha trascinato; la matrice simultanea non è provata.
