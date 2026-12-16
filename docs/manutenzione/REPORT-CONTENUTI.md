# REPORT-CONTENUTI — audit a tappeto

> **Versione di gioco 4.0.5 — 16 dicembre 2026.** Misure eseguite su questa
> macchina con `ffprobe`/`ffmpeg` 9.0.1, Pillow 13.0.0 e gli script del
> repository. Nessun file è stato modificato dall'audit.

## 1. Audio (80 file, 23,04 MB)

| Controllo | Esito |
| --- | --- |
| File attesi dal manifesto | 80 (59 effetti + 21 loop) |
| File presenti | 80; nessuno mancante, nessuno in più |
| Codec / frequenza / canali | AAC 44,1 kHz; 59 mono (effetti), 21 stereo (loop) |
| Picco vero massimo | −3,5 dBFS (nessun clipping; tetto −1,5 dBTP rispettato) |
| Loudness loop | da −23,2 a −22,9 LUFS (bersaglio −23 ± 0,5) |
| Silenzio iniziale > 0,3 s | 2 loop: `loop/lobby.m4a` 0,719 s, `loop/gioco-casino.m4a` 0,69 s |
| Durata loop | 24,0 s (`biglie`), 60,0 s (14 loop), 60,5 s (`gioco-caccia`, `gioco-timeline`), 98,769 s (`gioco-tennis`), 102,934 s (`gioco-bomba`), 107,237 s (`lobby`), 111,5 s (`gioco-cavallo`), 117,0 s (`classifica`, `gioco-casino`) |
| `process-audio --check` | verde: 80 file, 59 effetti, 21 loop, `FONTI.txt` 80 righe |

Difetti: i due loop con silenzio iniziale (MT-B02) e i loop orfani (MT-B01).
Nessun file vuoto o corrotto.

## 2. Musica e Karaoke (411 file, 224,6 MB)

| Controllo | Esito |
| --- | --- |
| Riferimenti | 386 brani Musica + 64 canzoni Karaoke = 411 file unici (39 condivisi) |
| File su disco | 411; nessun mancante, nessun orfano |
| Codec / canali | AAC stereo; 347 a 44,1 kHz, 64 a 48 kHz (clip karaoke) |
| Durata | 28,996–30,023 s; nessun file <10 s o >40 s |
| Silenzio iniziale > 0,3 s | 4 brani: Giorgio Vanni «Naruto Shippuden» 1,288 s; 2 Unlimited «No Limit» 0,743 s; Michael Giacchino «Married Life» 0,35 s; Coolio «Gangsta's Paradise» 0,329 s |
| `check:musica-audio` | verde: 386 brani con file audio |
| `check:musica-soluzioni` | verde: 53 Colonne sonore, 30 Pubblicità |
| `check:karaoke` | verde: 64 brani, 64 testi completi |

`start-at-musica.mjs` segnala solo «Naruto Shippuden» (1,3 s → `startAt` 1,6),
ora in `docs/DOMANDE-DA-REVISIONARE.md` (M-05). Gli altri tre sono in backlog
(MT-B03).

## 3. Immagini

| Gruppo | File | Formati | Dimensioni | Peso | Mancanti / orfani / piccoli |
| --- | --- | --- | --- | --- | --- |
| Copertine Musica | 386 | JPEG | 579–1000 × 520–1000 px | 18 KB–387 KB (42,1 MB) | 0 / 0 / 0 |
| Volti Celebrità | 249 | 223 JPEG, 26 PNG | 199–960 × 194–1903 px | 6,3 KB–1,86 MB (81,9 MB) | 0 / 0 / 0 |

Tutte le immagini si aprono con Pillow; nessun file sotto 2 KB. I nomi dei file
seguono lo slug della persona (`check:foto-celebrita` verde: 249 persone, 249
file, nessun problema). `npm run check:volti-render` ha renderizzato tutti i
249 volti in Chromium e in WebKit (249/249 + 249/249, `naturalWidth > 0` e
`decode()` risolto): nessun file rotto o non decodificabile. La verifica «nessun
volto sbagliato» resta affidata all'audit Celebrità e alla revisione umana: in
questa sessione non è stato possibile confrontare visivamente tutte le 249 foto.

## 4. Banche

| Banca | Voci | Controlli | Esito |
| --- | --- | --- | --- |
| Quiz/Arena/Tennis/Cavallo | 1143 | 694 QUIZ, 421 VERO/FALSO, 22 TENNIS, 6 IMAGE_BLUR; risposta corretta unica; 0 doppioni | verde |
| Azzardo | 360 | campi obbligatori, 0 duplicati | verde |
| Bomba | 60 argomenti, 110 affermazioni | liste safe/intruders non vuote e disgiunte; `true` booleano | verde |
| Timeline | 222 eventi | label/anno validi, 0 duplicati | verde |
| Celebrità | 249 persone, 248 con 4 indizi | 4 tipi distinti, testi non vuoti; 1 non risolta (Ronaldo Nazário) | verde |
| Musica | 386 brani | 11 temi (3 ere + 8 famiglie), 0 duplicati, opere/campagne complete | verde |
| Karaoke | 64 canzoni | 64 testi, 0 duplicati | verde |
| Ruota | 62 frasi | 0 doppioni | verde |
| Ultima spiaggia | — | 0 celle sotto il minimo | verde |

Note sui controlli:
- `TRUE_FALSE` ha 2 opzioni (`VERO`/`FALSO`), non 4: il controllo «4 opzioni»
  vale per QUIZ/TENNIS.
- `IMAGE_BLUR` non ha opzioni: la soluzione è il nome della persona; le sei
  domande hanno testo identico «Chi è questa persona?» per scelta (persone e
  foto diverse).
- `audit-banche --ci` verde: doppioni 0, segnalazioni 0, campi mancanti 0,
  celle Ultima spiaggia sotto soglia 0.

## 5. Soluzione mai nei payload dei telefoni

Test backend eseguiti (esito nella sezione 6):

- `GameWebSocketControllerTest`, `WebSocketActionWhitelistTest`,
  `WebSocketConfigTest` — azioni ammesse, payload pubblici;
- `MusicCampaignPayloadTest` — la campagna Pubblicità non arriva al telefono;
- `AzzardoPayloadTest` — valore/unità non rivelati prima del verdetto;
- `ImageBlurManchePayloadTest` — il nome della persona non è nel payload del
  telefono;
- `UltimaSpiaggiaPayloadTest` — la soluzione non è nel payload;
- `CelebrityClueLeakTest`, `CelebrityPhotoGuardTest` — indizi e foto;
- `SessionAuthenticationFilterTest`, `CorsOriginsTest` — sessioni e origini;
- `KaraokeControllerTest`, `QuizControllerTest` — controller e payload.

## 6. Esito test backend

`npm run test:backend`: **318 test, 0 falliti, 0 errori, 1 saltato**,
`BUILD SUCCESS` (65 classi). Inclusi i test di sicurezza e payload:
`GameWebSocketControllerTest`, `WebSocketActionWhitelistTest`,
`WebSocketConfigTest`, `SessionAuthenticationFilterTest`, `CorsOriginsTest`,
`MusicCampaignPayloadTest`, `AzzardoPayloadTest`,
`ImageBlurManchePayloadTest` (5 test, 1 saltato), `UltimaSpiaggiaPayloadTest`,
`CelebrityClueLeakTest`, `CelebrityPhotoGuardTest`, `KaraokeServiceTest`,
`QuizServiceTest`.

## 6-bis. Volti renderizzati

`node scripts/checks/volti-render.mjs --browser=both`:

```
chromium: 249/249 volti renderizzati
webkit: 249/249 volti renderizzati
volti-render OK — 249 volti × 2 browser (chromium, webkit)
```

## 7. Correzioni fatte durante l'audit

| File | Correzione |
| --- | --- |
| `scripts/normalizza-banche.mjs` | Non riscrive più `normalizedAt` se nulla cambia: seconda corsa identica byte per byte. |
| `scripts/banche/normalizza-indizi.mjs` | Non sovrascrive più i fatti d'epoca già distinti; sostituisce solo l'epoca generica di standing. Seconda corsa identica. |
| `scripts/banche/start-at-musica.mjs` | Legge lo stderr di `ffmpeg` anche quando esce 0: prima segnalava 0 brani, ora segnala «Naruto Shippuden» 1,3 s. |
| `scripts/banche/work-colonne-sonore.mjs` | Non fallisce più perché `WORKS.size` (20) ≠ brani Colonne sonore (53): controlla solo opere mancanti e tema sbagliato. |
| `scripts/audio/generate-loops.mjs` | Commento corretto: 14 loop, non 13. |
| `scripts/caccia/schermate-luoghi.mjs` | Jar letto da `VERSION`, non più `4.0.0` fisso. |
| `apps/frontend/src/app/core/services/*` | Commenti allineati a 21 loop e a tutti i file presenti. |

## 7-bis. Prova in cartella pulita

Copia senza `static/media` né `treasure-hunt` generati (solo file versionati,
`node_modules` collegato):

- `npm run contenuti:genera`: uscita 0 in ~30 s. Rigenera audio, banche,
  tabelle, schede, galleria e PDF.
- `npm run contenuti:verifica`: uscita 0 dopo `docs:pdf`. Prima di `docs:pdf`
  era rosso solo su `docs:pdf:check` (HTML riscritti dal generatore); per
  questo `contenuti:genera` ora termina con `npm run docs:pdf`.
- Senza media locali: `check:musica-audio` avvisa (386/386 senza file, senza
  `--require`), `check:karaoke` elenca 64 clip mancanti ma avvisa,
  `check:foto-celebrita` salta, `check:caccia-mappa` avvisa. I comandi di rete
  (`aggiungi-musica.py`, `aggiungi-copertine-musica.py`, `genera-volti.mjs`,
  `genera-indizi.mjs`, `epoche-distinte.mjs`, `karaoke:testi`, `prepara-clip.mjs`,
  `scarica:musica`, `scarica:karaoke`, `caccia:palata`, `caccia:configura`) non
  sono stati eseguiti: richiedono rete o file locali.

## 8. Cosa va ascoltato a mano

1. `loop/lobby.m4a` e `loop/gioco-casino.m4a`: il silenzio iniziale di ~0,7 s è
   voluto o è un buco?
2. `loop/gioco-caccia.m4a` e `loop/gioco-timeline.m4a`: durata 60,5 s, salto di
   loop all'ascolto.
3. `loop/gioco-cavallo.m4a`, `loop/gioco-sette-e-mezzo.m4a`,
   `loop/gioco-casino.m4a`: sono i loop giusti per i bonus? Oggi non suonano.
4. Giorgio Vanni «Naruto Shippuden»: `startAt` 1,6 s è il punto giusto?
5. 2 Unlimited «No Limit», Michael Giacchino «Married Life», Coolio
   «Gangsta's Paradise»: il silenzio iniziale (0,3–0,7 s) si sente?
6. I 21 loop a volume vero: bilanciamento tra atti, giochi e classifica.
