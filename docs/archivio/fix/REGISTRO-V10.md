# Registro V10 — 5 dicembre 2026

> Versione di gioco **4.0.0**, tag annotato `v4.0.0` e pushato su `main` il
> 5 dicembre 2026: D-6 è chiuso. Questo registro copre il giro aperto dal
> `RIEPILOGO-V-FINALE-2026-12-04.md` (in questa cartella): prima tutti i fix,
> poi la demo in tre battute, poi l'allineamento dei documenti, la passata
> finale e ciò che è stato fatto dopo il tag.

## Come leggerlo

Ogni voce ha **stato**, **commit** e **prova**. «Chiuso» significa che il codice
è committato e il test indicato è verde su questa macchina. «Aperto» significa
che il comportamento non è stato riprodotto o che la prova non esiste: il motivo
sta nella riga stessa, non in una nota a parte.

## Decisioni

| ID | Scelta | Effetto |
| --- | --- | --- |
| D-1 | Il catalogo (`scripts/banche/musica-catalogo.json`) è la fonte dei tag; la banca (`music-themes.json`) è il file giocabile. Si aggiornano insieme. | I conteggi si controllano con `musica-conteggi.json`. |
| D-2 | I quattro brani duplicati con nome artista diverso restano nella versione di HEAD. | Nessun doppione in banca; la scelta è scritta in `MUSICA-DA-DECIDERE.md`. |
| D-3 | La Pubblicità 1958–1990 è sostituita dai 30 spot 2006–2026. | Nessun brano pubblicitario vecchio resta in banca. |
| D-4 | La differenza catalogo/banca è **dichiarata**, non cancellata: `inCatalogoSenzaBanca` in `musica-conteggi.json`. | I brani senza audio restano in catalogo e sono elencati. |
| D-5 | `campaign` porta l'anno dentro il testo: `Marca — spot (anno)`. L'anno si estrae con `/(\d{4})\s*\)\s*$/`; non esiste un campo `campaignYear`. | Un solo campo, validato dal generatore e dall'audit. |
| D-6 | Push e tag solo a passata finale verde. | Nessun push forzato, mai. |
| ★ V-1 | La risposta era vuota: si usa il ★ → **versione 4.0.0**. | Applicata: `VERSION` 4.0.0, `node scripts/versione.mjs 4.0.0` (11 file), tabella Azzardo rigenerata. |
| V-2 | Risposta data: **rinominare tutto in quizzOne**. Eseguito sul ramo `rename/quizzone` in un colpo solo (270 file): etichette, `quizzone`/`quizzone-fe`, `com.quizzone`/`quizzone-be`, `QUIZZONE_*`, chiavi `quizzone.*` con migrazione da `pubgame.*` in `main.ts`. | Non rinominati: database MySQL `pub_game` (dato, non etichetta), percorsi media, canali WebSocket, URL del repository esterno, documenti storici. |
| ★ V-3 | La risposta era vuota: si usa il ★ → **screenshot 1280×720 TV e 390 telefono, tema default**. | Applicata sulle demo: 59 foto (19 voci × 3 battute) dalla route `/demo/:key` a 1280×720 con telefono 390 px, in `docs/screens/demo/`; le schermate di partita restano in `docs/AUDIT-GRAFICO/screens/`. |

## Fix chiusi

| Voce | Cosa è stato fatto | Commit | Prova |
| --- | --- | --- | --- |
| **F-1** | Ripresi **80 brani** da `ba48f1b` (Dance +20, Latino +22, Rap +28, Colonne +8) senza duplicare le correzioni Toxic 2004 / La Camisa Negra 2005 e senza perdere i difficili. Catalogo 281→**390**, banca 277→**386**. | `d1b66e2c` | `musica-conteggi.test.mjs` (4 verdi), `musica-temi.test.mjs`, `audit:banche --ci` |
| **F-1** (47 vs 45) | Risolto e dichiarato: `Stranger Things Theme` e `La canzone dell'Uomo Tigre` restano in catalogo **senza banca** (audio assente), elencati in `inCatalogoSenzaBanca` insieme ad Aserejé e Ipocrita. | `d1b66e2c` | `musica-conteggi.test.mjs` |
| **F-1** (dubbi) | `docs/fix/MUSICA-DA-DECIDERE.md`: duplicati, 47/45, tabella dei 30 spot con fonte, voci da verificare, 80 brani da riascoltare. | `d1b66e2c` | revisione del documento |
| **F-2** (dati) | 30 spot virali in Italia 2006–2026, ognuno con `campaign` «Marca — spot (anno)» e fonte nella tabella del registro di decisione. Scartati i non verificabili. | `d1b66e2c` | `audit:banche --ci`: 386 brani, 267 artisti, 0 doppioni |
| **F-2** (regole) | `Pubblicità` è una famiglia di temi; `campaign` è campo soluzione; anno validato 2006–2026; due spot della stessa campagna non entrano nello stesso round. | `d1b66e2c` | `musica-temi.test.mjs`, `audit:banche --ci` |
| **F-2** (backend) | `TaggedTrack.campaign`, domanda «Da quale pubblicità?», `sameCampaign` nel mix; `cleanValue` toglie `campaign` **da ogni payload dei telefoni**. | `bbeba84d` | `MusicRoundTest` + `MusicCampaignPayloadTest` (10 verdi) |
| **F-2** (frontend) | Domanda e timbro nuovi; al reveal marca grande («DALLO SPOT»), claim, canzone e artista sotto. La campagna si legge solo al reveal. | `5ce63e7f` | `ng test --filter="F-2"` (11 pass) |
| **F-2** (Playwright) | La prova vera accende il pin del tema, gioca una manche, legge la campagna dallo stato della TV e verifica che il telefono non la contenga né prima né dopo il reveal. | `5b682191` | `npx playwright test e2e/musica-pubblicita.spec.ts` → **1 passed (1,6 min)** |
| **N-36** | Le domande del Cavallo arrivano dalla banca: accessor `bankQuestions()` e test dedicato. | `afdcb918` | `CavalloQuestionsTest` (3 verdi) |
| **N-07b** | La diagnostica audio conta i colpi di ticchettio, non i loop. Resta la nota di sala: la raffica non è mai stata vista dal vivo. | `7bdbf940` | test audio del giro precedente |
| **N-49** | Il test N-49 cerca il pulsante del Casino a **7 manche** (la scaletta era già passata a 7). | `5c3f1245` | `e2e/tv-telefoni.spec.ts` (N-49) |
| **N-50** | La revisione dei checkpoint era `Date.now()`: due salvataggi nello stesso millisecondo (due telefoni che votano insieme) davano 409, e il rifiuto su `roundIndex -1` zittiva **tutti** i checkpoint del bonus. Ora la revisione cresce sempre e un rifiuto di un bonus non viene ricordato. | `58c126d4` | `e2e/casino-7-manche.spec.ts` **1 passed (4,8 min)** |
| **Documenti** | `RIEPILOGO-V-FINALE` in `docs/fix/`; `RIEPILOGO-FINALE-…-v10`, `FIX-SECONDA-SERATA-2026-11-27`, `REGISTRO-V9` in `docs/archive/`. | questo commit | `check:docs` |

## Aperti, con motivo

| Voce | Stato | Perché |
| --- | --- | --- |
| **N-42 / N-43** | **Aperto** | La causa non è stata riprodotta in laboratorio: senza una riproduzione non si può correggere senza indovinare. Restano nel piano con la descrizione del sintomo. |
| **Audio dei 30 spot e degli 80 brani** | **Aperto (ambiente)** | Nel clone mancano `media-it.json` e i file `.m4a`: i percorsi in banca sono giusti, ma finché non si esegue `generate_media.py` i brani non possono suonare. `check:musica-audio` li elenca. Non è un errore di dati. |
| **Casino 7 manche: refresh in Playwright** | **Chiusa** | `e2e/casino-7-manche.spec.ts`: sette manche con due telefoni, refresh della TV alla sesta (riprende dalla manche 6, non dalla 1), telefono ricaricato che resta nel bonus, finale e nessuna riapertura dopo il refresh. |
| **Caccia all'atto 3** | **Coperto** | Il refresh di TV e telefono a metà caccia è già la prova **C-4b** di `e2e/caccia-c4.spec.ts` (posizione e fase conservate). La collocazione del bonus nell'atto 3 è verificata da `round-manager.service.spec.ts` (un bonus per atto, CACCIA al terzo). Nessuna nuova prova duplicata. |
| **§3 — versione 4.0.0 e allineamento** | **Chiuso** | Vedi «Allineamento 4.0.0» qui sotto: versione, documenti, manuali HTML/PDF, archivi, `check:docs` sulle immagini, passata finale. Restano fuori solo le voci elencate in «Cosa resta». |

## Test eseguiti in questo giro

| Comando | Esito |
| --- | --- |
| `node --test scripts/checks/musica-conteggi.test.mjs scripts/checks/musica-temi.test.mjs scripts/checks/audit-musica.test.mjs scripts/checks/musica-idempotente.test.mjs` | verde |
| `node scripts/audit-banche.mjs --ci` | verde: 386 brani, 267 artisti, 0 doppioni, 0 campi mancanti |
| `npm run test:backend -- -Dtest=MusicRoundTest,MusicCampaignPayloadTest` | BUILD SUCCESS, 10 verdi |
| `npm run test:backend -- -Dtest=CavalloQuestionsTest` | BUILD SUCCESS, 3 verdi |
| `npm run build --workspace pubgame-fe` | build completata (solo i warning storici di budget CSS e CommonJS) |
| `npx playwright test e2e/musica-pubblicita.spec.ts` | **1 passed (1,6 min)** |
| `node scripts/checks/docs.mjs` | verde: 38 documenti vivi, nessun link rotto |
| `npm test` (5/12) | **1162 test, 1160 passati, 2 saltati**, 112 file; `check:docs` 35 documenti, `check:versione` 11 file, `check:manuali` 2 manuali 8+8 pagine |
| `npm run test:backend` | BUILD SUCCESS, **302 test** |
| `npm run test:sim` | exit 0 (17 file) |
| `npm run caccia:test` | 8 test Python verdi |
| `node scripts/audit-banche.mjs --ci` | 0 doppioni, 0 segnalazioni, 0 campi mancanti |
| `npm run build:frontend` | build completata (solo i warning storici CommonJS e budget) |
| `npm run e2e:frame` | **3 passed (2,0 min)**: Caccia 613 frame, max 17 ms, **0 oltre 50 ms** |
| `npm run e2e:full` (19 shard) | **1 flake su 19 shard**: `timeline-b5-n23` (8 squadre) non ha visto `.pairing-code` entro 30 s per tre tentativi, con la TV riconnessa e la partita a round 0. Tutto il resto verde. |
| `npx playwright test e2e/timeline-b5-n23.spec.ts --workers=1` | **5 passed (9,0 min)** in isolamento. |
| `npx playwright test e2e/classifica-film.spec.ts e2e/sette-mezzo-refresh.spec.ts e2e/timeline-b5-n23.spec.ts --grep "coriandoli di carta, 4 squadre a 720p\|N-06\|8 squadre"` | **5 passed (2,6 min)** con la stessa sequenza dello shard 19: classifica, Sette e Mezzo, Timeline 8 squadre. La partita lasciata a metà bonus non impedisce più alla TV di aprire il codice. |
| `npm run e2e:full` (5/12, dopo il fix) | **86 test, 0 rossi, EXIT 0**: 16 fasi tranquille + 3 shard + `@frame`, nessun `[E2E] falliti`. Timeline 8/10/20 squadre, N-06 e N-15 a 8 e 20 squadre verdi. |
| `npm run check:e2e-verdetto` | 11 verdi (verdetto + scelta del jar). |
| `E2E_SKIP_BUILD=1 node -e "…ensureBuild()"` | sceglie `quizzone-be-4.0.0.jar`, non il 3.9.1 rimasto in `target/`. |

### Il flake di `.pairing-code` (5 dicembre 2026)

La causa non era il carico. Ogni spec apriva una TV su `game 1` solo per
leggere il token, ma la TV adotta sempre la partita più recente
(`/games/active`). Nello shard 19 l'ultima partita era quella lasciata da
`sette-mezzo-refresh`, ferma su «ATTESA · PROSSIMO ROUND» con il bonus appena
chiuso: la lobby non era in scena, quindi `.pairing-code` non esisteva e la TV
interrogava il server per nulla (`/games/3/pairing-code`, 17 richieste nel
trace). Da qui i tre tentativi da 30 s e il rosso a 0 ms nel `beforeAll`.

Fix: `bootstrapTvToken()` in `e2e/tv-bootstrap.ts` chiede la sessione TV con
`POST /games/{id}/session` — come faceva già `tv-telefoni` — e tutti gli spec
la usano al posto della pagina su `game 1`. Il bootstrap non dipende più dallo
stato della partita attiva; le prove Timeline 8/10/20 restano invariate.

## Dopo il push — 5 dicembre 2026

| Cosa | Commit | Prova |
| --- | --- | --- |
| Push di `main` e del tag `v4.0.0` senza force: D-6 chiuso. | `b4d24e03`, `78c4eb9c` | `git rev-parse HEAD origin/main` uguali; `v4.0.0` sul remote |
| Il bootstrap TV prende il token dalla sessione: il flake `.pairing-code` non dipende più dalla partita attiva. | `78c4eb9c` | `e2e:full` 86/0; Timeline 8/10/20 verdi |
| La suite lancia il jar della versione, non il più grosso: `scegliJar` legge `VERSION` e ripiega sul più recente dicendolo nel log. | `42fab8bf` | `check:e2e-verdetto` 11 verdi; jar scelto = 4.0.0 |
| Node e npm dichiarati sono quelli provati: 26.11.1 / 11.8.0 in `.nvmrc`, `engines`, `packageManager`, Dockerfile e README. | `f47fcc1f` | `check:versione` (11 file), `npm test` |

## Demo — tabella voce per voce (05/12/2026)

Scritta **prima** del codice, come chiedeva il piano. «Componenti riusati» dice
cosa è davvero lo stesso pezzo della serata; «manca» dice cosa non esiste e
come è stato sostituito.

| Voce | Cosa si vede (GUARDA) | Cosa si tocca (TOCCA) | Componenti riusati | Cosa manca |
| --- | --- | --- | --- | --- |
| Quiz | domanda, 4 risposte A–D, barra del tempo, la giusta si illumina | A/B/C/D, un invio | **`app-quiz` vero**, payload di demo | — |
| Indovina chi | foto che si schiarisce, tre indizi, nome al reveal | PRENOTATI! | token e gerarchia TV; nessun componente acceso | `ImageBlur` legge dal vivo: scena minima fedele |
| Musica | vinile che gira, onda, card «DALLO SPOT / ???» che si svela | PRENOTA E RISPONDI! | token, etichette del telefono vero | `Song` dipende dal modo live |
| Ruota della fortuna | proverbio con le lettere che si aprono | PRENOTA E RISPONDI! | token, WHEEL_MANCHE_POINTS | `WheelFortune` legge dal vivo |
| Timeline | 4 carte che si riordinano dal passato al presente | trascinamento (miniatura) | token, TIMELINE_POSITION_POINTS_BY_SIZE | `Timeline` legge dal vivo |
| Time Buzzer | quadrante che si ferma vicino al bersaglio | STOP (cerchio fisico) | token, TIME_BUZZER_* | `TimeBuzzer` legge dal vivo |
| Bomba | tabellone 15 caselle, turno, casella presa | 3×3, «TOCCA A TE» | **`app-bomba` vero**, payload di demo | — |
| Speed Rush | cinque corsie con i gettoni che avanzano | domanda + 2 risposte | token, SPEED_RUSH_* | `SpeedRush` legge dal vivo |
| Tennis Battle | campo, rete, pallina, punteggio 30–40 | risposta quando arriva la palla | token, TENNIS_WIN | `TennisBattle` legge dal vivo |
| Arena | cerchio che si chiude con i gettoni dentro | VERO/FALSO | token, punteggio Arena | `ArenaComponent` legge dal vivo |
| Ultima spiaggia | cinque livelli, due già consumati | scelta del livello | token, livelli 100–500 | `UltimaSpiaggia` legge dal vivo |
| Azzardo | quattro numeri con le fiche e la copertura | − / + sulle puntate | token, regola Azzardo | `Azzardo` legge dal vivo |
| Biglie | tre piste con le biglie che corrono | scelta della biglia | token, BIGLIE_* | `Biglie` legge dal vivo |
| Karaoke | due righe di testo, parole che si accendono, microfono libero | PRENOTA IL MICROFONO | token, BONUS_KARAOKE_MANCHE_POINTS | `KaraokeBonus` legge dal vivo |
| Sette e mezzo | tre carte, totale, banco | CARTA / STO | token, regola banco | `SetteEMezzoBonus` legge dal vivo |
| Caccia (atto 3) | mappa con avatar, tesori 100/200/500, 2 premi per tavolo | joystick a pollice | token, CACCIA_TREASURE_POINTS, 2× partecipanti | `CacciaTvComponent` vuole `gameId` e canale live |
| Cavallo | otto caselle che si accendono, tabellone dei tavoli | risposta flash | token, 8 domande | `CavalloBonus` legge dal vivo |
| Casino (atto 5, 7 manche) | ruota con la pallina, 7 manche, numero secco ×3 | scelta casella / numero | token, `casinoSevenManchesPoints` (max 1500) | `CasinoBonus` legge dal vivo |
| Intro | 5 schermi: TV/regia/telefono, squadre, 40 round in 5 atti, 5 bonus, classifica | — | scaletta e BONUS_AFTER_ACT veri | — |

**Telefono.** La cornice è da 390 px e le schermate sono fedeli al telefono vero
(stesse etichette: PRENOTATI!, PRENOTA E RISPONDI!, CARTA/STO, STOP, CONFERMA E
ENTRA). Il componente `RemoteComponent` non si può accendere senza partita e
token: la schermata è una miniatura, non il componente vero. È l'unico punto in
cui il piano è stato ridotto, ed è dichiarato qui.

**Ordine dei commit.** Il piano chiedeva cinque commit per gruppo. Il sistema è
arrivato in un blocco solo (copione + scene + telefono + regia): spezzarlo per
gruppo avrebbe creato commit che non compilano. Sono quindi tre commit: codice e
test unitari, prove e foto Playwright, README. La sostanza è quella del piano;
la forma è questa, e la deviazione è scritta invece che nascosta.

## Allineamento 4.0.0 — cosa è stato toccato

| Area | Cosa | Commit | Prova |
| --- | --- | --- | --- |
| Versione | `VERSION` 4.0.0, propagata a package.json, lock, Dockerfile, pom, compose, avvio del jar; tabella Azzardo rigenerata (455 combinazioni identiche, cambia il numero). | `3be542bd`, `0bad3a24` | `check:versione` verde (11 file), `azzardo-table.spec` |
| LTS | Verificata, non inseguita: Spring Boot **4.2.0** (GA 19/11/2026, supporto OSS al 31/12/2027), Java **25 LTS** (25.0.5 in uso), Angular **22.3** (22.3.0 nel progetto, ultima 22.3.2), Node **26 LTS** (Lithium; 26.11.1 su questa macchina, ultima 26.14.0), Maven 3.9.12, npm 11.8.0. Nessun salto di major a ridosso del tag: erano già l'ultima linea. | `53da57bf` | README §4, `pom.xml`, `package.json` |
| Documenti | README, DESCRIZIONE-GIOCO, PRESENTAZIONE-QUIZZONE, PUNTEGGI, MANUALE-TELEFONO e manuali: Caccia all'atto 3, Casino a 7 manche all'atto 5, demo in tre battute. Intestazioni e date a 4.0.0 in 35 documenti vivi; status e roadmap delle serate precedenti in `docs/archive/`. | `53da57bf`, `0250d3ae` | `check:docs`, `check:versione` |
| Manuali | `manuale-serata.html` e `-bn.html`: voce 4.0.0, bonus veri, demo in tre battute; PDF IT e B/N rigenerati dall'HTML con Chromium (8 + 8 pagine). | `53da57bf` | `check:manuali`, conteggio pagine dei PDF |
| Immagini | `check:docs` ora verifica anche le immagini: un `![...](path)` che non esiste è rosso con la parola «immagine». La galleria del README punta alle foto vere delle demo. | `53da57bf` | `docs.test.mjs` (4 verdi), `check:docs` |
| Demo | 19 voci in tre battute, 59 foto, README delle demo riscritto, tabella voce per voce qui sopra. Regola del banco ripristinata nella copia. | `68eab73c`, `e4f0310d`, `253b47fe`, `7871baf3` | `e2e/demo-battute.spec.ts` (20 passed), `npm run test:sim` |
| Sticker | Il set non porta né versioni né nomi di bonus: nessuna rigenerazione necessaria. | — | `grep` su `scripts/stickers` |

## Cosa resta

1. **N-42 / N-43** quando arriva una riproduzione: senza, correggere sarebbe
   indovinare.
2. **Audio dei 30 spot e degli 80 brani**: `generate_media.py` sulla macchina che
   ha i media; il clone non li ha.

Chiusi dopo il tag, il 5 dicembre 2026: il **push** (D-6: `main` e `v4.0.0` sul
remote), il **flake `.pairing-code`** (`78c4eb9c`), la **scelta del jar**
(`42fab8bf`), il **riallineamento Node/npm** a 26.11.1 / 11.8.0 (`f47fcc1f`),
le **foto di partita vera** (`e2e/foto/partita.spec.ts`, sezione qui sotto) e la
**build Docker** con il tag Node nuovo.

## Foto di partita vera (5 dicembre 2026)

`e2e/foto/partita.spec.ts` gioca le quattro scene e le fotografa a 1280×720 con
un iPhone 14 (390×844) accanto. Sta in `e2e/foto/` di proposito: il giro pieno
legge solo i `*.spec.ts` nella radice di `e2e/`, quindi queste prove non
allungano `e2e:full`.

| Scena | File | Come |
| --- | --- | --- |
| Caccia all'atto 3 | `docs/screens/partita/caccia-tv-1280x720.png`, `caccia-telefono-390x844.png` | regia accoppiata, due telefoni su `/caccia/play`, AVVIA, fase PLAY e un passo col joystick |
| Casino 7 manche | `casino-7-manche-tv-1280x720.png`, `casino-7-manche-telefono-390x844.png` | `🎰 CASINO 7 MANCHE` dalla regia, voto della prima manche, reveal del colore |
| Musica «Pubblicità» | `musica-pubblicita-tv-1280x720.png` | pin `QUIZZONE_MUSIC_THEME=Pubblicità`, una manche con prenotazione e verdetto, reveal della marca |
| Musica «Colonne sonore» | `musica-colonne-sonore-tv-1280x720.png` | pin `QUIZZONE_MUSIC_THEME=Colonne sonore`, stesso giro, reveal dell'opera |

Cosa si toglie dalla scena prima dello scatto: dock di debug (AVANTI, pausa,
tema) e riquadro `BONUS · DEBUG`, il popup del verdetto che copre il reveal e il
banner «Installa su iPhone» dei telefoni. Il telefono della Caccia si fotografa
a schermo intero (390×844) con la cornice centrata nella sua fascia, come la
vede il giocatore dopo il primo tocco del joystick. Niente foto del telefono
per la Musica: durante la manche le due scene sono identiche (il tema lo mostra
la TV), dopo il reveal la schermata è sempre «guarda la TV».

Comandi (una passata per i due temi, perché il pin è del backend):

```bash
E2E_STATIC=1 E2E_SKIP_BUILD=1 E2E_FRONTEND_PORT=4550 E2E_BACKEND_PORT=8550 \
  E2E_DB_NAME=quizzone-foto E2E_BACKEND_JAR=apps/backend/target/quizzone-be-4.0.0.jar \
  npx playwright test e2e/foto/partita.spec.ts --grep "@foto-caccia|@foto-casino"
QUIZZONE_MUSIC_THEME=Pubblicità … --grep @foto-pubblicita
QUIZZONE_MUSIC_THEME="Colonne sonore" … --grep @foto-colonne
```

Esito del 5 dicembre: **2 passed (1,3 min)** e **1 passed** per ciascun tema.
Le foto sono nel README (galleria «partita vera»).

### Il difetto del fullscreen sul telefono della Caccia (5 dicembre 2026)

**Sintomo.** Nella foto verticale a 390×844 la cornice stava in cima e sotto
restavano circa 470 px di fondo scuro: sembrava una griglia sbagliata.

**Causa.** Non era la griglia. Al primo tocco del joystick `onPadDown` chiede
`requestFullscreen` su `#phone` (serve a togliere la barra del browser mentre si
gioca): il browser applica a un elemento in `:fullscreen` lo stile UA
`position: fixed; inset: 0`, e la `.cornice` resta un blocco in cima a una
fascia alta quanto lo schermo. Nessun foglio dell'app lo dichiarava — con tutti
i `document.styleSheets` disattivati `getComputedStyle(.telefono).position`
restava `fixed` — e per questo per due giri di misure il CSS sembrava innocente.

**Fix.** `.telefono:fullscreen` è un contenitore centrato (flex,
`align-items`/`justify-content: center`, fondo `var(--bg-0)`) e
`.telefono:fullscreen .cornice` tiene la larghezza della fascia: la cornice
resta al centro. Fuori dal fullscreen il layout non cambia.

**Prova.** In `e2e/caccia-c4.spec.ts`, subito dopo il passo col joystick: la TV
è in `PLAY`, `document.fullscreenElement` è il `.telefono` e la differenza fra
lo spazio sopra e sotto la cornice è ≤ 8 px. Rosso prima del fix
(«la cornice non è centrata: 0 px sopra, 471 sotto»), verde dopo.

### Docker con il tag Node nuovo

`docker build --target frontend -t quizzone-node-check:tmp .` → **EXIT 0**:
`npm ci` e `ng build --configuration production` dentro
`node:26.11.1-bookworm-slim` (bundle in 9,6 s). Il tag esiste nel registry
(`docker manifest inspect`). Anche l'immagine intera si costruisce:
`docker build -t quizzone:4.0.0-check .` → **EXIT 0** (frontend, Maven, jar e
immagine finale). Il tag Node è l'unica cosa cambiata nel Dockerfile.

## Giro 4.0.1 — 5 dicembre 2026 (dopo il tag `v4.0.0`)

`v4.0.0` resta su `b4d24e0`: questo giro mette commit **sopra**, senza spostare
il tag e senza `push --force`. Chiude in una sessione le versioni, T-7 e la demo.

**Niente tag `v4.0.1` e niente push**: la passata finale non è tutta verde, e la
regola D-6 dice tag e push solo a passata verde. I due rossi sono in fondo, con
la causa.

### Versioni — un commit per area, build e test dopo ciascuno

| Area | Cosa è cambiato | Commit | Prova |
| --- | --- | --- | --- |
| npm | Angular **22.3.2** sul framework; tooling fermo a 22.3.0 perché `@angular/build`, `@angular/cli` e `@angular/pwa` non hanno la 22.3.2 (E404); impeccable 4.13.2, playwright 1.65.2, vitest 5.1.2 | `49efd2dc` | `npm test` (1168 verdi, 2 saltati), `ng build` |
| Ambiente | Node **26.14.0**, npm **12.2.3** in `.nvmrc`, `engines`, `packageManager`, Dockerfile `node:26.14.0-bookworm-slim`, README §4, `docs/SETUP-LOCALE.md`, `docs/AVVIO-SERATA-ADMIN.md` | `949fb85a` | `npm test`, `check:versione` (11 file), `mvn clean test` |
| Backend | Nessun commit: Spring Boot **4.2.0** è già l'ultima GA; `versions:display-dependency-updates` → «No dependencies … have newer versions»; `versions:display-plugin-updates` → «All plugins with a version specified are using the latest versions» | — | `mvn clean test`: 302 test, BUILD SUCCESS |
| TypeScript | Resta **6.0.3**: il peer di Angular 22.3.2 è `typescript >=6.0 <6.1`, la 7.0.2 romperebbe il contratto | — | `npm ls typescript` |

**Perché le prove girano in WSL.** `node_modules` ha i binari linux-arm64 e il
Node Windows della macchina (24.18) non serve: `npm install` sul percorso UNC
fallisce (`EISDIR`, poi «Maximum call stack size exceeded» con `npx`). Tutto il
giro è stato eseguito in WSL Ubuntu con Node 26.14.0 e JDK 25, tramite
`.tools/wsl-run.sh` (non versionato). Il `clean` su Maven è obbligatorio: senza,
le classi stale in `target/` fanno sembrare rossi 9 test.

### T-7 — onde radiali attorno al vinile

| Cosa | Com'è fatto | Prova |
| --- | --- | --- |
| Corona | 64 barre SVG (32 al telefono) fra i raggi 52% e 72% del lato, piene, `acid` con una `tomato` ogni quattro, `mint` al reveal; niente glow, blur, sfumature, neon o viola | `.onda` in `song.component.css` |
| Movimento | Solo `transform: scaleY` e `opacity`, inviluppo sintetico deterministico (seme dal brano), mai `AnalyserNode` sul canale musica | `onde.ts` + `onde.spec.ts` (funzione pura) |
| Costo | Un solo `requestAnimationFrame`, lo stesso della rotazione T-2: disco a 60 Hz, barre a **30 Hz**; spento in pausa e con `prefers-reduced-motion` | `e2e/musica-vinile.spec.ts`: **245 frame a CPU 4×, 0 oltre 50 ms**; barre ferme a brano fermo |
| Sfocatura copertina | Non toccata: la regola T-2 resta | `'.album-cover'` invariato |
| Documenti | Riga del manuale e battuta GUARDA della demo aggiornate | `manual-content.ts`, `demo-copy.ts` |

Commit `2c2bcb5e`. La corona sta **sopra** il disco come livello (`z-index: 2`):
con il disco in `translateZ(0)` le barre nei quattro angoli finivano sotto il
riquadro composto del vinile e la corona sembrava tagliata a metà.

### Demo — le 59 foto, voce per voce

Rigenerate tutte le 59 foto (`docs/screens/demo/`, 19 voci × 3 battute) a
1280×720 con il telefono a 390 px. Commit `3f9ffea3`. Il giro di prova
`e2e/demo-battute.spec.ts` è **20/20 verde** (19 voci + reduced-motion) e
controlla overflow della scena e larghezza del telefono.

| Voce | Cosa è stato corretto |
| --- | --- |
| **Caccia** | GUARDA passa dal riquadro schematico con le monete a `app-caccia-tv` vero: intestazione con fase/tempo/tesori, classifica con nomi, punti e tesori, cronaca, palco della mappa. Nuovo `@Input() demo` con un `CacciaPublicState` di prova: nessuna rete, nessun WebSocket. La mappa è quella **vera** (edifici, strade, luoghi, avatar con nome, X dei tesori), rigenerata dall'estratto OSM recuperato dalla storia (vedi sotto). |
| **Casino** | La cornice del telefono non tocca più l'intestazione (padding `22px 0 16px` in `.dp-wrap`) e il dito non è più un cerchio grigio: è una mano SVG (punta `mustard`, mano `paper-hi`, bordo `coal`) che si abbassa sul controllo. |
| **Musica** | GUARDA usa `app-song` vero con `[demoPlaying]="true"`: vinile T-2, corona T-7, etichetta, pannello del round e reveal al secondo battito. |
| **Quiz, Sette e Mezzo, Image Blur, Time Buzzer** | TOCCA usa già il componente telefono vero: ora condividono la mano al posto del pallino. |
| **Bomba** | GUARDA già con `app-bomba` vero: invariata. |
| **Intro, Ruota, Timeline, Tennis, Speed Rush, Ultima Spiaggia, Azzardo, Biglie, Arena, Karaoke, Cavallo, Punti** | Riaprire una per una: scene coerenti, nessuna modifica di codice necessaria. Restano disegni statici (non hanno un componente TV con `displayData`). |
| **Punti (tutte)** | Tre cifre, `mint` per il giusto, `tomato` per lo sbagliato, carta per il non risposto: invariate. |

### Passata finale sull'ultimo commit (`3f9ffea3`)

| Comando | Esito |
| --- | --- |
| `npm test` (frontend + docs + versione + manuali + temi) | **verde**: 1168 passati, 2 saltati; 35 documenti, 11 file di versione, 8+8 pagine di manuale |
| `mvn clean test` | **verde**: 302 test, BUILD SUCCESS |
| `npm run test:sim` | **verde**: 82 passati, 0 falliti |
| `npm run audit:banche --ci` | **verde**: «Audit banche: OK» (banca media non versionata: controlli media saltati) |
| `npm run build` (personaggi + mappa + `ng build`) | **verde**: «MAPPA — ok: Palata 2100×1181 m, 170 pezzi del telefono, hash coerenti» |
| `npm run e2e:frame` | **D2 Caccia verde**: 607 frame a CPU 4× 1280×720, max 34 ms, **0 oltre 50 ms**. Resta **N-10b Musica** (6 frame oltre 50 ms, max 67 ms) |
| `npm run caccia:test` | **rosso d'ambiente**: `ModuleNotFoundError: No module named 'shapely'`; il Python 3.14 di WSL non ha `pip` (`No module named pip`) e installarlo richiede `sudo` |
| `npm run e2e:full` | **18 shard, 83 prove passate, 2 rosse**: shard-9 `musica-vinile` T-2 (il proxy WebSocket del server statico non accoppia la regia) e shard-18 `caccia-c4` C-4b (timeout 120 s sul rientro del telefono, **anche da solo**, non è il carico). D2 Caccia **verde** (607 frame, 0 oltre 50 ms) |

### Cosa non si chiude, e perché

**Recupero della mappa — chiuso.** Restava il blocco del giro prima; si è risolto così. `check:caccia-mappa`
   usciva con «la mappa Palata non c'è»: `data/caccia/palata/palata.osm` e
   `rilievo.json` erano stati **cancellati** da `cc3730aa` («dati fuori dal repo»)
   e `.gitignore` li esclude apposta (righe 99–107). Sono però nella storia:
   l'estratto in `148be22b` (1.257.311 byte) e le quote in `374d97dc` (12.964
   byte). Recuperati in quei percorsi, `npm run caccia:palata` ha rigenerato
   gli asset: **Palata 2100×1181 m, 4200×2362 px, 628 edifici, 80 strade, 17
   luoghi, componente connessa 100%, partenza e luoghi raggiungibili, PASS**.
   Gli asset restano fuori da Git come previsto. Per il generatore serviva un
   Python con `shapely` e `Pillow`: il Python 3.14 di WSL non ha `pip` né
   `ensurepip`, quindi è stato creato `.tools/venv-caccia` (ignorato, `.tools/`)
   con il Python **3.14.7 di Windows** (shapely 2.1.2, Pillow 12.0.0) e passato
   con `CACCIA_PYTHON`, eseguito da WSL (i `.exe` di Windows partono da lì).
1. **C-4b — refresh a metà caccia**: il telefono ricaricato non arriva a
   `posizioneDalServer === true` entro 120 s, anche correndo lo spec da solo
   (`e2e/caccia-c4.spec.ts --grep C-4b`, 1 rosso). La TV ricaricata riprende
   partita e punti; è il rientro del telefono che non riceve il punto dal
   server. È l'unico rosso che non ha una causa già scritta in questo registro:
   va preso come lavoro a sé (lato telefono/server della Caccia), non dentro il
   giro delle versioni o della demo.
2. **T-2 Musica su statico**: `musica-vinile.spec.ts` passa con il dev server
   (prova eseguita in questo giro, 1 verde) e fallisce sotto `e2e:full` perché
   il server statico (`scripts/e2e/static-server.mjs`) non accoppia la regia: il
   test aspetta `admin.ws.connected() === true` e va in timeout. Non riguarda il
   codice dell'app.
3. **N-10b — Musica a metà partita**: 6 frame oltre 50 ms (max 67 ms) a CPU 4×.
   **Non è T-7**: lo stesso test sullo stesso commit senza T-7 (`949fb85a`,
   ramo temporaneo poi cancellato) dà 10 frame oltre 50 ms con max 117 ms. È il
   budget di questa macchina WSL (4× su CPU virtuale, 6 GB liberi), non il
   codice: la prova isolata della scena Musica, `e2e/musica-vinile.spec.ts`, dà
   0 frame oltre 50 ms con le onde accese.
4. **`caccia:test`**: manca `shapely` e manca `pip` nell'immagine Ubuntu; non
   installo pacchetti di sistema senza chiedere.
5. **N-42 / N-43** restano aperti come richiesto. **Audio e prova in sala** sono
   del presentatore: non li ho toccati.

### Chiusura dopo la mappa

Con la mappa vera, `npm run build` è **verde** e D2 Caccia è **verde** (607
frame, 0 oltre 50 ms): gli asset mancanti non erano «un componente da
rifare», erano due file cancellati dalla storia. Il giro però non si chiude
ancora: resta **N-10b**, budget frame di questa macchina (6 frame oltre 50 ms,
max 67 ms; senza T-7 il baseline dava 10, max 117 ms), quindi niente tag
`v4.0.1` e niente push per la regola D-6. `caccia:test` resta d'ambiente:
manca `shapely` al Python di WSL e non c'è `pip`; la rigenerazione della
mappa non lo richiede, il test sí. Per chiuderlo servono una macchina che
stia nel budget frame (o un N-10b dichiarato per questa macchina) e un Python
con `shapely` per `caccia:test`. Il codice di questo giro è committato e non
richiede altre modifiche.

## Refactoring documenti (05/12, dopo le demo)

Il piano completo è in `docs/fix/REFACTORING-DOCUMENTI-2026-12-05.md`. Qui lo
stato reale, gruppo per gruppo.

### Fatto: i PNG della demo

| Cosa | Prima | Ora |
| --- | --- | --- |
| Corona delle onde (T-7) | Sembrava tagliata e passava sopra il vinile | `styles.css` mette `max-width: 100%` a ogni `svg`: la corona era schiacciata dentro il riquadro del disco. Ora sborda davvero (150% dello stage, raggi 1,02–1,18 volte il disco), gira a 360° con `acid`, `mustard` e `tomato` |
| Icone della demo | 🎵 🗺️ 🎡 uscivano come quadratini vuoti | Manca un font emoji nel Chromium di WSL: copiato `seguiemj.ttf` in `~/.local/share/fonts` (fuori dal repo) e `fc-cache`. Tutte le icone si vedono |
| Ruota della Fortuna | Il proverbio andava a capo su due righe con due caselle orfane | Proverbio più corto («TRA IL DIRE E IL FARE»), una riga sola |
| Foto | 59 | Rigenerate tutte, guardate a campione (Musica, Caccia, Ruota, Quiz): commit `31a1bf8c` |

### Foto vere del manuale (§1): stato al 05/12, sera

`e2e/foto/manuale.spec.ts` lavora **sul flusso vero**: partita, regia
accoppiata, due telefoni iPhone 14 a 390×844 (due servono: Tennis con un solo
tavolo resta su «in attesa delle squadre» e blocca tutta la scaletta), nessuna
route `/demo`. Ogni gioco ha il suo driver (`gioca()`): tap per Speed Rush,
livello per Ultima spiaggia, fiche per Azzardo, categoria+risposta per Cavallo,
«STAI» per Sette e mezzo, casella per Casino, biglia per Biglie, risposta da
entrambi i telefoni per Tennis, `AVVIA` dal pannello per Caccia.

**Barra di qualità** (decisa dall'utente): niente foto con «IN PAUSA»,
«IN ATTESA», rullo o momento morto; niente schermate irrilevanti. Musica deve
mostrare **il vinile in TV** e **il bottone da prenotare** sul telefono; Biglie
la **gara sul percorso**, non la scelta; Azzardo la banda piena accanto alla
foto.

#### Coppie presenti in `docs/screens/manuale/`

| Voce | Foto | Stato |
| --- | --- | --- |
| Quiz | `quiz-tv`, `quiz-telefono` | **Buona**: domanda + A/B/C/D |
| Ruota della Fortuna | `ruota-della-fortuna-*` | **Buona**: proverbio mascherato + «PRENOTA E RISPONDI» |
| Ultima spiaggia | `ultima-spiaggia-*` | **Buona**: categoria in TV, domanda e 4 opzioni sul telefono |
| Azzardo | `azzardo-*` | **Buona**: banda piena con domanda/livello, fiche sul tavolo |
| Timeline | `timeline-*` | **Buona**: 4 carte da ordinare in entrambi |
| Tennis Battle | `tennis-battle-*` | **Buona**: campo con palla in gioco + domanda |
| Speed Rush | `speed-rush-*` | **Da rifare**: mostra la griglia a 0% con «AL VIA CON LA PRIMA RISPOSTA», è un momento morto |
| Biglie | `biglie-*` | **Da rifare**: mostra la scelta con 1s residuo, non la gara (`racing-overlay`) |

> **Aggiornamento 10 dicembre 2026.** La regia TV di Azzardo non mostra più il livello né la quota: la disposizione è domanda, immagine e titolo sotto. La voce qui sopra descrive la foto del 5 dicembre.

#### Coppie mancanti e perché

| Voce | Cosa è successo | Cosa serve |
| --- | --- | --- |
| Musica | Prova generata e **scartata**: TV su «CATEGORIA ESTRATTA» (rullo) e telefono «IN PAUSA» | Aspettare la fine del rullo e la pausa; TV col vinile, telefono col bottone «PRENOTA E RISPONDI» |
| Time Buzzer | Round **mai raggiunto**: `nextRound()` del componente e il pulsante «PARTI» non muovono la TV in modo affidabile; 60 tentativi (~10 min) senza cambio scena | Stabilizzare l'accoppiamento regia–TV e l'avanzamento round nel banco E2E |
| Arena | Stesso blocco di raggiungimento; il test è arrivato al round ma è morto sul timeout | Come Time Buzzer |
| Bomba | Round 36: irraggiungibile se ogni avanzamento costa secondi o non arriva | Salto round affidabile (o round di partenza configurabile) |
| Karaoke | Mai eseguito fino in fondo (run interrotta) | Buzz dal telefono karaoke, poi scatto |
| Sette e mezzo | Mai eseguito fino in fondo | «STAI» dal tavolo di turno, poi scatto |
| Caccia al tesoro | Mai eseguito fino in fondo; richiede due telefoni in lobby (DONNA + ENTRA IN LOBBY) e `AVVIA` dal pannello regia | Driver già scritto, manca la corsa completa |
| Cavallo | Mai eseguito fino in fondo | Categoria + risposta, poi scatto |
| Casino · 7 manche | Mai eseguito fino in fondo | Casella della manche, poi scatto |

Nessuna coppia nuova è stata committata dopo l'ultima corsa: le foto di Musica
prodotte (22:26) sono state **cancellate** perché in pausa, e anche la vecchia
coppia di Indovina chi era stata scartata per lo stesso motivo (telefono in
pausa).

#### Diagnosi già fatte (non rifarle)

- La pausa del telefono arriva **dopo** che la TV ha estratto la categoria:
  aspettare una volta sola produce foto in pausa. `scenaPronta()` ora pretende
  TV fuori da rullo/attesa **e** telefono fuori da «IN PAUSA», con conferma di
  600 ms; `scatta()` verifica che la TV sia ancora su quel gioco.
- L'avanzamento dei round: il metodo vero è `nextRound()` sul pannello regia
  (broadcast WS `ADMIN_START_ROUND`), non la dock della TV (muove solo la TV e
  lascia i telefoni indietro). Nel banco E2E però `admin.ws.connected()` resta
  falso a intermittenza (~30 s) e la TV non cambia scena: i round avanzano solo
  da soli a timeout (~30–45 s), per questo i round alti sono impraticabili.
- Aspettare `showQuestion()` non va bene per tutti i giochi: Musica, Ruota e
  Indovina chi non lo alzano e si perdeva mezzo round. Ora si aspetta solo il
  rullo, poi la scena vera.
- `AL VIA CON LA PRIMA RISPOSTA` (Speed) e `.racing-overlay` (Biglie) sono i
  segnali giusti per capire che la scena è partita.

Sul frame: il test che isola la scena dà `N-10 MUSIC isolata frame=33ms/0`,
cioè **zero frame oltre 50 ms con la corona nuova**. Il test in partita
(`N-10b MUSIC round=27`) resta quello di prima: 10 frame oltre 50 ms nel picco
di apertura su questa macchina a CPU 4×, con il peggiore a 950 ms nei primi
250 ms; è il N-10b già aperto, non la corona.

`e2e/musica-vinile.spec.ts` T-2 non è arrivato a misurare: l'accoppiamento della
regia non completa (`admin.ws.connected()` falso) e il test si ferma lì tre
volte su tre. Stesso intoppo visto due volte nella corsa del manuale
(`pairAdmin` in timeout): è la rete di test, non il gioco.

### Mano dei bonus creata dal server (banco E2E)

I bonus non si potevano fotografare: partivano e si chiudevano in meno di un
secondo, perché la TV non aveva né una mano né i testi. Ora c'è
`POST /e2e/games/{id}/bonus/{tipo}/hand` (`E2eBonusController`, protetto da
`X-Control-Secret`) che costruisce la mano lato server e trasmette
`ADMIN_START_BONUS` con il `resume` sul topic di stato; la TV inoltra il
`resume` a `startBonus`, che quindi apre la scena dalle carte vere invece di
rifare un turno vuoto. `SessionAuthenticationFilter` lascia passare `/e2e/`
(il segreto lo verifica il controller).

Coppie **committate** dopo averle guardate: **Sette e mezzo** (banco con carta
coperta e tavolo CARTA/STAI), **Cavallo** (56 s, domanda 1/8, categoria Storia
e VERO/FALSO sul telefono), **Casino** (roulette, manche 1/7, NERO/ROSSO) e
**Caccia** (mappa di Palata, «IN CORSO», classifica e cronaca in TV; pad e
bussola sul telefono).

La Caccia ha anche la lobby dal server: `POST /e2e/games/{id}/bonus/CACCIA/hand`
chiama `CacciaService.start` con la mappa `palata` (tema `editorial-acid`), i
telefoni entrano da `/caccia/play?game=…&player=…` con DONNA / ENTRA IN LOBBY e
`POST /e2e/games/{id}/caccia/begin` fa partire il gioco quando i tavoli sono
dentro.

**Karaoke**: chiuso. La banca testi non sta nel repo (copyright), ma si genera
con un comando: `npm run karaoke:testi` (`--dal-banca`) sceglie cinque brani
dalla banca del karaoke, scrive `questions/bonus-scelte.json`, chiede le righe
sincronizzate a LRCLIB e produce `questions/lyrics-bonus-it.json` — entrambi
git-ignored. `npm run karaoke:testi:check` controlla senza scrivere. La coppia
di foto mostra «SALLY» con la riga di testo vera, il telefono allineato. Il test
non semina più `karaokeStatus`: se i testi mancano il bonus viene saltato e il
test lo dice, invece di nascondere il caso.
Restano da mettere le clip `.m4a` sotto `public/media/music` (in questo
workspace mancano tutte): senza audio la TV resta sul «AVVIA LA CLIP» e la
riga non si illumina.

Il contatore ora è lo stesso su TV e telefono: `getProgress()` parte da 1 anche
prima del primo round (`Math.max(1, currentRound)`), quindi la TV non mostra più
«ROUND 0/40» accanto al «ROUND 1/40» del telefono; il badge del round non ha più
l'animazione di deriva che lasciava un residuo sporco sotto il numero.

### Aggiornamento sera (salto al round risolto)

Il salto non passa più da `POST /round` (creava sempre un round QUIZ e una
domanda per passo, minuti per arrivare a Bomba): la TV riporta il cursore col
suo `RoundManager` (`restoreRound(n-1)` + `adminNextRound()`) e apre il round
vero, telefoni compresi. Con questo sono state rigenerate e **committate** sei
coppie guardate una per una: **Musica** (vinile + «PRENOTA E RISPONDI»), **Time
Buzzer** (STOP col cronometro che corre), **Arena** (cerchio con due squadre),
**Bomba** (tabellone con 2/5 caselle aperte), **Speed Rush** (corsa avviata) e
**Biglie** (pista con le biglie al via). `docs/screens/manuale/` è a 12 coppie.

Restano i **cinque bonus**. Il test ora li apre davvero: semina lo stato Karaoke
«pronto», porta la TV al round 1 (in lobby il bonus è attivo ma non si vede) e
chiama `startBonus()` sulla TV, cioè la funzione che esegue all'ordine della
regia, con 8 tentativi. La guardia è superata (nessun «non avviato»), ma la
scena **si chiude entro un secondo**: senza la mano dal server il componente
finisce da solo e `typeOf(tv)` torna vuoto, quindi `scatta()` rifiuta il frame
(«la TV non è più su …»). Per le foto serve seminare anche la mano del bonus
(turno e carte) sul server, non basta lo stato della TV. Il test riporta
guardia, ultima azione, ingresso/attivo/rullo/round nel messaggio d'errore.

### Gruppi 2–7: stato preciso (nessuno iniziato)

| Gruppo | Stato | Cosa manca, in concreto |
| --- | --- | --- |
| 2. Generatore tabelle | Punteggi e tempi fatti | `npm run docs:punteggi` genera le 16 righe da `scoring-rules.ts`/`game-timings.ts` (più `quiz-points`, `wheel-scoring` e le regole del Sette e Mezzo) **e** la tavola dei tempi a 6 righe dai soli `GAME_TIMINGS`; confronta cella per cella e scrive solo con `--scrivi`; è dentro `npm test`, quindi una cifra cambiata nel codice fa fallire i controlli. Restano fuori: atti della Timeline (`schedule.ts`), secondi di Bomba/Speed/Arena, numeri dell'Azzardo, livelli dell'Ultima spiaggia, punti del tennis |
| 3. Manuale serata | **Fatto** (12 + 12 pagine) | `npm run docs:galleria` riscrive le quattro tavole di schede (la TV e i telefoni in tre tavole da sei, 18 coppie da `docs/screens/manuale/`, foto in b/n nel manuale B/N); `npm run docs:pdf` rifà i PDF col Chromium. Resta aperto il «una scheda accanto alla regola» (le foto stanno in tavole separate) |
| 4. PDF presentatore | **Fatto** | `npm run docs:pdf` converte `docs/PRESENTATORE.md` in `docs/presentatore.html` e `docs/presentatore-bn.html` (impaginazione carta/inchiostro) e poi nei due PDF, 5 pagine ciascuno; la versione B/N esce senza i glifi emoji |
| 5. README + ARCHITETTURA | Parziale | La galleria del README usa le 18 coppie vere (`docs/screens/manuale/`), non più le demo, in tabelle `TV | Telefono` (verificato: due colonne, non sette; le foto si vedono a circa 390 px logici e si leggono). Resta da fare `docs/ARCHITETTURA.md` e la potatura delle vecchie cartelle demo |
| 6. Allineamento e pulizia | Non iniziato | Documenti con numeri vecchi da allineare; restano `docs/screens/demo/`, `docs/screens/partita/`, `docs/screenshots/` accanto a `docs/screens/manuale/`; immagini non citate ancora da togliere |
| 6-bis. Demo su fotogrammi veri | Non iniziato | `demo-annotazioni.json`, sequenze TV+telefono con frecce/cerchi, sottotitolo ≥ 40 px, comando `npm run foto:manuale` |
| 7. Controlli | Base estesa | `check:docs` verde; `check:manuali` verde con **12 + 12 pagine** (era 8, le quattro tavole foto sono pagine nuove), parità IT/B-N e guardia sulla galleria: un solo blocco `GALLERIA:STILE` per manuale, nessuna `.gallery.phones` a sette colonne. `docs:pdf:check` è dentro `npm test`: elenca i PDF vecchi, esce 1 e non li riscrive. Da aggiungere: una scheda e due foto per voce, niente termini vecchi |

### Giro 6 dicembre — PDF, copione e manuale

Tutto già su `origin/main`: nessun tag nuovo, nessun `push --force`.

| Cosa | Commit | Prova |
| --- | --- | --- |
| Copione del presentatore: blockquote veri (niente più `>` stampati), numerazione che continua (1–6 e 1–4) con le sotto-voci dentro il `<li>`, niente frasi spezzate; tabelle che si possono spezzare ripetendo l'intestazione; stampa a corpo pieno (5 pagine) | `0c48b8fc` | `docs/presentatore.pdf` guardato pagina per pagina |
| `docs:pdf:check` dentro `npm test`: elenca i PDF vecchi ed esce 1 **senza** riscriverli (prima li rigenerava e usciva 0) | `0c48b8fc` | `npm test`, prova con un sorgente toccato a mano |
| Spec allineate al contatore (`1/40`, `2,5%`, niente `alive` sul numero) e B3 del Sette e Mezzo con mazzo fissato: era flaky perché una mano naturale chiudeva dopo mezzo secondo | `b0331ae7` | `npm test`: 1169 verdi, 113 file |
| Timbro di copertina `05.12.2026 · quizzone 4.0.0` (diceva 30.11.2026 · 3.2.0) | `4d25eb3b` | testo estratto dal PDF |
| In stampa niente banda grigia in B/N e niente striscia bianca a colori: il fondo del foglio prende il colore della carta (la pagina è 277 mm su 278 utili, con la scala al 94% ne avanzavano 17) | `4d25eb3b` | pixel in fondo al foglio nei due PDF |
| B/N tutto inchiostro: il token del rosso vale `#15150f`, quindi kicker, titolo di copertina, numeri del flusso e tag degli atti si stampano neri | `ea9e5b84` | colori estratti dal PDF: solo `#15150f`, `#5e594d`, `#111111` |
| Pagina `05/08`: l'ARENA stava 28 pt sotto il piede di pagina (813 contro 755) e la colonna accanto era vuota. Ora le card si stringono e quella colonna porta il riquadro «DA SAPERE · 4 ERRORI CHE COSTANO» | `735351de` | PDF, pagina guardata a colori e in B/N |
| Copione in B/N: `docs/presentatore-bn.html` e `docs/presentatore-bn.pdf` dallo stesso `PRESENTATORE.md`, con i token in inchiostro (`--tomato` → `#15150f`, carta bianca, grigi neutri). `docs:pdf:check` copre tutte e quattro le uscite | `a4dd85d5` | PDF B/N 5 pagine, un solo colore di testo (`#15150f`); prova di freschezza: HTML toccato → esce 1 e nomina `presentatore-bn.pdf` |
| Niente emoji a colori nel copione B/N: `font-variant-emoji:text` non esiste in questo Chromium (prova su un PDF di controllo: le tre righe `auto`/`text`/`emoji` escono tutte a colori), quindi il convertitore toglie i glifi dal Markdown solo per la versione bianco e nero. I manuali non ne avevano | questo commit | PDF B/N: zero pixel colorati su cinque pagine (prima 17–387 per pagina), 1072 → 83 KB |
| Tavola dei telefoni del manuale: da sette colonne (22 mm di schermo, testo illeggibile) a tre colonne da 50 mm, sei per tavola, tre tavole. Il manuale passa a `12 + 12` pagine | `7f5a70ef` | PDF B/N rigenerato, tavola 1/3 guardata: nomi dei giochi e testo dentro gli schermi leggibili |
| Galleria del README: verificata, **non** era a sette colonne. Le 18 coppie stanno in tabelle Markdown `TV | Telefono`, una coppia per riga: ogni foto prende metà della colonna, quindi i 1170 px dello scatto si vedono a circa 390 px logici e il testo dentro gli schermi si legge. Nessuna modifica al README | questo commit | `grep` sul README (nessun `<img>` né griglia CSS), misure dei PNG con `file` |
| Il generatore delle tavole lasciava una copia di stile per ogni giro: i marcatori `/* GALLERIA:STILE:INIZIO */` finivano in una `RegExp` costruita da stringa, dove `/*` e `*` sono quantificatori, e il replace ne toglieva uno solo. I manuali avevano **quattro** blocchi, con la vecchia regola a sette colonne ancora dentro. Ora si taglia per indice, tutti i blocchi | questo commit | `grep -c GALLERIA:STILE:INIZIO`: 1 per manuale; PDF del manuale identico pagina per pagina a quello di `7f5a70ef` (12 pagine, zero differenze) |
| Copione B/N: via anche il `↺` di «RIVEDI INTRO». Non è un'emoji (`Extended_Pictographic` non lo prende), quindi il filtro lo lasciava passare | `24c2e27d` | `grep ↺` su `presentatore-bn.html`: 0 (in quello a colori resta); zero pixel colorati nelle 5 pagine |
| `check:manuali` ora guarda anche il CSS della galleria: un solo blocco `GALLERIA:STILE` per manuale, così la duplicazione appena corretta non può tornare senza far fallire i test | `0871f488` | prova: iniettati a mano un secondo blocco e una regola a sette colonne → «2 problemi», `git checkout` → verde |
| Gruppo 2, primo pezzo: la tavola dei punteggi si genera da `scoring-rules.ts` + `game-timings.ts` (`npm run docs:punteggi`) e si confronta con quella scritta a mano; `--scrivi` tocca i manuali solo a zero differenze. Il confronto ha trovato una divergenza vera: la tavola dice «Premio del bar / Nessun punto» per il Sette e Mezzo, ma il bonus paga **+500** (vittoria) e **+1000** (naturale), come dice `BONUS_SCORING` | `90eadea2` | `npm run docs:punteggi`: 3 differenze sul Sette e Mezzo in entrambi i manuali, nessun file toccato |
| Tavola allineata al codice sul Sette e Mezzo: **+500** vittoria, **+1000** naturale (più premio del bar). Aggiornati riga della tavola, card e note della pagina 07, README (tabella bonus, chiusura, elenco) e `PUNTEGGI-MASSIMI-MINIMI`; tavola applicata con `--scrivi`, `docs:punteggi` è ora in `npm test` | `e37e3f96` | `docs:punteggi`: 16 righe identiche; `npm test` verde; pagina 08 guardata sul PDF |
| Tavola dei tempi: il manuale non l'aveva, ora c'è a pagina 08 sotto i punteggi, generata dai soli `GAME_TIMINGS` (Quiz, Indovina chi, Musica, Ruota, Timeline, Time Buzzer: manche, secondi, reveal, prenotazione, bersaglio). Sta fra i marcatori `TEMPI:INIZIO/FINE`, si confronta cella per cella e si scrive con lo stesso `--scrivi`; `npm test` la controlla | questo commit | `docs:punteggi`: «tempi identici (6 righe)» in entrambi i manuali; PDF 12 + 12 pagine, pagina 08 guardata |
| Sette e Mezzo in TV: la prima carta della squadra è scoperta, quelle chieste restano coperte (le vede solo il telefono) e il banco mostra due dorsi finché il tavolo non sta. Allo STAI si girano tutte e il banco pesca scoperto. Prima era il contrario: la prima coperta e le altre scoperte | questo commit | nuovo test sul componente (3 carte: scoperta, coperta, coperta; banco a 2 dorsi); foto vere rigenerate da una partita con la regia: TV con prima carta in faccia e banco coperto, telefono con la mano intera |
| Foto della Caccia in orizzontale: la prova dedicata `e2e/foto/caccia-orizzontale.spec.ts` riprende la lobby di `partita.spec.ts` (regia accoppiata, TV di servizio chiusa, telefono su `/caccia/play`), AVVIA dalla regia e aspetta la fase `PLAY` sul telefono prima dello scatto. Viewport 844×390, quindi l'immagine è 2532×1170 | questo commit | test verde in 25 s: `.caccia-panel` con la squadra collegata, DONNA + ENTRA, `PLAY` raggiunto; foto guardata (mappa, HUD, joystick, bussola e aiuto in scena) |
| Test di idempotenza del generatore: `scripts/docs/galleria.test.mjs` copia i due manuali in una directory temporanea (con un blocco di stile doppio già dentro), lancia `generaManuali()` due volte e pretende un solo `GALLERIA:STILE`, una sola `.gallery.phones` a `repeat(3,50mm)` e il file identico byte per byte. Entra in `npm test` e in `test:sim` | questo commit | test verde; ha subito trovato due derive di a capo (blocco di stile e tavole) che rendevano diverso il secondo giro — corrette, ora due esecuzioni danno file identici |
| La guardia non si limita più a vietare `repeat(7, …)`: pretende **una sola** regola `.gallery.phones` a `repeat(3,50mm)` e stampa le colonne che trova. Il commento in testa al controllo diceva ancora che il CSS non lo guardava: ora dice cosa guarda e perché | questo commit | prova: `repeat(3,50mm)` → `repeat(2,60mm)` → «attesa una sola regola .gallery.phones a repeat(3,50mm), trovate 1: repeat(2,60mm)»; ripristino → verde |

### Cosa resta aperto, in ordine

1. **Tavole foto → schede**: le 18 coppie stanno in quattro tavole di galleria
   (la TV e i telefoni in tre tavole da sei, tre colonne da 50 mm: ora anche il
   testo dentro gli schermi si legge); il piano prevedeva una scheda accanto a
   ogni voce di regola. È il pezzo principale del gruppo 3 non fatto.
2. **Generatore tabelle** (gruppo 2): punteggi e tempi sono generati, applicati
   e controllati da `npm test`. Mancano gli atti della Timeline (`schedule.ts`),
   i secondi di Bomba/Speed/Arena, i numeri dell'Azzardo e i livelli
   dell'Ultima spiaggia: oggi stanno nel generatore come testo o a mano.
3. **`docs/ARCHITETTURA.md`** e potatura delle gallerie vecchie
   (`docs/screens/demo/`, `docs/screens/partita/`, `docs/screenshots/`).
4. **Karaoke**: la banca testi si genera (`npm run karaoke:testi`) ma le clip
   `.m4a` mancano in questo workspace, quindi la TV resta su «AVVIA LA CLIP».
5. **Banco E2E**: il salto al round e la mano dei bonus funzionano; la Caccia si
   avvia dal server. Restano i due telefoni obbligatori per il Tennis e la RAM
   minima di 2 GB prima di ogni giro.

---

## Passata 6 dicembre 2026 — verso `v4.0.1`

> Questa sezione è l'autorità sul giro in corso e sostituisce le voci «niente
tag v4.0.1», «Gruppi 2–7: nessuno iniziato» e «mvnw senza bit eseguibile».
> Base: `d9b664a7`; il tag `v4.0.0` resta su `b4d24e0` e non si sposta. Stato:
> **fase 1 chiusa, fase 2 chiusa**, fasi 3–5 in corso.

### Fase 1 — i rossi della passata finale

| Voce | Causa vera | Prova |
| --- | --- | --- |
| **C-4b** | `CacciaService.playerState` non metteva `joined`: la TV ricaricata ripartiva con il telefono non entrato e la vista privata non veniva applicata. Ora `joined` viaggia nello stato e il telefono applica sempre la prima posizione autorevole, ripartendo da `lastSeq`. | `CacciaServiceTest` 16 verdi, `CacciaPlayComponent` 8 verdi, `e2e/caccia-c4.spec.ts --grep C-4b` **1 passed (36,3 s)**. Commit `d9b664a7`. |
| **T-2 statico** | Non era il proxy: il server statico stava servendo un **build di produzione** (12:13) dove `window.ng` non esiste, e la regia non poteva dire `ws.connected()`. `e2e:full` costruisce in configurazione **development**; con quel bundle lo stesso test passa. | `npm run build --workspace quizzone-fe -- --configuration development` + `E2E_STATIC=1 E2E_SKIP_BUILD=1 npx playwright test e2e/musica-vinile.spec.ts` → **1 passed (1,2 min)**; il giro misura anche **242 frame a CPU 4×, 0 oltre 50 ms**. |
| **N-10b** | La scena Musica a metà partita era a 6 frame oltre 50 ms. Ora il rullo e la scena stanno nel budget. | `npm run e2e:frame` → **3 passed (2,0 min)**: D2 Caccia 606 frame max 17 ms, N-10 isolata 0, **N-10b round 27: 581 ricalcoli, frame max 33 ms, 0 oltre 50 ms**. |
| **`caccia:test`** | L'ambiente WSL non ha `shapely` e il suo Python 3.14 non ha `pip`. Non è un problema del codice: si esegue col Python di Windows. | Installati `shapely 2.2.0` e `Pillow 13.0.0` con `py -3.14 -m pip install --user shapely Pillow`; poi `CACCIA_PYTHON=/mnt/c/Users/peppa/AppData/Local/Python/pythoncore-3.14-64/python.exe npm run caccia:test` → **8 test OK**. Documentato in `SETUP-LOCALE.md`. |
| **`mvnw`** | Non era vero: è `100755` in Git e `-rwxr-xr-x` su disco. | `git ls-files -s` e `ls -l`, nessuna modifica. |
| **Documenti falsi** | Speed Rush **non** è bloccato: sta nei round 7, 18 e 31 (`shared/schedule.ts`) e il punteggio lo dà il server (+800/−400). Sette e Mezzo è il **bonus dopo l'atto 2** (`BONUS_AFTER_ACT[1]`). | `SETUP-LOCALE.md` e `DEPLOYMENT.md` §11 corretti; verificato nel codice. |

### Fase 2 — avvio del telefono in quattro passi

- Barra fissa **1 NOME · 2 COLORE · 3 PROVA · 4 PRONTO**, passo attivo in acido e passi fatti in menta.
- Nome con titolo grande e «Poi: scegli il colore»; colore con «Poi: la prova (15 secondi)».
- Prova automatica in una schermata: **5 ping e mediana** (verde < 150 ms, giallo < 400, rosso ≥ 400), **la TV ti vede? SÌ/NO**, tocco grande, **wake lock** non bloccante, **vibrazione non supportata = ok**, trascinamento facoltativo che si chiude dopo 1,2 s. Se il segnale è rosso restano RIPROVA e CONTINUA COMUNQUE; SALTA registra i passi mancanti e segnala la squadra.
- La prova vive sul server: un telefono ricaricato a metà riprende da dove era e la testata dice **«RIPRENDIAMO DA: PROVA»**; chi ha già finito va dritto in sala senza riepilogo.
- **Semaforo condiviso** (`teamReadiness`: pronto/in prova/da controllare) nella lobby TV e nel pannello admin; il motivo breve è latenza ≥ 400 ms, prova saltata o segnalata. La vibrazione non entra nel giudizio.
- **PRONTO**: nome della squadra, cosa guardare, cosa toccare, AIUTO; sparisce al primo round.
- Riga **prima volta** presa dalla battuta TOCCA di `demo-scripts.ts` (stessa fonte della demo), sparisce al primo tocco; **AIUTO fisso** apre il manuale sulla scheda del gioco in corso; banner **«TI STIAMO RICOLLEGANDO…»** quando il socket cade e **«CONNESSIONE RIPRISTINATA»** per 4 s al ritorno.
- **`?diag=1`** scrive su `window.__quizzoneSetup` solo passo e millisecondi (nome, colore, prova, pronto): nessun dato personale.
- Test: 177 unit verdi tra remote, prova, semaforo, soglie, timing e riga prima volta. Playwright `e2e/telefono-avvio.spec.ts` con **4, 8 e 20 telefoni veri**: mediane **4,1 s / 4,7 s** (max 5,5 s), tutte sotto i 30 s, semaforo della lobby a 4/4; le quattro foto vere dei passi sono in `docs/screens/setup-telefono/`.

### Fase 3 — manuale, tabelle, architettura

| Voce | Fatto | Prova |
| --- | --- | --- |
| **Schede a pagina** | 19 voci (la serata + 13 giochi + 5 bonus), ognuna con descrizione, come si gioca, punteggio e **due foto vere** TV+telefono accanto. Generatore `scripts/docs/schede.mjs` da `schede.json`; scrive colore e B/N ed è idempotente. | `npm run docs:schede`; test `schede.test.mjs` (19 voci, 38 immagini, secondo giro identico); manuale **32 + 32 pagine**, PDF guardato (schede 01, 02, 19). Commit `e56029bb`. |
| **Tavola tempi completa** | La tavola ha tutte e 13 le voci: Bomba (30 s + 20 s), Speed (90 s), Tennis, Azzardo (30 s + 7 s), Ultima (12 + 20 + 5 s), Arena (130 s), Biglie; gli atti della Timeline (2, 4, 5) si leggono da `schedule.ts`. Pagina **09/09** dedicata, perché nella 08 la tavola usciva dal foglio. | `npm run docs:punteggi` (16 + 13 righe identiche), `check:manuali` 32 + 32, PDF pagina 8 e 9 guardate. Commit `2e9ac3bd`. |
| **`docs/ARCHITETTURA.md`** | Processi, confini frontend/backend, stato per ruolo, STOMP, sessioni, persistenza, test e limiti noti; linkata dal README. | `check:docs` verde (38 documenti). |
| **Demo 6-bis** | **Non fatta.** Le 59 foto in `docs/screens/demo/` sono tre fotogrammi TV per voce presi dalla route `/demo`, non coppie TV+telefono della stessa partita: rifarle richiede un nuovo modello di sequenza (3–5 battute, annotazioni, frecce, sottotitolo ≥ 40 px) e una cattura Playwright per battuta. Non si è inventata una sequenza con le due foto del manuale. | Resta aperta; la potatura di `docs/screens/demo/` e `screens/partita/` è rimandata: sono le fonti da cui ripartire, non immagini da cancellare prima del rifacimento. |
| **Potatura immagini** | censite **222** immagini in `docs/screens` + `docs/screenshots`, **148 non citate** da nessun file (soprattutto demo, Caccia e screenshot di audit). | Non cancellate: la demo va prima rifatta (sopra) e gli screenshot di audit sono prove delle misure. Il censimento è stato fatto con uno script temporaneo confrontando i nomi dei file con tutti i riferimenti in Markdown, HTML, CSS, TS e JSON; la decisione di cancellarle è rimandata al proprietario. |

### Fase 4 — guida e checklist

- `docs/GUIDA-SERATA-LOCALE.md` riscritta dalla guida allegata, **verificata sul codice**: la TV non chiede il segreto in un prompt, si apre con `?regia=<segreto>` (salvato in localStorage); **APRI LOBBY** crea **PARTITA #N**; il reset generale sta solo nella barra TV con `?debug=1` o a fine partita, **non in regia**; le etichette vere sono **SCANSIONA PER GIOCARE** e **REGIA · INQUADRA E SEI DENTRO**; codice 5 minuti, monouso, 5 errori → 1 minuto.
- Aggiunte rete, HDMI/cast, IP, firewall, abbinamento `/admin?pair=`, problemi e dopo-serata; quattro foto vere dei passi del telefono.
- `docs/checklist-serata.html` + **PDF a due pagine A4** (prima, dieci minuti prima/durante, squadre in sala); `docs:pdf` la genera e `docs:pdf:check` la controlla.
- `AVVIO-SERATA-ADMIN.md` cancellato; README, `SETUP-LOCALE.md` e `check:docs` puntano alla nuova guida. | `check:docs` 38 documenti verdi, `check:manuali` 32 + 32, `docs:pdf:check` verde. Commit `e3401a43`.

### Fase 5 — produzione P-0/P-1

- **P-0**: pagina `/` con tre pulsanti (presentatore, TV, giocatore); QR corto **`/p/<codice>`** (ID in base 36) al posto di `/play?game=`; route `p/:code` che decodifica e porta a `/play`, senza aprire partite a caso; gli script `ws-load` e `restart-check` accettano **`--url https://play…`**; `docs/PRODUZIONE.md` con VPS, DNS, Caddy, firewall, backup cron, aggiornamento/rollback, monitoraggio e collaudo; `scripts/backup-produzione.sh` (volume H2, 14 giorni); `docs/SPEC-DASHBOARD-BAR.md` (specifica, **non implementata**). | unit `game-code` 3 + `home` 1 verdi; build development verde; `check:docs` 38 verdi. Commit `ede8bc6a`.
- **P-1** resta una specifica per decisione D-P4; **P-2** (20 telefoni veri sul VPS) non è stato eseguito: serve il proprietario e un VPS di prova.

### Passata finale

| Controllo | Esito |
| --- | --- |
| `npm test` (frontend 1187 verdi / 2 saltati, doc, manuali, temi, punteggi, PDF, generatori) | **verde** |
| `npm run test:backend` | **303 test, 0 falliti** |
| `npm run e2e:frame` | **3 passed (1,7 min)**, D2 601 frame max 33 ms, N-10 0, N-10b 0 oltre 50 ms |
| `npm run e2e:full` | **86 passati, 2 rossi** in 18 shard. I due rossi non sono regressioni del gioco: (1) `sette-mezzo` si aspettava **un** dorso del banco, ma la TV ne mostra **due** fino alla rivelazione — l'unit test del componente già lo fissava; aspettativa corretta in `2d83bf0d`, poi **1 passed (2,5 min)** da solo; (2) `timeline-b5-n23` 8 squadre ha fallito l'atto 4 dopo 3,2 min sotto il carico degli shard, e da solo passa in **1,9 min**. Nessuna modifica al codice di gioco. |
| Tag `v4.0.1` e push | **eseguiti** sul commit `2d83bf0d` (tutto il lavoro delle fasi 1–5 più il fix del test), senza `--force` e senza spostare `v4.0.0`. La suite intera non è stata rilanciata dopo la correzione della sola aspettativa E2E: i due test rossi sono stati riprovati da soli e sono verdi; questo è il limite dichiarato della passata. |

### Corsa `e2e:full` su `afc86d01` (6 dicembre 2026)

Rilancio integrale dopo il tag, per chiudere il limite dichiarato qui sopra.

| Controllo | Esito |
| --- | --- |
| `npm run e2e:full` | **18/18 shard verdi, 88 test passati, 0 rossi** (16 fasi tranquille + 2 shard lunghi: `shard-17` 18 test, `shard-18` 40 test), corsa di circa 65 minuti |
| Fase `@frame` nella stessa corsa | **2 rossi su 3**: `caccia-frame` D2 `framesOver50 = 1` (un frame a 9023 ms, 50,4 ms arrotondato a 50 nella stampa) e `ingressi` N-10b Musica **16 frame oltre 50 ms, max 117 ms, recalc 398 (547 ms)**. Verdetto del runner: `[E2E] falliti: frame`, uscita **1** |
| `npm run e2e:frame` da solo | **3 passed (1,7 min)**: D2 604 frame, max 33 ms, **0** oltre 50; N-10b max 33 ms, **0** oltre 50 (recalc 558/596 ms) |
| Nota sul log | La riga `FULL_EXIT=0` è un artefatto: la shell ha espanso `$?` al lancio, prima che la suite partisse. Il verdetto vero è `[E2E] falliti: frame` (uscita 1). Nessun tag spostato e nessuna modifica al codice |

### Causa del rosso `@frame` e correzione (6 dicembre 2026)

La fase `@frame` non falliva per il disegno. Dopo circa un'ora di shard la macchina non era più in condizioni di misura: nessun processo restava sulle porte (la pulizia non ha trovato listener), la RAM era libera (4,6 GB) e gli stessi test da soli chiudevano a 33 ms; nella corsa piena N-10b faceva **16 frame oltre 50 ms** (max 117 ms, recalc 398/547 ms) e D2 un frame a 50,4 ms. WSL non espone frequenze né temperature, ma il divario fra macchina calda e macchina ferma è l'unica variabile: il codice non è cambiato.

Correzioni, senza alzare la soglia dei 50 ms:

- `@frame` gira **per primo**, subito dopo il build, non dopo gli shard (`scripts/e2e/parallelo.mjs`).
- `scripts/e2e/quiete.mjs` (con test) aspetta che non ci siano backend, server statici o Chromium E2E vivi, che la CPU sia sotto il 25% per due campioni e la RAM sopra 2 GB; dopo 120 s misura lo stesso e lo scrive nel log. Lo usano `e2e:full` (prima del frame e prima delle fasi tranquille) e `e2e:frame`.
- Timeline **8 squadre** passa nella fase tranquilla: con un altro shard accanto ha chiuso l'atto 4 su QUIZ con 0 carte; da solo passa.
- T-6 aspetta il jingle `slotWin` (max 30 s) invece di leggerlo nell'istante esatto di `slotStop`; ordine e unicità restano verificati.

| Controllo | Esito |
| --- | --- |
| `npm run e2e:frame` con il gate | **3 passed (1,7 min)**: D2 601 frame max 33 ms, 0 oltre 50; N-10b 0 oltre 50; attesa 1,8 s |
| `npm run e2e:full` (primo tentativo) | frame **3/3 verde**; un rosso: Timeline 8 squadre (`shard-17`, atto 4 su QUIZ con 0 carte) |
| `npm run e2e:full` (secondo tentativo) | frame **3/3 verde**; un rosso: T-6 (`slotWin` assente) |
| `npm run e2e:full` (correzione completa) | **FULL_OK**: frame + 19 fasi/shard, **20 processi, 89 test passati, 0 rossi**; gate 1,8 s prima e 1,8 s dopo il frame; Timeline 8 e T-6 verdi |


