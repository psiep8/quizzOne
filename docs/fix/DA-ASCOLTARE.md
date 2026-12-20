# DA-ASCOLTARE — verifiche che richiedono orecchie umane

L'agente non può ascoltare l'audio: qui trovano posto le misure fatte sui file e l'elenco di ciò che deve sentire una persona. Aggiornare dopo ogni intervento audio.

## PP-08 — TV in secondo piano: audio continuo con la regia davanti (20/12/2026)

### Verifica manuale da fare a mano (l'agente non può ascoltare)

1. **Preparazione**: PC con TV su **secondo monitor/HDMI** (schermo esteso), Launcher aggiornato, Chrome o Edge installato. Apri la serata dal Launcher con **GIOCA**: la TV deve comparire in una finestra browser app separata sul secondo schermo, a schermo intero. Non usare Firefox e non tenere la TV in una scheda.
2. **Regia davanti**: apri la regia (finestra separata o telefono) e clicca sulla finestra admin; la finestra TV resta dietro/coperta. In regia il banner deve dire **Audio TV: ATTIVO** (se dice **BLOCCATO (tocca la TV)**, tocca la TV una volta e ricontrolla).
3. **Tre round di fila**: gioca almeno **3 round** (meglio se includono Musica, Quiz e un gioco con loop) tenendo la regia in primo piano e la TV coperta. L'audio TV deve restare continuo: loop di sottofondo, brani Musica, effetti di risposta e cambio fase senza silenzi, stacchi o riavvii; il timer e le fasi devono restare allineati alla TV.
4. **Finestra ridotta a icona**: prova a ridurre a icona la finestra TV e poi a ripristinarla: l'audio non deve fermarsi e la partita non deve andare in pausa da sola. (La pausa voluta dal presentatore resta l'unica pausa.)
5. **Fade e respiro Musica**: durante il reveal di Musica ascolta il fade-out di 1,8 s, il respiro di 1,5 s e l'ingresso morbido del brano dopo; nessun clic o taglio secco.
6. **Ritorno in primo piano**: clicca sulla TV e verifica che l'audio resti continuo e che il banner in regia resti **Audio TV: ATTIVO**.

### Misure headless fatte dall'agente (non ascolto)

- `e2e/pp-08-audio-tv.spec.ts`: due pagine nello stesso contesto (`/tv` e `/admin`), admin in primo piano e TV coperta simulata; AnalyserNode sul master TV: livello minimo 0,0009 e medio 0,096 durante 5 s di ascolto; LISTEN→REVEAL e REVEAL→FADE entro ±300 ms; curva di fade-out di 1,8 s con inizio uguale al clock dell'AudioContext.
- Unitari: scheda nascosta non mette in pausa la TV; `AudioContext` sospeso/interrotto viene ripreso entro 1 s; timer TV e fade Musica allineati al clock reale/audio; wake lock e Web Lock `quizzone-tv`; Launcher con flag Chrome/Edge e profilo `tv-profile`.
- Limite noto: **Firefox non supporta i flag TV** (`--app`, `--user-data-dir` con questi flag, `--disable-features=CalculateNativeWinOcclusion`); per la TV servono Chrome o Edge.

### NON verificato dall'agente

- Ascolto umano su TV fisica con secondo monitor/HDMI, click sulla regia e 3 round continui.
- Assenza di clic/stacchi percepiti all'orecchio e comportamento su browser diversi da Chromium (WebKit non installato in questo ambiente).

## PP-02 — Karaoke: stop a metà clip e testi sincronizzati (19/12/2026)

### Cosa deve sentire una persona (5 brani con verifica oggettiva, `syncOffsetMs: 0`)

1. **La solitudine** (Laura Pausini), **Certe notti** (Ligabue), **Più bella cosa** (Eros Ramazzotti), **Ogni volta** (Vasco Rossi), **Sally** (Vasco Rossi): ascoltare l'inizio della clip e verificare che la prima riga del testo parta con la voce (onset misurabile 0 ms, prima riga 0 ms).
2. **Stop verso metà clip**: la clip deve fermarsi a fine riga fra 10 e 20 s (valori calcolati: La solitudine 13,94 s; Certe notti 16,01 s; Più bella cosa 16,10 s; Ogni volta 16,49 s; Sally 16,08 s), con almeno 4 righe già ascoltate e 2 righe ancora da cantare.
3. **Dopo lo stop**: la finestra di prenotazione dura 30 s; il verdetto della regia ora usa gli stessi 30 s del manuale (prima il codice ne usava 60). Dopo CORRETTO la clip riparte dal punto di stop fino alla fine dei 30 s.
4. **Eventuale ritardo residuo**: se una riga parte prima o dopo la voce, aprire la scheda **KARAOKE SYNC** in regia (solo sviluppo), ascoltare l'anteprima e correggere con ±100 ms; ogni tocco salva `syncOffsetMs`. Approvare con **SEGNA VERIFICATA** solo dopo l'ascolto.
5. **Altri 59 brani**: restano «da ascoltare a mano» in `docs/manutenzione/KARAOKE-SYNC.md` e non entrano in scaletta finché non si caricano testi/clip reali e non li si approva.

### Misure fatte sui file locali (LRCLIB / ffprobe / ffmpeg)

- Durata LRCLIB contro durata sorgente misurata con yt-dlp/ffprobe: La solitudine 237,0 s contro 235,0 s (+2,0 s); Certe notti 261,0 contro 260,0 (+1,0 s); Più bella cosa 265,0 contro 266,0 (−1,0 s); Ogni volta 257,0 contro 257,0 (0,0 s); Sally 283,0 contro 283,0 (0,0 s). Tutti gli scarti sono ≤2 s (soglia 3 s).
- Durata clip: 30,004 s (La solitudine), 30,004 s (Certe notti), 30,017 s (Più bella cosa), 30,000 s (Ogni volta), 30,001 s (Sally).
- Onset energia (`ffmpeg silencedetect noise=-40dB d=0.05`): nessun silenzio iniziale rilevato, onset 0 ms per tutti e cinque; prima riga 0 ms, `offsetMs` uguale tra banca e testi, `syncOffsetMs` 0 ms. Scarto stimato 0 ms per tutti e cinque.
- Gli altri 59 brani della banca non hanno testi locali reali (in questo clone hanno clip sintetiche da 30 s): stato «da ascoltare a mano (testi assenti)», `syncVerified: false`, esclusi dalla scaletta.

### NON verificato dall'agente

- Ascolto umano della voce e del ritmo di ogni riga sui 5 brani verificati (la misura oggettiva controlla durata, offset, prima riga e onset, non l'allineamento di ogni strofa).
- I 59 brani restanti richiedono testi e clip reali e ascolto manuale prima dell'approvazione.

## PP-03 — Azzardo musicale (19/12/2026)

### Cosa deve sentire una persona (TV in sala, browser con blocco autoplay attivo)

1. **TV mai toccata, round Azzardo avviato dalla regia**: in regia compare il banner esatto «audio TV non sbloccato: tocca la TV». Un tocco qualsiasi sulla TV (o il tasto ASCOLTA della manche) sblocca l'audio, fa partire l'anteprima e fa sparire il banner.
2. **Inizio manche CANZONI (fase BET)**: l'anteprima parte da sola, senza premere ASCOLTA, e resta in riproduzione continua (loop) per tutta la puntata da 30 secondi. Il letto `gioco-azzardo` resta sotto ma più basso mentre suona l'anteprima; alla fermata torna al livello pieno senza stacco brusco.
3. **Fine puntata / READ / REVEAL**: l'anteprima si ferma subito e in modo pulito (niente coda o secondo brano sovrapposto); il letto torna pieno. Passando alla manche CANZONI successiva l'anteprima riparte da capo, una sola volta.
4. **Pulsante ASCOLTA/PAUSA**: mette in pausa e riprende lo stesso brano dallo stesso punto; non crea un secondo audio sovrapposto. Se la TV va in pausa e riprende, l'anteprima segue la pausa della TV.
5. **Un solo proprietario**: cambiando gioco/round o con «FERMA TUTTO» dalla regia, l'anteprima tace insieme al letto; nessun brano resta acceso nella schermata successiva.
6. **Volume perceived**: con brani reali l'anteprima deve restare chiaramente udibile sopra il letto abbassato (−12 dB sul guadagno del letto) e non distorto; la clip locale di prova è molto bassa (vedi misure), quindi la prova d'ascolto va fatta con i file reali.

### Misure fatte sui file locali (ffprobe / ffmpeg)

- `apps/backend/src/main/resources/static/media/music/queen-bohemian-rhapsody.m4a` (file presente in questo clone): `duration=30.000000`, `size=124569`, AAC mono 22050 Hz 32 kbps, `mean_volume=-43.1 dB`, `max_volume=-39.9 dB`, silenzio iniziale 0.323 s (fade-in), silenzio finale 0.608 s (fade-out da 29.4 s). Il file è una clip di prova sintetica generata da `scripts/autotest/genera-media-prova.mjs` (metadato `quizzOne test tone (not the real song)`), non il brano reale: 396 dei 421 file `.m4a` locali sono toni di prova da 30 s.
- `apps/frontend/public/assets/audio/loop/gioco-azzardo.m4a` (letto del gioco): `duration=60.000000`, `size=853873`, `mean_volume=-24.1 dB`, `max_volume=-8.3 dB`, nessun silenzio rilevato sopra −40 dB per ≥0.3 s.
- Duck del letto: `PREVIEW_BED_DUCK_DB = -12` → guadagno `0.251` applicato a `BED_LEVEL = 0.9` (letto a `0,226` durante l'anteprima, `0.9` a fermo); rampa di 0.5 s (`BED_DUCK_SECONDS`). Con la clip di prova a −43 dB il letto abbassato resta più forte del tono: in sala usare brani reali o verificare che il file scaricato non sia un tono di prova.
- Loop del file: l'anteprima è avviata con `loop=true` e non dipende dalla durata del brano; 30 s coprono esattamente una puntata BET da 30 s, brani più corti vengono ripetuti.

### NON verificato dall'agente

- Ascolto soggettivo di timbro, volume percepito, assenza di click tra loop/duck/ripresa e qualità dei brani reali in sala.
- Comportamento su TV fisica con browser diverso da Chromium (WebKit non installato in questo ambiente).

## PP-06 — Musica e Karaoke sullo stesso canale audio della TV (19/12/2026)

Nessun file audio è stato modificato: valgono le misure ffprobe/ffmpeg già riportate sopra per Karaoke (PP-02) e Azzardo (PP-03). Da sentire a orecchio:

1. **Musica**: la clip parte una volta sola dopo lo sblocco TV (o al primo gesto se il browser aveva bloccato l'avvio), senza sovrapporsi a un secondo audio; pausa TV e riprendi riportano lo stesso brano dal punto giusto; cambio gioco o FERMA TUTTO lo spengono subito.
2. **Karaoke**: la clip parte dall'inizio della manche, si ferma al punto scelto per la prenotazione, riprende dopo un CORRETTO fino alla fine dei 30 s e non lascia code quando si passa alla manche dopo.
3. **Pausa e sblocco**: con pausa TV la clip tace e riparte solo se era in onda; al primo gesto dopo un blocco autoplay il brano Musica riparte da solo senza doppioni; il pulsante «AVVIA LA CLIP» del Karaoke sparisce appena l'elemento suona davvero.
4. **Cambio proprietario**: passando da Musica a Karaoke o da un gioco all'altro non resta acceso nessun brano o clip del gioco precedente.

### NON verificato dall'agente

- Ascolto umano di Musica e Karaoke sulla TV fisica e assenza di click/doppioni percepiti all'orecchio.
- Prova su browser diversi da Chromium (WebKit non installato in questo ambiente).

## NF-02 — Musica: reveal lungo, fade-out, respiro e ingresso morbido (19/12/2026)

Costanti facili da cambiare in `apps/frontend/src/app/shared/models/game-timings.ts` → `GAME_TIMINGS.MUSIC`: `revealSeconds: 16`, `fadeOutSeconds: 1.8` (★ 1,5–2 s), `breathSeconds: 1.5`, `fadeInSeconds: 0.3`.

### Cosa deve sentire una persona

1. **Reveal di 16 secondi**: dopo la soluzione titolo, artista, anno e copertina restano a schermo e il brano pulito continua per tutto il reveal; la sala ha il tempo di cantare.
2. **Fade-out di fine reveal (1,8 s)**: il brano cala con una curva lineare in dB fino al silenzio, senza stop secco, clic o tagli; il reveal resta visibile durante la sfumatura.
3. **Respiro (1,5 s)**: fra due brani non si sente più la canzone, risale il solo letto d'atto; nessuna coda del brano precedente e nessun anticipo del successivo.
4. **Ingresso del brano dopo (0,3 s)**: l'anteprima successiva parte morbida, senza pick iniziale né sovrapposizione con la precedente.
5. **Pausa/ripresa TV durante il fade**: mettere in pausa a metà sfumatura e riprendere; il livello deve ripartire da dove era, senza clic né salti di posizione. Ricaricare la TV durante fade o respiro deve riprendere la stessa fase e lo stesso punto.
6. **Stesse regole per tutti i temi**: Colonne sonore, Pubblicità, vinile e storpiatura usano gli stessi tempi; la curva di storpiatura 0–8/8–20/20–30 s non cambia, il fade riguarda solo la fine del reveal.

### Misure headless (non ascolto)

- `scripts/checks/nf-02-forma-onda.test.mjs`: forma d'onda renderizzata in Chromium headless (OfflineAudioContext), nessun picco oltre la sorgente, discesa monotona in dB durante il fade, silenzio di respiro ≤ 1,5 s + 200 ms, nessuna sovrapposizione fra i due toni, fade-in di 0,3 s.
- `music.mode.spec.ts` e `song.component.spec.ts`: tempi, fasi, pausa/ripristino nel fade, curva sul gain esistente, un solo elemento audio.
- `framesOver50 = 0` resta misurato da `e2e/musica-storpiatura.spec.ts` (CPU 4×).

### NON verificato dall'agente

- Ascolto umano di timbro, morbidezza percepita del fade-out/respiro/fade-in e assenza di clic sulle casse della TV.
- Prova su TV fisica e browser diversi da Chromium (WebKit non installato in questo ambiente).

## PP-07 — PRIMA DELLA SERATA: lista breve da ascoltare a mano (19/12/2026)

Il controllo del pannello MEDIA e di `npm run contenuti:pre-serata` verifica presenza, durata, codec, decodifica, silenzio, `syncVerified`/`offsetMs` e decodifica in Chromium headless. **Non ascolta**: riconoscibilità, gradevolezza, volume percepito e testi giusti vanno approvati qui da una persona prima della serata.

| # | Cosa ascoltare | File / voce | Esito da approvare |
| --- | --- | --- | --- |
| 1 | Karaoke verificato 1: clip e testo a schermo dall'inizio | `La solitudine` — clip in `/media/music/` | ☐ sync e testo giusti |
| 2 | Karaoke verificato 2: clip e testo a schermo | `Certe notti` | ☐ sync e testo giusti |
| 3 | Karaoke verificato 3: clip e testo a schermo | `Più bella cosa` | ☐ sync e testo giusti |
| 4 | Karaoke verificato 4: clip e testo a schermo | `Ogni volta` | ☐ sync e testo giusti |
| 5 | Karaoke verificato 5: clip e testo a schermo | `Sally` | ☐ sync e testo giusti |
| 6 | Musica: volume e riconoscibilità di un brano campione per tema | primi 3 brani del campione Playwright | ☐ udibile e riconoscibile |
| 7 | Azzardo: anteprima musicale e copertina | `gioco-azzardo` + copertina campione | ☐ parte e non copre la voce |
| 8 | Altri 59 brani Karaoke senza `syncVerified=true` | `karaoke-bank.json` (59 voci segnalate come anomalie) | ☐ completare/approvare o tenere esclusi |

Nota: i 59 brani Karaoke non verificati sono esclusi dal gioco finché non hanno testo+clip+sync approvati; il verdetto PRONTO richiede 5 brani verificati e 0 anomalie.
