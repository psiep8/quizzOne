# TIME BUZZER — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:39–23:35 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (time-buzzer), `dati/mirati-time-buzzer.json` |
| Banco | quattro telefoni, regia, TEST LOCALE |

## Cosa è stato eseguito

- Una manche reale con quattro telefoni: due prenotazioni (una a 94 ms, una a 590 ms dal bersaglio) e due telefoni che non premono.
- Verifica del reveal, dei tempi registrati e dei delta di punteggio.
- Campagna completa, screenshot, layout, stile.

## Bug

### BUG-TIME-01 — MEDIA — TESTO — CORRETTO
**Dove:** TV e telefono · **Riproduzione:** 1/1 manche.

**Passi:** avviare TIME_BUZZER e leggere le istruzioni su TV e telefono.

**Atteso:** TV e telefono dicono la stessa cosa.

**Osservato:** la TV dice «Premi **START**, poi STOP il più vicino possibile a questo tempo», ma sul telefono c'è **solo** il pulsante STOP («Tocca STOP al momento giusto»). Il START non esiste: chi lo cerca perde secondi. La regola vera è «aspetta il via, poi tocca STOP».

**Correzione (9 dicembre 2026).** La TV dice «Aspetta il via, poi tocca STOP il più vicino possibile a questo tempo». Non chiede più un pulsante che non esiste.

**Verifica:** caso «non chiede START: sul telefono c'è solo STOP» in `time-buzzer.component.spec.ts`, 5/5.

**Evidenza:** screenshot `img/time-buzzer/fase02-tv-1280x720.png`; `dati/campagna.json` → `time-buzzer.fasi[4].tvText` e `phone.text`.

### BUG-TIME-02 — BASSA — TESTO — CORRETTO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** il bersaglio è scritto «00:28:63», «00:07:50», «00:04:42»: il terzo gruppo sono centesimi, ma i due punti fanno leggere «28 minuti 63». Un formato «00:28.63» o «28″63» sarebbe coerente con il cronometro del telefono.

**Correzione (9 dicembre 2026).** Il formato è ora `mm:ss.cc`: «00:28.63». Il punto separa i centesimi, come sul cronometro.

**Verifica:** caso «scrive secondi e centesimi con il punto, non con i due punti», 5/5.

**Evidenza:** `dati/campagna.json` → `time-buzzer.fasi[0..4].tvText`.

### BUG-TIME-03 — BASSA — VISIVO — CORRETTO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** prima che i telefoni entrino nella modalità la TV mostra «0 / 0 TEMPI REGISTRATI»; appena sono pronti diventa «0 / 4». Il denominatore 0 è un stato transitorio fuorviante.

**Correzione (9 dicembre 2026).** Prima dei dati la TV dice «IN ATTESA DEI TAVOLI»; poi mostra i tempi registrati e, se ci sono, quelli ancora in attesa. Niente più «0 / 0».

**Verifica:** caso «non mostra 0 / 0 prima che i telefoni entrino», 5/5.

**Evidenza:** `dati/campagna.json` → `time-buzzer.fasi[0..4].tvText`.

### BUG-TIME-04 — BASSA — FLUSSO
**Dove:** telefono · **Riproduzione:** 1/1.

**Osservato:** durante il conto alla rovescia «SI PARTE 3…1» il telefono mostra «IN PAUSA» (transizione, BUG-TRASV-01), poi passa a TIME_BUZZER quando la manche è già iniziata.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Bersaglio identico su tutti e quattro i telefoni (18.490 ms) | OK |
| Due telefoni prenotano: 18.584 ms (errore 94) e 19.080 ms (errore 590) | OK |
| Due telefoni non premono: registrati come assenti | OK |
| Punteggi: +300 al primo, +150 al secondo, −100 al terzo, −200 all'ultimo | OK, coerente con `TIME_BUZZER_FIRST/LAST` |
| Errore ≤ 50 ms → bonus perfetto +600 | **non raggiunto** (errore minimo 94 ms): regola non verificata sul campo |
| Reveal con tempi e distanze | OK |
| Layout senza scroll a tutte le risoluzioni | OK |
| Console senza errori; nessuna soluzione nei payload dei telefoni | OK |

## Non verificato / non verificabile

- **Tempo perfetto ≤ 50 ms (+600):** non ottenuto con tap umani/Playwright (minimo 94 ms). Da provare con un tap programmato a bersaglio noto.
- **Tre manche e due round:** solo la prima manche è stata giocata.
- **Prenotazione contemporanea di due telefoni:** la classifica dei tempi è corretta, ma i due tap sono partiti a 94 e 590 ms: non è una prova di simultaneità.
- **Ritardi di rete (300 ms, offline):** non provati su questo gioco.
