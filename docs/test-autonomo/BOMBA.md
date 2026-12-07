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

### BUG-BOMBA-01 — MEDIA — FLUSSO
**Dove:** TV/telefono · **Riproduzione:** 1/1.

**Passi:** avviare BOMBA subito dopo AZZARDO.

**Atteso:** la TV mostra la scena Bomba con i turni e i telefoni sono pronti.

**Osservato:** per ~8 s la TV mostra «💣 BOMBA / TOCCA A — / 0s / Tabellone in arrivo… / CASCELLE 0/0 USATE» e i telefoni sono ancora su AZZARDO. Poi compare «TOCCA A BOREALE» con il conto alla rovescia (27 s) e il telefono passa a BOMBA. La finestra morta è di ~8 s e il tabellone «0/0» è un valore transitorio fuorviante.

**Evidenza:** `dati/campagna.json` → `bomba.fasi[0..4]`; screenshot `img/bomba/fase01-tv-1280x720.png`.

### BUG-BOMBA-02 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** 22 nodi sotto i 40 px (nomi, «CASCELLE», timer). La scena non ha scroll né overflow.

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
