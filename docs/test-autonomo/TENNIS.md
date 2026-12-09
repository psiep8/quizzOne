# TENNIS BATTLE — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:40–23:35 |
| Fix | 9 dicembre 2026 — BUG-TENNIS-01 e BUG-TENNIS-02 corretti e verificati a 1280×720 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (tennis), `dati/serata-actions.jsonl` |
| Banco | quattro telefoni, regia, TEST LOCALE |

## Cosa è stato eseguito

- Round TENNIS_BATTLE con due campi (CENTAURO–DELFINO, BOREALE–ATLANTE), quattro telefoni, risposte giuste e sbagliate.
- Campagna completa, screenshot TV/telefono, layout, stile, frame.
- Serata simulata: 3 occorrenze, 120 risposte bot.

## Bug

### BUG-TENNIS-01 — MEDIA — VISIVO — CORRETTO
**Dove:** TV · **Riproduzione:** 1/1 (visibile nella schermata di avvio).

**Passi:** avviare TENNIS_BATTLE e guardare il centro della TV durante il conto alla rovescia.

**Atteso:** il numero del countdown e la riga «MEGLIO DI 3 · PRIMO A 2» non si sovrappongono.

**Osservato:** il grande «2» del countdown è disegnato **sopra** la riga di regole e sopra il timer «GAME 0s»; le parole «MEGLIO DI 3 · PRIMO A 2» sono coperte a metà. Il numero è centrato sul testo invece di stare in un riquadro suo.

**Evidenza:** screenshot `img/tennis/fase02-tv-1280x720.png`.

**Causa e correzione (9 dicembre 2026).** La testata e i campi del Tennis occupavano tutta la larghezza mentre il 3-2-1 globale è fissato in alto a destra. Ora, solo durante il conto (`stage-counting`), testata e campi riservano quella colonna: obiettivo, timer e punteggio del campo restano a sinistra del riquadro «SI PARTE» con almeno 20 px di margine a 1280×720. Verificato con quattro telefoni, cioè quattro squadre in due campi: screenshot `img/tennis/countdown-quattro-tv-1280x720.png`.

### BUG-TENNIS-02 — MEDIA — VISIVO — CORRETTO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** il badge di connessione «● TV» (168 px, sempre presente) copre il chip «SI PARTE» in alto a destra. Stesso difetto di Timeline e di altri giochi (vedi `STILE.md`).

**Evidenza:** screenshot `img/tennis/fase02-tv-1280x720.png`.

**Correzione (8–9 dicembre 2026).** La badge di connessione è passata nella fascia alta a 16 px, larga 168 px; il countdown parte da 96 px. Non si sovrappongono più: verificato nello screenshot `img/tennis/countdown-quattro-tv-1280x720.png`.

### BUG-TENNIS-03 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** 33 nodi di testo sotto i 40 px (nomi, «SET 1», «PUNTO!», timer 12 px). La scena usa un fondo verde scuro con testo chiaro, ammesso dal linguaggio (`--bg-0` + `--paper`), ma il contrasto dei nomi piccoli è basso.

### BUG-TENNIS-04 — BASSA — STILE
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** lo scanner trova un gradiente sul riepilogo del round e colori `rgb(217,240,234)` (menta chiara) non presenti nei token; il pattern puntinato è ammesso, la tinta no. **IPOTESI:** è una tinta del tema tennis non registrata nei token; da confermare con il detentore del design.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Due campi contemporanei, quattro squadre | OK |
| Timer partita 300 s (coerente con `GameStateService`) | OK |
| Punteggio tennis per punto (0/15/…) e «PUNTO!» al cambio | OK |
| Telefono: «Rispondi quando arriva la palla» e feedback «HAI SBAGLIATO PUNTO AVVERSARIO 0 – 15» | OK |
| Risposta corretta: punto alla squadra, +500 alla vittoria (BOREALE e CENTAURO) | OK |
| Layout senza scroll a 1280×720 e tre risoluzioni telefono | OK |
| Frame TV: 0 frame > 50 ms su 240, long task 0 | OK |
| Console senza errori; nessuna soluzione nei payload dei telefoni | OK |

## Non verificato / non verificabile

- **Partita completa fino a 2 game:** la campagna si è fermata a 95 s (punteggi parziali 15–15); la vittoria +500 è stata assegnata, ma il flusso completo dei set non è stato osservato.
- **Due risposte simultanee / spam di tap:** non provati.
- **Latenza 300 ms / 3G / offline:** non provati.
- **Ritiro o disconnessione di una squadra a metà partita:** non provato.
