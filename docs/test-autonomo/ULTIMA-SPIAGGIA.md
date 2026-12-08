# ULTIMA SPIAGGIA — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:41–23:35 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (ultima-spiaggia), `dati/serata-actions.jsonl` |
| Banco | quattro telefoni, regia, TEST LOCALE |

## Cosa è stato eseguito

- Avvio dal TEST LOCALE subito dopo un round TENNIS ancora in corso; estrazione categoria, scelta del livello, timer.
- Campagna completa, screenshot TV/telefono, layout, stile.
- Serata simulata: 25 scelte di livello e 25 risposte del bot.

## Bug

### BUG-ULTIMA-01 — ALTA — FLUSSO — CORRETTO
**Dove:** telefono + regia · **Riproduzione:** 1/1 nel TEST LOCALE.

**Passi**
1. Avviare TENNIS_BATTLE e lasciarlo in corso.
2. Senza chiudere il round, premere ULTIMA SPIAGGIA nella scheda TEST LOCALE.
3. Guardare i quattro telefoni per i primi 20 s.

**Atteso:** la regia chiude il round precedente e i telefoni passano a Ultima spiaggia; oppure il TEST LOCALE rifiuta l'avvio con «c'è un round in corso».

**Osservato:** la TV passa subito a ULTIMA SPIAGGIA (categoria «Natura e Animali»), ma i telefoni restano su TENNIS e poi su «IN PAUSA — Il presentatore riprende tra poco». Alla fine del round nessuna squadra ha scelto il livello: tutte pagano −100 (il livello più basso), come da regola per chi non sceglie. Il round è perso senza che i giocatori abbiano potuto giocare.

**Evidenza:** `dati/campagna.json` → `ultima-spiaggia.fasi[0..5]` (`phone.questionType` resta `TENNIS_BATTLE`, poi `blocked=paused`); `puntiDopo` = tutti −100. Screenshot `img/ultima-spiaggia/fase02-tv-1280x720.png`.

**Causa:** due difetti già corretti si sommavano. La TV non annunciava il round nuovo (`ROUND_INTRO`), quindi il telefono restava su Tennis (BUG-TRASV-01); la pausa tecnica dell'introduzione arrivava come «IN PAUSA» (BUG-MUSICA-01).

**Stato 8/12:** corretto. Con Tennis in gioco e ULTIMA avviata dal TEST LOCALE il telefono passa a ULTIMA (round 2) senza pausa, riceve i livelli e registra il 100. Verificato dal test E2E «BUG-ULTIMA-01: avviata mentre Tennis è in corso, i telefoni giocano» in `ultima-penalita.spec.ts`.

### BUG-ULTIMA-02 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** 21 nodi di testo sotto i 40 px (etichette dei livelli, «CATEGORIA DEL ROUND», timer). Nessuno scroll.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Categoria del round scelta e mostrata in TV | OK |
| Scelta del livello sul telefono (quando il telefono è aggiornato) | OK (serata: 25 scelte) |
| Avvio durante Tennis in gioco: i telefoni passano a ULTIMA e scelgono il livello | OK (E2E) |
| Regola del malus: chi non sceglie prende il livello più basso e paga | OK (−100 a tutti, coerente) |
| Reveal della risposta e passaggio al round dopo | OK in serata |
| Layout senza scroll a tutte le risoluzioni | OK |
| Console senza errori; nessuna soluzione nei payload | OK |

## Non verificato / non verificabile

- **Partita reale con livelli 100–500 e risposte giuste/sbagliate:** il round è stato perso per il BUG-ULTIMA-01; nessuna risposta è stata registrata.
- **Consumo dei livelli una volta per squadra:** non osservato.
- **Round multipli e punteggio massimo:** non provati.
