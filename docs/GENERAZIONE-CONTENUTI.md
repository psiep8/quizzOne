# Generazione dei contenuti

> **Versione di gioco 4.1.0 — 20 dicembre 2026.**

Tutto ciò che il gioco mostra o suona nasce da script in `scripts/`. Questo
documento dice, per ogni famiglia di contenuti: **comando**, **prerequisiti**,
**tempo** (indicativo su un PC di sviluppo), **idempotenza**, **dove scrive**,
**come si controlla**, **cosa non va nel repository** e **origine/licenza da
verificare**. I tempi sono misurati o stimati su questa macchina; la rete può
allungarli.

Regole comuni:

- lavora dalla radice del repository, con Node 26.15+, npm 12.2+, JDK 25,
  Python 3.11–3.13 (`python -m pip install -r requirements.txt`), `ffmpeg` e
  `ffprobe` in `.tools/ffmpeg/` oppure nella `PATH` (`FFMPEG_PATH` li scavalca);
- i segreti (`.env`, chiavi API, token) non entrano mai nel repository, nei
  report o negli screenshot;
- i file generati grandi o protetti da copyright sono **ignorati da git**:
  vanno rigenerati o copiati sulla macchina della serata;
- ogni comando di controllo che termina con codice diverso da 0 è un rosso da
  correggere, non un avviso da ignorare (salvo dove indicato);
- i comandi unici sono `npm run contenuti:genera` e `npm run contenuti:verifica`
  (sezione 9): richiamano gli script esistenti, senza logica nuova.

## 1. Audio e loop

| Voce | Dettaglio |
| --- | --- |
| **Comandi** | `node scripts/audio/generate-loops.mjs` · `node scripts/audio/render-vinyl.mjs` · `node scripts/audio/render-slot.mjs` · `node scripts/audio/render-marble-roll.mjs` · `npm run audio:caccia` · `node scripts/audio/process-audio.mjs` |
| **Prerequisiti** | Node; `ffmpeg`/`ffprobe` per `process-audio` e `render-marble-roll`. Nessuna rete. |
| **Tempo** | loop 14 brani ~20–40 s; render effetti ~5 s; `process-audio` completo ~1–2 min (21 loop con incrocio e misura). |
| **Idempotenza** | Sì: sintesi deterministica (semi fissi) e `process-audio` salta gli `.m4a` già pronti salvo `--force`. |
| **Dove scrive** | Grezzi in `apps/frontend/public/assets/audio/_src/{loop,gioco,interface,caccia}/` (ignorati); pubblicati in `apps/frontend/public/assets/audio/<cartella>/<nome>.m4a` (versionati); `docs/CREDITI-AUDIO.md` con `--credits`. |
| **Come si controlla** | `node scripts/audio/process-audio.mjs --check` (esce 1 se manca un file); `node scripts/audio/process-audio.mjs --check --pending`; test frontend `audio-assets.spec.ts`, `loop-loudness.spec.ts`; `npm run check:kit` controlla anche i media della serata. |
| **Non va nel repo** | I `.wav` grezzi in `_src/` e `.tools/ffmpeg/`. Gli `.m4a` pubblicati sono versionati. |
| **Origine/licenza da verificare** | Loop e suoni sintetizzati in casa (licenza del progetto); effetti Mixkit/CC0 e suoni di gioco: vedi `docs/CREDITI-AUDIO.md`, da confermare voce per voce prima di un uso pubblico. |

Prova in cartella pulita (16 dicembre, copia senza `static/media` né
`treasure-hunt`): `npm run contenuti:genera` esce 0 in ~30 s e rigenera
anche i PDF; `npm run contenuti:verifica` esce 0. Senza i media locali
`check:musica-audio`, `check:karaoke` e `check:caccia-mappa` avvisano (non
falliscono) e `check:foto-celebrita` salta: i media della serata vanno
scaricati o copiati a parte.

- `generate-loops.mjs` rende **14** loop originali (5 atti + 9 giochi: arena,
  speed-rush, biglie, caccia, timeline, ultima-spiaggia, azzardo, sette-e-mezzo,
  casino-finale) da 62 s, 44,1 kHz stereo. `--only <nome>` ne rende uno.
- `render-marble-roll.mjs` rende direttamente `loop/biglie.m4a` (24 s, loop
  perfetto) e aggiorna `FONTI.txt` e il manifesto; `--keep-wav` lascia il wav.
- `render-vinyl.mjs` rende `musicaScratchIn`/`musicaScratchOut`;
  `render-slot.mjs` rende `slotSpin`/`slotStop`/`slotWin`; `render-caccia.mjs`
  (`audio:caccia`) rende i suoni Game Boy della Caccia.
- `process-audio.mjs` legge la tabella di `docs/MANIFESTO-AUDIO.md` (59 effetti
  + 21 loop), normalizza a −23 LUFS, incrocia i loop a 60 s, verifica il salto
  di loop e scrive gli `.m4a`. Opzioni: `--check`, `--pending`, `--credits`,
  `--only <nome>`, `--force`. Un loop fuori regola viene scartato.
- I 21 loop: 5 atti, 9 giochi, 7 di sala/attesa (vedi `MANIFESTO-AUDIO.md`).
  `bed-map.spec.ts` verifica che ogni gioco di `game-timings.ts` abbia un letto
  o il silenzio dichiarato e che non compaiano nuovi loop orfani oltre ai tre
  noti (`gioco-casino`, `gioco-cavallo`, `gioco-sette-e-mezzo`, vedi
  `manutenzione/round-loop.md`).

## 2. Banche domande

| Voce | Dettaglio |
| --- | --- |
| **Comandi** | `python scripts/generate-questions/build_curated_bank.py` · `python scripts/generate-questions/build_timeline.py` · `python scripts/generate-questions/build_azzardo_bank.py` · `python scripts/generate-questions/apply_spiaggia.py` · `node scripts/normalizza-banche.mjs --write` · `npm run audit:banche` · `node scripts/audit-banche.mjs --ci` |
| **Prerequisiti** | Python 3.9+ (solo libreria standard) per le build; Node per normalizzazione e audit. `generate.py` richiede `GROQ_API_KEY` oppure un endpoint locale (Ollama/LM Studio). |
| **Tempo** | build curata e timeline pochi secondi; audit ~5–15 s; `generate.py` con LLM: minuti e rate limit. |
| **Idempotenza** | Sì per build, normalizzazione e audit: stessi input → stessi byte. `generate.py` senza `--merge` sostituisce la banca. |
| **Dove scrive** | `apps/backend/src/main/resources/questions/questions-it.json`, `azzardo-it.json`, `bomba-it.json`, `timeline-it.json`; `docs/BANCHE-AUDIT.md` con `--write`; `docs/DOMANDE-DA-REVISIONARE.md` con gli script Celebrità. |
| **Come si controlla** | `npm run audit:banche -- --ci` (fallisce per doppioni, campi mancanti, celle Ultima spiaggia sotto soglia); `python scripts/generate-questions/apply_spiaggia.py --check`; test backend `QuestionBankCoverageTest`; `npm run test:backend`. |
| **Non va nel repo** | Chiavi API, cache Python (`__pycache__`), output di `generate.py` fuori dai file versionati. |
| **Origine/licenza da verificare** | Domande scritte in casa (blocchi `bank_extra_*.py`, `bank_spiaggia.py`, `build_curated_bank.py`); `generate.py` produce bozze da revisionare a mano. Nessuna licenza di terzi per i testi, ma i fatti e le fonti vanno verificati prima della serata. |

Note:

- `build_curated_bank.py` è la banca ufficiale Quiz/Arena/Tennis/Cavallo; si
  rifiuta di scrivere se una branca resta sotto le soglie. `build_timeline.py`
  produce gli eventi Timeline; `build_azzardo_bank.py` le domande Azzardo;
  `apply_spiaggia.py` allinea fasce e domande di Ultima spiaggia.
- `generate.py --per-category N [--categories ...] [--merge] [--out ...]` serve
  solo a espandere con un LLM; non è il percorso della banca ufficiale.
- `scripts/normalizza-banche.mjs --write` normalizza difficoltà, toglie doppioni
  e distribuisce A/B/C/D; senza `--write` mostra solo il report.
- `scripts/generate-questions/fix_timeline_sources.mjs --write` sistema le fonti
  Timeline; `merge_domande.py` unisce banche parziali.
- `scripts/audit-banche.mjs --json` stampa il report; `--write` aggiorna
  `docs/BANCHE-AUDIT.md` (se `media-it.json` manca, lascia il documento
  invariato); `--ci` non scrive e fallisce sui problemi.

## 3. Musica (banca a temi)

| Voce | Dettaglio |
| --- | --- |
| **Comandi** | `python scripts/banche/aggiungi-musica.py [--dry-run]` · `python scripts/banche/aggiungi-copertine-musica.py [--limit N] [--dry-run]` · `node scripts/banche/tagga-musica.mjs` · `node scripts/banche/start-at-musica.mjs [--write]` · `node scripts/banche/work-colonne-sonore.mjs` · `npm run scarica:musica` |
| **Prerequisiti** | Python con `requests`/`Pillow` (vedi `requirements.txt`), Node, `ffmpeg`/`ffprobe`, rete verso Deezer/iTunes/Wikipedia. `media-it.json` locale per `tagga-musica` e `start-at-musica`; se è incompleto, `tagga-musica` riusa i brani già in `music-themes.json` per file e copertina. |
| **Tempo** | `aggiungi-musica` 386 brani: ~10–25 min (rete); copertine ~5–15 min; `tagga-musica` pochi secondi; `start-at-musica` ~1–2 min; `work-colonne-sonore` istantaneo. |
| **Idempotenza** | Sì: i download saltano i file già presenti; `tagga-musica` conserva `work`/`workKind`/`campaign` e anche `file`/`albumCover`/`startAt` dal file già prodotto (senza perdere brani se l'indice media è incompleto; si ferma se un brano in banca sparisce dal catalogo); `work-colonne-sonore` non cambia un byte alla seconda corsa. |
| **Dove scrive** | `apps/backend/src/main/resources/questions/music-themes.json` (versionato, 386 brani, 11 temi); `media-it.json` (ignorato); `static/media/music/*.m4a` e `static/media/covers/*.jpg` (ignorati); `docs/test-autonomo/dati/musica-scaricata.json` (ignorato); `docs/DOMANDE-DA-REVISIONARE.md` con `start-at-musica --write`; `docs/CATEGORIE-GIOCHI.md` con `check:categorie-giochi --write`. |
| **Come si controlla** | `npm run check:musica-audio` (senza `--require` avvisa; `--require` fallisce se manca un file), `npm run check:musica-soluzioni`, `npm run check:musica-temi` (round simulati e 1000 estrazioni per tema, `era` coerente con `year`, nessun doppione, minimi per tema ed era dopo le esclusioni; esce 1 se rosso), `npm run check:categorie-giochi` (report per gioco Quiz/Indovina chi/Azzardo/Timeline), `node --test scripts/checks/musica-*.test.mjs`, `npm run test:sim`. |
| **Non va nel repo** | Tutti gli audio e le copertine in `static/media/`, `media-it.json`, il report di download, `bonus-scelte.json`. |
| **Origine/licenza da verificare** | Anteprime 30 s Deezer/iTunes: **non sono libere da diritti** per un uso pubblico; copertine dai cataloghi; testi dei temi in casa. Da verificare a cura del proprietario prima di pubblicare o usare in locale pubblico. |

Note:

- `scripts/banche/musica-catalogo.json` è la fonte curata (artista, titolo, anno,
  tema, difficoltà, `work`/`workKind`/`campaign`); `tagga-musica.mjs` genera
  `music-themes.json` e fallisce se un tema non regge 5 brani con il mix
  2 hit + 2 medi + 1 difficile, se manca un tema o un anno, o se una soluzione
  di tema è incompleta. Variabili `QUIZZONE_MUSIC_CATALOG`, `_MEDIA`, `_OUT`
  per prove su banca finta.
- `aggiungi-musica.py` scarica i brani mancanti del catalogo e li unisce a
  `media-it.json`; `aggiungi-copertine-musica.py` cerca la copertina su iTunes
  poi Deezer e disegna un segnaposto carta/inchiostro se non la trova. Un
  segnaposto (marca o copia identica tra artisti diversi) viene ricercato di
  nuovo al giro dopo, salvo sia elencato con un motivo in
  `scripts/kit/copertine-condivise.json`.
- `scarica-audio-musica.mjs` (`scarica:musica`) riempie i file mancanti citati da
  `music-themes.json` usando Deezer; `--dry-run`, `--limit N`, `--only "Vasco"`.
- `start-at-musica.mjs` misura il silenzio iniziale con `ffmpeg silencedetect`,
  propone `startAt` e con `--write` aggiunge la sezione in
  `docs/DOMANDE-DA-REVISIONARE.md`; non modifica l'audio.
- `work-colonne-sonore.mjs` aggiunge `work`/`workKind` ai brani Colonne sonore
  (film/serie/cartone).
- Regole di classificazione: [`CATEGORIE-MUSICA.md`](CATEGORIE-MUSICA.md) (un
  tema di famiglia per brano, `era = f(year)` con l'eccezione dichiarata dei 13
  brani pre-1970, temi d'epoca solo dai 6 temi musicali, Rock/Pop); casi dubbi
  in [`REVISIONE-CATEGORIE.md`](REVISIONE-CATEGORIE.md) (copia anche in radice)
  con colonna «Decisione». `scripts/banche/musica-conteggi.json` dichiara i
  minimi per tema e per era dopo le esclusioni.
- `aggiungi-musica.py` valida il catalogo prima di scaricare (tema di famiglia,
  anno di uscita, difficoltà, niente doppioni, campagna completa per Pubblicità
  e campi opera/tipo coerenti per Colonne sonore) e conserva tutte le voci già
  presenti in `media-it.json`.
- `epoche-distinte.mjs` normalizza `tipo: epoca`, `livello: ampio` e
  `verificato` dell'indizio d'epoca anche quando il testo è già quello giusto.

## 4. Volti e Indovina chi (Celebrità)

| Voce | Dettaglio |
| --- | --- |
| **Comandi** | `node scripts/banche/aggiungi-celebrita.mjs` · `node scripts/banche/genera-volti.mjs [--dry] [--solo-nuovi]` · `node scripts/banche/genera-indizi.mjs [--dry] [--only Nome] [--review-only]` · `node scripts/banche/normalizza-indizi.mjs` · `node scripts/banche/epoche-distinte.mjs --report` / `--scrivi` · `node scripts/checks/audit-celebrita.mjs --write` |
| **Prerequisiti** | Node; rete verso it.wikipedia/Wikimedia Commons; `media-it.json` locale per volti e indizi. |
| **Tempo** | `aggiungi-celebrita` istantaneo; `genera-volti` 249 persone ~5–15 min (rete); `genera-indizi` ~5–15 min; `epoche-distinte --scrivi` ~1–3 min; audit ~1–2 min. |
| **Idempotenza** | Sì: `aggiungi-celebrita` non duplica; `genera-volti` salta i file già presenti; `genera-indizi` e `epoche-distinte` riscrivono solo i campi previsti; `normalizza-indizi` è stabile. |
| **Dove scrive** | `questions/celebrita-ambiti.json` (249 persone, 4 ambiti), `questions/celebrita-indizi.json` (248 con quattro indizi), `media-it.json` (ignorato), `static/media/people/<slug>.jpg` (ignorato), `docs/CREDITI-IMMAGINI-CELEBRITA.md` (versionato), `docs/DOMANDE-DA-REVISIONARE.md` (versionato). |
| **Come si controlla** | `npm run check:foto-celebrita` (ogni persona ha file >2 KB, slug coerente, nessun orfano, riga nei crediti; se `media-it.json` manca salta senza fallire), `node scripts/checks/audit-celebrita.mjs`, `node scripts/checks/epoche-idempotenti.mjs`, test backend `CelebrityPhotoGuardTest` e affini. |
| **Non va nel repo** | Foto in `static/media/people/`, `media-it.json`, cache temporanee. Crediti e indizi sono versionati. |
| **Origine/licenza da verificare** | Foto da Wikimedia Commons: **licenze per-file** (CC BY, CC BY-SA, pubblico dominio) con obbligo di attribuzione; i crediti sono in `docs/CREDITI-IMMAGINI-CELEBRITA.md`. Da verificare una per una prima di un uso pubblico. Testi degli indizi derivati da Wikipedia (CC BY-SA): verificare attribuzione. |

Note:

- `aggiungi-celebrita.mjs` porta la banca a 4 ambiti e aggiunge le persone per
  avere almeno 60 nomi per ambito (sport passa all'ambito 4).
- `genera-volti.mjs` cerca le persone mancanti su it.wikipedia, scarica la
  miniatura, scrive descrizione breve e crediti; un volto senza licenza
  registrata non entra.
- `genera-indizi.mjs` genera i quattro indizi (professione, epoca, anagrafica,
  carriera) e mette in `DOMANDE-DA-REVISIONARE.md` i casi dubbi;
  `normalizza-indizi.mjs` riordina i tipi; `epoche-distinte.mjs` sostituisce
  l'indizio d'epoca con un fatto d'epoca distinto e verifica che la frase sia
  nella voce.
- `audit-celebrita.mjs --write` aggiorna `docs/AUDIT-CELEBRITA.md` (rete).

## 5. Karaoke

| Voce | Dettaglio |
| --- | --- |
| **Comandi** | `npm run karaoke:testi` · `npm run karaoke:testi:check` · `node scripts/bonus/prepara-clip.mjs [--solo Titolo]` · `npm run scarica:karaoke` · `npm run check:karaoke` |
| **Prerequisiti** | Node; `yt-dlp` e `ffmpeg`/`ffprobe` per le clip; rete verso LRCLIB e YouTube; `karaoke-bank.json` versionato. |
| **Tempo** | `karaoke:testi` 64 canzoni ~2–5 min; `prepara-clip` ~15–30 min (download e taglio); `scarica:karaoke` ~5–15 min; `check:karaoke` pochi secondi. |
| **Idempotenza** | Sì: testi e clip già presenti non si riscaricano; `--forza` rigenera scelte e testi; `prepara-clip` riscrive banca e scelte. |
| **Dove scrive** | `questions/lyrics-bonus-it.json` (ignorato), `questions/bonus-scelte.json` (ignorato), `questions/karaoke-bank.json` (versionato, 64 canzoni), `static/media/music/<artista>-<titolo>.m4a` (ignorato), `docs/test-autonomo/dati/karaoke-scaricato.json` (ignorato), `tmp-karaoke/` (temporanea). |
| **Come si controlla** | `npm run check:karaoke` (banca ≥5 canzoni, clip presente, testi con ≥3 righe e tempi crescenti, almeno 5 canzoni con testo e `syncVerified=true`; verifica oggettiva durata LRCLIB contro `originalDurationMs` con scarto ≤3 s, coerenza `offsetMs`, prima riga entro 1500 ms e onset clip contro prima riga con scarto ≤400 ms; senza `--require` avvisa, con `--require` fallisce; `--sync-report` riscrive `docs/manutenzione/KARAOKE-SYNC.md`, `--offline` salta LRCLIB); `npm run karaoke:testi:check`. |
| **Non va nel repo** | Testi sincronizzati, scelte, clip audio, report di download, `tmp-karaoke/`. |
| **Origine/licenza da verificare** | Testi delle canzoni: **protetti da diritto d'autore**, tenuti solo in locale; dati LRC da LRCLIB (licenza aperta per i dati, non per i testi); audio da YouTube: da verificare i diritti per l'uso pubblico. |

Note:

- `scarica-testi.mjs --dal-banca` crea `bonus-scelte.json` dalla banca se manca,
  chiede i testi sincronizzati a LRCLIB e scrive solo le righe della clip più le
  due successive; `--check` non scrive; `--forza` rigenera.
- `prepara-clip.mjs` scarica il brano con `yt-dlp`, misura la durata originale
  (`originalDurationMs`), taglia 30 s da un inizio riga, scrive la clip e
  aggiorna `karaoke-bank.json` e `bonus-scelte.json`; lascia
  `syncVerified: false` finché la taratura non viene approvata.
- `scarica-audio-karaoke.mjs` (`scarica:karaoke`) scarica solo la finestra di
  30 s indicata da `offsetMs` nella banca.
- `syncOffsetMs` (millisecondi, positivo = testo più tardi, negativo = testo
  prima) sposta le righe in un solo punto (`KaraokeService`), quindi TV e
  telefono vedono lo stesso testo; `syncVerified: true` fa entrare il brano in
  scaletta. La scheda **KARAOKE SYNC** della regia (solo sviluppo) ha
  l'anteprima con testo scorrevole, i tasti ±100 ms che salvano il campo e
  l'approvazione; l'elenco completo è in
  [`manutenzione/KARAOKE-SYNC.md`](manutenzione/KARAOKE-SYNC.md).

## 6. Caccia al tesoro

| Voce | Dettaglio |
| --- | --- |
| **Comandi** | `npm run caccia:genera -- --slug palata` · `npm run caccia:palata [-- --no-screens]` · `npm run caccia:configura -- "Palata, Campobasso" [--centro lat,lon] [--slug ...] [--no-screens]` · `npm run caccia:personaggi` · `npm run caccia:misura -- <url>` · `npm run caccia:test` · `npm run check:caccia-mappa` · `npm run check:caccia-personaggi` · `node scripts/caccia/catture-luoghi.mjs <url>` · `python scripts/caccia/anteprime.py` |
| **Prerequisiti** | Python 3.11–3.13 con `requirements.txt` (shapely, Pillow, requests, …); `caccia:palata` richiede `data/caccia/palata/palata.osm` e `rilievo.json` locali (ignorati); `caccia:genera`/`configura` richiedono rete (Nominatim, Overpass, OpenTopoData); `caccia:misura` richiede build locale e Chromium Playwright; `caccia:schermate` richiede backend/frontend E2E. |
| **Tempo** | `caccia:palata` ~1–3 min (più schermate); `caccia:genera`/`configura` ~2–5 min (rete); `caccia:personaggi` ~5–15 s; `caccia:misura` 60 s + avvio; `caccia:test` pochi secondi. |
| **Idempotenza** | Sì: `caccia:palata` fissa centro/raggio/slug e produce gli stessi byte; `caccia:personaggi` riscrive gli sprite in modo deterministico; `configura` scrive il centro effettivo nelle impostazioni. |
| **Dove scrive** | `apps/frontend/public/assets/treasure-hunt/` (`index.json`, `palata/manifest.json`, `scene.json`, `map-tv.png`, `walk.bin`, `phone/`: ignorati; `palata/personaggi/`: versionati), `data/caccia/impostazioni.json` e `data/caccia/palata/luoghi.json` (versionati), `data/caccia/palata/palata.osm` e `rilievo.json` (ignorati), `docs/screens/caccia/` (versionate). |
| **Come si controlla** | `npm run check:caccia-mappa` (mappa, `walk.bin`, luoghi, slug; se manca la mappa avvisa), `npm run check:caccia-personaggi` (16 sprite, dimensioni e formati), `npm run caccia:test` (unit test Python), test backend `UltimaSpiaggiaPayloadTest` e `Caccia*`. |
| **Non va nel repo** | `palata.osm`, `rilievo.json`, gli asset generati della mappa (`index.json`, `palata/manifest.json`, `scene.json`, `map-tv.png`, `walk.bin`, `phone/`), `.tools/python313/`. |
| **Origine/licenza da verificare** | Dati OpenStreetMap: **ODbL**, obbligo di attribuzione «© OpenStreetMap contributors»; quote OpenTopoData; nomi e POI di Palata da verificare a mano (vedi sotto); sprite dei personaggi: sintesi del progetto. |

Note:

- `caccia:genera` è il ponte verso `scripts/caccia/genera.py` (usa
  `.tools/python313/python.exe` se c'è, poi `CACCIA_PYTHON`, poi `python`).
- `caccia:palata` è la via **offline**: usa l'estratto OSM e le quote locali,
  non interroga Overpass né OpenTopoData; `--no-screens` salta le schermate.
- `caccia:configura` cerca un luogo, sceglie il centro (o lo prende da
  `--centro lat,lon`), genera la mappa con la superficie collaudata (3,46 km²,
  raggio 1050 m) e scrive il centro in `data/caccia/impostazioni.json`.
- `caccia:personaggi` genera 16 sprite (8 temi × 2 generi, 120×128) in
  `apps/frontend/public/assets/treasure-hunt/palata/personaggi/` (versionati).
- `caccia:misura` apre `/caccia/prova?misura=1`, muove il joystick per 60 s e
  stampa `window.__cacciaFrameStats` (serve una build servita in locale).
- `scripts/caccia/catture-luoghi.mjs` cattura i cinque luoghi della Palata da
  `/caccia/prova` (serve una build servita in locale); `scripts/caccia/anteprime.py`
  genera le anteprime a tessere in `docs/screens/caccia/` (richiede Pillow e
  `scene.json`).
- **POI della Palata**: `data/caccia/palata/luoghi.json` è la lista versionata;
  i luoghi non verificati su fonti pubbliche vanno segnati **«da confermare»**
  nel report [`manutenzione/round-caccia.md`](manutenzione/round-caccia.md) e
  controllati prima della serata.

## 7. Documenti e kit

| Voce | Dettaglio |
| --- | --- |
| **Comandi** | `npm run docs:punteggi -- --scrivi` · `npm run docs:schede` · `npm run docs:galleria` · `npm run docs:pdf` · `npm run docs:pdf:check` · `npm run check:docs` · `npm run check:manuali` · `npm run check:versione` · `npm run check:temi` · `npm run kit:contenuti` · `npm run kit:manifest` · `npm run kit:pacchetto` · `npm run kit:verifica-download` |
| **Prerequisiti** | Node; Playwright Chromium per i PDF; `jlink`/JDK 25 e `cloudflared` per il kit; `ffmpeg` per i controlli audio; contenuti locali per `kit:contenuti`. |
| **Tempo** | `docs:punteggi`/`schede`/`galleria` pochi secondi; `docs:pdf` ~30–60 s; `kit:pacchetto` ~1–3 min; `kit:verifica-download` ~1–2 min. |
| **Idempotenza** | Sì: gli script riscrivono gli stessi file a parità di sorgenti; `docs:pdf:check` fallisce se un PDF è più vecchio della sorgente. |
| **Dove scrive** | `docs/manuale-serata.html` e `-bn.html`, `docs/manuale-serata.pdf` e `-bn.pdf`, `docs/checklist-serata.pdf`, `docs/presentatore.html`/`.pdf`, `docs/schede/*.html`, `docs/galleria.html`, `docs/BANCHE-AUDIT.md`; `dist/kit/` (ignorato). |
| **Come si controlla** | `npm run check:docs` (documenti vivi, intestazioni di versione, guardie sui testi), `npm run check:manuali` (32+32 pagine, parità IT/B-N, numeri allineati), `npm run check:versione`, `npm run check:temi`, `npm run docs:punteggi` (senza `--scrivi`), `npm run docs:pdf:check`, `npm run test:kit`. |
| **Non va nel repo** | `dist/`, `node_modules/`, `.tools/`, build `target/` e `dist/` delle app. I PDF e gli HTML dei manuali sono versionati. |
| **Origine/licenza da verificare** | Testi e immagini del manuale sono del progetto; i marchi e i nomi citati (giochi, opere, personaggi) restano dei rispettivi titolari. |

Note:

- `docs:punteggi -- --scrivi` riscrive le tabelle punteggi dei due manuali HTML;
  senza `--scrivi` controlla solo.
- `docs:schede` genera le 19 schede gioco; `docs:galleria` la galleria.
- `docs:pdf` rigenera manuali, checklist e presentatore; `docs:pdf:check`
  confronta le date di modifica.
- `kit:contenuti` verifica che nel jar e nel frontend ci siano testi, musica,
  foto e mappa e blocca le copertine segnaposto (marca JPEG `quizzone-segnaposto`
  o copie identiche usate per artisti diversi). Se la stessa copertina vera
  appartiene a un album con più artisti, aggiungi il suo hash sha256 in
  `scripts/kit/copertine-condivise.json` con il motivo: una voce senza motivo
  non viene accettata. `kit:manifest` crea il manifest; `kit:pacchetto` lo zip;
  `kit:verifica-download` prova il download dal server locale.

## 8. Comandi di verifica trasversali

| Comando | Cosa copre |
| --- | --- |
| `npm test` | Frontend, kit, sito, launcher, documenti, selettori E2E, versione, manuali, temi, punteggi, PDF, galleria, schede |
| `npm run test:backend` | 65 classi di test Spring (318 test, 1 saltato), inclusi payload telefoni e banche |
| `npm run test:sim` | Simulazioni Sette e Mezzo/Azzardo/serata, audit musica, categorie dei giochi, versioni, docs, Caccia, epoche |
| `npm run caccia:test` | Unit test Python della Caccia |
| `npm run audit:banche -- --ci` | Banche: doppioni, campi, copertura, Ultima spiaggia |
| `npm run check:kit` | Musica, foto, testi karaoke, mappa presenti e validi |
| `npm run check:musica-audio` | Ogni brano di `music-themes.json` ha il file e la durata giusta |
| `npm run check:musica-soluzioni` | Soluzioni dei temi Musica complete |
| `npm run check:musica-temi` | Round simulati e 1000 estrazioni per tema, era/anno, minimi per tema ed era |
| `npm run check:categorie-giochi` | Categorie coerenti nei round di Quiz, Indovina chi, Azzardo, Timeline (report per gioco) |
| `npm run check:karaoke` | Banca, testi e clip Karaoke |
| `npm run check:foto-celebrita` | Foto, slug, orfani, crediti |
| `npm run check:volti-render` | Ogni volto renderizzato in Chromium e WebKit (249 × 2) |
| `npm run check:caccia-mappa` / `check:caccia-personaggi` | Mappa, `walk.bin`, luoghi, sprite |
| `npm run check:docs` / `check:manuali` / `check:versione` / `check:temi` | Documenti vivi, manuali, versione, temi |
| `npm run docs:punteggi` / `docs:pdf:check` | Tabelle punteggi e PDF aggiornati |

## 9. Comandi unici

- **`npm run contenuti:genera`** — rigenera in sequenza i contenuti
  deterministici e locali: loop ed effetti audio, normalizzazione banche,
  Celebrità (ambiti e indizi), Musica (colonne sonore), tabelle punteggi,
  schede, galleria e PDF dei manuali/presentatore. Non scarica nulla dalla
  rete e non tocca i media già presenti. Il passo `docs:pdf` finale serve
  perché `docs:schede`/`docs:galleria` riscrivono gli HTML: senza di lui
  `docs:pdf:check` dentro `contenuti:verifica` sarebbe subito rosso. I passi che richiedono rete o input locali (`aggiungi-musica.py`,
  `aggiungi-copertine-musica.py`, `genera-volti.mjs`, `genera-indizi.mjs`,
  `epoche-distinte.mjs`, `tagga-musica.mjs`, `start-at-musica.mjs`,
  `karaoke:testi`, `prepara-clip.mjs`, `scarica:musica`, `scarica:karaoke`,
  `caccia:palata`, `caccia:configura`, `caccia:personaggi`) restano comandi
  separati descritti sopra.
- **`npm run contenuti:verifica`** — esegue in sequenza i controlli dei
  contenuti: `check:musica-audio`, `check:musica-soluzioni`, `check:musica-temi`,
  `check:categorie-giochi`, `check:karaoke`,
  `check:foto-celebrita`, `check:caccia-mappa`, `check:caccia-personaggi`,
  `node scripts/audit-banche.mjs --ci`, `check:docs`, `check:manuali`, `check:versione`,
  `check:temi`, `docs:punteggi`, `docs:pdf:check`. `check:volti-render` è
  separato (apre Chromium e WebKit, ~20 s). Su un clone pulito i
  controlli dei media locali mancanti avvisano o falliscono: è il
  comportamento atteso finché i contenuti non vengono generati o copiati.

## 10. Cosa non è versionato (riepilogo)

- `apps/backend/src/main/resources/static/media/` (musica, copertine, foto,
  clip karaoke) e `apps/frontend/public/assets/treasure-hunt/` (mappa,
  `walk.bin`, `phone/`; gli sprite sono versionati);
- `apps/backend/src/main/resources/questions/media-it.json`,
  `lyrics-bonus-it.json`, `bonus-scelte.json`;
- `apps/frontend/public/assets/audio/_src/` (grezzi wav);
- `data/caccia/palata/palata.osm`, `rilievo.json`;
- `docs/test-autonomo/dati/` (report di download), `tmp-karaoke/`,
  `.karaoke-tmp/`, `.tools/`, `dist/`, `target/`, `node_modules/`.

Tutto il resto (banche JSON versionate, manuali, PDF, crediti, indizi, mappa
dei luoghi, impostazioni Caccia, sprite dei personaggi) è nel repository. Per la
serata: `npm run check:kit` deve passare sulla macchina che proietta.
