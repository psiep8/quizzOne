# DA-ASCOLTARE — verifiche che richiedono orecchie umane

L'agente non può ascoltare l'audio: qui trovano posto le misure fatte sui file e l'elenco di ciò che deve sentire una persona. Aggiornare dopo ogni intervento audio.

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
