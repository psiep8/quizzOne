# RUOTA DELLA FORTUNA (WHEEL_OF_FORTUNE) — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:38–23:35 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (ruota), `dati/mirati-prenotazioni.json` |
| Banco | quattro telefoni, regia, TEST LOCALE |

## Cosa è stato eseguito

- Due manche dal TEST LOCALE, con prenotazione (DELFINO), frase da indovinare, lettere scoperte, timer.
- Campagna completa, screenshot TV/telefono, misure di layout e stile.
- Prova mirata di prenotazione: **non completata** (il banco si è fermato su `readDisplay` durante il passaggio alla Ruota).

## Bug

### BUG-RUOTA-01 — MEDIA — VISIVO — CORRETTO
**Dove:** TV · **Riproduzione:** 2/2 manche.

**Passi:** avviare WHEEL_OF_FORTUNE e guardare la TV durante la manche.

**Atteso:** un timer visibile (la regola è «+500 × tempo rimasto / 35»; il tempo è parte del punteggio).

**Osservato:** la TV mostra la frase, la categoria e «MANCHE 1 / 2», ma **nessun timer** e nessuna barra del tempo. Il tempo compare solo quando un telefono prenota («35s» accanto al nome). Chi gioca non sa quanto tempo resta.

**Correzione (9 dicembre 2026).** La TV ha il cerchio dell'orologio con `{{ timer }}s` per tutta la manche; `timerVisible` lo spegne solo al reveal, quando il tempo non conta più. Non è una barra nuova: è lo stesso oggetto fisico del cronometro, in carta e inchiostro.

**Verifica:** `wheel-fortune.component.spec.ts` 4/4, inclusi «mostra il timer della manche mentre si gioca» e «spegne il timer quando la soluzione è svelata».

**Evidenza:** screenshot `img/ruota/fase01-tv-1280x720.png`, `img/ruota/fase02-tv-1280x720.png`; `dati/campagna.json` → `ruota.fasi[0..4].tvText` (nessun campo tempo prima della prenotazione).

### BUG-RUOTA-02 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** 4 nodi sotto i 40 px; badge «TV» 12 px in alto a destra sopra la scena. Nessuno scroll o overflow.

### BUG-RUOTA-03 — BASSA — TESTO
**Dove:** telefono · **Riproduzione:** 1/1.

**Osservato:** durante l'estrazione e la categoria il telefono mostra «IN PAUSA — Il presentatore riprende tra poco» mentre la TV gioca (transizione, vedi BUG-TRASV-01). Il pulsante «PRENOTA E RISPONDI» compare solo dopo; nessuno scroll.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Avvio e due manche | OK |
| Prenotazione dal telefono: un solo vincitore, nome in TV | OK (DELFINO) |
| Frase con spazi e apostrofo resa correttamente | OK |
| Rivelazione delle lettere e passaggio alla manche 2 | OK |
| Telefono del vincitore con «PRENOTA E RISPONDI» e attesa della regia | OK |
| Layout senza scroll a tutte le risoluzioni | OK |
| Stile: nessun blur/glow/radius fuori tema nella scena | OK (scanner) |

## Non verificato / non verificabile

- **Punteggio proporzionale al tempo:** la campagna ha assegnato −500 a tutte e quattro le squadre in un colpo solo; il banco ha inviato verdetti automatici e non posso attribuire il delta alle regole. **IPOTESI:** la penalità potrebbe essere applicata a tutte le squadre invece che solo a chi ha prenotato; serve una prova manuale con un solo prenotato.
- **Due squadre prenotano quasi insieme / prenotazione a gioco chiuso:** non provate (banco fermo).
- **Timer e malus:** da rifare con la regia umana.
