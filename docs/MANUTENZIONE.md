# quizzOne — manutenzione: ordine dei comandi

> **Versione di gioco 4.0.8 —  18 dicembre 2026.**

Pagina unica per rifare tutto in futuro: contenuti → controlli → test →
sicurezza → documenti → rilascio. I tempi sono indicativi su un PC di sviluppo
(Windows, 16 GB RAM, SSD); la rete li allunga. Ogni comando si lancia dalla
radice del repository. Se un comando è rosso, **fermati e correggi la causa**:
non aggirare il controllo, non cancellare il test, non forzare il rilascio.

## 0. Preparazione

```bash
npm ci
python -m pip install -r requirements.txt
# ffmpeg/ffprobe: in .tools/ffmpeg oppure nella PATH (FFMPEG_PATH li scavalca)
# Playwright: npx playwright install chromium webkit
```

Tempo: 2–5 min (la prima volta). Verifica: `node --version` ≥ 26.15,
`npm --version` ≥ 12.2, `java -version` = JDK 25, `python --version` = 3.11–3.13.

## 1. Contenuti

| Comando | Tempo | Cosa fa | Se è rosso |
| --- | --- | --- | --- |
| `npm run contenuti:genera` | 1–3 min | Rigenera loop/effetti audio, normalizza banche e indizi, colonne sonore, tabelle punteggi, schede, galleria e PDF. Non usa la rete (serve Chromium Playwright per i PDF). | Leggi l'ultimo passo stampato: di solito manca `ffmpeg` o un file locale. Correggi e rilancia; è idempotente. |
| `npm run contenuti:verifica` | 1–5 min | Esegue **PRIMA DELLA SERATA** (`scripts/kit/controllo-pre-serata.mjs`: file, coerenza categorie, simulazione 20 serate, HTTP, Playwright, impronte) e poi musica, soluzioni, karaoke, foto, mappa, personaggi, banche, documenti, manuali, versione, temi, punteggi, PDF. | Il primo controllo rosso dice cosa manca. Su un clone pulito i media locali mancanti avvisano: generali o copiali. La prova HTTP vuole il backend acceso sulla porta indicata (o `MEDIA_BASE_URL`). |
| `npm run karaoke:testi` | 2–5 min | Scarica i testi sincronizzati (rete). | Manca la rete o LRCLIB non risponde: riprova; i testi restano locali. |
| `node scripts/bonus/prepara-clip.mjs` | 15–30 min | Crea le clip karaoke da 30 s (yt-dlp + ffmpeg). | Manca `yt-dlp` o la rete: installa/riprova. |
| `npm run scarica:musica` | 10–25 min | Scarica le anteprime mancanti da Deezer. | Rete o brano non trovato: il report in `docs/test-autonomo/dati/musica-scaricata.json` elenca i buchi. |
| `node scripts/banche/genera-volti.mjs` | 5–15 min | Scarica volti e crediti da Wikipedia/Commons. | Rete o licenza mancante: il volto non entra, leggi il messaggio. |
| `node scripts/banche/genera-indizi.mjs` | 5–15 min | Genera i quattro indizi Celebrità. | Rete: riprova; i casi dubbi vanno in `DOMANDE-DA-REVISIONARE.md`. |
| `node scripts/banche/epoche-distinte.mjs --scrivi` | 1–3 min | Sostituisce l'epoca generica con un fatto d'epoca. | Rete: riprova; il controllo `epoche-idempotenti.mjs` deve restare verde. |
| `npm run caccia:palata -- --no-screens` | 1–3 min | Rigenera la mappa Palata dagli input locali (offline). | Manca `data/caccia/palata/palata.osm` o `rilievo.json`: mettili lì. |
| `npm run caccia:configura -- "Palata, Campobasso"` | 2–5 min | Cerca il luogo e rigenera la mappa (rete). | Nominatim/Overpass non risponde: riprova o usa `--centro lat,lon`. |
| `npm run caccia:personaggi` | 5–15 s | Rigenera i 16 sprite dei personaggi. | Manca Python/Pillow: `pip install -r requirements.txt`. |
| `npm run audio:caccia` | 5 s | Rigenera i suoni Game Boy della Caccia. | Manca Node: controlla la versione. |
| `npm run docs:punteggi -- --scrivi` | 2 s | Riscrive le tabelle punteggi nei manuali. | Un numero non torna con il codice: correggi `scoring-rules.ts` o il manuale. |
| `npm run docs:schede` / `docs:galleria` | 2 s | Rigenera schede e galleria dei manuali. | Manca un'immagine o un testo: leggi il messaggio. |
| `npm run docs:pdf` | 30–60 s | Rigenera manuali, checklist e presentatore in PDF. | Manca Chromium Playwright: `npx playwright install chromium`. |

### PRIMA DELLA SERATA (pannello MEDIA e riga di comando)

1. Avvia il backend/kit con i media del pacchetto installato. Apri `/admin` → scheda **MEDIA** → **CONTROLLA ORA** (oppure il pulsante equivalente nella lobby: la riga in alto `Media: PRONTO · ...` si aggiorna da sola).
2. Il verdetto **PRONTO / NON PRONTO** guarda questo pacchetto: presenza e integrità dei file (deep: durata, codec, decodifica immagini, silenzio), coerenza PP-05 (era = f(year), tema, difficoltà, workKind, campagna), copertine Musica/Azzardo/Karaoke, testo+clip+`syncVerified`+`offsetMs` Karaoke, volti con foto e indizi, soluzioni presenti e uniche, simulazione di 20 serate senza round vuoti o ripetizioni, verifica HTTP reale degli URL `/media/...` e `/assets/...` con lo stesso indirizzo del browser, prova Playwright su campione (o tutte le voci con **approfondito**) e autoplay TV senza tocco.
3. Il referto riporta versione, data, impronta sha256 dei JSON e si invalida da solo (**DA RICONTROLLARE**) se i JSON cambiano dopo il controllo. Esporta JSON/CSV (mancanti e anomalie) dai pulsanti del pannello.
4. Stessa logica da riga di comando sul PC della serata: `npm run contenuti:pre-serata` (oppure `npm run contenuti:verifica`). Opzioni: `--base-url http://host:porta`, `--tutte` / `--approfondita` per tutte le voci, `--json` per il referto, `--no-http` e `--no-playback` per la sola parità offline. La simulazione viene dal generatore reale del backend: serve il backend compilato (`npm run build:backend`, oppure `mvn test`/`dev` per `target/classes`). Senza backend acceso la prova HTTP fallisce: accendi prima il server o passa `--no-http`.
5. **Non è un ascolto**: il controllo misura presenza, durata, decodifica, silenzio e sync stimata. Riconoscibilità, gradevolezza e testi giusti restano nella lista breve **da ascoltare a mano** in [`fix/DA-ASCOLTARE.md`](fix/DA-ASCOLTARE.md), da approvare prima della serata.

Dettagli, licenze e cosa non va nel repository: [`GENERAZIONE-CONTENUTI.md`](GENERAZIONE-CONTENUTI.md).

## 2. Controlli

| Comando | Tempo | Cosa copre |
| --- | --- | --- |
| `npm run check:kit` | 5–15 s | Musica, foto, testi karaoke, mappa presenti e validi |
| `node scripts/kit/controllo-pre-serata.mjs --json --no-http --no-playback` | 5–15 s | Referto PRIMA DELLA SERATA senza server né browser (stessa forma del pannello; parità in `MediaCheckParityTest`) |
| `npm run check:musica-audio` | 5–15 s | Ogni brano di `music-themes.json` ha il file e la durata |
| `npm run check:musica-soluzioni` | 2 s | Opere e campagne dei temi Musica |
| `npm run check:musica-temi` | 5–15 s | Round simulati e 1000 estrazioni per tema, era/anno, minimi per tema ed era (regole in `CATEGORIE-MUSICA.md`) |
| `npm run check:categorie-giochi` | 2 s | Categorie coerenti nei round di Quiz, Indovina chi, Azzardo, Timeline; report in `CATEGORIE-GIOCHI.md` |
| `npm run check:karaoke` | 2 s | Banca, testi, clip e verifica sync Karaoke (elenco in `manutenzione/KARAOKE-SYNC.md`) |
| `npm run check:foto-celebrita` | 2 s | Foto, slug, orfani, crediti |
| `npm run check:volti-render` | 20–30 s | Tutti i 249 volti resi in Chromium e WebKit |
| `npm run check:caccia-mappa` / `check:caccia-personaggi` | 2 s | Mappa, `walk.bin`, luoghi, sprite |
| `node scripts/audit-banche.mjs --ci` | 5–15 s | Doppioni, campi, copertura, Ultima spiaggia |
| `npm run check:docs` | 2 s | Documenti vivi, intestazioni di versione, guardie |
| `npm run check:manuali` | 5 s | 32+32 pagine, parità IT/B-N, numeri allineati |
| `npm run check:versione` | 2 s | Versione uguale in 16 file |
| `npm run check:temi` | 2 s | Contrasto dei temi |
| `npm run docs:punteggi` | 2 s | Tabelle punteggi allineate al codice |
| `npm run docs:pdf:check` | 2 s | PDF più recenti delle sorgenti |
| `npm run check:e2e-selectors` / `check:e2e-plan` | 2 s | Selettori e piano E2E |
| `npm run check:bundle` / `check:attesa` | 5–15 s | Budget bundle e stile attesa |

Se un controllo è rosso: leggi il primo messaggio, correggi la sorgente (non il
controllo), rilancia **solo** quel controllo. Se il controllo è sbagliato,
correggilo con un test che dimostri il caso.

## 3. Test

| Comando | Tempo | Cosa copre |
| --- | --- | --- |
| `npm test` | 2–4 min | Frontend, kit, sito, launcher, documenti, selettori, versione, manuali, temi, punteggi, PDF, galleria, schede |
| `npm run test:backend` | 2–4 min | 65 classi Spring (318 test, 1 saltato), inclusi payload telefoni e banche |
| `npm run test:sim` | 1–2 min | Simulazioni Sette e Mezzo/Azzardo/serata, audit musica, categorie dei giochi, versioni, docs, Caccia, epoche |
| `npm run caccia:test` | 5–15 s | Unit test Python della Caccia |
| `npm run test:kit` / `test:sito` / `test:launcher` / `test:guscio` | 10–60 s | Kit, Functions, core Launcher, guscio Electron |
| `npm run build:frontend` / `build:prod` | 10–60 s | Build Angular (dev / produzione) |
| `npm run build:backend` | 30–60 s | Jar Spring Boot |
| `npm run e2e:smoke` | 10–20 min | Spec `@smoke` sul build di produzione |
| `npm run e2e:frame` | 5–15 min | Budget frame, da solo |
| `npm run e2e:full` | 40–70 min | Suite E2E completa con shard |
| `npx playwright test e2e/autotest/karaoke.spec.ts --workers=1` | 4 min | Karaoke: 5 manche, 4 telefoni, TV, regia |
| `npx playwright test e2e/autotest/mirati.spec.ts --workers=1` | 10–15 min | Prenotazioni: Musica, Indovina chi, Ruota, Time Buzzer |
| `npx playwright test e2e/autotest/caccia.spec.ts --workers=1` | 5–10 min | Caccia: lobby, joystick, 4 telefoni |
| `npx playwright test e2e/autotest/caccia-campo.spec.ts --workers=1` | 5–10 min | Caccia: verticale/orizzontale, 4 telefoni, 150 ms e 2% perdita |
| `npx playwright test e2e/caccia-c4.spec.ts --workers=1` | 3–5 min | Caccia: tesoro, classifica, refresh |
| `npx playwright test e2e/musica-11-temi.spec.ts --workers=1` | 2–3 min per tema | Musica: due manche sul tema scelto da `QUIZZONE_MUSIC_THEME` |
| `npx playwright test e2e/musica-storpiatura.spec.ts --workers=1` | 2 min | Curva di storpiatura e frame budget |
| `npx playwright test e2e/webkit/ff-01-02-04.spec.ts` | 10–20 min | WebKit iPhone 14/SE: Bomba, Musica, Azzardo, fiches, pulsanti |

Gli spec `e2e/autotest/*` usano `window.ng` e vogliono il dev server (non
`E2E_STATIC=1`). Per il banco E2E: `E2E_BACKEND_JAR=apps/backend/target/quizzone-be-4.0.5.jar`
e `AT_FRONTEND`/`AT_BACKEND` sulle porte del config (4295/8095). I test che
usano `window.ng` falliscono sul build di produzione: è atteso.

**Un solo Playwright alla volta** nello stesso repository: due lanci
contemporanei condividono `test-results/` e possono far fallire un test con
`ENOENT ... .playwright-artifacts-0\traces\...` (visto con Sette e Mezzo
refresh in parallelo a Musica 11 temi). Per lo stesso motivo i test sul campo
(FF-12) vanno eseguiti da soli, senza altri browser aperti.

## 4. Sicurezza (FASE 3)

| Comando | Tempo | Cosa copre |
| --- | --- | --- |
| `npm audit --audit-level=high` | 10–30 s | Vulnerabilità note delle dipendenze npm |
| `node scripts/mvn.mjs test -Dtest='*Security*,*Auth*,*Leak*,*Guard*,*Payload*,*Cors*,*WebSocket*,*Session*,*Stomp*'` | 1–2 min | Whitelist azioni STOMP, CORS, sessioni, payload senza soluzioni, foto, campagne |
| `node scripts/mvn.mjs test -Dtest='GameWebSocketControllerTest,WebSocketActionWhitelistTest,SessionAuthenticationFilterTest,CorsOriginsTest'` | 1 min | STOMP, abbinamento, origini |
| `gitleaks detect --source . --no-git` (se installato) | 10–30 s | Segreti nel working tree; senza `--no-git` anche nella storia |
| `npx playwright test e2e/webkit/ff-01-02-04.spec.ts` | 10–20 min | iPhone WebKit: Bomba, Musica, Azzardo, fiches, pulsanti |
| `npm run test:backend` | 2–4 min | Tutta la suite backend, inclusi i test di sicurezza |

Non attaccare la produzione né servizi di terzi. Le prove dinamiche si fanno
solo sull'istanza locale. Se trovi un segreto, **non copiarlo nel report**:
scrivi dove si trova e che va ruotato. Le correzioni di sicurezza hanno un test
di regressione.

## 5. Documenti

```bash
npm run docs:punteggi -- --scrivi
npm run docs:schede
npm run docs:galleria
npm run docs:pdf
npm run check:docs
npm run check:manuali
npm run check:versione
npm run check:temi
npm run docs:punteggi
npm run docs:pdf:check
```

Tempo: 1–2 min. Se `check:docs` segnala un link rotto, correggi il link o
archivia il documento in `docs/archivio/`. Se `docs:pdf:check` è rosso,
rilancia `npm run docs:pdf`. Se `check:manuali` è rosso, un numero del manuale
non torna con `scoring-rules.ts` o `game-timings.ts`: correggi il manuale o il
codice, poi rigenera.

## 6. Rilascio

```bash
npm run versione:set -- 4.0.5
npm run check:versione
npm run contenuti:verifica
npm test
npm run test:backend
npm run test:sim
npm run caccia:test
npm run build:prod
npm run build:backend
npm run docs:pdf
npm run docs:pdf:check
```

Poi aggiorna `CHANGELOG.md`, `docs/STATUS.md` e le intestazioni dei documenti
vivi; commit; fast-forward di `main` e tag annotato `v4.0.5` **solo a test
verdi**. Non fare `push --force`. Il push si fa solo dopo autorizzazione.

## 7. Se qualcosa è rosso

1. Leggi il **primo** errore, non l'ultimo.
2. Riproduci il comando da solo.
3. Controlla se manca un prerequisito (rete, `ffmpeg`, Python, Chromium,
   contenuti locali) o se il codice è cambiato.
4. Correggi la causa; se è un difetto noto e non bloccante, scrivilo in
   `docs/manutenzione/BACKLOG.md` con severità e passi per riprodurlo.
5. Rilancia il controllo rosso e, solo alla fine, la passata completa.

## 8. Tempi totali indicativi

- Contenuti + controlli: 5–10 min (senza download di rete).
- Test unitari + backend + simulazioni: 5–10 min.
- E2E mirati (Karaoke, Mirati, Caccia, Musica): 30–50 min.
- E2E completi: 60–90 min.
- Documenti + PDF: 2 min.
- Rilascio completo: 2–3 ore con E2E completi, 30–40 min senza.
