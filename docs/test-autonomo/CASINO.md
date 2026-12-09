# CASINO — 7 MANCHE — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:52–23:35 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (casino), `dati/serata-actions.jsonl` |
| Banco | quattro telefoni, regia, TEST LOCALE |

## Cosa è stato eseguito

- Bonus CASINO dal TEST LOCALE: manche 1 (colore), manche 2 (dozzina), tre girate, rivelazione del numero.
- Campagna completa, screenshot, layout, stile.
- Serata: 10 azioni bot.

## Bug

### BUG-CASINO-01 — MEDIA — FLUSSO — CHIUSO (NON RIPRODOTTO)
**Dove:** telefono · **Riproduzione:** 1/1.

**Passi:** avviare CASINO, scegliere una casella entro 10 s, guardare il telefono durante le tre girate.

**Atteso:** il telefono non anticipa l'esito prima che la TV lo mostri.

**Osservato:** alla girata 2 il telefono scrive «🎰 Esce il 14 / Casella vincente: ROSSO» mentre la TV mostra ancora «GIRATA 2 — GIRATA 3» senza il numero. Se la puntata è già chiusa non c'è vantaggio, ma il reveal è fuori sincrono: il telefono sa prima della TV.

**Evidenza:** `dati/campagna.json` → `casino.fasi[3..4].phone.text` e `tvText`; screenshot `img/casino/fase04-tel-390x844.png`.

**Verifica (9 dicembre 2026):** non riprodotto. Lo screenshot della fase 4 mostra la TV con «ESCE 14 / ROSSO» e il telefono con «Esce il 14 / Casella vincente: ROSSO»: i due schermi sono allineati. Il testo «GIRATA 2 —» e «GIRATA 3 —» è la lista delle girate future, non il reveal corrente. Nuovo E2E `casino-sincronia.spec.ts`: legge `phase`, `manche`, `number` e `winner` dei due componenti a ogni 100 ms, su due reveal. Il telefono non è mai in `REVEAL` con la TV in `SPIN` o `PICK`, e numero e casella coincidono.

### BUG-CASINO-02 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** 40 nodi di testo sotto i 40 px (tabella delle manche M1–M5, «GIRATA 1/2/3», timer). Nessuno scroll.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Sette manche annunciate (colore, dozzina, parità, alto/basso, numero secco) | OK |
| Manche 1: 10 s per scegliere, puntata registrata | OK |
| Tre girate e rivelazione («Esce il 14», «Casella vincente: ROSSO») | OK |
| Passaggio alla manche 2 (dozzina) | OK |
| Tabella punti M1–M5 visibile in TV | OK |
| Layout senza scroll a tutte le risoluzioni | OK |
| Console senza errori | OK |

## Non verificato / non verificabile

- **Punteggi 100/200/100/100/1000:** nessuna squadra ha incassato (delta 0); le regole non sono verificate sul campo.
- **Numero secco su tre girate, paga una volta sola:** non osservato.
- **Sette manche complete:** la campagna si è fermata alla manche 2.
- **Puntate simultanee di quattro telefoni:** non misurate.
