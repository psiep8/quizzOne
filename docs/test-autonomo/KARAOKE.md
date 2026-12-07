# KARAOKE — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:48–23:35 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (karaoke), `dati/audio.json` |
| Banco | quattro telefoni, regia, TEST LOCALE |
| Media | **NON VERIFICABILE: file assenti** (liriche e clip) |

## Cosa è stato eseguito

- Bonus KARAOKE dal TEST LOCALE, 5 manche, prenotazione del microfono, «CHI CANTA?», gettone assegnato, classifica del bonus.
- Campagna completa, screenshot TV/telefono, layout, stile.
- Inventario media: `lyrics-bonus-it.json` e clip karaoke assenti in questo ambiente.

## Bug

### BUG-KARAOKE-01 — ALTA — TESTO
**Dove:** TV · **Riproduzione:** 1/1 (manche 1 su 5).

**Passi:** avviare KARAOKE e guardare la TV all'inizio della prima manche.

**Atteso:** il testo della canzone (la TV «mostra il testo»: è la regola del bonus).

**Osservato:** la TV stampa **«TESTO NON DISPONIBILE»** e la schermata resta senza liriche. Dalla manche 2 compaiono le liriche («LA SOLITUDINE»). La prima manche è ingiocabile come karaoke: chi canta non ha il testo.

**Evidenza:** `dati/campagna.json` → `karaoke.fasi[0].tvText`; screenshot `img/karaoke/fase01-tv-1280x720.png`.

### BUG-KARAOKE-02 — MEDIA — FLUSSO
**Dove:** telefono · **Riproduzione:** 1/1.

**Passi:** arrivare a «CHI CANTA?» (TV con timer 30 s) e guardare i quattro telefoni.

**Atteso:** un pulsante «PRENOTA IL MICROFONO» visibile e raggiungibile senza scroll.

**Osservato:** i telefoni mostrano le liriche e «Manche 1/5»; il pulsante di prenotazione non è visibile nella schermata (la TV assegna comunque il gettone a BOREALE, quindi un telefono è riuscito a prenotare). Il testo del telefono non cambia quando la TV passa a «CHI CANTA?»: chi guarda il telefono non sa che è il momento di prenotare.

**Evidenza:** `dati/campagna.json` → `karaoke.fasi[3..5]`; screenshot `img/karaoke/fase04-tel-390x844.png`.

### BUG-KARAOKE-03 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** 11 nodi sotto i 40 px; header «KARAOKE · CLASSIFICA» convive con il testo della manche 5/5 e «LA TV mostra il testo» per qualche secondo, poi arriva «BONUS CONCLUSO». Nessuno scroll.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Avvio e cinque manche | OK |
| Prenotazione del microfono e gettone assegnato (BOREALE +100) | OK |
| Punteggio manche: +100 alla prima (BOREALE) | OK |
| Classifica del bonus con un solo tavolo | OK |
| Passaggio a «BONUS CONCLUSO» | OK |
| Layout senza scroll a tutte le risoluzioni | OK |
| Console senza errori | OK |

## Non verificato / non verificabile

- **Liriche e sincronizzazione:** NON VERIFICABILE: file assenti. Non ho potuto confrontare testo e durata della clip, righe vuote, caratteri strani, ordine.
- **Clip che si ferma a fine riga, con e senza clip:** non verificabile.
- **Cosa vede il tavolo che perde la prenotazione:** non osservato.
- **Manche 2–5 complete:** solo la prima è stata seguita; la classifica è arrivata a 80 s.
