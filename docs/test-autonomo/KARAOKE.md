# KARAOKE — collaudo autonomo

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:48–23:35 · test media e audit 8 dicembre 2026, 01:06–02:25 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (karaoke), `dati/audio.json`, `dati/karaoke-media.json`, `dati/media-generati.json` |
| Banco | quattro telefoni, regia, TEST LOCALE |
| Media | **64/64 clip presenti** · 11 reali + 53 sintetiche da 30 s · 5 manche con testi |

## Cosa è stato eseguito

- Bonus KARAOKE dal TEST LOCALE, 5 manche, prenotazione del microfono, «CHI CANTA?», gettone assegnato, classifica del bonus.
- Campagna completa, screenshot TV/telefono, layout, stile.
- Inventario media: `lyrics-bonus-it.json` presente, 5 manche con testi sincronizzati; 64 clip in banca.

## Test media (8 dicembre 2026)

- `node scripts/checks/karaoke.mjs --require` → **64 brani in banca, 5 con testi completi**, 0 file mancanti (exit 0).
- `node scripts/autotest/genera-media-prova.mjs` ha creato **53 clip sintetiche** da 30 s per il karaoke (e 372 per Musica), solo dove il file mancava; gli 11 file reali non sono stati toccati.
- `e2e/autotest/karaoke.spec.ts` → **1/1 passato (3,2 min)**: 5/5 manche, 7–9 righe di testo per manche, clip reali da 30 s, `206`, stop dentro la clip, prenotazione `.kr-buzz`, verdetto CORRETTO, nessun 404. Le manche sono distribuite su **quattro tavoli** (ATLANTE, BOREALE, CASSIOPEA, DRAGO); il finale ha quattro righe: **ATLANTE 400, DRAGO 250, CASSIOPEA 200, BOREALE 150**. Non mostra titolo, liriche o punti della manche 5.
- Evidenza: `dati/karaoke-media.json`, screenshot `img/karaoke-media/01-ascolto-tv-1280x720.png`, `01-ascolto-tel-390x844.png`, `01-steal-tv-1280x720.png`, `01-steal-tel-390x844.png`, `01..05-reveal-tv-1280x720.png`, `06-finale-tv-1280x720.png`.

Le clip sintetiche sono toni di prova: caricamento e avvio verificati, qualità musicale no. `lyrics-bonus-it.json` e `static/media/` sono in `.gitignore`: senza distribuirli, un ambiente nuovo ripresenta i testi mancanti e i 404.

## Bug

### BUG-KARAOKE-01 — ALTA — TESTO — APERTO (NON RIPRODOTTO CON I MEDIA PRESENTI)
**Dove:** TV · **Riproduzione:** 1/1 (manche 1 su 5).

**Passi:** avviare KARAOKE e guardare la TV all'inizio della prima manche.

**Atteso:** il testo della canzone (la TV «mostra il testo»: è la regola del bonus).

**Osservato:** la TV stampa **«TESTO NON DISPONIBILE»** e la schermata resta senza liriche. Dalla manche 2 compaiono le liriche («LA SOLITUDINE»). La prima manche è ingiocabile come karaoke: chi canta non ha il testo.

**Evidenza:** `dati/campagna.json` → `karaoke.fasi[0].tvText`; screenshot `img/karaoke/fase01-tv-1280x720.png`.

**Stato 8/12:** con `lyrics-bonus-it.json` presente, 5/5 manche hanno righe (7–9); la prima («Ogni volta») ne ha 9. Il difetto non si ripete, ma resta legato alla distribuzione dei testi, che non sono versionati.

### BUG-KARAOKE-02 — MEDIA — FLUSSO — CHIUSO (NON RIPRODOTTO)
**Dove:** telefono · **Riproduzione:** 1/1.

**Passi:** arrivare a «CHI CANTA?» (TV con timer 30 s) e guardare i quattro telefoni.

**Atteso:** un pulsante «PRENOTA IL MICROFONO» visibile e raggiungibile senza scroll.

**Osservato:** i telefoni mostrano le liriche e «Manche 1/5»; il pulsante di prenotazione non è visibile nella schermata (la TV assegna comunque il gettone a BOREALE, quindi un telefono è riuscito a prenotare). Il testo del telefono non cambia quando la TV passa a «CHI CANTA?»: chi guarda il telefono non sa che è il momento di prenotare.

**Evidenza:** `dati/campagna.json` → `karaoke.fasi[3..5]`; screenshot `img/karaoke/fase04-tel-390x844.png`.

**Stato 8/12:** il pulsante «PRENOTA IL MICROFONO» è visibile senza scroll a 390×844 ed è stato cliccato in 5/5 manche; il telefono passa a «CHI CANTA?» con il conto alla rovescia. Evidenza `img/karaoke-media/01-steal-tel-390x844.png`.

**Chiusura (9 dicembre 2026):** non riprodotto con i media e il flusso attuali; il pulsante è raggiungibile e il testo cambia a ogni fase. Resta valida la verifica E2E delle cinque manche.

### BUG-KARAOKE-03 — BASSA — VISIVO — CORRETTO
**Dove:** TV · **Riproduzione:** 1/1.

**Osservato:** 11 nodi sotto i 40 px; header «KARAOKE · CLASSIFICA» convive con il testo della manche 5/5 e «LA TV mostra il testo» per qualche secondo, poi arriva «BONUS CONCLUSO». Nessuno scroll.

**Stato 8/12:** corretto. In `FINALE` la TV non renderizza più `.karaoke-song`, `.karaoke-lyrics` né `.karaoke-points`; la regola diventa «Cinque manche chiuse. Ecco la classifica del karaoke.» e il tabellone resta centrato. L'E2E verifica l'assenza di titolo, liriche e punti, «KARAOKE CHIUSO» e **quattro righe** di classifica; con 400/250/200/150 il layout regge a 1280×720 senza scroll. Screenshot `img/karaoke-media/06-finale-tv-1280x720.png`.

### BUG-KARAOKE-04 — ALTA — FLUSSO — CORRETTO
**Dove:** TV · **Riproduzione:** 5/5 manche del test media.

**Atteso:** dopo un CORRETTO la manche successiva parte una sola volta, alla fine dei 30 s del cantante.

**Osservato:** il cronometro del verdetto restava armato. Un secondo dopo il CORRETTO scattava «VERDETTO NON ARRIVATO», sovrascriveva il reveal corretto e chiamava `startManche`: il test è passato dalla manche 1 alla 3 e poi dalla 3 alla 5, saltando due brani.

**Causa:** `judge('CORRECT')` impostava `secondsLeft(0)` ma non fermava `TvPause`; il tick successivo leggeva 0 e chiudeva la manche senza punti. Lo stesso cronometro restava aperto quando `revealNoPoints` chiudeva la manche perché nessun tavolo aveva indovinato.

**Correzione:** `this.pause.clearClock()` prima del reveal corretto e all'inizio di `revealNoPoints`. Unit test «dopo un CORRETTO…» e «quando nessun tavolo indovina…»; `karaoke-bonus.component.spec.ts` **12/12**. E2E rifatto: 5/5 manche, quattro tavoli, 400 punti finali.

## Audit del finale (8 dicembre 2026)

- Pagina renderizzata del finale a 1280×720 (snapshot HTML servito in locale), scansionata con `impeccable detect` e Chromium.
- **Prima:** 16 anti-pattern, fra cui il kicker rosso a **2,6:1** e testi funzionali a **9,98–10,88 px** (kicker, badge manche, etichette M1–M5 e punti).
- **Corretto:** kicker a `var(--tomato-ink)` (**4,63:1**); kicker, badge e manche portati a **≥ 11,2 px**. Anche il badge globale `tv` di `connection-badge` sale a **11,2 px**. Nessun finding di contrasto o testo piccolo residuo.
- **Dopo:** 2 anti-pattern, entrambi di stile: `nested-cards` (il riquadro del tabellone dentro la card) e `kicker-above-heading` (il kicker è il linguaggio del progetto).

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Avvio e cinque manche | OK |
| Prenotazione del microfono e gettone assegnato (BOREALE +100) | OK |
| Punteggio manche: +100 alla prima (BOREALE) | OK |
| Classifica del bonus con quattro tavoli (400/250/200/150) | OK (E2E) |
| Passaggio a «BONUS CONCLUSO» | OK |
| 64/64 clip presenti; 53 sintetiche create solo per i file mancanti | OK |
| 5/5 manche con testo (7–9 righe) e clip reale da 30 s | OK |
| Manche 2–5 complete, non solo la prima | OK (test media) |
| Prenotazione, verdetto e gettoni 100/250/450/700/1000 | OK |
| Finale «KARAOKE CHIUSO» con ATLANTE 400 | OK |
| Finale a quattro righe, senza overflow a 1280×720 | OK (E2E) |
| Finale senza titolo, liriche e punti della manche 5 | OK (E2E) |
| Layout senza scroll a tutte le risoluzioni | OK |
| Console senza errori | OK |

## Non verificato / non verificabile

- **Sincronizzazione al millisecondo:** le righe hanno tempi e la clip si ferma dentro il brano, ma non ho misurato lo scarto tra riga attiva e campione audio.
- **Qualità delle clip sintetiche:** 53/64 sono toni di prova; caricamento e avvio verificati, contenuto musicale no.
- **Clip che si ferma a fine riga, con e senza clip:** lo stop è verificato dentro la clip, non il taglio esatto a fine riga.
- **Cosa vede il tavolo che perde la prenotazione:** non osservato.
