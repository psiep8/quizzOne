# quizzOne: installazione e configurazione in locale

> **Versione di gioco 4.0.7 —  17 dicembre 2026.**

Guida per far girare il gioco su un computer, per una serata tra amici (PC collegato alla TV con HDMI, oppure browser della TV) o per un locale. I comandi sono quelli del repository (versione 4.0.7). I numeri su hardware e telefoni sono **indicazioni prudenti**, non limiti verificati: la prova con i telefoni veri resta il controllo finale.

> **Per la serata usa [`GUIDA-SERATA-LOCALE.md`](GUIDA-SERATA-LOCALE.md)** e la
> checklist [`checklist-serata.pdf`](checklist-serata.pdf): lì ci sono il
> percorso unico, la rete, la TV, la regia e i telefoni. Questo documento resta
> per installazione, sviluppo, test e problemi di configurazione.
>
> **Percorso unico dalla macchina vuota al kit:** [`GENERAZIONE-CONTENUTI.md`](GENERAZIONE-CONTENUTI.md) e [`PRODUZIONE-PUB.md`](PRODUZIONE-PUB.md).

## 1. Quale modo scegliere

| Modo | Cosa serve sul computer | Quando |
|---|---|---|
| **A. Docker** (consigliato) | Solo Docker | Serata tra amici o locale: un solo comando, nessuna installazione di Node o Java |
| **B. Sviluppo** (`npm run dev`) | Node.js, JDK 25, npm | Per chi modifica il codice |

Nel modo A frontend, API e WebSocket stanno in un solo container sulla porta 8080: la TV e i telefoni aprono lo stesso indirizzo.

## 2. Cosa serve (requisiti)

**Il computer che fa da server e da TV** (un solo PC può fare tutto: server, TV e pannello di regia)

- Windows 10/11, macOS o Linux, 64 bit.
- 4 GB di RAM liberi (il server ne usa circa 1–2) e un processore di 4 anni o meno: indicazione, il gioco usa animazioni e fisica sulla TV.
- Uscita HDMI (o USB-C con video) per la TV, e **cavo di rete** al router se possibile.
- Alimentatore collegato per tutta la serata; sospensione e salvaschermo disattivati.
- Browser aggiornato: Chrome o Edge consigliati. Per la TV: schermo intero (tasto F11).

**La TV**

- Qualunque TV con ingresso HDMI collegata al PC: è la soluzione più sicura.
- Il browser integrato di una smart TV o di una chiavetta (Android TV, Fire Stick) può funzionare, ma le animazioni e la fisica possono andare a scatti: provarlo prima. In quel caso il PC resta il server e la TV apre l'indirizzo `/tv`.
- Per l'audio: dall'uscita HDMI della TV o da casse collegate al PC.

**I telefoni** (uno per squadra, 4–10 squadre consigliate)

- iPhone con Safari o Android con Chrome, usciti negli ultimi 5–6 anni (indicazione).
- Browser aggiornato, fotocamera permessa se si vuole la foto della squadra, volume non necessario.
- Alcuni giochi usano la vibrazione: su iPhone Safari non è supportata e la prova dei pulsanti lo segnala.

**La rete**

- Il PC e tutti i telefoni devono stare **nella stessa rete locale** (stesso Wi-Fi).
- Il Wi-Fi di un locale pubblico spesso blocca la comunicazione tra dispositivi (isolamento client) o chiede un accesso: in quel caso serve un router tuo (anche economico) oppure il tunnel (sezione 8).
- Per una serata tra amici va bene il Wi-Fi di casa, con il PC su cavo.
- Internet non è necessario per le domande, ma senza la banca media locale il backend usa iTunes per la musica e TMDB/Wikipedia per le foto: per una serata offline completa genera o copia prima la banca media. In alternativa servono internet e le chiavi opzionali, altrimenti audio e immagini possono restare vuoti.

## 3. Modo A: Docker

### 3.1 Installare Docker

- **Windows e macOS:** installare Docker Desktop (con WSL 2 su Windows) e avviarlo.
- **Linux:** installare Docker Engine con Compose v2.

### 3.2 Configurare

Dalla cartella del progetto:

```bash
cp deploy/.env.test.example deploy/.env
```

Genera un segreto di regia di almeno 32 caratteri casuali (serve per entrare in `/tv` e `/admin`; non darlo ai giocatori):

```bash
openssl rand -hex 32
```

Se non hai `openssl` (Windows): `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

Apri `deploy/.env` e incolla il valore in `CONTROL_SECRET=`. Il compose di prova imposta `ALLOWED_ORIGINS=*`, quindi i telefoni della rete locale possono collegarsi senza elencare ogni IP; è una configurazione da prova, non da pub.

Se la porta 8080 è occupata aggiungi `TEST_PORT=18080` e usa quel numero negli indirizzi.

### 3.3 Avviare

```bash
docker compose -f deploy/docker-compose.test.yml --env-file deploy/.env up -d --build
```

La prima volta può impiegare alcuni minuti. Poi:

- TV (sul PC): `http://localhost:8080/tv`
- Regia: `http://localhost:8080/admin` (dal PC o da un telefono con il segreto)
- Telefoni: inquadrano il QR della TV, oppure `http://<IP-del-PC>:8080/play`

Fermare: `docker compose -f deploy/docker-compose.test.yml --env-file deploy/.env down`. I dati (squadre, punteggi) restano nel volume Docker e sopravvivono al riavvio.

### 3.4 Trovare l'IP del PC

- **Windows:** `ipconfig` → “Indirizzo IPv4” della rete in uso.
- **macOS:** `ipconfig getifaddr en0` (o `en1`).
- **Linux:** `hostname -I`.

Usa l'indirizzo con **il browser della TV aperto sull'IP e non su `localhost`**, altrimenti il QR punterebbe a `localhost` e i telefoni non si collegherebbero.

## 4. Modo B: sviluppo con npm

Requisiti: **Node.js 26.15+ (LTS)** con **npm 12.2+**, e **JDK 25 LTS**.

Se non vuoi installare il JDK nel sistema, scompatta un pacchetto Temurin 25 in
`.tools/` (la cartella è già ignorata da git): `scripts/java-home.mjs` prende il
primo `jdk*` che parte davvero e lo usa per Maven, per `npm run dev` e per i test
Playwright, senza toccare `JAVA_HOME` né il `PATH` della macchina.

Ripristino provato da zero su Windows x64 (Git Bash), senza JDK nel `PATH`:

```bash
mkdir -p .tools
curl -fL -o .tools/temurin25.zip \
  "https://api.adoptium.net/v3/binary/latest/25/ga/windows/x64/jdk/hotspot/normal/eclipse"
unzip -q .tools/temurin25.zip -d .tools
rm .tools/temurin25.zip
```

Su Linux x64 cambia solo l'ultimo pezzo dell'URL in `linux/x64/jdk/...`; su macOS
`mac/x64` (o `mac/aarch64` sui Mac Apple Silicon). La verifica che il resolver
scelga davvero `.tools` e non il JDK di sistema:

```bash
JAVA_HOME= node scripts/mvn.mjs -v
# prima riga attesa: JDK: <progetto>/.tools/jdk-25...
# poi: Java version: 25..., vendor: Eclipse Adoptium
```

Il backend parte con lo stesso resolver (`node scripts/e2e/backend.mjs` o
`npm run dev`); se `.tools` manca, `scripts/java-home.mjs` usa `JAVA_HOME`.

```bash
npm install
cp .env.example .env      # compila CONTROL_SECRET (almeno 32 caratteri casuali)
npm run dev
```

In `.env` imposta anche `ALLOWED_ORIGINS` con l'origine esatta con cui apri il gioco dai telefoni (per esempio `http://192.168.1.20:4200`, con protocollo e porta), oltre a localhost. Per la regia `quad.html` aggiungi `http://*.localhost:4200`: i telefoni di prova usano `anna.localhost` e `bruno.localhost`. Senza questa voce i telefoni possono essere rifiutati.

All'avvio lo script stampa l'indirizzo del PC e quello del telefono. Porte predefinite: frontend 4200, backend 8080 (`FE_PORT`, `BE_PORT`, `HOST` in `.env`).

### 4.1 Banca media locale (Indovina chi e Musica)

`questions/media-it.json` e i file sotto `static/media/` sono **esclusi dal
repository** (`.gitignore`): contengono foto e anteprime audio e si generano
una volta sul computer che farà da server.

```
cd scripts/generate-questions
python generate_media.py --count-music 40 --count-people 60
```

Lo script scrive i brani in `static/media/music`, le copertine in
`static/media/covers`, le foto in `static/media/people` e l'indice
`questions/media-it.json`. Senza chiave TMDB usa Wikipedia per i volti.

- **Con la banca presente** l'audit (`npm run audit:banche`) controlla le
  persone e i brani dell'indice, i campi e l'esistenza dei file; il test
  `CelebrityClueLeakTest` gira su tutte le persone e verifica che nessun indizio
  contenga il nome o il cognome.
- **Senza la banca** (per esempio in CI) `CelebrityClueLeakTest` usa la
  mini-banca di prova in `src/test/resources/questions/media-test.json`, così il
  controllo gira comunque. È una scelta deliberata: i media veri non stanno nel
  repository. In questo caso `npm run audit:banche` non riscrive
  `docs/BANCHE-AUDIT.md` con zeri: i conteggi correnti restano invariati.

Per provare la banca e il test in locale:

```
cd apps/backend
./mvnw -Dtest=CelebrityClueLeakTest test
```

### 4.2 Caccia al tesoro: la mappa di una città

La superficie di gioco è **statica** in `data/caccia/impostazioni.json`: **3,46 km²**,
raggio **1050 m**, quella collaudata su Palata. Non cambia da città a città: così
cambiare posto non cambia tempi di percorrenza e densità degli indizi.

Per preparare una mappa serve **un centro**: si sceglie cercando il luogo, oppure
si passa un punto preso da una mappa (latitudine, longitudine).

```bash
# il generatore geocodifica il luogo e sceglie il centro dell'abitato
npm run caccia:configura -- "Palata, Campobasso"

# centro scelto a mano: piazza, stazione, quartiere (lat,lon)
npm run caccia:configura -- "Roma, Piazza Navona" --centro 41.8992,12.4731

# da un estratto OSM locale, senza rete
npm run caccia:configura -- "Palata, Campobasso" --osm data/caccia/palata/palata.osm
```

Il comando genera gli asset in `apps/frontend/public/assets/treasure-hunt/`
(ignorati da Git), aggiorna `index.json` e scrive il centro effettivo in
`data/caccia/impostazioni.json`. Poi si ricompila il frontend e il kit:

```bash
npm run build:prod
npm run kit:pacchetto
```

La mappa compare da sola nel selettore **CACCIA** dell'admin. La mappa di Palata
si rigenera senza rete con `npm run caccia:palata`; il comando usa lo stesso
centro e lo stesso raggio delle impostazioni.

### 4.3 Scaricare e preparare tutti i contenuti

Prima della build, completa i contenuti che restano fuori dal repository:

```bash
npm run scarica:musica                 # anteprime da 30 s per tutta la banca Musica
npm run scarica:karaoke                # clip del Karaoke tagliate sul rigo del testo
npm run karaoke:testi -- --dal-banca --forza   # testi sincronizzati del Karaoke
npm run caccia:configura -- "Palata, Campobasso"   # mappa della Caccia
cd scripts/generate-questions && python generate_media.py --count-music 40 --count-people 60
```

`scarica:musica` usa le anteprime Deezer e converte in m4a: riempie solo i file
mancanti e scrive il rapporto in `docs/test-autonomo/dati/musica-scaricata.json`.
`scarica:karaoke` usa yt-dlp e taglia ogni clip sul punto della banca, così il
testo resta allineato. `karaoke:testi` riprova quando LRCLIB limita le richieste
e copre tutte le 64 canzoni della banca. Poi `npm run build:prod` e `npm run kit:pacchetto`
mettono tutto nel pacchetto che il Launcher scarica. Senza questi passaggi il
gioco parte lo stesso, ma Karaoke, Musica e Indovina chi possono restare senza
testi, audio o foto.

Prima della serata tre controlli bloccanti:

```bash
npm run check:musica-audio -- --require    # nessun brano muto in scaletta
npm run check:musica-soluzioni             # opere e campagne complete
npm run check:karaoke -- --require         # clip e testi del Karaoke
```

Prima di creare il pacchetto verifica che i contenuti siano davvero nel jar e
nel frontend compilato:

```bash
npm run kit:contenuti
```

Il comando controlla testi, brani, foto e mappa e si ferma se il jar è vecchio.
La procedura completa, dalla macchina vuota alla prova di download, è in
[`GENERAZIONE-CONTENUTI.md`](GENERAZIONE-CONTENUTI.md) e
[`PRODUZIONE-PUB.md`](PRODUZIONE-PUB.md).

## 5. Serata tra amici: scenari

**Scenario 1: PC con cavo HDMI alla TV (il più semplice)**

1. Collega il PC alla TV con l'HDMI; imposta la TV sull'ingresso giusto e il PC su “Estendi” o “Duplica”.
2. Avvia il gioco (modo A) e apri `http://<IP-del-PC>:8080/tv` nel browser, a schermo intero.
3. Inserisci il segreto di regia quando richiesto.
4. I telefoni inquadrano il QR.
5. L'admin si può usare da un secondo schermo o da un telefono (`/admin`).

**Scenario 2: PC in un'altra stanza, TV con browser**

1. Il PC resta il server (modo A).
2. Il browser della TV apre `http://<IP-del-PC>:8080/tv`.
3. Se la TV va a scatti, passare allo scenario 1 o usare “Trasmetti” da Chrome (ritardo possibile).

**Scenario 3: solo un portatile**

Il portatile fa server, TV (con HDMI) e admin; i telefoni sul tuo Wi-Fi.

### Seconda serata con TV via HDMI

Checklist per la seconda serata, quando il PC è già configurato ma la TV
cambia e i telefoni sono quelli degli amici.

1. **Porta la banca media.** `questions/media-it.json` e `static/media/` sono
   fuori da git: senza, Indovina chi e Musica partono senza foto e senza brani.
   Copia `apps/backend/src/main/resources/questions/media-it.json` e la cartella
   `apps/backend/src/main/resources/static/media/` dal PC che li ha generati
   (vedi §4.1), poi verifica con `npm run audit:banche`.
2. **IP fisso del PC server.** Imposta un IP statico o una prenotazione DHCP nel
   router (`192.168.1.20` nell'esempio) e scriviti l'indirizzo. La TV apre
   `http://<IP>:4200/tv` in sviluppo o `http://<IP>:8080/tv` in Docker; i
   telefoni usano lo stesso IP. Se l'IP cambia, `ALLOWED_ORIGINS` in `.env` non
   corrisponde più e i telefoni vengono rifiutati.
3. **Isolamento client.** Se i telefoni non aprono la pagina, il router sta
   isolando i client (AP isolation) o sono su un'altra rete/banda: mettili sullo
   stesso Wi-Fi del PC, oppure usa un router tuo o l'hotspot del PC. Prova da un
   telefono prima di far entrare tutti.
4. **Audio HDMI.** Imposta la TV come uscita audio del PC (Windows → Audio →
   uscita TV), alza il volume della TV e disattiva il muto del browser. I browser
   bloccano i suoni finché non c'è un gesto: all'avvio premi **ATTIVA AUDIO**
   nell'intro e verifica che il pulsante diventi **AUDIO ATTIVO**.
5. **Overscan.** Se QR, contatore o dock sono tagliati ai bordi, metti la TV su
   `Just Scan` / `Screen Fit` / `1:1` (o disattiva l'overscan nel menu immagine).
   In alternativa riduci lo zoom del browser all'80–90%.
6. **Reset prima dell'inizio.** Apri `/admin` e premi **RESET** con almeno un
   telefono collegato; conferma e controlla che la TV torni alla lobby con il
   contatore `0/40` e che i telefoni rientrino dal setup. Solo dopo fai entrare
   gli amici: un reset a metà serata cancella la partita.

## 6. Prima della serata: prova di 10 minuti

1. Avvia tutto e apri la TV a schermo intero: la home mostra il QR grande.
2. Collega almeno 2–3 telefoni (meglio quanti sarete) e fai la prova dei pulsanti.
3. Avvia un round di Quiz e uno di un gioco con trascinamento (Timeline).
4. Chiudi un telefono e riaprilo a metà round: deve ritrovare lo stato.
5. Controlla volume, schermo intero e disattivazione della sospensione.
6. Annota l'indirizzo e il segreto di regia.

## 7. Problemi frequenti

| Sintomo | Causa probabile | Cosa fare |
|---|---|---|
| Il telefono non apre la pagina | Rete diversa o isolamento client | Stesso Wi-Fi; provare con router proprio o hotspot |
| Il QR porta a `localhost` | La TV è aperta su `localhost` | Aprire la TV sull'IP del PC |
| Il telefono dice “non autorizzato” | `ALLOWED_ORIGINS` non include l'indirizzo (modo B) | Aggiungere l'origine e riavviare |
| `/tv` o `/admin` chiedono il segreto e non entrano | `CONTROL_SECRET` mancante o troppo corto | Almeno 32 caratteri, riavviare |
| Porta occupata | Un altro programma usa la 8080 | `TEST_PORT` (Docker) o `BE_PORT` (npm) |
| Windows non risponde ai telefoni | Firewall | Consentire la porta 8080 (reti private) |
| Animazioni a scatti sulla TV | Hardware debole | Usare il PC con HDMI, chiudere altri programmi |
| Telefono si “spegne” e perde il gioco | Schermo bloccato | Disattivare il blocco automatico; al ritorno si riallinea da solo |

## 8. Limiti e alternative

- Senza HTTPS (rete locale in HTTP) i telefoni **non possono installare la scorciatoia PWA** e alcune funzioni del browser (per esempio il blocco dello spegnimento) non sono disponibili. Il gioco funziona lo stesso.
- Per HTTPS: tunnel Cloudflare (`apps/frontend/start-tunnel.sh` o `.ps1`) o servizio con dominio (`deploy/README.md`). Il tunnel dipende da internet.
- Sicurezza: non esporre `/admin` a internet senza il segreto di regia; non condividere il segreto con i giocatori.
- **Speed Rush** è in scaletta tre volte (round 7, 18 e 31) e si gioca in serata reale: il punteggio lo calcola il server (`SpeedRushService`: +800 al primo, −400 all’ultimo). Non esiste più nessun blocco in `startNewRound()`.
- **Sette e Mezzo** non è un gioco di round: è il bonus che si gioca dopo l’atto 2 (`BONUS_AFTER_ACT`).
- I cinque bonus entrano in classifica alla chiusura; dopo l’atto 5 si vede la classifica finale aggiornata.
- **Banca media locale**: musica, copertine e volti non sono nel repository (`.gitignore` esclude `static/media/` e `questions/media-it.json`). Per giocare offline vanno generati con `python scripts/generate-questions/generate_media.py --from-azzardo` o copiati prima della build; senza, il backend usa iTunes/TMDB/Wikipedia e, se manca la rete, audio e immagini possono restare vuoti.
- Per una serata completa in locale servono le correzioni descritte nella roadmap del README; la scaletta dei quaranta round è quella di `shared/schedule.ts`.

## 9. Dove trovare il resto

- Panoramica, giochi, architettura e stato del progetto: [`README.md`](../README.md).
- Sito Cloudflare Pages, gate del kit, tunnel, dominio, PWA e backup: [`PRODUZIONE-PUB.md`](PRODUZIONE-PUB.md).
- Container unico e varianti di deploy: [`deploy/README.md`](../deploy/README.md).

## 10. Come si lanciano i test E2E

I test Playwright usano un backend E2E dedicato e, per smoke/full/frame, un
**build statico** servito da `scripts/e2e/static-server.mjs`, senza la
compilazione a richiesta di `ng serve`. Il build E2E è in configurazione
`development` perché il build di produzione elimina `window.ng`, che i test
usano per pilotare la TV; il tentativo col build di produzione è stato fatto e
non può eseguire gli spec che leggono i componenti. I comandi fermano prima
gli eventuali processi rimasti sulle porte E2E e controllano disco e RAM.

### `caccia:test` e `shapely` (6 dicembre 2026)

I test Python della Caccia usano `shapely` e `Pillow`. Il Python 3.14 di WSL
non ha `pip`, quindi si usa quello di Windows:

```bash
py -3.14 -m pip install --user shapely Pillow
CACCIA_PYTHON=/mnt/c/Users/<utente>/AppData/Local/Python/pythoncore-3.14-64/python.exe npm run caccia:test
```

Senza `CACCIA_PYTHON`, da WSL il comando si ferma con
`ModuleNotFoundError: No module named 'shapely'`: è l'ambiente, non il codice.
Con il Python di Windows i test sono 8 e passano in meno di un secondo.

```bash
npm run e2e:fix     # solo gli spec cambiati rispetto a origin/main
npm run e2e:smoke   # un test per area: TV+3, Quiz, Musica, Sette e Mezzo, Caccia
npm run e2e:frame   # budget frame, da solo, con attesa di quiete
npm run e2e:full    # suite intera: frame per primo, poi fase tranquilla e shard
```

I tag sono nel titolo del test: `@smoke` (percorso breve), `@frame` (budget
`framesOver50 === 0`) e `@lungo` (test che superano qualche minuto). `@frame`
non entra mai negli shard: è la **prima** fase della corsa piena, a macchina
ferma, e va misurato in tempo reale.

Il full usa `scripts/e2e/parallelo.mjs` in tre fasi, nell'ordine. Prima il
**budget frame** (`@frame`, tre prove), subito dopo il build: è la misura più
sensibile al carico e vale solo a macchina ferma. Prima di partire — e di nuovo
dopo, prima delle fasi successive — `scripts/e2e/quiete.mjs` aspetta che non ci
siano backend, server statici o Chromium E2E ancora vivi, che la CPU sia sotto
il 25% per due campioni e la RAM sopra 2 GB; dopo 120 secondi misura lo stesso e
scrive nel log il motivo. Poi una **fase tranquilla**, un processo per volta: i
test che misurano tempi veri o l'ingresso di una foto (N-10 ingressi, N-10
cornice, Azzardo, Riepilogo) con altri shard accanto falliscono — la foto del
round non arriva, il clock della scena scivola. Nella stessa fase stanno le prove
che sotto carico sforavano l'attesa: N-07 della Musica (cinque manche di fila),
M-01/M-02 del Sette e Mezzo (tavolo rifrescato a metà mano), B5/N-23 a 4 e 8
squadre (le serate intere più corte), il `@smoke` di T-5, che ha bisogno del pin
del tema, e quello di T-2, che misura il giro del disco (con altri shard i frame
scattano e la misura non vale). Isolarle costa qualche minuto di fila e
risparmia attese allungate per tutti gli altri giorni.
Infine gli **shard** paralleli, ciascuno con `E2E_FRONTEND_PORT`,
`E2E_BACKEND_PORT`, H2 in memoria e `--output` propri, bilanciati sulla **durata
misurata** e non sul numero di test. Il numero non è fisso: è al massimo 3
(default 3), scende con `E2E_SHARDS` e viene ridotto dalla macchina — un processo
ogni 2 CPU e 2 GB di RAM liberi per shard (1 solo se la RAM libera è sotto 3 GB).
La corsa stampa il piano prima di partire.

### Pesi del piano E2E

Valori correnti di `scripts/e2e/plan.mjs` (15/12/2026): `WEIGHTS_MINUTES` è il
peso misurato con tre shard; la fase tranquilla (`QUIET_UNITS` e `QUIET_SPECS`)
gira un processo per volta, il resto va negli shard. Per `ingressi` e
`timeline` il peso è diviso tra unità tranquille e resto (che ha un minimo di
0,5); per `quiz-quattro-manche` e `t3-speed-arena` il full usa i minuti
dell'unità tranquilla (4 e 2,8), non il peso in tabella.

| Spec | `WEIGHTS_MINUTES` | Shard (min) | Fase tranquilla (min) |
|---|---:|---:|---:|
| `attesa.spec.ts` | 1,3 | 1,3 | — |
| `azzardo-refresh.spec.ts` | 1,3 | — | 1,3 (tutta la spec, `QUIET_SPECS`) |
| `badge-hud.spec.ts` | 4,5 | 4,5 | — |
| `caccia-c4.spec.ts` | 2 | 2 | — |
| `casino-7-manche.spec.ts` | — | — | 5 (tutta la spec) |
| `classifica-film.spec.ts` | 3,7 | 3,7 | — |
| `demo-battute.spec.ts` | 0,6 | 0,6 | — |
| `ingressi.spec.ts` | 14,6 | 5,1 | 9,5 (N-10 ingressi 6, cornice 2, rullo 1,5) |
| `liste-squadre.spec.ts` | 4,4 | 4,4 | — |
| `musica-11-temi.spec.ts` | 0,2 | 0,2 | — |
| `musica-5-manche.spec.ts` | 2,3 | — | 2,3 (tutta la spec) |
| `musica-colonne-sonore.spec.ts` | 2 | — | 2 (tutta la spec, tema T-5) |
| `musica-pubblicita.spec.ts` | — | — | 2 (tutta la spec, tema F-2) |
| `musica-storpiatura.spec.ts` | 1,5 | — | 1,5 (tutta la spec) |
| `musica-vinile.spec.ts` | 2 | — | 2 (tutta la spec, T-2) |
| `quiz-quattro-manche.spec.ts` | 6,5 | — | 4 (tutta la spec) |
| `riepilogo.spec.ts` | 0,8 | — | 0,8 (tutta la spec, `QUIET_SPECS`) |
| `sette-mezzo-refresh.spec.ts` | 1 | 1 | — |
| `sette-mezzo.spec.ts` | 3,5 | — | 3,5 (tutta la spec) |
| `t3-speed-arena.spec.ts` | 2,5 | — | 2,8 (tutta la spec) |
| `telefono-avvio.spec.ts` | 1,4 | 1,4 | — |
| `timeline-b5-n23.spec.ts` | 5,5 | 0,5 | 7 (4 squadre 3, 8 squadre 4) |
| `tv-telefoni.spec.ts` | 2,6 | — | 2,6 (tutta la spec) |
| `ultima-penalita.spec.ts` | — | — | 3 (tutta la spec) |

Restano fuori dal piano `venti-telefoni.spec.ts` (vive nello smoke) e gli spec
`@frame` `caccia-frame.spec.ts` e `biglie-frame.spec.ts`, che girano da soli
prima degli shard.

Un worker per shard, sempre. Due test nello stesso backend si contendono la
partita attiva (`/games/active`, `localStorage` con il `gameId`) e a due worker
Azzardo e N-06 falliscono: la concorrenza si guadagna con processi separati,
ognuno con il proprio backend, non con due test nello stesso shard.

I comandi costruiscono una volta frontend e jar backend; per riusare artefatti
già pronti usare `E2E_SKIP_BUILD=1`. Se la corsa piena supera i 25 minuti
fermarla e riportare lo spec lento.

Variabili utili: `E2E_SHARDS` (1–3), `E2E_MIN_FREE_GB` (default 3),
`E2E_MIN_FREE_RAM_GB` (default 2), `E2E_FRONTEND_PORT`/`E2E_BACKEND_PORT` per
una corsa singola. `npm test` **non** lancia Playwright: la suite E2E si lancia
solo a fine giro, una volta, mai in due processi insieme.

### Tempo accelerato dei test (`QUIZZONE_E2E_TIMESCALE`)

Il backend legge `QUIZZONE_E2E_TIMESCALE` (binding di `quizzone.e2e.timescale`):
`1` è tempo reale, un valore più basso accorcia solo i tempi che decide il
server (oggi l'intro della Caccia, prima di `PLAY`). È **spento di default**;
con il profilo `prod` un valore diverso da 1 ferma l'avvio, e il test JUnit
`E2ETimeScaleTest` lo dimostra: in sala un backend accelerato falserebbe tempi,
punteggi e prove. `GET /health` riporta `timeScale`, e i test `@frame` lo
leggono prima di misurare, perché `framesOver50 === 0` vale solo a tempo reale.
Anche i test che misurano una durata (la barra da 15 secondi del Quiz, la prova
a venti telefoni veri) non accendono il flag.

### Tema della Musica fissato nei test (`QUIZZONE_MUSIC_THEME`)

Il tema della Musica lo sceglie il server a caso tra quelli non ancora usati
nella partita, quindi «Colonne sonore» esce una volta su dieci. Il backend legge
`QUIZZONE_MUSIC_THEME` (binding di `quizzone.music.theme`): quando è valorizzato
mette quel tema in testa al sacchetto, senza cambiare la regola dei brani nuovi.
È **spento di default**; con il profilo `prod` un tema fissato ferma l'avvio, e
`MusicThemePinTest` lo dimostra. Lo usa il solo `e2e/musica-colonne-sonore.spec.ts`:
`parallelo.mjs` passa la variabile al backend di quel processo, mentre senza la
variabile la prova si salta con un messaggio esplicito.

```bash
QUIZZONE_MUSIC_THEME="Colonne sonore" npx playwright test e2e/musica-colonne-sonore.spec.ts --workers=1
```

### Brani della Musica nei test (`@smoke` di T-2)

I media musicali non sono nel repository: `apps/backend/src/main/resources/static/media/`
è ignorata e in un clone pulito `/media/music/<brano>.m4a` risponde 404, quindi
`audio.play()` viene rifiutata e il giradischi resta fermo. `e2e/musica-vinile.spec.ts`
intercetta `**/media/music/*.m4a` con `page.route` e serve una clip **già
versionata** (`apps/frontend/public/assets/audio/loop/gioco-casino.m4a`, 117 s):
niente media nuovi, niente codice di produzione. Un click sulla scena sblocca
l'`AudioContext`, poi la prova misura disco (transform che avanza), braccio (da
12° verso 3°) e anelli (`--ring-speed`), e infine lo stop fisico.

Limite dichiarato: prova che il vinile gira con audio vero, non che il file del
brano esista in un clone pulito.

### Prima/dopo (misura del 3 dicembre)

| Corsa | Prima | Dopo |
|---|---:|---:|
| `@frame` sul build statico | — | 1m24 → **1m30, 2/2 verdi** |
| Smoke (5 test, 2 worker) | — | >5 min, N-06 rosso sotto carico; da solo verde |
| Suite piena (3 shard) | ~50 min, fermata a 25 | **27m26s** (5 shard, 1 rosso da carico) |
| Taglio 20 telefoni veri | Timeline 10m1s, T-3 4m2s, liste 4m4s | **27m26s → 30m59s** con il taglio |
| Test più lenti (baseline) | N-10 5m38s, timer 1m51s, Azzardo 1m14s | N-10 5m30s, Timeline 9m, shard più lento 21m3s |

**Il target di 20 minuti non è raggiunto, e il taglio dei 20 telefoni non basta.**
A 14 e 20 squadre Timeline, M-03 e T-3 usano tre telefoni veri più i client
WebSocket (la prova a venti telefoni veri resta una sola, in
`venti-telefoni.spec.ts`, `@smoke`, misurata 39 s), e la suite scende da 32m43s
a **27m26s**. Ma il muro resta: la fase tranquilla costa **9m28s** (azzardo 1m42s,
N-10 ingressi 5m30s, cornice 50s, rullo 50s, riepilogo 30s), gli shard da 14m6s
a 21m3s. Il lavoro in fila è ~50 minuti, e sulla macchina da 12 CPU ogni shard in
più allunga i test di 1,5-1,7×: con cinque shard il minimo misurato è 27m26s,
con meno shard il totale sale. Le corse con il taglio hanno chiuso con **un
rosso solo, ma diverso ogni volta** (barra Quiz a 0, Sette e Mezzo dopo il
refresh: 1 carta visibile su 2), sempre test lunghi guidati da animazioni o
tempi veri che qui non stanno sotto carico. Per stare sotto i 20 serve meno
lavoro ancora: i candidati sono Quiz (6m in un test solo, cinque dimensioni) e
le matrici con telefoni veri a 10/8, oppure rinunciare a una parte delle
asserzioni real-time, che il vincolo esclude.

| # | Test (baseline) | Durata |
|---:|---|---:|
| 1 | N-10 ingressi | 5m38s |
| 2 | N-07 nessun tic fuori dal conto alla rovescia | 1m51s |
| 3 | Azzardo refresh | 1m14s |
| 4 | Ultima spiaggia N-41 | 54s |
| 5 | N-10 bonus Cavallo | 51s |
| 6 | N-10b Musica (dev, poi verde su statico) | 48s |
| 7 | N-33 20 squadre vere | 46s |
| 8 | N-49 Casino | 45s |
| 9 | N-10 cornice | 42s |
| 10 | N-24 Timeline refresh | 42s |
| 11 | N-10 rullo | 42s |
| 12 | N-10 card Biglie | 41s |
| 13 | N-10 badge | 41s |
| 14 | classifica 20 squadre 1366×768 | 38s |
| 15 | classifica 20 squadre 1366×768 125% | 38s |
