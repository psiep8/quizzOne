# quizzOne — il kit unico (K-0)

> **Versione di gioco 4.0.0 — 7 dicembre 2026.** Questo documento chiude K-0:
> manifest, pacchetto core e regole del kit. Il sito è in
> [`SITO.md`](SITO.md), il Launcher in [`LAUNCHER.md`](LAUNCHER.md), la firma in
> [`FIRMA-RILASCIO.md`](FIRMA-RILASCIO.md), le prove in
> [`REGISTRO-PROVE.md`](REGISTRO-PROVE.md).

Il kit è **un solo programma** che gira sul PC della serata: server, TV, regia,
telefoni e contenuti. Non si installa Java, non si apre una porta sul router,
non serve il Wi-Fi del locale. Il sito è l'unico ingresso: senza un codice del
kit non si scarica niente.

## 1. Le decisioni, e cosa significano qui

| # | Scelta | Effetto sul codice |
|---|---|---|
| K-1 | **Codici, non pagamento** (la tua risposta: il sito non deve essere usabile da tutti) | sito pubblico, **kit bloccato**: e-mail → codice a 6 cifre → codice kit → download firmati. Nessun pagamento in questa versione; Stripe resta per K-5 |
| K-2 | **A — tunnel Cloudflare nominato per kit**, dietro astrazione `Relay` | il Launcher chiede il tunnel al backend del sito, avvia `cloudflared`, ripiega sulla LAN |
| K-3 | **3 dispositivi per codice** (★, la tua risposta era vuota) | il quarto dispositivo riceve un errore che spiega come revocare il primo |
| K-4 | **Tutto disponibile**, ma **nessun file protetto nel repo o sul sito pubblico** | musica, volti e karaoke si **generano sul PC dell'utente** da API ufficiali (anteprime ≤ 30 s, immagini TMDB con crediti) o da file dell'utente; la mappa si genera da OSM. Vedi §5 |
| K-5 | Firma solo per vendere (★) | per i primi bar: guida «Esegui comunque»; prima della vendita: certificato Windows + notarizzazione macOS |
| K-6 | `quizzone.<tld>`, `<codice>.<dominio>` per i kit (★) | il dominio non è scritto nel codice: si configura nel sito |
| K-7 | **Electron** per il guscio del Launcher | motivazione in §9 |

**Il significato di «bloccante» (K-1 della spec).** Il sito non è una vetrina
con un link pubblico: i pacchetti stanno su R2 e si scaricano solo con un URL
firmato a tempo, ottenuto dal Launcher con un codice valido. Il Launcher, a sua
volta, tiene **GIOCA spento** finché ogni file richiesto non è scaricato,
verificato per dimensione e sha256 e registrato nello stato. Le due serrature
sono indipendenti: se il sito cade dopo il download, il kit continua a giocare;
se un file del kit è corrotto, il sito non c'entra e RIPARA lo riscarica.

## 2. L'architettura che regge la serata

```text
telefoni (4G/5G o Wi-Fi) ──https/wss──▶ relay Cloudflare ◀──tunnel in uscita── PC del kit ──HDMI──▶ TV
                                              ▲
                                   telefono regia (stesso indirizzo)
Riserva: stessa LAN ──▶ http://<IP-locale>:<porta>/play  (se internet cade)
```

Tre modi, scelti dal Launcher in quest'ordine:

1. **Online (consigliato)**: tunnel nominato, `https://<codice>.<KIT_ZONE>/play`.
2. **LAN**: se il tunnel non parte o internet manca, QR con l'IP locale.
3. **Cloud puro**: solo per te nei pub, con il VPS di `docs/PRODUZIONE.md`; non
   è il kit e non richiede un PC sul posto.

Il PC fa solo connessioni **in uscita**: passa anche dietro il router del pub.
I telefoni parlano con un server pubblico sulla 443: niente isolamento client,
niente IP da digitare, e la latenza è quella di un relay in UE (~30–50 ms).

## 3. Cosa c'è dentro

| Pacchetto | Contenuto | Come arriva |
|---|---|---|
| `core` | server Spring Boot, frontend compilato, runtime Java `jlink`, `cloudflared` 2026.12.0 | **scaricato dal sito** (zip del core) |
| `launcher` | binario Electron per Windows | **confezionato e caricato in `launcher/…`** (win-x64, 132.274.082 byte); gli altri sistemi non sono ancora pubblicati |
| `banche` | domande, timeline, azzardo, bomba, ruota, caccia ai personaggi | nel jar (risorse) |
| `musica` | brani, copertine, pubblicità, colonne sonore | **generato sul PC** da API ufficiali o file dell'utente |
| `volti` | foto dei personaggi | **generato sul PC** da API TMDB con crediti |
| `karaoke` | basi e testi | **solo file forniti dall'utente** con licenza; nel repo non ci sono testi |
| `caccia` | mappa del paese/quartiere | **generato sul PC** da OSM, con attribuzione ODbL |

Il sito distribuisce **solo** `core` e `banche`. Gli altri pacchetti non sono
scaricabili da nessuno: non esistono come file pubblici. Questa è la lettura
che tiene insieme la tua scelta K-4 («metti tutto») con la regola di progetto
(«nessun contenuto protetto da diritti nel repo o nel sito pubblico»).

## 4. Il manifest (la promessa del 100%)

`scripts/kit/crea-manifest.mjs` legge una cartella di staging con una
sottocartella per pacchetto e scrive:

```json
{
  "schema": 1,
  "version": "4.0.0",
  "generatedAt": "2026-12-06T10:00:00.000Z",
  "totalBytes": 2400000000,
  "packages": [
    {
      "id": "core",
      "name": "Gioco e regia",
      "what": "Server, schermi TV, telefono, regia",
      "required": true,
      "bytes": 180000000,
      "files": [{ "path": "core/server/quizzone-be-4.0.0.jar", "bytes": 95000000, "sha256": "…" }]
    }
  ]
}
```

Garanzie, tutte coperte da test (`npm run test:kit`):

- **ogni file** sotto la radice entra nel manifest, con byte e sha256 calcolati
  dai byte veri; un file sciolto fuori dai pacchetti è un errore, non un avviso;
- due build con gli stessi byte e la stessa data producono lo stesso JSON;
- `--check` fallisce se un file è stato aggiunto, rimosso, cambiato di peso o di
  hash, o se il manifest dichiara un file che non esiste;
- symlink rifiutati (un kit non deve poter uscire dalla sua cartella);
- niente `.part`, `.tmp`, file nascosti o `manifest.json` dentro sé stesso.

```bash
node scripts/kit/crea-manifest.mjs --root dist/kit/staging --out dist/kit/manifest.json
node scripts/kit/crea-manifest.mjs --root dist/kit/staging --check
```

## 5. Media: tutto, senza redistribuire nulla di protetto

Questa è la parte che la spec chiamava «la decisione più importante». La tua
scelta è chiara — mettere tutti i giochi — e la regola di progetto è altrettanto
chiara: **nel repo e sul sito pubblico non entrano file protetti**. La via che
soddisfa entrambe è la **generazione sul dispositivo**, già prevista dall'opzione
1 della spec:

- **Musica**: il generatore usa le API ufficiali dei servizi musicali e salva
  **solo l'anteprima** che il servizio mette a disposizione (≤ 30 secondi), una
  per brano, nella cache locale del kit. Niente download di album, niente
  estrazione audio, niente file nel repo. Se il servizio non offre l'anteprima,
  il round Musica usa il fallback senza audio o i file forniti dall'utente.
- **Volti**: le immagini arrivano dall'**API TMDB** con la chiave dell'utente e
  restano nella cache locale. Il sito e il kit mostrano l'attribuzione richiesta:
  *«This product uses the TMDB API but is not endorsed or certified by TMDB»*,
  con link a themoviedb.org. Il logo TMDB non viene ridistribuito nel repo.
- **Karaoke**: solo basi e testi **forniti dall'utente** con licenza. Il repo
  continua a non contenere testi protetti (`.gitignore` già li esclude); il kit
  non li scarica da terzi.
- **Pubblicità e colonne sonore**: stesso principio; sono media dell'utente o
  anteprime ufficiali, non file del progetto.
- **Mappe**: OpenStreetMap, licenza **ODbL**. L'attribuzione «© OpenStreetMap
  contributors» compare sulla mappa e nell'export; la mappa non entra nel repo.

Nessuna di queste scelte è un parere legale. Prima di vendere ai pub serve il
parere scritto citato nella spec §7; questa architettura permette di arrivarci
senza dover ritirare un sito pieno di file.

### 5.1 La mappa si genera per qualsiasi città (K-4)

Palata è il riferimento: centro `41.8879, 14.7885`, raggio **1050 m**, quindi
circa **3,46 km²** di area urbana. Per una città grande non si gioca l'intero
comune: si sceglie **un'area urbana della stessa superficie**, così i tempi di
percorrenza e la densità di indizi restano quelli collaudati. La superficie e il
raggio sono **statici** in `data/caccia/impostazioni.json`; il comando
`npm run caccia:configura -- "Città, Provincia"` cerca il luogo, accetta un
centro manuale con `--centro lat,lon` e salva il centro effettivo nello stesso
file.

Regola automatica:

1. si prende il centro scelto (piazza, stazione, quartiere) o il baricentro dei
   `place=city`/`place=town` nell'estratto OSM;
2. si cercano i poligoni `place=suburb`, `place=quarter`, `place=neighbourhood`
   entro 5 km dal centro; si sceglie il primo con area **2,5–5 km²** (cioè
   Palata ± 30%) e con almeno 8 km di strade e 150 POI;
3. se nessun poligono va bene, si ritaglia un quadrato di lato
   `2 × sqrt(3,46/π) ≈ 2,10 km` centrato sul punto, si scartano le celle senza
   strade e si tiene la finestra con la densità più vicina a Palata;
4. si genera con la pipeline esistente (`npm run caccia:genera -- --slug <città>
   --centro <lat,lon> --raggio 1050 --osm <estratto.osm>`), si controllano
   partenza/arrivo raggiungibili a piedi e l'assenza di attraversamenti d'acqua;
5. si scrive l'attribuzione ODbL e si tiene la mappa fuori dal repo
   (`apps/frontend/public/assets/treasure-hunt/*` è già ignorato).

L'area scelta e i suoi numeri (km², km di strade, POI) vanno scritti nel
`luoghi.json` della città, così una rigenerazione è ripetibile. La mappa è
**facoltativa**: senza di essa il resto del kit gioca lo stesso.

## 6. `kit:pacchetto` — lo zip del core

```bash
npm run build:prod
node scripts/mvn.mjs -DskipTests package
npm run kit:contenuti
npm run kit:pacchetto
# -> dist/kit/quizzone-kit-core-4.0.0.zip
# -> dist/kit/manifest.json
```

`kit:pacchetto` non si limita più a creare lo zip: prima controlla che il jar
contenga testi karaoke, indice musica/foto e file media, e che il frontend
compilato contenga la mappa. Se manca qualcosa si ferma con il percorso esatto;
`npm run kit:contenuti` permette di fare lo stesso controllo da solo. Per
provare un download da zero senza sito né credenziali:

```bash
npm run kit:verifica-download
```

Il comando serve lo staging su `127.0.0.1`, scarica ogni file con il motore del
Launcher, verifica gli hash e apre il jar e il frontend scaricati per accertarsi
che i contenuti siano arrivati.

Per la pubblicazione sul sito non basta caricare lo zip: `/api/download` serve
i singoli file dichiarati nel manifest. `node scripts/sito/pubblica-r2.mjs`
verifica byte e sha256, carica tutti i 665 percorsi in una release immutabile
`releases/<versione>-<hash>` e mette `manifest.json` per ultimo. La release
attiva non viene sovrascritta; il manifest è l'unico oggetto che cambia. Lo zip
resta un archivio comodo, non la sorgente del gate.

Contenuto dello zip:

```text
core/
  server/quizzone-be-4.0.0.jar
  frontend/…                 (build di produzione, service worker incluso)
  runtime/bin/java           (jlink, JDK 25)
  runtime/lib/modules
  tools/cloudflared.exe      (cloudflared 2026.12.0)
  LEGGIMI.txt
manifest.json
```

Dettagli che evitano sorprese:

- **runtime incluso**: `jlink` con i moduli di Spring Boot 4 + H2 + TLS
  (`java.base`, `java.sql`, `java.naming`, `jdk.crypto.ec`, `jdk.unsupported`…).
  La lista è in `MODULI_RUNTIME`; `--moduli` la sostituisce per una prova.
- **JDK 25 completo**, non un JRE: il comando cerca `JAVA_HOME` e poi
  `.tools/jdk-*`, e si ferma con il messaggio giusto se `jlink` manca.
- **ZIP deterministico**: data fissa, nomi UTF-8, permessi POSIX (runtime e
  `cloudflared` eseguibili). Due build degli stessi byte danno lo stesso file.
- **`--senza-runtime`** esiste solo per i test e per chi vuole ispezionare lo
  zip: il pacchetto che si pubblica ha sempre il runtime.
- **`--contenuti <cartella>`** aggiunge pacchetti già pronti (per esempio una
  mappa generata) e li mette nel manifest; senza, il pacchetto è solo `core`.

## 7. Il Launcher (K-2)

**Guscio scelto: Electron.** Motivazione scritta, non gusto:

- il kit è già Node + Java: Electron dà in un solo runtime il processo
  principale con `fs`/`child_process` (download riprendibili, `jlink`, server
  Java, `cloudflared`) e un renderer Chromium **identico** su Windows, macOS e
  Linux per la pagina TV, il fullscreen e l'audio;
- Tauri avrebbe un WebView diverso per sistema (WebView2, WKWebView,
  WebKitGTK): tre comportamenti da collaudare proprio sulle cose fragili della
  serata (secondo schermo, fullscreen, audio, QR), più la toolchain Rust;
- il costo è la dimensione (~90–120 MB), irrilevante accanto ai ~2,4 GB di
  contenuti, e si può ridurre con un pacchetto `asar` + electron-builder.

Sicurezza del guscio: `contextIsolation: true`, `nodeIntegration: false`,
renderer sandboxed, CSP senza `unsafe-eval`, IPC con una lista chiusa di canali,
niente caricamento di URL remote nel renderer del Launcher (la TV si apre in una
finestra Chromium separata sul server locale).

**Stato della pubblicazione.** Il guscio Windows x64 è confezionato con
`electron-builder` e pubblicato in `launcher/…`; `/api/launcher` risponde
**200**. Il core R2 `4.0.0-ef652014748e6ad3` contiene `core/tools/cloudflared.exe`
(2026.12.0); l'avvio headless su dati puliti è verificato.

Responsabilità, nell'ordine in cui le vede l'utente:

1. **Codice del kit** (6 caratteri) → manifest firmato dal sito.
2. **Download bloccante**: file per file, `.part` + `Range`, ripresa dopo rete
   caduta, sha256 alla fine, rename atomico; barra con byte e tempo; spazio
   libero controllato **prima**; GIOCA spento finché tutto non è verificato.
3. **RIPARA**: ricontrolla gli hash e riscarica solo i file diversi.
4. **Aggiornamenti**: nuovo manifest all'avvio, solo file cambiati, mai a
   serata avviata.
5. **Pre-volo**: rete, tunnel, audio TV, secondo schermo, media, spazio, ora.
6. **Avvio**: server Java, TV a schermo intero sul secondo schermo, tunnel,
   QR giocatori, QR regia + codice, IP locale di riserva.
7. **Serata**: blocco sospensione, log, backup del database alla chiusura.
8. **Diagnostica**: JSON con stato, versioni, pre-volo e coda dei log, **senza**
   `CONTROL_SECRET`, token o e-mail.

Stato persistente (`stato.json`): codice, device, versione del manifest,
pacchetti verificati con data e numero di file. `prontoPerGiocare()` è vero solo
se **tutti** i pacchetti `required` del manifest corrente risultano verificati
con la stessa versione e lo stesso numero di file.

### 7.1 Test del Launcher

Il core è in `apps/launcher/src` ed è testato con `node --test` senza aprire
finestre: server HTTP locale che chiude la connessione a metà, file corrotto,
spazio insufficiente, riavvio a metà download, stato salvato, backup, scelta del
relay e comandi di blocco sospensione. **53 test, 0 falliti**; dettagli in
[`LAUNCHER.md`](LAUNCHER.md) §5 e matrice in [`REGISTRO-PROVE.md`](REGISTRO-PROVE.md).
Il guscio Electron è stato avviato **headless** dal test CDP
(`QUIZZONE_HEADLESS=1`): finestra nascosta, preload, CSP e bridge verificati.
Finestra visibile, fullscreen e secondo schermo restano da collaudare su un PC
con display.

## 8. Relay (K-3)

Opzione A, con l'astrazione per passare a B senza toccare il Launcher:

```text
Launcher ──POST /api/tunnel (codice + device)──▶ sito ──API Cloudflare──▶ tunnel nominato
   │                                                                  <codice>.<KIT_ZONE>
   └──cloudflared run --token <token usa e getta>──▶ relay ◀── HTTPS/WSS ── telefoni
```

- un tunnel **per kit**, creato alla prima attivazione e riusato; il token del
  tunnel non viene mai scritto nei log né restituito al browser;
- un record DNS **CNAME proxied** per `<codice>.<KIT_ZONE>` verso
  `<tunnel-id>.cfargotunnel.com`, creato o aggiornato da `creaTunnel`; la zona
  si passa con `CF_ZONE_ID` o si ricava dal suffisso;
- `ALLOWED_ORIGINS` del server contiene **solo** loopback, il tunnel del kit e
  gli IP LAN di riserva, mai `*`; `originiConsentite()` rifiuta wildcard e schemi
  non `http(s)`;
- rate limit sui tentativi di abbinamento già presente nel gioco (5 errori → 1
  minuto) e, lato sito, sul rilascio del tunnel;
- se Cloudflare diventa un limite, `creaRelay()` ha un'unica interfaccia con
  modalità nominata e rapida; il ripiego LAN è nel Launcher. Il punto di
  scambio è uno solo, non ci sono due classi da mantenere.

La prova sul campo con **20 telefoni, metà in dati mobili, 40 round e riavvio
forzato** richiede il relay vero e i telefoni: non è stata eseguita qui. Il
registro dice esattamente cosa manca e i comandi per farla.

## 9. Cosa è chiuso e cosa no

| Gruppo | Stato | Prova |
|---|---|---|
| K-0 manifest | **chiuso** | `npm run test:kit` |
| K-0 `kit:pacchetto` | **chiuso e verificato** | build reale con JDK 25 in `.tools` e cloudflared 2026.12.0: 249.468.877 byte, 665 file; `--check` e `unzip -t` ok |
| K-1 sito | **chiuso e pubblicato** | `npm run test:sito`, `npm run e2e:sito`; deploy Pages e dominio eseguiti il 7 dicembre 2026 (REGISTRO-PROVE §10) |
| K-2 Launcher | **core chiuso e testato**; guscio Electron avviato headless | `npm run test:launcher`, `npm run test:guscio` |
| K-3 relay | **codice e astrazione chiusi**; prova sul campo non eseguita | test con API Cloudflare simulata |
| K-4/K-5 | **documentazione** | [`FIRMA-RILASCIO.md`](FIRMA-RILASCIO.md) |

Non si chiude, e va detto: la prova con 20 telefoni reali (metà dati mobili) su
40 round con riavvio forzato; la finestra Electron visibile, il fullscreen e il
secondo schermo su Windows; il deploy su Cloudflare Pages; la firma dei binari.
Ognuna ha un motivo tecnico preciso nel registro, non è un «lo farò dopo»
generico.
