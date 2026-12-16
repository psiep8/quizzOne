# Uscita in produzione per i bar

> **Versione di gioco 4.0.0 — 6 dicembre 2026.** Piano operativo per portare
> quizzOne in un bar senza portare hardware: **P-0** (sito e VPS) e **P-1**
> (specifica della dashboard). La dashboard **non** è implementata: la
> decisione D-P4 è «dopo tre serate vere».

Vincoli: **niente hardware da portare in giro**, **massima stabilità con molti
telefoni**, **minimo sforzo e costo**, un sito che porti al gioco. Le cifre sono
indicative e vanno verificate al momento dell'acquisto.

---

## 1. Il principio che decide tutto

Nel pub la cosa meno affidabile è **il Wi-Fi del locale** (rete ospiti,
isolamento client, banda scarsa, captive portal, porte filtrate). Con il server
nel cloud i **telefoni non hanno più bisogno del Wi-Fi del bar**: usano i **dati
mobili** o il Wi-Fi, con lo stesso indirizzo `https://`. Il traffico del gioco è
piccolo (messaggi STOMP/WebSocket): 20 telefoni sono un carico trascurabile per
un server da pochi euro. Il solo dispositivo che deve avere internet stabile è
**la TV** (o il PC/stick che la pilota).

---

## 2. Architettura consigliata

Una riga: **1 VPS + 1 dominio + Caddy + container**.

```text
telefoni (4G/5G o Wi-Fi) ─┐
telefono regia ───────────┼─ HTTPS/WSS :443 ─▶ Caddy ─▶ container quizzOne
TV (browser / stick) ─────┘                         └ volume dati + backup
```

- **VPS** 2 GB RAM in UE (Germania/Finlandia: ~25–45 ms dall'Italia): classe
  Hetzner/Contabo/OVH, **~4–7 €/mese**. Un server basta per decine di bar non
  simultanei; più serate in parallelo stanno sullo stesso server grazie ai
  `gameId`.
- **Dominio** ~10–15 €/anno, DNS su Cloudflare (gratis). Caddy prende il
  certificato TLS da solo. **Porta 443**: passa quasi ovunque.
- **WebSocket su 443 (WSS)** attraverso Caddy: nessuna configurazione speciale.
  Per i primi mesi **DNS «solo DNS» (nuvola grigia)**: meno punti di rottura.
- **Backup**: copia giornaliera del volume H2 su un secondo posto + snapshot del
  VPS.
- **Costo totale ≈ 6–10 €/mese + dominio.** Niente Vercel/Render/Railway:
  WebSocket e disco effimero.

---

## 3. Cosa serve nel bar

| Elemento | Requisito | Alternativa |
| --- | --- | --- |
| **TV** | HDMI, **internet stabile** (meglio cavo Ethernet o Wi-Fi buono) | TV con browser integrato su `https://play.<dominio>/tv` |
| **Chi la pilota** | il PC del bar, oppure il tuo portatile/telefono con USB-C→HDMI | Chromecast/Fire TV Stick/Google TV (~35–60 €) che apre `/tv` |
| **Telefono regia** | il tuo, con `/admin` | qualsiasi telefono |
| **Telefoni squadre** | **dati mobili o Wi-Fi**, stessa URL | QR sulla TV |
| **Internet** | obbligatorio per TV e server | se il bar non ce l'ha, si usa il kit locale: [`GUIDA-SERATA-LOCALE.md`](GUIDA-SERATA-LOCALE.md) |

**Test del bar (10 minuti, in anticipo o all'arrivo):** apri
`https://play.<dominio>/tv` sulla TV, controlla che si veda il QR e collega 2
telefoni con i dati mobili.

---

## 4. P-0 — Il sito e il server

### 4.1 VPS

Ubuntu 24.04 LTS, 2 GB RAM, 2 vCPU, 40 GB disco. Creare un utente non root,
chiave SSH al posto della password, firewall:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose-v2 git ufw
sudo usermod -aG docker "$USER"   # poi rientra
sudo ufw allow OpenSSH
sudo ufw allow 80,443/tcp
sudo ufw enable
```

**Non** esporre la 8080: il container la tiene interna, Caddy parla su 443.

### 4.2 DNS

Un record `A` per il sottodominio verso l'IP del VPS:

```text
A    play.example.it    <IP-del-VPS>
```

Se usi Cloudflare, per i primi mesi lascia la **nuvola grigia** (solo DNS).

### 4.3 Codice e configurazione

```bash
git clone <repository> /opt/quizzone
cd /opt/quizzone
cp deploy/.env.service.example deploy/.env
openssl rand -hex 32          # copia il valore in CONTROL_SECRET
nano deploy/.env              # DOMAIN, CONTROL_SECRET
```

`deploy/.env` contiene solo:

```dotenv
DOMAIN=play.example.it
CONTROL_SECRET=<64 caratteri esadecimali>
```

Il segreto non va in chat, in foto o nel repository. `ALLOWED_ORIGINS` e
`MEDIA_BASE_URL` sono già composti dal compose a partire da `DOMAIN`.

### 4.4 Avvio

```bash
docker compose -f deploy/docker-compose.service.yml --env-file deploy/.env up -d --build
```

Caddy chiede il certificato a Let's Encrypt al primo avvio. Controlla:

```bash
curl -fsS https://play.example.it/health
# {"status":"ok"}
docker compose -f deploy/docker-compose.service.yml --env-file deploy/.env ps
```

### 4.5 La pagina `/`

Apri `https://play.example.it/`: ci sono **tre pulsanti**, uno per ruolo.

| Pulsante | Porta a | A chi serve |
| --- | --- | --- |
| **Sono il presentatore** | `/admin` | telefono della regia |
| **Schermo TV** | `/tv` | TV o proiettore |
| **Sono un giocatore** | `/play` | telefoni delle squadre |

Non ci sono account né dashboard. Il `CONTROL_SECRET` resta il tuo e apre
`/tv` con `?regia=<segreto>`; la regia si abbina col codice a 6 cifre.

### 4.6 QR corto

La TV genera un QR che punta a **`https://play.<dominio>/p/<codice>`**: il
codice è l'ID della partita in base 36, stabile per tutta la serata. La pagina
`/p/:code` porta il telefono a `/play?game=<id>` senza che il giocatore debba
leggere un URL lungo. Un codice non valido porta a `/play`, non a una partita a
caso.

### 4.7 Collaudo contro il server vero

I due script di stress accettano `--url` e leggono il resto dall'ambiente:

```bash
cd /opt/quizzone
CONTROL_SECRET=<segreto> PLAYERS=20 ROUNDS=3 \
  node scripts/stress/ws-load.mjs --url https://play.example.it

CONTROL_SECRET=<segreto> PLAYERS=4 \
  node scripts/stress/restart-check.mjs --url https://play.example.it start
# riavvia il container a metà:
docker compose -f deploy/docker-compose.service.yml --env-file deploy/.env restart app
node scripts/stress/restart-check.mjs --url https://play.example.it verify
```

Cosa guardare:

- **ws-load**: `delivered` = 20, `lost` = 0, `duplicates` = 0, `p95` sotto
  400 ms da rete mobile, nessun `serverErrors`.
- **restart-check**: `identical: true`, `recoveryMs` sotto 60 s.
- Poi una prova vera: 2 telefoni in 4G e 2 in Wi-Fi, un round intero, un
  refresh della TV.

**Questi script creano una partita nuova**: non usarli contro il database di una
serata già iniziata.

### 4.8 Backup giornaliero

Il database H2 vive nel volume `quizzone-data`. Backup coerente: fermare l'app,
copiare il volume, riavviare.

```bash
sudo crontab -e
```

```cron
15 4 * * * cd /opt/quizzone && ./scripts/backup-produzione.sh >> /var/log/quizzone-backup.log 2>&1
```

Lo script `scripts/backup-produzione.sh` (nel repository) ferma `app`, crea un
`tar.gz` datato in `/var/backups/quizzone/`, riavvia `app` e cancella i backup
più vecchi di 14 giorni. Il file va copiato fuori dal VPS (object storage o
`rsync` su un secondo posto): un backup sullo stesso disco non basta.

### 4.9 Aggiornamento e rollback

```bash
cd /opt/quizzone
./scripts/backup-produzione.sh
git pull
docker compose -f deploy/docker-compose.service.yml --env-file deploy/.env up -d --build
```

Per tornare indietro: `QUIZZONE_TAG=<versione-precedente>` in `deploy/.env` e
`up -d`. Aggiorna **di notte, mai la sera della serata**.

### 4.10 Monitoraggio minimo

Un servizio gratuito (UptimeRobot, Healthchecks) che chiami ogni 5 minuti
`https://play.example.it/health` e ti avvisi sul telefono se non risponde.
Nessun log con nomi o foto delle squadre.

---

## 5. P-1 — La dashboard del bar (specifica, non implementata)

La specifica completa è in [`SPEC-DASHBOARD-BAR.md`](SPEC-DASHBOARD-BAR.md):
accesso, creazione serata, QR, stato in tempo reale, storico, isolamento fra
bar. **Non si implementa** finché D-P4 non passa a «adesso».

---

## 6. P-2 — La prova reale

Serve un VPS di test e **20 telefoni veri** (metà dati mobili, metà Wi-Fi), una
serata di 40 round e un riavvio forzato a metà. La tabella dei risultati va nel
[`REGISTRO-V10.md`](fix/REGISTRO-V10.md). P-2 si fa con il proprietario del
progetto, non da soli.

---

## 7. Rischi e legalità (non sono un avvocato)

- **Musica e foto**: servire brani e immagini da un server pubblico è diverso
  dal usarli in locale. Diritti SIAE/fonoproduttori, immagini di personaggi e
  loghi pubblicitari vanno chiariti **prima** di vendere il servizio. Per ora i
  file restano dietro la sessione di gioco.
- **Dati personali**: nomi e foto delle squadre → informativa privacy,
  conservazione limitata, cancellazione dopo N giorni. Il gioco **non** tocca
  denaro.
- **Cartografia**: la Caccia usa OSM (ODbL): attribuzione obbligatoria, mappa
  non committata nel repo pubblico.
- **Sicurezza**: `/admin` e `/tv` solo con segreto/abbinamento, HTTPS,
  aggiornamenti, backup; log senza dati personali.
- **Gioco d'azzardo**: Casino e Azzardo sono giochi **a punti**, mai a denaro:
  va scritto nei termini del servizio.

---

## 8. Decisioni

| # | Decisione | ★ | Scelta |
| --- | --- | --- | --- |
| D-P1 | bar senza internet | ★ | solo kit locale; non vendere il cloud a bar senza connessione |
| D-P2 | chi pilota la TV | ★ | portatile/telefono con USB-C→HDMI, oppure stick lasciata nel bar |
| D-P3 | dominio | ★ | `play.<dominio>` |
| D-P4 | dashboard ora o dopo 3 serate | ★ | dopo; P-1 è solo specifica |
| D-P5 | media sul VPS, non nel repo | ★ | sì |
| D-P6 | un server o uno per bar | ★ | uno solo finché i bar giocano a orari diversi |

---

## 9. Checklist P-0

- [ ] VPS 2 GB in UE, utente non root, SSH a chiave, firewall 22/80/443.
- [ ] Record DNS `A` per `play.<dominio>`, nuvola grigia.
- [ ] `deploy/.env` con `DOMAIN` e `CONTROL_SECRET` (≥ 32 caratteri).
- [ ] `docker compose … up -d --build` e `/health` risponde `{"status":"ok"}`.
- [ ] `https://play.<dominio>/` mostra i tre pulsanti.
- [ ] `/tv?regia=<segreto>` crea la lobby e il QR corto `/p/<codice>`.
- [ ] `/admin` si abbina col codice a 6 cifre.
- [ ] `ws-load` con 20 client: 0 persi, 0 doppioni.
- [ ] `restart-check`: stato identico dopo il riavvio.
- [ ] Backup cron notturno e copia fuori dal VPS.
- [ ] Monitoraggio `/health` con avviso sul telefono.
- [ ] Una prova vera con telefoni in 4G e in Wi-Fi.
