# quizzOne — checklist deploy reale e prova 4G

> **Versione di gioco 4.0.0 — 7 dicembre 2026.**
> La parte Pages/R2 è stata eseguita il 7 dicembre 2026 (sito su
> `quizzone.party`, release R2 caricata); la prova 4G con il gioco e il telefono
> resta da fare. I comandi sono quelli del repository, non un riassunto.
> La descrizione del gioco è in [`DESCRIZIONE-GIOCO.md`](../DESCRIZIONE-GIOCO.md).

---

## 0. Cosa si pubblica, e cosa no

quizzOne ha **due pezzi diversi**:

| Pezzo | Dove gira | Cosa pubblica |
|---|---|---|
| **Sito e gate del kit** (`apps/sito`) | **Cloudflare Pages + Functions** | Home, guida, Privacy, Contatti, Crediti, attivazione, manifest e download firmati |
| **Gioco** (Angular + Spring Boot) | **PC della serata** | TV, regia, telefoni, WebSocket, database H2 |

**Cloudflare Pages non può eseguire il gioco Spring Boot.** Pages serve file
statici e Functions JavaScript: non esegue un server Java, un database H2 su
file o WebSocket STOMP. Il gioco arriva ai telefoni dal **tunnel Cloudflare del
kit**, che parte dal PC della serata; il sito Pages è l'ingresso per attivare e
scaricare il kit.

Quindi:

- **Percorso A — sito + kit + tunnel (quello descritto qui):** Cloudflare Pages
  pubblica il sito; il kit gira sul PC e il tunnel `<codice>.<KIT_ZONE>` porta
  il gioco ai telefoni in 4G.
- **Percorso B — gioco su un server pubblico senza PC:** VPS o mini PC con
  Caddy e Docker, descritto in [`DEPLOYMENT.md`](DEPLOYMENT.md) §5 e
  [`deploy/README.md`](../deploy/README.md). Anche in questo caso Cloudflare
  Pages non c'entra: è un'altra architettura.

Non eseguire upload R2, deploy Pages o creazione di tunnel senza autorizzazione
esplicita e senza aver letto questa checklist fino in fondo.

---

## 1. Prerequisiti

### 1.1 Account e dominio

- [ ] Account Cloudflare attivo.
- [ ] Un dominio con DNS gestito da Cloudflare, per esempio `quizzone.party`.
- [ ] `SITO_ORIGIN`: l'origine esatta del sito, per esempio
      `https://quizzone.party` (schema + host, senza slash finale).
- [ ] `KIT_ZONE`: il suffisso degli host dei kit, per esempio
      `quizzone.party`. Ogni kit userà `https://<codice>.quizzone.party`, un
      sottodominio di primo livello coperto da Universal SSL. Non usare un
      sottodominio come `play.quizzone.party`: il certificato non coprirebbe
      `<codice>.play.quizzone.party`.
- [ ] `CF_ZONE_ID`: l'ID della zona che contiene `KIT_ZONE` (consigliato; se
      manca, la Function prova a ricavarlo).
- [ ] Casella e-mail reale per ricevere il codice di attivazione.

### 1.2 Strumenti sul computer

- [ ] Node.js installato. Il repository dichiara `>=26.14.0`; il registro prove
      ha usato Node 24.18.0. Allinea la versione prima del deploy.
- [ ] `npx wrangler@latest --version` risponde.
- [ ] `git status` pulito, a parte eventuali modifiche locali note.
- [ ] Su Windows ARM64 il watcher di Wrangler e `workerd` possono non funzionare
      sul percorso UNC: usa **WSL** per `wrangler pages dev` e, se serve, per il
      deploy. Non è un problema del codice.

### 1.3 Servizi

- [ ] **Resend** (o Brevo) con dominio verificato, SPF e DKIM. Servono
      `RESEND_API_KEY` e un mittente `MAIL_FROM` del dominio verificato.
- [ ] **Turnstile** con site key e secret. In produzione `request-code` fallisce
      chiusa se `TURNSTILE_SECRET` manca: non è opzionale per un sito pubblico.
- [ ] **Cloudflare API token** con:
      - Account → Cloudflare Tunnel → Edit;
      - Zone → DNS → Edit;
      - Zone → Read se `CF_ZONE_ID` non è impostato.
- [ ] `SIGNING_SECRET`: almeno 32 caratteri casuali, generato localmente.
- [ ] `ADMIN_TOKEN`: almeno 32 caratteri casuali, per revocare i dispositivi.
- [ ] `CONTROL_SECRET` per il gioco: almeno 32 caratteri casuali, diverso da
      quello di prova.

### 1.4 Telefono e PC per la prova

- [ ] Un telefono fisico con **dati mobili attivi** e Wi-Fi **spento**.
- [ ] Un PC con il kit installato, `cloudflared` e il runtime Java del kit.
- [ ] TV o secondo schermo collegato al PC.
- [ ] Almeno un altro telefono in Wi-Fi per confrontare il comportamento, se
      vuoi distinguere un problema del tunnel da un problema del telefono.

---

## 2. Blocca versione, test e artefatti

Esegui dalla radice del repository.

```bash
node -v
npm ci

# Wrangler locale: serve a pubblica-r2.mjs per gli upload R2
cd apps/sito && npm install --no-package-lock && cd ../..

# test che coprono sito, Launcher e documentazione
node --test apps/sito/test/*.test.mjs
node --test apps/launcher/test/*.test.mjs
node scripts/checks/docs.mjs
```

Attesi, allo stato attuale:

- sito: **29 pass, 0 fail**;
- Launcher: **53 pass, 0 fail**;
- documentazione: **44 documenti vivi, nessun link o immagine rotti**.

Poi costruisci gli artefatti:

```bash
# solo se la mappa della Caccia non è già presente
python -m pip install -r requirements.txt
npm run caccia:palata -- --no-screens

npm run build:prod
node scripts/mvn.mjs -DskipTests package

# il kit richiede un JDK 25 completo con jlink, non un JRE
JAVA_HOME="$PWD/.tools/jdk-25.0.5.1+2" npm run kit:pacchetto
```

Risultati attesi:

```text
apps/frontend/dist/quizzone-fe/browser
apps/backend/target/quizzone-be-4.0.0.jar
dist/kit/quizzone-kit-core-4.0.0.zip
dist/kit/manifest.json
```

Verifica il pacchetto:

```bash
node scripts/kit/crea-manifest.mjs --root dist/kit/staging --check
unzip -t dist/kit/quizzone-kit-core-4.0.0.zip
```

Il pacchetto attuale dichiara **665 file** e **249.468.877 byte**. Se questi
numeri cambiano, è cambiata la build: aggiorna la checklist, non riusare i
vecchi valori.

---

## 3. Crea le risorse Cloudflare

```bash
cd apps/sito

npx wrangler@latest login
npx wrangler@latest whoami

# namespace KV per OTP, kit, dispositivi, rate limit e tunnel
npx wrangler@latest kv namespace create KIT_KV

# bucket R2 privato del kit
npx wrangler@latest r2 bucket create quizzone-kit

# progetto Pages
npx wrangler@latest pages project create quizzone-sito --production-branch main
```

Annota l'**id** del namespace KV restituito dal comando. Non inventarlo e non
copiarlo da un altro progetto.

### 3.1 Aggiorna `apps/sito/wrangler.toml`

Sostituisci i segnaposto e allinea i valori pubblici:

```toml
name = "quizzone-sito"
compatibility_date = "2026-12-06"
pages_build_output_dir = "./public"

[vars]
SITO_ENV = "production"
SITO_ORIGIN = "https://quizzone.party"
MAIL_FROM = "quizzOne <no-reply@quizzone.party>"
MAX_DEVICES = "3"
KIT_ZONE = "quizzone.party"
KIT_PORT = "8080"
TURNSTILE_SITE_KEY = "<site-key>"
# CF_ZONE_ID = "<zone-id>"

[[kv_namespaces]]
binding = "KIT_KV"
id = "<id-del-namespace>"

[[r2_buckets]]
binding = "KIT"
bucket_name = "quizzone-kit"
```

Controlli:

- [ ] `SITO_ORIGIN` è **l'origine esatta** del sito, non `http://localhost`.
- [ ] `KIT_ZONE` è il suffisso, non l'host completo di un singolo kit.
- [ ] `TURNSTILE_SITE_KEY` è la site key pubblica, non il secret.
- [ ] `KIT_KV.id` è quello appena creato.
- [ ] `bucket_name` è `quizzone-kit` (o il nome scelto, coerente con il comando
      di pubblicazione R2).

---

## 4. Carica i segreti

I segreti si inseriscono **nel prompt di Wrangler**, non come argomento del
comando, non nel repository, non in chat e non nei log.

```bash
cd apps/sito

npx wrangler@latest pages secret put SIGNING_SECRET --project-name quizzone-sito
npx wrangler@latest pages secret put RESEND_API_KEY --project-name quizzone-sito
npx wrangler@latest pages secret put TURNSTILE_SECRET --project-name quizzone-sito
npx wrangler@latest pages secret put ADMIN_TOKEN --project-name quizzone-sito
npx wrangler@latest pages secret put CF_API_TOKEN --project-name quizzone-sito
npx wrangler@latest pages secret put CF_ACCOUNT_ID --project-name quizzone-sito
npx wrangler@latest pages secret put CF_ZONE_ID --project-name quizzone-sito
```

Non incollare i valori in questa chat e non salvarli in un file tracciato da
git. Se un valore è già stato esposto, ruotalo prima del deploy.

Controlla i nomi, non i valori:

```bash
npx wrangler@latest pages secret list --project-name quizzone-sito
```

---

## 5. Pubblica la release R2

Torna nella radice del repository.

```bash
cd ../..

# verifica byte, sha256 e percorsi: nessun upload
node scripts/sito/pubblica-r2.mjs --check

# upload reale: tutti i file del manifest, poi manifest.json per ultimo
node scripts/sito/pubblica-r2.mjs
```

La verifica deve dire una release del tipo:

```text
R2 — 665 file del manifest + manifest.json, release 4.0.0-<hash> (... byte dichiarati)
R2 — verifica locale ok, release releases/4.0.0-<hash>, nessun upload eseguito
```

Regole:

- [ ] Non interrompere l'upload a metà: il manifest corrente è l'ultimo oggetto
      e fino a quel momento il sito continua a servire la release precedente.
- [ ] Non cancellare le release vecchie: i download già iniziati restano
      ancorati alla release scelta.
- [ ] Non caricare solo lo zip: il gate serve i singoli file del manifest.
- [ ] Se `--check` fallisce, fermati: un file mancante o un hash diverso non si
      “aggiusta” con un upload parziale.

Se il bucket non è quello predefinito, aggiungi `--bucket <nome>` a entrambi i
comandi.

---

## 6. Pubblica il sito su Cloudflare Pages

```bash
cd apps/sito
npx wrangler@latest pages deploy --project-name quizzone-sito --branch main
```

Non passare `.` come directory: con `pages_build_output_dir = "./public"` il
punto fa pubblicare la radice del progetto e la home finisce sotto `/public`
(404). Senza argomento, Wrangler usa la cartella dichiarata nella configurazione.

Poi, dalla dashboard Cloudflare:

1. **Pages → quizzone-sito → Custom domains → Set up a domain**.
2. Collega `quizzone.party` (e `www` solo se vuoi un redirect, non due origini
   diverse).
3. Attendi che il certificato sia **Active**.
4. Verifica che `SITO_ORIGIN` nel `wrangler.toml` coincida con l'origine
   pubblicata: se usi `www`, scegli una sola origine canonica.
5. Verifica che il dominio del mittente `MAIL_FROM` sia quello verificato in
   Resend.
6. Verifica che la site key Turnstile sia emessa per il dominio pubblicato.

Il deploy Pages **non** pubblica il gioco: pubblica solo sito, Functions e
download. Il gioco resta sul PC o sul server del percorso B.

### 6.1 Se scegli il percorso B (gioco pubblico senza PC)

Non è Cloudflare Pages. È il container unico con Caddy:

```bash
cp deploy/.env.service.example deploy/.env
# imposta DOMAIN e CONTROL_SECRET in deploy/.env
docker compose -f deploy/docker-compose.service.yml --env-file deploy/.env up -d --build
```

Poi apri `https://<DOMAIN>/tv` e verifica il QR. I dettagli su volumi, backup,
media e firewall sono in [`deploy/README.md`](../deploy/README.md). Non mischiare
questo percorso con la prova del tunnel del kit: sono due architetture diverse.

---

## 7. Smoke test del sito pubblicato

Sostituisci `SITO` con l'origine reale.

```bash
SITO="https://quizzone.party"

curl -fsS "$SITO/api/health"
curl -fsSI "$SITO/" | grep -iE 'content-security-policy|strict-transport-security'
curl -fsS "$SITO/" >/dev/null && echo "home ok"
curl -fsS "$SITO/kit.html" >/dev/null && echo "kit ok"
curl -fsS "$SITO/privacy.html" >/dev/null && echo "privacy ok"
curl -fsS "$SITO/contatti.html" >/dev/null && echo "contatti ok"
curl -fsS "$SITO/crediti.html" >/dev/null && echo "crediti ok"
```

`/api/health` deve rispondere **200** con `{"status":"ok", ...}`. Se risponde
503, controlla i segreti e i log sicuri delle Functions; non dedurre “tunnel
rotto” da un errore generico.

### 7.1 Flusso di attivazione reale

Fallo dal browser, non con un curl che salta Turnstile:

1. Apri `https://quizzone.party/kit.html`.
2. Inserisci un indirizzo e-mail reale e completa Turnstile.
3. Ricevi il codice a 6 cifre; verifica che scada dopo 15 minuti.
4. Attiva il kit su un dispositivo: ottieni `kitCode` e `deviceToken`.
5. Apri `/api/manifest` con codice, device e token: deve includere `files[]`,
   `release` e un `download` firmato.
6. Scarica un file dal link firmato; verifica che il link scada e che un path
   fuori dal manifest venga rifiutato.
7. Prova un download con `Range: bytes=0-9`: deve rispondere **206**.
8. Attiva un secondo e un terzo dispositivo; il **quarto** deve ricevere
   **409** con il messaggio del limite di 3.
9. Revoca un dispositivo con `POST /api/revoke` e `X-Admin-Token`; il dispositivo
   revocato deve ricevere **401** al download successivo.
10. Controlla che il codice kit non compaia nei log o nelle pagine pubbliche.

Non copiare il codice kit o il device token in questa chat. Se un test richiede
un valore, usalo in locale e cancellalo dal terminale.

---

## 8. Tunnel del kit e DNS

Il tunnel non si crea a mano per ogni serata: il Launcher chiede al sito
`POST /api/tunnel` con codice kit e device token. La Function crea o riusa un
tunnel nominato e un record DNS **CNAME proxied** verso
`<tunnel-id>.cfargotunnel.com`.

Controlli:

- [ ] `CF_API_TOKEN` ha i permessi del §1.3.
- [ ] `KIT_ZONE` e `CF_ZONE_ID` sono coerenti.
- [ ] L'host del kit è `https://<codice>.quizzone.party`, non un IP e non un
      `trycloudflare.com`.
- [ ] Il record DNS è **proxied** e il certificato è valido.
- [ ] `ALLOWED_ORIGINS` del gioco contiene solo loopback, host del tunnel e IP
      LAN di riserva; mai `*`.
- [ ] Il token del tunnel non compare nei log, negli argomenti dei processi o
      nella diagnostica condivisibile.
- [ ] Il tunnel è attivo solo per la serata: è una porta pubblica su internet.

Dal PC, dopo l'avvio del kit:

```bash
KIT_HOST="https://<codice>.quizzone.party"
curl -fsS "$KIT_HOST/health"
```

Deve rispondere con `{"status":"ok"}` (o un JSON che contiene `status: ok`).
Questa verifica dal PC **non** basta: non attraversa il DNS pubblico, il
certificato e il percorso 4G. La prova vera è nel §9.

---

## 9. Prova reale da un telefono in 4G

### 9.1 Preparazione

- [ ] PC della serata acceso, kit avviato, TV sulla lobby.
- [ ] Tunnel nominato attivo; la TV mostra un host pubblico, non `192.168.*`,
      `10.*` o `172.16–31.*`.
- [ ] Telefono con **Wi-Fi spento**, **dati mobili attivi**, nessuna VPN.
- [ ] Se il telefono usa un DNS privato o un blocco ads che filtra domini,
      disattivalo per la prova e annotalo.
- [ ] Batteria sufficiente e schermo sbloccato.
- [ ] Un secondo telefono in Wi-Fi, se vuoi il confronto.

### 9.2 Prova minima (un telefono, 4G)

1. **Apri la TV dal kit** e controlla che il QR non sia quello della LAN.
2. **Inquadra il QR con il telefono in 4G.** L'URL deve essere
   `https://<codice>.<KIT_ZONE>/play?game=<id>`.
3. **Apri `/health`** nello stesso browser:
   `https://<codice>.<KIT_ZONE>/health`. Deve rispondere `status: ok`.
4. **Entra in partita** con un nome di 2–16 caratteri. La TV deve mostrare la
   squadra nella lobby; il telefono deve mostrare l'attesa.
5. **Gioca il round 1 (Musica) o il round 2 (Quiz)**:
   - la domanda compare in TV;
   - il telefono mostra la pulsantiera giusta;
   - la risposta arriva alla TV;
   - il punteggio compare una sola volta.
6. **Ricarica la pagina del telefono** a metà round: deve rientrare nella stessa
   squadra, senza reinserire il nome e senza duplicare la risposta.
7. **Metti il telefono in modalità aereo per 10 secondi**, poi riattiva i dati:
   entro **30 secondi** deve tornare lo stato corrente; la TV non deve perdere
   il round.
8. **Rispondi al round successivo** dopo la riconnessione: il punteggio non deve
   essere raddoppiato.
9. **Apri un bonus** (se lo slot dell'atto lo prevede) e verifica che il telefono
   riceva la pulsantiera del bonus e che i punti entrino una sola volta alla
   chiusura.

Esito minimo accettabile:

- [ ] QR pubblico in HTTPS, certificato valido.
- [ ] `/health` con `status: ok`.
- [ ] Nessun 401/403/CORS/mixed-content nel flusso normale.
- [ ] Una risposta per round, nessun punto doppio.
- [ ] Riconnessione entro 30 secondi, stessa squadra e stesso punteggio.
- [ ] Nessun round perso e classifica coerente.

### 9.3 Prova completa (facoltativa, ma è quella che chiude K-3)

Con 10 telefoni in Wi-Fi e 10 in dati mobili:

1. 40 round completi, con almeno un bonus, una Caccia e una classifica.
2. Un riavvio forzato del PC a metà serata; il kit deve riprendere dallo stato
   salvato, non da zero.
3. Registra per ogni telefono: presenza prima/dopo, round completati, errori
   401/403, tempo di riconnessione, integrità della classifica.
4. Prova almeno un telefono con VPN attiva e uno con DNS privato, per vedere
   l'errore e poterlo spiegare, senza considerarli guasti del gioco.

La prova completa del gioco (40 round, telefoni veri) non è stata eseguita. Non
scrivere “ok”: compila la tabella del §9.4 con data, versione e numeri.

### 9.4 Tabella da compilare

| Voce | Valore |
|---|---|
| Data e ora | |
| Versione di gioco | 4.0.0 |
| Release R2 | `releases/4.0.0-...` |
| URL sito | `https://...` |
| Host kit | `https://<codice>.<KIT_ZONE>` |
| Operatore mobile | |
| Telefono / sistema / browser | |
| Wi-Fi spento, dati mobili attivi | sì / no |
| `/health` | |
| QR e ingresso | |
| Round giocato | |
| Ricarica a metà round | |
| Modalità aereo 10 s | |
| Riconnessione entro 30 s | |
| Punti duplicati | sì / no |
| Bonus | |
| Errori 401/403/CORS | |
| Esito | pass / fail / bloccato |

---

## 10. Diagnosi rapida

| Sintomo | Prima verifica | Cosa fare |
|---|---|---|
| Il QR non apre nulla | `nslookup <codice>.<KIT_ZONE>` dal PC; `curl -I` sull'host | Controlla CNAME proxied, certificato e che il tunnel sia attivo |
| La pagina si apre ma le API falliscono | `ALLOWED_ORIGINS` nel processo del gioco | Aggiungi l'host del tunnel e riavvia il gioco; non usare `*` |
| Il QR punta a un IP LAN | La TV è stata aperta dall'URL LAN o il QR è vecchio | Riapri la TV dall'host del tunnel e rigenera il QR |
| WebSocket non si connette | Log del reverse proxy o del tunnel | Verifica `Upgrade`/`Connection` e l'host esatto; il tunnel deve inoltrare `/ws-quizzone` |
| 401 o 403 sul telefono | Token della squadra, origine, sessione | Rientra dal QR; se persiste, controlla la diagnostica della regia |
| Latenza alta | Rete mobile, regione del tunnel, uplink del PC | Misura con `/api/ping-bytes` dal sito e annota operatore e zona |
| Il quarto dispositivo viene rifiutato | Limite 3 | È il comportamento previsto: revoca un dispositivo dal pannello |
| I download falliscono | Manifest, firma, scadenza | Controlla che `release` e path siano nel manifest; rifirma il link |
| Il codice e-mail non arriva | Resend, SPF/DKIM, spam | Verifica il dominio e `MAIL_FROM`; in produzione il fallimento è chiuso, non simulato |

---

## 11. Rollback e sicurezza

- **Pages:** usa la cronologia dei deploy della dashboard per tornare alla
  versione precedente. Non cancellare il progetto.
- **R2:** il manifest corrente è l'unico oggetto mutabile. Non esiste un
  comando automatico di rollback in questa versione: conserva il manifest della
  release precedente e caricalo come `manifest.json` solo dopo aver verificato
  che i file della release siano ancora presenti. Non cancellare la release
  vecchia.
- **Segreti:** ruota `SIGNING_SECRET` se sospetti una fuga; i download in corso
  scadono e il Launcher li rifà.
- **Tunnel:** chiudilo a fine serata. Non lasciare `cloudflared` attivo per
  giorni.
- **Database:** per il percorso B, ferma il backend prima del backup di H2. Per
  il kit, il Launcher gestisce il backup alla chiusura.
- **Non** inserire `CONTROL_SECRET`, `SIGNING_SECRET`, `RESEND_API_KEY`,
  `TURNSTILE_SECRET`, `ADMIN_TOKEN`, `CF_API_TOKEN` o token di sessione in
  documenti, screenshot, log o chat.

---

## 12. Cosa manca per chiudere davvero

Il **deploy Pages/R2 è stato eseguito** il 7 dicembre 2026. Restano aperti:

- [x] account Cloudflare e dominio con DNS sulla zona;
- [x] namespace KV e bucket R2 reali;
- [x] `RESEND_API_KEY` e dominio mittente verificato (invio reale riuscito il 7 dicembre 2026);
- [x] site key e secret Turnstile (flusso end-to-end provato il 7 dicembre 2026);
- [x] `CF_API_TOKEN`, `CF_ACCOUNT_ID`, `CF_ZONE_ID`;
- [x] Launcher confezionato e caricato in `launcher/…` su R2;
- [x] `cloudflared` 2026.12.0 dentro il pacchetto core;
- [ ] prova su un PC Windows fisico con TV e secondo schermo;
- [ ] telefono fisico con dati mobili;
- [ ] una serata o una finestra di prova con il PC del kit.

La prova 4G e la serata completa restano da fare: la tabella del §9.4 è il
verbale. Il dettaglio di ciò che è già online è in
[`REGISTRO-PROVE.md`](REGISTRO-PROVE.md) §10.
