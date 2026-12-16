# quizzOne — setta tutto

> **Versione di gioco 4.0.0 — 7 dicembre 2026.** Guida unica dalla macchina
> vuota alla serata: contenuti fuori dal repository, mappa della Caccia, build,
> pacchetto locale e prova di download. Installazione di Docker, rete e problemi
> di serata restano in [`SETUP-LOCALE.md`](SETUP-LOCALE.md); il formato del kit è
> in [`KIT.md`](KIT.md).

## 1. Cosa ottieni

Alla fine hai un **kit locale** che parte senza installare Java e senza rete:

- il gioco, la TV, i telefoni e la regia (`core`);
- i testi karaoke e la banca musica/foto dentro il jar del backend;
- la mappa della Caccia dentro il frontend compilato;
- un manifest con byte e sha256 di ogni file.

Musica, foto, testi e mappa **non entrano nel repository pubblico**: si generano
sul computer che prepara il kit e restano in cartelle ignorate da Git. Il
pulsante **SCARICA TUTTO** del Launcher scarica il `core` che li contiene; non
esiste un secondo download pubblico di contenuti protetti.

## 2. Prerequisiti

Sul PC che prepara il kit:

- **Node.js 26.15+** e **npm 12.2+**;
- **JDK 25 completo** (serve `jlink`, non basta un JRE): in `.tools/jdk-*`
  oppure in `JAVA_HOME`;
- **Python 3.9+** per generare la banca media e, se vuoi una mappa nuova,
  Python con `shapely` e `Pillow` per il generatore Caccia;
- rete per scaricare anteprime musicali, foto e dati OpenStreetMap;
- circa 1 GB libero per il kit, oltre allo spazio per i media.

Se usi Windows, i comandi qui sono per Git Bash; in PowerShell cambia solo il
modo di esportare le variabili. Su WSL il Node del repository si trova in
`.tools/node-*/bin` e il JDK in `.tools/jdk-*`.

## 3. Preparare il repository

```bash
git clone <repository> quizzOne
cd quizzOne
npm install
```

Crea il file `.env` partendo dall'esempio e metti un segreto di regia di almeno
32 caratteri:

```bash
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Incolla il valore in `CONTROL_SECRET=`. Non committare `.env`: contiene il
segreto che apre `/tv` e `/admin`.

## 4. Generare i contenuti che restano fuori dal repository

Tutti i comandi vanno lanciati **dalla radice del repository**.

### 4.1 Testi karaoke

```bash
npm run karaoke:testi -- --dal-banca
```

Scrive `apps/backend/src/main/resources/questions/lyrics-bonus-it.json` e le
scelte abbinate. I file audio del karaoke stanno in `static/media/music/`; se
manca un brano, il controllo del kit lo dice con il nome esatto.

### 4.2 Musica, copertine e foto

```bash
python3 scripts/generate-questions/generate_media.py --count-music 24 --count-people 40
```

Su Windows senza `python3`:

```bash
py -3 scripts/generate-questions/generate_media.py --count-music 24 --count-people 40
```

Lo script usa iTunes per le anteprime (30 secondi) e Wikipedia/TMDB per i volti;
scrive:

- `apps/backend/src/main/resources/static/media/music/`
- `apps/backend/src/main/resources/static/media/covers/`
- `apps/backend/src/main/resources/static/media/people/`
- `apps/backend/src/main/resources/questions/media-it.json`

Per più brani alza `--count-music`; per più volti alza `--count-people`. La
chiave `TMDB_API_KEY` è opzionale: senza, i volti arrivano da Wikipedia. Non
mettere la chiave nel repository.

### 4.3 Mappa della Caccia

La superficie è **statica**: 3,46 km² e raggio 1050 m, quelli collaudati su
Palata. Cambia il centro, non l'area.

```bash
# cerca il luogo e genera la mappa
npm run caccia:configura -- "Palata, Campobasso"

# centro scelto a mano (piazza, stazione, quartiere)
npm run caccia:configura -- "Roma, Piazza Navona" --centro 41.8992,12.4731

# senza rete, da un estratto OSM già scaricato
npm run caccia:configura -- "Palata, Campobasso" --osm data/caccia/palata/palata.osm
```

Gli asset finiscono in `apps/frontend/public/assets/treasure-hunt/` (ignorata
da Git); il centro effettivo viene scritto in `data/caccia/impostazioni.json`.
La mappa compare da sola nel selettore **CACCIA** dell'admin. Per rigenerare la
mappa di Palata senza rete: `npm run caccia:palata`.

> Il generatore Caccia richiede Python con `shapely` e `Pillow`. Il kit
> installato **non include Python**: la ricerca e il salvataggio del centro
> funzionano anche nel kit, ma la rigenerazione della mappa si fa sulla macchina
> che prepara il pacchetto.

## 5. Controllare i contenuti prima della build

```bash
npm run kit:contenuti
```

Il comando controlla:

- file dei testi karaoke e brani citati;
- indice `media-it.json`, brani e foto con i file corrispondenti;
- indice della mappa, `palata/manifest.json` e chunk del telefono;
- se il jar esiste, che contenga davvero testi, indice media e cartelle
  `static/media/music` e `static/media/people`;
- se il frontend compilato esiste, che contenga la mappa.

Se il jar è vecchio il comando lo segnala: ricompila il backend (passo 6). Senza
contenuti il comando esce con errore e dice quale file manca.

## 6. Compilare backend e frontend

```bash
node scripts/mvn.mjs -DskipTests package
npm run build:prod
```

Il primo comando produce
`apps/backend/target/quizzone-be-4.0.0.jar` con dentro le risorse generate. Il
secondo produce `apps/frontend/dist/quizzone-fe/browser` con la mappa.

Ripeti **entrambi** dopo aver rigenerato testi, media o mappa: un pacchetto con
il jar vecchio è la causa più comune di «musica e foto non ci sono».

## 7. Creare il pacchetto locale

```bash
npm run kit:pacchetto
```

Output:

```text
dist/kit/quizzone-kit-core-4.0.0.zip
dist/kit/manifest.json
```

`kit:pacchetto` ora si ferma se mancano testi, musica, foto o mappa: non produce
un archivio che sembra completo. Il manifest contiene **tutti** i file del core,
jar e frontend compresi.

Per una prova senza runtime Java (solo ispezione):

```bash
npm run kit:pacchetto -- --senza-runtime --senza-contenuti
```

`--senza-contenuti` esiste solo per fixture e test: il pacchetto da pubblicare
non lo usa.

## 8. Provare un download pulito

```bash
npm run kit:verifica-download
```

Il comando avvia un server HTTP solo su `127.0.0.1`, scarica ogni file del
manifest in una cartella temporanea con lo stesso motore del Launcher
(`.part`, ripresa, sha256, rename atomico), confronta gli hash e apre il jar e il
frontend scaricati per verificare che contengano testi, musica, foto e mappa.
Non usa il sito né credenziali.

## 9. Avviare il kit

### Dal Launcher

Il flusso normale è il Launcher con il codice kit: scarica il `core` dal sito,
verifica il manifest, accende il server, apre la TV e prepara il QR. Dopo
**SCARICA TUTTO** il gate GIOCA resta spento finché ogni file non è verificato.

### Dal pacchetto, per una prova locale

Il jar del kit **non include il frontend**: il Launcher lo passa al server con
`SPRING_WEB_RESOURCES_STATIC_LOCATIONS`, insieme a `classpath:/static/` per la
musica e le foto della banca locale. Se avvii il jar a mano senza quella
variabile, `/tv` risponde 404 anche se il server è sano. Dalla cartella del kit:

```bash
unzip dist/kit/quizzone-kit-core-4.0.0.zip -d /tmp/quizzone-kit
cd /tmp/quizzone-kit
KIT="$(pwd)"
SPRING_WEB_RESOURCES_STATIC_LOCATIONS="file://$KIT/core/frontend/,classpath:/static/" \
SPRING_MVC_STATIC_PATH_PATTERN='/**' \
CONTROL_SECRET='sostituisci-con-un-segreto-di-almeno-32-caratteri' \
./core/runtime/bin/java -jar core/server/quizzone-be-4.0.0.jar
```

`CONTROL_SECRET` apre la regia e la TV; scegli un valore tuo di almeno 32
caratteri. Su Windows il runtime è `core/runtime/bin/java.exe` e le variabili si
impostano con `set`:

```bat
set "SPRING_WEB_RESOURCES_STATIC_LOCATIONS=file:///C:/percorso/quizzone-kit/core/frontend/,classpath:/static/"
set "SPRING_MVC_STATIC_PATH_PATTERN=/**"
set "CONTROL_SECRET=sostituisci-con-un-segreto-di-almeno-32-caratteri"
core\runtime\bin\java.exe -jar core\server\quizzone-be-4.0.0.jar
```

La TV va aperta con il segreto di regia nell'URL (il Launcher lo fa da solo):
senza `?regia=`, la pagina resta una lobby e le chiamate di regia rispondono
403, quindi la partita non parte. Poi apri:

- TV: `http://localhost:8080/tv?regia=<CONTROL_SECRET>`
- regia: `http://localhost:8080/admin`
- telefoni: `http://<IP-del-PC>:8080/play`

Per i telefoni nella rete locale imposta `ALLOWED_ORIGINS` con l'indirizzo esatto
del PC, per esempio `http://192.168.1.20:8080`, e riavvia il server. Senza,
possono essere rifiutati.

## 10. Scegliere il centro dal pannello CACCIA

In `/admin` → **CACCIA**:

1. scrivi un luogo nel campo **CERCA UN LUOGO** (per esempio
   `Palata, Campobasso`) e premi **CERCA**;
2. scegli il risultato giusto: il centro proposto è quello dei dati
   OpenStreetMap;
3. premi **SALVA CENTRO**: il server aggiorna
   `data/caccia/impostazioni.json` per la mappa scelta;
4. copia il comando mostrato sotto il risultato e rigenera sulla macchina di
   build:

```bash
npm run caccia:configura -- "Palata, Campobasso" --centro 41.88790,14.78850
npm run build:prod
npm run kit:pacchetto
```

La ricerca usa Nominatim/OpenStreetMap: serve rete mentre la usi. Il
salvataggio del centro funziona anche nel kit, ma la mappa nuova richiede Python
e il generatore, quindi va preparata prima di creare il pacchetto.

## 11. Pre-volo della serata

1. Apri la TV e verifica QR, audio (pulsante **ATTIVA AUDIO**) e schermo intero.
2. Collega almeno due telefoni e fai la prova dei pulsanti.
3. Apri **CACCIA**, controlla che la mappa scelta sia quella giusta e che il
   centro mostrato sia quello salvato.
4. Fai un round di Quiz e uno di Musica: la musica deve partire dal file locale,
   non da internet.
5. Apri **FOTO/POSTER**: le foto dei volti devono caricarsi senza rete.
6. Premi **RESET** prima di far entrare gli amici.
7. Annota IP del PC, segreto di regia e percorso del kit.

La checklist completa è in [`SETUP-LOCALE.md`](SETUP-LOCALE.md) §6; il
programma della serata è in [`GUIDA-SERATA-LOCALE.md`](GUIDA-SERATA-LOCALE.md).

## 12. Se qualcosa non torna

| Sintomo | Cosa controllare |
|---|---|
| `kit:contenuti` dice «manca questions/media-it.json» | esegui il generatore del passo 4.2 dalla radice |
| Il jar non contiene la musica | ricompila il backend dopo aver generato i media |
| La mappa non compare nell'admin | `npm run build:prod`, poi riavvia il server |
| Il pulsante SCARICA TUTTO finisce ma Musica è muta | il jar nel kit è vecchio: ricompila, ripacchetta, RIPARA |
| Il download pulito fallisce su un hash | rigenera manifest e pacchetto, non modificare i file a mano |
| La ricerca luogo non risponde | serve rete e Nominatim può limitare le richieste: riprova tra poco |
| Il centro è salvato ma la mappa non cambia | il kit non rigenera mappe: usa il comando del passo 10 sulla macchina di build |
| `jlink non trovato` | installa un JDK 25 completo o mettilo in `.tools/jdk-*` |

## 13. Cosa non entra nel repository

Restano fuori da Git, per scelta:

- `apps/backend/src/main/resources/static/media/`
- `apps/backend/src/main/resources/questions/media-it.json`
- i testi karaoke locali;
- `apps/frontend/public/assets/treasure-hunt/*`;
- `.env`, chiavi TMDB e segreti.

Il repository contiene il codice, i generatori e le istruzioni; il kit contiene
i file generati sul computer che lo prepara.
