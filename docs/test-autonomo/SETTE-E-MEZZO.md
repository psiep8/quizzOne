# SETTE E MEZZO — collaudo autonomo

> **Regole corrette il 10 dicembre 2026 (Q-TRASV-19).** Una carta a testa:
> banco coperto, sfidante scoperto. Il mazzo è quello vero da 40 carte, uno per
> tutta la scena bonus: le carte uscite restano fuori e il mazzo si rimescola
> solo quando è finito. Il banco non si ferma più a 4 e mezzo: pesca finché non
> batte lo sfidante, anche contro un 7 e mezzo (pareggia o sballa).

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

### BUG-SETTE-01 — MEDIA — TESTO — CORRETTO
**Dove:** TV · **Riproduzione:** 1/1 all'avvio.

**Passi:** avviare SETTE E MEZZO e leggere il titolo della prima schermata.

**Atteso:** il titolo del bonus è «SETTE E MEZZO».

**Osservato:** la TV apre con **«🃏 BLACK JACK CONTRO IL BANCO»**, poi alla schermata successiva diventa «🃏 SETTE E MEZZO». Un titolo di un gioco che non esiste più (il Black Jack è stato rimosso) resta come stato iniziale. Chi guarda la TV per due secondi crede che sia Black Jack.

**Correzione (9 dicembre 2026).** `SetteEMezzoTavolo.isSette()` ora considera Sette e Mezzo anche lo stato iniziale vuoto; solo un payload `type: 'BLACKJACK'` esplicito tiene la vecchia veste. La prima schermata dice subito «SETTE E MEZZO» e «IL BANCO DEVE BATTERVI».

**Verifica:** nuovo caso in `sette-e-mezzo-tavolo.component.spec.ts` («prima del primo stato dice SETTE E MEZZO, non il vecchio Black Jack»), 6/6.

**Evidenza:** screenshot `img/sette-e-mezzo/fase01-tv-1280x720.png`; `dati/campagna.json` → `sette-e-mezzo.fasi[0].tvText`.

### BUG-SETTE-02 — BASSA — VISIVO — CORRETTO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** «TAVOLO 0 / 0» e «IL BANCO · TV — IN ATTESA / GETTONI 250 / ? ? —» all'avvio, prima che i tavoli siano registrati. Poi «TAVOLO 1 / 4». Il denominatore 0 è uno stato transitorio fuorviante.

**Correzione (9 dicembre 2026).** Con il totale non ancora noto la TV scrive «TAVOLO IN PREPARAZIONE»; il contatore compare solo dal primo stato pubblicato.

**Verifica:** caso «conta i tavoli solo quando il totale è noto» in `sette-e-mezzo-tavolo.component.spec.ts`, 6/6.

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
