# quizzOne — produzione e pubblicazione

> **Versione di gioco 4.1.0 — 20 dicembre 2026.**

Documento unico per portare quizzOne fuori dal computer di sviluppo: sito
pubblico, kit scaricabile, Launcher, tunnel, VPS, backup e prova da un telefono
in 4G. I dettagli storici e le specifiche superate sono in
[`docs/archivio/`](archivio/) (`PRODUZIONE.md`, `DEPLOYMENT.md`, `SITO.md`,
`KIT.md`, `LAUNCHER.md`, `CHECKLIST-DEPLOY-4G.md`, `FIRMA-RILASCIO.md`).

## 1. Cosa si pubblica

| Pezzo | Dove vive | Cosa fa |
| --- | --- | --- |
| **Sito** | Cloudflare Pages + Functions (`apps/sito/`) | Home, guida, Privacy, Contatti, Crediti, attivazione kit, manifest e download firmati |
| **Kit** | R2 privato (`quizzone-kit`) | File del core (jar, frontend, runtime Java, `cloudflared`) più manifest con byte e sha256 |
| **Launcher** | R2 `launcher/…` | Guscio Electron Windows x64/ARM64 che scarica il kit, avvia server, TV e tunnel |
| **Gioco** | PC della serata (kit + tunnel) **oppure** VPS con Caddy e Docker | TV, regia, telefoni, WebSocket, database H2/MySQL |

**Cloudflare Pages non esegue Spring Boot**: non può ospitare il gioco. Il sito
serve a spiegare, attivare e distribuire il kit; il gioco arriva ai telefoni dal
PC della serata attraverso il tunnel `<codice>.<KIT_ZONE>` (percorso A) oppure
da un VPS con Caddy (percorso B). Non mischiare i due percorsi.

## 2. Percorso A — sito, kit e tunnel

### 2.1 Prerequisiti

- Account Cloudflare con dominio e DNS sulla zona (per esempio `quizzone.party`).
- `SITO_ORIGIN` (es. `https://quizzone.party`), `KIT_ZONE` (es. `quizzone.party`),
  `CF_ZONE_ID`, `CF_ACCOUNT_ID`, `CF_API_TOKEN` con permessi Tunnel Edit, DNS
  Edit e Zone Read.
- Resend (o Brevo) con dominio verificato, SPF e DKIM: `RESEND_API_KEY` e
  `MAIL_FROM`.
- Turnstile con site key e secret (`TURNSTILE_SECRET`).
- `SIGNING_SECRET` e `ADMIN_TOKEN` (almeno 32 caratteri casuali ciascuno).
- `CONTROL_SECRET` del gioco (almeno 32 caratteri, diverso da quelli di prova).
- Node.js 26.15+, npm 12.2+, JDK 25 completo con `jlink`, Python 3.11–3.13 con
  `requirements.txt` per la mappa della Caccia.
- `npx wrangler@latest --version` funzionante. Su Windows ARM64/percorsi UNC usa
  WSL per Wrangler.

I segreti si impostano dalla dashboard o con `wrangler secret put`: non vanno
mai nel repository, nei log, negli screenshot o in chat.

### 2.2 Contenuti e artefatti

Dalla radice del repository:

```bash
npm ci
python -m pip install -r requirements.txt
npm run caccia:palata -- --no-screens   # solo se la mappa non c'è già
npm run karaoke:testi                   # testi karaoke locali (ignorati da git)
npm run check:kit                       # musica, foto, testi, mappa presenti
npm run build:prod
node scripts/mvn.mjs -DskipTests package
npm run kit:contenuti
npm run kit:pacchetto -- --platform win32 --arch x64
```

Output attesi:

```text
apps/frontend/dist/quizzone-fe/browser
apps/backend/target/quizzone-be-4.0.5.jar
dist/kit/quizzone-kit-core-4.0.5.zip
dist/kit/manifest.json
```

`kit:pacchetto` si ferma se nel jar o nel frontend mancano testi, musica, foto o
mappa. Per una prova di download senza sito né credenziali:

```bash
npm run kit:verifica-download
```

Il comando serve lo staging su `127.0.0.1`, scarica ogni file con lo stesso
motore del Launcher (`.part`, ripresa, sha256, rename atomico) e controlla che
i contenuti siano arrivati. La guida completa ai contenuti è in
[`GENERAZIONE-CONTENUTI.md`](GENERAZIONE-CONTENUTI.md).

### 2.3 Release R2 e sito

```bash
node scripts/sito/pubblica-r2.mjs --check   # verifica byte, sha256 e percorsi
node scripts/sito/pubblica-r2.mjs           # carica i file, manifest.json per ultimo
cd apps/sito
npx wrangler@latest pages deploy --project-name quizzone-sito --branch main
```

Regole:

- non interrompere l'upload a metà: il manifest corrente è l'ultimo oggetto e
  fino a quel momento il sito serve la release precedente;
- non cancellare le release vecchie: i download già iniziati restano ancorati
  alla release scelta;
- non caricare solo lo zip: il gate serve i singoli file dichiarati nel manifest;
- se `--check` fallisce, fermarsi: un hash diverso non si aggiusta con un upload
  parziale;
- non passare `.` a `wrangler pages deploy`: la configurazione dichiara già
  `pages_build_output_dir = "./public"`.

**File oltre 300 MiB.** Wrangler si ferma a 300 MiB (errore «Wrangler only
supports uploading files up to 300 MiB») e l'API REST di Cloudflare risponde
413: il jar del backend (circa 399 MiB) non passa da `pubblica-r2.mjs`.
Caricarlo con l'API S3 di R2 e una chiave R2 con permesso Object Read & Write
sul bucket `quizzone-kit`: PUT verso
`https://<CF_ACCOUNT_ID>.r2.cloudflarestorage.com/quizzone-kit/releases/<release>/core/server/quizzone-be-<versione>.jar`,
con firma AWS SigV4 e regione `auto`. Verificare che l'ETag sia uguale
all'MD5 del file. Dopo il jar, caricare con Wrangler o `pubblica-r2.mjs` i
file rimanenti e per ultimi i due manifest (`releases/<release>/manifest.json`
e `manifest.json`).

Dopo il deploy verificare dalla dashboard Cloudflare: dominio personalizzato
`quizzone.party` con certificato attivo, `SITO_ORIGIN` coerente, mittente
`MAIL_FROM` verificato in Resend, site key Turnstile emessa per il dominio
pubblicato.

### 2.4 Tunnel del kit

Il tunnel non si crea a mano per ogni serata: il Launcher chiede
`POST /api/tunnel` con codice kit e device token. La Function crea o riusa un
tunnel nominato e un record DNS CNAME proxied verso
`<tunnel-id>.cfargotunnel.com`.

Controlli prima della prova:

- `CF_API_TOKEN` ha i permessi necessari; `KIT_ZONE` e `CF_ZONE_ID` coerenti;
- l'host del kit è `https://<codice>.<KIT_ZONE>`, non un IP e non un
  `trycloudflare.com`;
- il record DNS è proxied e il certificato è valido;
- `ALLOWED_ORIGINS` del gioco contiene solo loopback, host del tunnel e IP LAN di
  riserva: mai `*`;
- il token del tunnel non compare in log, argomenti dei processi o diagnostica;
- il tunnel resta attivo solo per la serata.

### 2.5 Prova reale da un telefono in 4G

1. PC della serata acceso, kit avviato, TV sulla lobby.
2. Tunnel attivo; la TV mostra un host pubblico, non `192.168.*`, `10.*` o
   `172.16–31.*`.
3. Telefono con Wi-Fi spento, dati mobili attivi, nessuna VPN.
4. Inquadra il QR: l'URL deve essere
   `https://<codice>.<KIT_ZONE>/play?game=<id>`.
5. Apri `/health` sullo stesso host: deve rispondere `{"status":"ok"}`.
6. Entra con una squadra, gioca un round, ricarica la TV, blocca lo schermo per
   60 secondi e riprendi.
7. Annota operatore, zona, latenza e ogni anomalia nella tabella del verbale.

La prova 4G e la serata completa con 20 telefoni restano da eseguire con
telefoni e PC fisici: vedi [`STATUS.md`](STATUS.md).

## 3. Percorso B — VPS con Caddy e Docker

Architettura: **1 VPS + 1 dominio + Caddy + container**. I telefoni usano dati
mobili o Wi-Fi con lo stesso indirizzo HTTPS; l'unico dispositivo che deve avere
internet stabile è la TV (o il PC/stick che la pilota).

### 3.1 VPS e DNS

Ubuntu 24.04 LTS, 2 GB RAM, 2 vCPU, 40 GB disco. Utente non root, chiave SSH,
firewall:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose-v2 git ufw
sudo usermod -aG docker "$USER"
sudo ufw allow OpenSSH
sudo ufw allow 80,443/tcp
sudo ufw enable
```

Non esporre la 8080: il container la tiene interna, Caddy parla su 443. Record
DNS `A` per `play.<dominio>` verso l'IP del VPS; per i primi mesi nuvola grigia
(solo DNS).

### 3.2 Configurazione e avvio

```bash
git clone <repository> /opt/quizzone
cd /opt/quizzone
cp deploy/.env.service.example deploy/.env
openssl rand -hex 32   # copia il valore in CONTROL_SECRET
nano deploy/.env       # DOMAIN, CONTROL_SECRET
docker compose -f deploy/docker-compose.service.yml --env-file deploy/.env up -d --build
curl -fsS https://play.<dominio>/health
```

`deploy/.env` contiene solo `DOMAIN` e `CONTROL_SECRET`; `ALLOWED_ORIGINS` e
`MEDIA_BASE_URL` sono composti dal compose a partire da `DOMAIN`. La pagina `/`
mostra tre pulsanti: **Sono il presentatore** (`/admin`), **Schermo TV** (`/tv`),
**Sono un giocatore** (`/play`). La TV genera un QR corto
`https://play.<dominio>/p/<codice>`; `/p/:code` porta a `/play?game=<id>`.

### 3.3 Collaudo, backup e aggiornamento

```bash
CONTROL_SECRET=<segreto> PLAYERS=20 ROUNDS=3 \
  node scripts/stress/ws-load.mjs --url https://play.<dominio>
CONTROL_SECRET=<segreto> PLAYERS=4 \
  node scripts/stress/restart-check.mjs --url https://play.<dominio> start
docker compose -f deploy/docker-compose.service.yml --env-file deploy/.env restart app
node scripts/stress/restart-check.mjs --url https://play.<dominio> verify
```

Attesi: `delivered` = 20, `lost` = 0, `duplicates` = 0, `p95` sotto 400 ms da
rete mobile, nessun `serverErrors`; `identical: true`, `recoveryMs` sotto 60 s.
Questi script creano una partita nuova: non usarli contro il database di una
serata già iniziata.

Backup: fermare il backend prima di copiare il volume H2 (`quizzone-data`), poi
copia fuori dal VPS e snapshot del server. Aggiornamento: `git pull`, rebuild,
`up -d --build`; rollback con `QUIZZONE_TAG=<versione-precedente>` in
`deploy/.env` e `up -d`. Aggiornare di notte, mai la sera della serata.
Monitoraggio minimo: un servizio che chiami `/health` ogni 5 minuti e avvisi il
telefono.

## 4. Kit, Launcher e firma

- **Kit**: `kit:pacchetto -- --platform win32 --arch x64` o
  `kit:pacchetto -- --platform win32 --arch arm64` crea il runtime `jlink` e
  include `cloudflared` dello stesso target (2026.12.0). La build seleziona e
  verifica l'architettura PE di Java e del tunnel: non pubblicare runtime host
  o di un'altra CPU. Il sito e il Launcher inviano OS+architettura; `/api/manifest`
  usa `KIT_KV` `kit-platforms` per scegliere la release immutabile esatta e
  rifiuta i target non registrati. Sono pubblicati Windows x64 e ARM64; macOS e
  Linux restano disabilitati finché non hanno artefatti.
  `--senza-runtime` e `--senza-contenuti` servono solo ai test.
- **Launcher**: Electron con `contextIsolation`, `nodeIntegration: false`,
  renderer sandboxed, CSP senza `unsafe-eval`, IPC con lista chiusa. Il core è
  testato con `node --test apps/launcher/test/*.test.mjs`; il guscio headless
  con `node --test apps/launcher/test-guscio/*.test.mjs`.
- **Firma**: i Launcher Windows x64 e ARM64 sono confezionati e pubblicati in R2,
  ma non sono firmati né notarizzati. La procedura (Authenticode, Developer ID + notarizzazione
  macOS, GPG per AppImage, checklist di rilascio) è in
  [`archivio/FIRMA-RILASCIO.md`](archivio/FIRMA-RILASCIO.md). Regola: firmare
  prima di creare zip/installer; timestamp sempre; password del certificato solo
  da variabile d'ambiente o secret store.

## 5. Stato attuale

- Sito pubblico su `https://quizzone.party` con release R2 x64
  `4.1.0-06ff0699dbac7f92` (674 file, 457.687.731 byte) e release Windows
  ARM64 `4.1.0-e2586397d2fc9cba` (627 file, 435.550.537 byte); entrambe
  includono l'etichetta corretta MUSICA → QUIZ, le 64 manche karaoke e le 414
  copertine. `KIT_KV` `kit-platforms` associa ogni coppia OS/CPU al proprio
  manifest immutabile.
- Kit R2 con runtime Java e `cloudflared` 2026.12.0 Windows x64/ARM64.
  Launcher x64 `launcher/quizzone-launcher-4.1.0-win-x64-platform-20261223.zip`
  (153.963.399 byte, sha256 `df607f5f…`) e ARM64
  `launcher/quizzone-launcher-4.1.0-win-arm64.zip` (151.575.017 byte,
  sha256 `73817bce…`), entrambi registrati in KV `launcher` e riscaricati da R2
  con hash uguale.
- Invio e-mail Resend e flusso Turnstile provati il 7 dicembre 2026.
- Avvio headless del Launcher su dati puliti verificato; manca la prova su un PC
  Windows x64 fisico con TV e secondo schermo.
- Mancano: prova da un telefono fisico in 4G con tunnel reale, serata completa
  con 20 telefoni, firma/notarizzazione dei binari, canale di aggiornamento.

## 6. Rollback e sicurezza

- **Pages**: cronologia dei deploy dalla dashboard; non cancellare il progetto.
- **R2**: il manifest corrente è l'unico oggetto mutabile; conservare il
  manifest della release precedente e ricaricarlo solo dopo aver verificato che
  i file esistano ancora. Non cancellare le release vecchie.
- **Segreti**: ruotare `SIGNING_SECRET` se sospetti una fuga; i download in corso
  scadono e il Launcher li rifà. Non mettere `CONTROL_SECRET`, `SIGNING_SECRET`,
  `RESEND_API_KEY`, `TURNSTILE_SECRET`, `ADMIN_TOKEN`, `CF_API_TOKEN` o token di
  sessione in documenti, screenshot, log o chat.
- **Tunnel**: chiuderlo a fine serata; non lasciare `cloudflared` attivo per
  giorni.
- **Database**: per il percorso B fermare il backend prima del backup di H2; per
  il kit il Launcher gestisce il backup alla chiusura.
- **Dati personali**: nomi e foto delle squadre restano nel database della
  serata; nessun log con nomi o foto; il gioco non tocca denaro.
