# KARAOKE — collaudo autonomo

> **Preparazione del 10 dicembre 2026.** Il bonus non era mai stato provato con
> i media veri. Per sentire il brano e leggere il testo in TV servono due file
> locali, non versionati:
>
> - `npm run scarica:karaoke` crea le clip da 30 s tagliate sul rigo del testo
>   (`offsetMs` della banca), una per ogni canzone;
> - `node scripts/bonus/scarica-testi.mjs --dal-banca --forza` scarica i testi
>   sincronizzati da LRCLIB per **tutte** le canzoni della banca e scrive
>   `lyrics-bonus-it.json`.
>
> La TV mostra il testo riga per riga, si ferma a fine rigo e apre la
> prenotazione del microfono per 30 secondi. Il contratto resta quello descritto
> sotto (clip, stop a fine riga, gettone, verdetto della regia).

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 22:48–23:35 · test media e audit 8 dicembre 2026, 01:06–02:25 |
| Risoluzioni | TV 1280×720 · telefoni 390×844, 360×640, 320×568, 412×915 |
| Dati | `dati/campagna.json` (karaoke), `dati/audio.json`, `dati/karaoke-media.json`, `dati/media-generati.json` |
| Banco | quattro telefoni, regia, TEST LOCALE |
| Media | **64/64 clip reali allineate** (yt-dlp, 30 s) · **64/64 testi sincronizzati** (LRCLIB) · 5 manche scelte tra le 64 cantabili |

## Cosa è stato eseguito

- Bonus KARAOKE dal TEST LOCALE, 5 manche, prenotazione del microfono, «CHI CANTA?», gettone assegnato, classifica del bonus.
- Campagna completa, screenshot TV/telefono, layout, stile.
- Inventario media: `lyrics-bonus-it.json` presente, 5 manche con testi sincronizzati; 64 clip in banca.

## Test media (10 dicembre 2026)

- `node scripts/banche/scarica-audio-karaoke.mjs --force` ha rifatto **tutte le 64 clip** tagliandole sull'`offsetMs` della banca con yt-dlp (`--download-sections`, keyframe ai tagli). I file condivisi con la Musica ora partono dal punto della canzone che corrisponde al testo.
- `node scripts/bonus/scarica-testi.mjs --dal-banca --forza` ha scritto **le 64 manche con righe sincronizzate**; `KaraokeService` pesca le cinque manche solo tra queste, quindi in TV non arriva più «TESTO NON DISPONIBILE» per mancanza di liriche. Il downloader ora riprova quando LRCLIB risponde 429: prima la raffica di richieste scartava le canzoni senza motivo.
- `npm run check:karaoke -- --require` → **64 brani in banca, 64 con testi completi**, 0 file mancanti (exit 0).
- Banco di prova TV (`/tv?karaoke-demo=1`) in Chromium 1600×900: la schermata mostra il testo grande, la riga corrente e quella appena passata, «IN ASCOLTO», le cinque manche e i punti. Il testo è leggibile a distanza.
- Il banco di prova usa lo **stop vero** (`chooseStop`, lo stesso della serata): la clip si ferma dove si fermerebbe davvero e restano due righe da cantare. Il test unitario controlla che `stopAtMs` non venga più sostituito con un punto fisso.
- `check:karaoke` controlla che ogni riga abbia un tempo crescente e che le manche con testo siano almeno cinque; lo stop è coperto dai test del componente.

Le clip sono **reali** (non più toni sintetici), ma la qualità della versione scelta da YouTube non è stata ascoltata una per una. `lyrics-bonus-it.json` e `static/media/` sono in `.gitignore`: senza distribuirli, un ambiente nuovo ripresenta i testi mancanti e i 404.

## Bug

### BUG-KARAOKE-01 — ALTA — TESTO — APERTO (NON RIPRODOTTO CON I MEDIA PRESENTI)
**Dove:** TV · **Riproduzione:** 1/1 (manche 1 su 5).

**Passi:** avviare KARAOKE e guardare la TV all'inizio della prima manche.

**Atteso:** il testo della canzone (la TV «mostra il testo»: è la regola del bonus).

**Osservato:** la TV stampa **«TESTO NON DISPONIBILE»** e la schermata resta senza liriche. Dalla manche 2 compaiono le liriche («LA SOLITUDINE»). La prima manche è ingiocabile come karaoke: chi canta non ha il testo.

**Evidenza:** `dati/campagna.json` → `karaoke.fasi[0].tvText`; screenshot `img/karaoke/fase01-tv-1280x720.png`.

**Stato 8/12:** con `lyrics-bonus-it.json` presente, 5/5 manche hanno righe (7–9); la prima («Ogni volta») ne ha 9. Il difetto non si ripete, ma resta legato alla distribuzione dei testi, che non sono versionati.

**Chiusura (10 dicembre 2026):** i testi arrivano a tutte le 64 canzoni; `KaraokeService` sceglie le cinque manche solo tra quelle e il banco TV di prova lo conferma. Una manche senza liriche non entra più in scaletta.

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
| 64/64 clip reali allineate alla banca; 0 file mancanti (`check:karaoke --require`) | OK |
| 64/64 canzoni con testo sincronizzato; la selezione usa solo quelle | OK |
| Testo in TV leggibile, riga corrente e precedente, nessun titolo della manche successiva | OK (banco TV) |
| Stop scelto il più tardi possibile, con 2 righe da cantare, anche nel banco di prova | OK (test unitari) |
| Manche 2–5 complete, non solo la prima | OK (test media) |
| Prenotazione, verdetto e gettoni 100/250/450/700/1000 | OK |
| Finale «KARAOKE CHIUSO» con ATLANTE 400 | OK |
| Finale a quattro righe, senza overflow a 1280×720 | OK (E2E) |
| Finale senza titolo, liriche e punti della manche 5 | OK (E2E) |
| Layout senza scroll a tutte le risoluzioni | OK |
| Console senza errori | OK |

## Non verificato / non verificabile

- **Sincronizzazione al millisecondo:** le righe LRCLIB sono allineate all'offset della banca, ma non ho misurato lo scarto tra riga attiva e campione audio.
- **Versione della clip:** yt-dlp sceglie la prima ricerca «artista + titolo + official audio»; non ho ascoltato le 64 clip per verificare che non siano live o cover.
- **Clip che si ferma a fine riga:** lo stop è a 120 ms prima del rigo successivo, non ho misurato il taglio al campione.
- **Cosa vede il tavolo che perde la prenotazione:** non osservato.
