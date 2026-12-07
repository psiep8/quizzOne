# MUSICA — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:35–23:35 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (musica), `dati/mirati-musica.json` |
| Regia | `/admin` + TEST LOCALE, quattro telefoni Playwright |
| Media | **NON VERIFICABILE: file assenti** (`data/media/music` = 0 file) |

## Cosa è stato eseguito

- Round MUSIC dal TEST LOCALE, 5 manche, quattro telefoni, con prenotazione, risposta giusta al primo ascolto, risposta sbagliata, nessuna prenotazione, refresh del telefono.
- Campagna completa a 1280×720 e telefoni a 360×640, 320×568, 412×915.
- Misure di layout e stile, screenshot TV/telefono per lobby, estrazione, categoria, ascolto, prenotazione, reveal.
- Verifica dati: 386 brani, 53 Colonne sonore con `work`, 30 Pubblicità con `campaign`, nove temi.

## Bug

### BUG-MUSICA-01 — ALTA — TESTO/FLUSSO
**Dove:** telefono · **Riproduzione:** 1/1 round, 4/4 telefoni, per tutta l'estrazione categoria (~8 s).

**Passi**
1. Avviare MUSIC dal TEST LOCALE.
2. Guardare il telefono mentre la TV mostra «ESTRAZIONE IN CORSO» e la categoria che cambia.
3. Alle 9,9 s, 11,1 s, 12,4 s il telefono dice «⏸️ IN PAUSA — Il presentatore riprende tra poco».

**Atteso:** il telefono dice «In attesa della categoria» o equivalente; la partita non è in pausa (la TV non mostra pausa e il timer non è fermo).

**Osservato:** il telefono mostra il cartellino **IN PAUSA** durante l'estrazione. Chi guarda il telefono crede che la serata sia ferma. Lo stesso cartellino compare nella transizione da un gioco all'altro (vedi `TRASVERSALI.md`, BUG-TRASV-01).

**Evidenza:** `dati/campagna.json` → `musica.fasi[2..5].phone.text`; screenshot `img/musica/fase03-tv-1280x720.png` e `img/musica/fase03-tel-390x844.png`.

### BUG-MUSICA-02 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Atteso:** testo TV ≥ 40 px e nessuna etichetta tagliata.

**Osservato:** 26 nodi sotto i 40 px nella schermata (etichette del tabellone, «MANCA 0/5», «ASCOLTO 1°», «VALORE 200 PT»), il badge «TV» in alto a destra misura 12 px e copre la card della categoria. Layout senza scroll e senza elementi fuori viewport.

**Evidenza:** `dati/campagna.json` → `musica.layoutTv1280.smallText`; screenshot `img/musica/fase05-tv-1280x720.png`.

### BUG-MUSICA-03 — BASSA — VISIVO
**Dove:** telefono · **Riproduzione:** 4/4 risoluzioni.

**Osservato:** 5–6 nodi sotto i 16 px a ogni risoluzione («ROUND 1/40» 9,9 px, «REMOTE» 9,6 px, «MANUALE» 9,3 px, «Guarda la TV…» 11,5 px). Nessuno scroll orizzontale/verticale, nessun elemento fuori viewport.

**Evidenza:** `dati/campagna.json` → `musica.telefoni[].layout.smallText`.

### BUG-MUSICA-04 — MEDIA — FLUSSO
**Dove:** telefono · **Riproduzione:** 1/1 al cambio gioco.

**Passi:** finire MUSIC e avviare Indovina chi; guardare il telefono per i primi 8 s.

**Atteso:** il telefono passa a Indovina chi quando la TV cambia gioco.

**Osservato:** per ~7 s il telefono resta su MUSIC/«IN PAUSA»; la TV è già su «RICONOSCI LA CELEBRITÀ?». Se il giocatore tocca il vecchio pulsante, il server risponde 409. Vale per tutte le transizioni (BUG-TRASV-01).

**Evidenza:** `dati/campagna.json` → `indovina-chi.fasi[0..3]`.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Avvio TEST LOCALE: TV su MUSIC in 4,5 s, telefoni in prenotazione | OK |
| Estrazione categoria e passaggio al tabellone | OK |
| Prenotazione: un solo vincitore per manche (PREN-A, PREN-C, PREN-D) | OK |
| Prenotazione ripetuta dallo stesso telefono: non crea una seconda prenotazione | OK |
| Risposta giusta al primo ascolto: +200 (PREN-C, manche 2) | OK |
| Risposta sbagliata al primo ascolto: 0 punti (regola `musicPointsFor`) | OK |
| Nessuna prenotazione: nessun malus | OK |
| Refresh del telefono dopo la prenotazione: lo stato «Sei PRENOTATO!» resta | OK |
| Tutti e 9 i temi presenti nel catalogo; Pubblicità con campagna, Colonne sonore con opera | OK (dati) |
| Layout: nessuno scroll orizzontale/verticale a 1280×720, 390×844, 360×640, 320×568, 412×915 | OK |
| Console senza `pageerror`; nessuna soluzione nei frame dei telefoni | OK |

## Non verificato / non verificabile

- **Clip audio:** NON VERIFICABILE: file assenti. Non ho potuto ascoltare i 4 s / 12 s / 8 s, né verificare il taglio a fine ascolto.
- **Due squadre che prenotano quasi insieme:** la prova mirata non è arrivata a due prenotazioni contemporanee (il banco si è fermato sulla Ruota). La regola «un solo vincitore» è verificata, l'ordine in caso di contemporaneità no.
- **Prenotazione a gioco chiuso / squadra scollegata durante la prenotazione:** non provate.
- **Copertura live dei nove temi:** richiede riavvio del backend con `QUIZZONE_MUSIC_THEME`; verificati a livello dati.
