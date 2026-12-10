# CAVALLO DI BATTAGLIA — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:51–23:35 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (cavallo), `dati/serata-actions.jsonl` |
| Banco | quattro telefoni, regia, TEST LOCALE |

## Cosa è stato eseguito

- Bonus CAVALLO dal TEST LOCALE: voto della categoria (Storia), otto domande flash, 60 s, tabellone «GIUSTE / TOTALI», classifica finale.
- Campagna completa, screenshot, layout, stile.
- Serata: 5 voti categoria e 5 risposte bot.

## Bug

### BUG-CAVALLO-01 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** 2 nodi sotto i 40 px e nessuno scroll; la scena è leggibile. Il tabellone «IN DIRETTA» mostra «0/8» anche subito dopo una risposta esatta (F4: «Risposta esatta… AGGIORNATO 3 BOREALE 0/8»), poi si allinea a 3/8. È un aggiornamento in ritardo di ~2 s, non un punteggio sbagliato.

**Evidenza:** `dati/campagna.json` → `cavallo.fasi[3..5].tvText`; screenshot `img/cavallo/fase04-tv-1280x720.png`.

### BUG-CAVALLO-02 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** la classifica finale mostra le posizioni «4 CENTAURO 2/8», «1 BOREALE 3/8», «1 DELFINO 3/8», «1 ATLANTE 3/8»: tre primi a pari merito e un quarto. La regola dice «a pari merito chi ha finito prima», quindi il 4° posto del giocatore con 2/8 è coerente, ma i tre «1» con lo stesso punteggio non spiegano chi ha vinto il premio del bar.

**Stato:** risolto. Il tabellone mantiene le posizioni condivise (1, 1, 1) ma evidenzia un solo vincitore e il footer TV dice `VINCITORE: …` con il motivo. A pari punti vince chi ha chiuso prima le otto domande; se nessuna le ha chiuse, la prima in elenco. Con zero risposte giuste il premio non viene assegnato. Test `N-56`.

**Evidenza:** `dati/campagna.json` → `cavallo.fasi[5].tvText`.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Voto della categoria dal telefono (Storia) | OK |
| Otto domande flash, 60 s | OK |
| Risposta esatta mostrata («Giuseppe Garibaldi») e passaggio immediato alla domanda dopo | OK |
| Tabellone «GIUSTE / TOTALI» per squadra | OK |
| Fine bonus e classifica finale | OK |
| Nessun punto assegnato dall'app (premio del bar), delta 0 | OK, coerente con `BONUS_CAVALLO` |
| Layout senza scroll a tutte le risoluzioni | OK |
| Console senza errori | OK |

## Non verificato / non verificabile

- **Otto domande complete per tutti:** la campagna si è fermata dopo ~60 s con 3/8 per tre squadre.
- **Parità e «chi ha finito prima»:** non provata.
- **Premio del bar:** gestito fuori dall'app, non verificabile.
