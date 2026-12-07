# SETTE E MEZZO — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:50–23:35 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (sette-e-mezzo), `dati/serata-actions.jsonl` |
| Banco | quattro telefoni, regia, TEST LOCALE |

## Cosa è stato eseguito

- Bonus SETTE E MEZZO dal TEST LOCALE: quattro tavoli, banco, carte, «STAI!», «SBALLA», «PERDE», classifica con +500 a CENTAURO.
- Campagna completa, screenshot, layout, stile.
- Serata: 5 avvii del bonus.

## Bug

### BUG-SETTE-01 — MEDIA — TESTO
**Dove:** TV · **Riproduzione:** 1/1 all'avvio.

**Passi:** avviare SETTE E MEZZO e leggere il titolo della prima schermata.

**Atteso:** il titolo del bonus è «SETTE E MEZZO».

**Osservato:** la TV apre con **«🃏 BLACK JACK CONTRO IL BANCO»**, poi alla schermata successiva diventa «🃏 SETTE E MEZZO». Un titolo di un gioco che non esiste più (il Black Jack è stato rimosso) resta come stato iniziale. Chi guarda la TV per due secondi crede che sia Black Jack.

**Evidenza:** screenshot `img/sette-e-mezzo/fase01-tv-1280x720.png`; `dati/campagna.json` → `sette-e-mezzo.fasi[0].tvText`.

### BUG-SETTE-02 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** «TAVOLO 0 / 0» e «IL BANCO · TV — IN ATTESA / GETTONI 250 / ? ? —» all'avvio, prima che i tavoli siano registrati. Poi «TAVOLO 1 / 4». Il denominatore 0 è uno stato transitorio fuorviante.

**Evidenza:** `dati/campagna.json` → `sette-e-mezzo.fasi[0].tvText`.

### BUG-SETTE-03 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** 11 nodi sotto i 40 px; nessuno scroll.

### BUG-SETTE-04 — BASSA — FLUSSO
**Dove:** telefono · **Riproduzione:** 1/1.

**Osservato:** durante i turni degli altri tavoli il telefono mostra «Mano di DELFINO: guarda la TV» e non offre alcuna azione; il tavolo CENTAURO vince +500 senza che il suo telefono abbia mai mostrato «STAI / CARTA». **IPOTESI:** il pulsante è sotto la piega o il turno è gestito solo dalla regia. Da riprodurre con un telefono reale.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Quattro tavoli registrati (1/4 … 4/4) | OK |
| Mani, banco, «STAI!», «SBALLA», «PERDE» | OK |
| Punteggio: CENTAURO +500 (vittoria), perdenti 0 | OK, coerente con `BONUS_SCORING` |
| Classifica del bonus | OK |
| Fine bonus e ritorno alla lobby | OK |
| Layout senza scroll a tutte le risoluzioni | OK |
| Console senza errori | OK |

## Non verificato / non verificabile

- **Scelta «CARTA o STAI» dal telefono:** non osservata; il turno del giocatore è stato gestito dalla regia/bot.
- **Sette e mezzo naturale (+1000):** non ottenuto.
- **Pareggio col banco:** non provato.
- **Quattro tavoli che agiscono quasi insieme:** non misurato.
