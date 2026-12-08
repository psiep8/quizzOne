# MUSICA — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:35–23:35 · test media 8 dicembre 2026, 01:14–01:15 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (musica), `dati/mirati-musica.json`, `dati/musica-media.json`, `dati/media-generati.json` |
| Regia | `/admin` + TEST LOCALE, quattro telefoni Playwright |
| Media | **386/386 clip presenti** · 14 reali + 372 sintetiche da 30 s · `musica-audio.mjs --require` OK |

## Cosa è stato eseguito

- Round MUSIC dal TEST LOCALE, 5 manche, quattro telefoni, con prenotazione, risposta giusta al primo ascolto, risposta sbagliata, nessuna prenotazione, refresh del telefono.
- Campagna completa a 1280×720 e telefoni a 360×640, 320×568, 412×915.
- Misure di layout e stile, screenshot TV/telefono per lobby, estrazione, categoria, ascolto, prenotazione, reveal.
- Verifica dati: 386 brani, 53 Colonne sonore con `work`, 30 Pubblicità con `campaign`, nove temi.

## Test media (8 dicembre 2026)

- `node scripts/checks/musica-audio.mjs --require` → **386 brani, 0 file mancanti** (exit 0).
- `node scripts/autotest/genera-media-prova.mjs` ha creato **372 clip sintetiche** da 30 s (AAC mono 32 kbps, fade in/out) solo per i file assenti; i 14 file reali non sono stati toccati. La cartella `static/media/music` contiene 421 file: 411 usati da Musica/Karaoke (39 condivisi) e 10 solo da `media-it.json`.
- `e2e/autotest/musica.spec.ts` → **1/1 passato (1,3 min)**: tema «Colonne sonore», 5 manche, prenotazione, risposta giusta, reveal, `206` su ogni clip, `duration 30`, `currentTime > 0`, `paused false`, `error null`, nessun 404. Titoli: Occhi di gatto, Time, Hedwig's Theme, Game of Thrones Theme, (I've Had) The Time of My Life.
- Evidenza: `dati/musica-media.json`, screenshot `img/musica-media/01-ascolto-tv-1280x720.png`, `01-reveal-tv-1280x720.png`, `02..05-reveal-tv-1280x720.png`.

Le clip di questo giro sono **toni sintetici**: il test prova caricamento, durata e avvio, non la qualità musicale. I media non sono versionati (`static/media/` è in `.gitignore`): senza distribuirli, un ambiente nuovo torna ai 404.

## Bug

### BUG-MUSICA-01 — ALTA — TESTO/FLUSSO — CORRETTO
**Dove:** telefono · **Riproduzione:** 1/1 round, 4/4 telefoni, per tutta l'estrazione categoria (~8 s).

**Passi**
1. Avviare MUSIC dal TEST LOCALE.
2. Guardare il telefono mentre la TV mostra «ESTRAZIONE IN CORSO» e la categoria che cambia.
3. Alle 9,9 s, 11,1 s, 12,4 s il telefono dice «⏸️ IN PAUSA — Il presentatore riprende tra poco».

**Atteso:** il telefono dice «In attesa della categoria» o equivalente; la partita non è in pausa (la TV non mostra pausa e il timer non è fermo).

**Osservato:** il telefono mostra il cartellino **IN PAUSA** durante l'estrazione. Chi guarda il telefono crede che la serata sia ferma. Lo stesso cartellino compare nella transizione da un gioco all'altro (vedi `TRASVERSALI.md`, BUG-TRASV-01).

**Evidenza:** `dati/campagna.json` → `musica.fasi[2..5].phone.text`; screenshot `img/musica/fase03-tv-1280x720.png` e `img/musica/fase03-tel-390x844.png`.

**Causa:** la TV apre il round e, mentre estrae la categoria e legge la domanda, tiene ferma la scadenza con una pausa tecnica (`holdRoundDeadline`). Lo snapshot del server dice `paused: true` e il telefono lo legge come una pausa della sala. La TV non manda `GAME_PAUSED`, quindi nessuno la corregge.

**Stato 8/12:** corretto. Il telefono applica la pausa dello snapshot solo se il round è già annunciato (`announced`); prima del via resta in attesa neutra. Una pausa vera del presentatore arriva con `GAME_PAUSED` e resta visibile. Verificato dal test unitario remote «BUG-MUSICA-01: la pausa tecnica dell intro non mostra IN PAUSA» e da `musica-5-manche.spec.ts`, che controlla il telefono dal click sulla scaletta fino alla scena: nessun «IN PAUSA».

### BUG-MUSICA-02 — BASSA — VISIVO
**Dove:** TV · **Riproduzione:** 1/1.

**Atteso:** testo TV ≥ 40 px e nessuna etichetta tagliata.

**Osservato:** 26 nodi sotto i 40 px nella schermata (etichette del tabellone, «MANCA 0/5», «ASCOLTO 1°», «VALORE 200 PT»), il badge «TV» in alto a destra misura 12 px e copre la card della categoria. Layout senza scroll e senza elementi fuori viewport.

**Evidenza:** `dati/campagna.json` → `musica.layoutTv1280.smallText`; screenshot `img/musica/fase05-tv-1280x720.png`.

### BUG-MUSICA-03 — BASSA — VISIVO
**Dove:** telefono · **Riproduzione:** 4/4 risoluzioni.

**Osservato:** 5–6 nodi sotto i 16 px a ogni risoluzione («ROUND 1/40» 9,9 px, «REMOTE» 9,6 px, «MANUALE» 9,3 px, «Guarda la TV…» 11,5 px). Nessuno scroll orizzontale/verticale, nessun elemento fuori viewport.

**Evidenza:** `dati/campagna.json` → `musica.telefoni[].layout.smallText`.

### BUG-MUSICA-04 — MEDIA — FLUSSO — CORRETTO (duplicato di BUG-TRASV-01)
**Dove:** telefono · **Riproduzione:** 1/1 al cambio gioco.

**Passi:** finire MUSIC e avviare Indovina chi; guardare il telefono per i primi 8 s.

**Atteso:** il telefono passa a Indovina chi quando la TV cambia gioco.

**Osservato:** per ~7 s il telefono resta su MUSIC/«IN PAUSA»; la TV è già su «RICONOSCI LA CELEBRITÀ?». Se il giocatore tocca il vecchio pulsante, il server risponde 409. Vale per tutte le transizioni (BUG-TRASV-01).

**Evidenza:** `dati/campagna.json` → `indovina-chi.fasi[0..3]`.

**Stato 8/12:** corretto con `ROUND_INTRO` ai telefoni appena la scaletta avanza; verificato da `transizioni.spec.ts` (3–5 ms) e dai test unitari di remote/game.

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
| 386/386 clip presenti; 372 sintetiche create solo per i file mancanti | OK |
| 5/5 clip caricate e avviate: `206`, 30 s, `currentTime > 0`, nessun 404 | OK (E2E) |
| Layout: nessuno scroll orizzontale/verticale a 1280×720, 390×844, 360×640, 320×568, 412×915 | OK |
| Console senza `pageerror`; nessuna soluzione nei frame dei telefoni | OK |

## Non verificato / non verificabile

- **Qualità delle clip sintetiche:** 372/386 sono toni di prova da 30 s, non brani reali; caricamento e avvio sono verificati, il contenuto musicale no.
- **Taglio esatto a 4/12/8 s:** l'E2E verifica che la clip parta e che `stopAtMs` cada dentro la clip; non misura il campione audio al millisecondo.
- **Due squadre che prenotano quasi insieme:** la prova mirata non è arrivata a due prenotazioni contemporanee (il banco si è fermato sulla Ruota). La regola «un solo vincitore» è verificata, l'ordine in caso di contemporaneità no.
- **Prenotazione a gioco chiuso / squadra scollegata durante la prenotazione:** non provate.
- **Copertura live dei nove temi:** richiede riavvio del backend con `QUIZZONE_MUSIC_THEME`; verificati a livello dati.
