# quizzOne — il sito e il gate del kit (K-1)

> **Versione di gioco 4.0.0 — 7 dicembre 2026.** Architettura del kit in
> [`KIT.md`](KIT.md). Comandi di produzione in [`DEPLOYMENT.md`](DEPLOYMENT.md)
> per il gioco; la procedura operativa completa, con la prova da un telefono in
> 4G, è in [`CHECKLIST-DEPLOY-4G.md`](CHECKLIST-DEPLOY-4G.md). Qui ci sono solo
> sito, funzioni e download.

Il prototipo `sito-quizzone-prototipo.zip` è stato **portato in
`apps/sito/`** e completato: stesse pagine e stessa carta/inchiostro, ma con
funzioni vere (KV, e-mail, Turnstile, rate limit, URL firmati, limite
dispositivi), Privacy, Contatti, Crediti e test a 390 e 1280 px.

## 1. La decisione K-1: sito pubblico, kit no

La tua risposta — «il sito web ma non può essere preso e utilizzato da tutti
(pagamento? codici?)» — qui diventa **codici**, non pagamento:

- la home, la guida, Privacy, Contatti e Crediti sono **pubbliche**: servono a
  spiegare il gioco e a rassicurare chi lo compra;
- il **kit** no: per scaricarlo serve un codice del kit, legato a un indirizzo
  e-mail, con **3 dispositivi** (K-3) e revoca dal pannello.
- Il pagamento non c'è in questa versione. Quando servirà (K-5), Stripe si
  innesta **dopo** l'attivazione: un pagamento riuscito emette lo stesso codice
  kit, e il resto del flusso non cambia. Non è stato inventato un carrello che
  non può incassare.

Cosa impedisce, in pratica, che il kit sia «di tutti»:

1. i file stanno su R2 **privato**; non esistono URL pubblici;
2. `/api/manifest` e `/api/download` rispondono solo con codice kit + token del
   dispositivo, e i link di download sono firmati con scadenza (15 minuti);
3. il codice del kit nasce da un codice a 6 cifre inviato per e-mail, valido 15
   minuti e con massimo 5 tentativi;
4. il Launcher conserva il token del dispositivo e lo ripresenta; revocarlo dal
   pannello lo esclude subito;
5. ogni richiesta di codice è limitata per IP e per e-mail; Turnstile blocca i
   bot quando è configurato.

Un file già scaricato non si può «disattivare»: è il senso del kit locale. La
licenza d'uso (cosa si può fare con il kit) è nei Termini che accompagneranno
il pagamento; qui il gate impedisce la **distribuzione** non autorizzata, non
il funzionamento offline.

## 2. Le pagine

| Pagina | Cosa fa | Note |
|---|---|---|
| `public/index.html` | cos'è, come funziona in 3 passi, giochi, per i pub | pubblica |
| `public/kit.html` | percorso a 5 passi bloccanti: codice → controllo PC → Launcher → verifica → gioca | richiede attivazione per scaricare |
| `public/guida.html` | la serata in 6 mosse, avvisi Windows/macOS, pre-volo | pubblica |
| `public/privacy.html` | dati trattati, base giuridica, conservazione, diritti | pubblica, **solo e-mail** come dato personale |
| `public/contatti.html` | come scrivere, tempi di risposta, segnalazioni | pubblico, nessun form (niente dati in più) |
| `public/crediti.html` | TMDB, OpenStreetMap ODbL, font OFL, anteprime audio | pubblica, obbligatoria per le licenze |
| `public/style.css` | token carta/inchiostro, font locali, responsive | niente blur, glow, radius sulle superfici |

Il sito non usa cookie, analytics, font remoti o immagini protette. Le uniche
richieste esterne sono quelle esplicite: Turnstile (solo se configurato) e il
link a TMDB/OSM nei crediti.

## 3. Architettura

```text
Browser ── HTTPS ──▶ Cloudflare Pages (statico + Pages Functions)
                         │            │
                         │            ├── KV  KIT_KV   (OTP, kit, device, rate limit, tunnel)
                         │            ├── R2  KIT      (zip, manifest, launcher)
                         │            ├── Resend       (e-mail del codice)
                         │            └── Cloudflare API (tunnel nominato, K-3)
                         └── nessun database esterno, nessun dato oltre l'e-mail
```

Le funzioni sono in `apps/sito/functions/api/` e usano solo API Web standard
(`Request`, `Response`, `crypto.subtle`), così girano su Pages e nei test Node
senza adattatori.

## 4. API

Tutte le risposte sono JSON, `cache-control: no-store`. Gli errori hanno la
forma `{ "error": "…", "code": "…" }`; i messaggi sono in italiano e dicono
cosa fare.

| Metodo | Percorso | Autenticazione | Corpo / query | Risposta |
|---|---|---|---|---|
| POST | `/api/request-code` | Turnstile (se attivo) | `{email, turnstileToken}` | `{ok:true}` — invia un codice a 6 cifre, 15 min |
| POST | `/api/activate` | codice e-mail | `{email, code, deviceId, deviceName}` | `{kitCode, deviceToken, expiresAt, devices}` |
| POST | `/api/dispositivo` | codice kit | `{kitCode, deviceId, deviceName}` | token del Launcher, stesso limite di 3 |
| GET | `/api/manifest` | codice + device token | `?kit=…&device=…&token=…` | manifest con `files[]`, `release` e `download` firmato |
| GET | `/api/download` | firma a tempo | `?kit&device&path&release&e&s` (`release` facoltativo) | stream del file dalla release indicata |
| GET | `/api/launcher` | firma a tempo | `?kit&device&os&e&s` | zip del Launcher per il sistema |
| POST | `/api/revoke` | `X-Admin-Token` | `{kitCode, deviceId?}` | `{ok:true, devices}` |
| POST | `/api/tunnel` | codice + device token | `{kit, device, token}` | `{host, token}` del tunnel del kit |
| GET | `/api/ping-bytes` | nessuna | — | 1 MB casuale per misurare la banda |
| GET | `/api/health` | nessuna | — | `{status:"ok", version}` |

Dettagli che contano:

- **Launcher senza seconda e-mail.** `POST /api/dispositivo` è il ponte tra il
  sito e il PC della TV: chi ha già il codice kit lo scambia con un token
  dispositivo, senza rifare OTP e posta. Il codice kit è la credenziale; il
  rate limit (20/10 min per IP, 10/ora per kit) e il limite di 3 dispositivi
  impediscono che un codice perso diventi un lasciapassare illimitato. La
  risposta non contiene mai l'e-mail.
- **Firma dei download.** `s = HMAC-SHA256(SIGNING_SECRET, "dl|kit|device|scadenza")`.
  `/api/download` verifica firma, scadenza e che `path` sia **dichiarato nel
  manifest**: niente path traversal, niente file arbitrari. Se arriva `release`,
  il file deve essere dichiarato anche nel manifest di quella release.
- **release immutabile.** Ogni manifest pubblicato punta a
  `releases/<versione>-<hash>`; il download senza `release` usa il manifest
  corrente, quello con `release` resta ancorato alla release scelta. Le release
  vecchie non vengono cancellate dallo switch del manifest.
- **manifest**: il file è generato dalla build (`dist/kit/manifest.json`) e
  caricato su R2. La funzione lo legge da R2 e aggiunge `download` con la firma;
  non lo riscrive.
- **device token**: HMAC del codice kit + id dispositivo + segreto, con
  scadenza; il token non viene salvato in chiaro su KV.
- **revoca**: `deviceId` assente = revoca tutti; il conteggio scende subito e il
  dispositivo escluso riceve 401 al download successivo.
- **rate limit**: `request-code` 8/ora per IP e 5/15 min per e-mail;
  `activate` 10/10 min per IP; `dispositivo` 20/10 min per IP e 10/ora per kit;
  `tunnel` 3/ora per kit. I contatori sono chiavi KV con TTL, non un log.

### 4.1 Modello KV

| Chiave | Valore | TTL |
|---|---|---|
| `otp:<sha256(email)>` | `{email, hash, salt, attempts, createdAt}` | 900 s |
| `kit:<sha256(email)>` | codice kit | — |
| `kit:<codice>` | `{email, createdAt, devices:[{id,name,at}], revoked}` | — |
| `rl:<bucket>:<sha256(chiave)>` | contatore | 60–3600 s |
| `tunnel:<codice>` | `{id, host, zoneId, dnsRecordId, createdAt}` (token fuori dal documento) | — |

**Limite noto:** KV è alla fine consistente. Due attivazioni simultanee sullo
stesso codice possono superare di uno il limite di 3 dispositivi per pochi
secondi. Per i primi bar è accettabile (l'Admin revoca); se il numero cresce, il
contatore va spostato su D1 o su un Durable Object. È scritto qui perché non
venga scoperto in produzione.

## 5. E-mail, Turnstile, segreti

- **Provider**: Resend (piano gratuito: 100 e-mail/giorno, 3.000/mese) oppure
  Brevo. Si configura con `RESEND_API_KEY` e `MAIL_FROM` (dominio verificato,
  SPF/DKIM). In assenza della chiave, in sviluppo il codice finisce in
  `.cache/sito-mail.json` e la pagina lo dice; **in produzione la funzione
  fallisce chiusa** (`503`) invece di spedire o loggare codici.
- **Turnstile**: `TURNSTILE_SITE_KEY` (pubblico, nella pagina) e
  `TURNSTILE_SECRET` (segreto). Se il segreto c'è, ogni `request-code` lo
  verifica con `siteverify`; se manca e `SITO_ENV=production`, la richiesta è
  rifiutata. In sviluppo il widget non viene caricato.
- **Segreti Cloudflare** (mai nel repo): `SIGNING_SECRET`, `RESEND_API_KEY`,
  `TURNSTILE_SECRET`, `ADMIN_TOKEN`, `CF_API_TOKEN`, `CF_ACCOUNT_ID`.
- **Variabili pubbliche** in `wrangler.toml`: `SITO_ENV`, `MAIL_FROM`,
  `SITO_ORIGIN`, `KIT_ZONE`, `MAX_DEVICES=3`, `TURNSTILE_SITE_KEY`.
- **Zona DNS dei tunnel**: `CF_ZONE_ID` (consigliato) è l'ID della zona che
  contiene `KIT_ZONE`, per esempio `quizzone.party` quando `KIT_ZONE` è
  l'apex. Senza, la funzione prova a ricavarlo via API.
- I segreti si mettono con `npx wrangler pages secret put NOME` e non compaiono
  mai nei log: le funzioni non stampano richieste, e-mail o token.

## 6. Deploy su Cloudflare Pages

Prerequisiti: account Cloudflare, dominio con DNS su Cloudflare, `wrangler`
(non serve installarlo nel repo: `npx wrangler@latest`).

```bash
cd apps/sito

# 1. namespace KV e bucket R2
npx wrangler@latest kv namespace create KIT_KV
npx wrangler@latest r2 bucket create quizzone-kit

# 2. metti l'id del namespace in wrangler.toml (campo id)
#    e il nome del bucket in r2_buckets.bucket_name

# 3. progetto Pages
npx wrangler@latest pages project create quizzone-sito --production-branch main

# 4. segreti (te li chiede, non passarli come argomento)
npx wrangler@latest pages secret put SIGNING_SECRET --project-name quizzone-sito
npx wrangler@latest pages secret put RESEND_API_KEY --project-name quizzone-sito
npx wrangler@latest pages secret put TURNSTILE_SECRET --project-name quizzone-sito
npx wrangler@latest pages secret put ADMIN_TOKEN --project-name quizzone-sito
npx wrangler@latest pages secret put CF_API_TOKEN --project-name quizzone-sito
npx wrangler@latest pages secret put CF_ACCOUNT_ID --project-name quizzone-sito
# CF_ZONE_ID è pubblico ma utile: zona che contiene KIT_ZONE (es. quizzone.party)
npx wrangler@latest pages secret put CF_ZONE_ID --project-name quizzone-sito

# 5. pubblica una release immutabile e cambia il manifest per ultimo
node ../../scripts/sito/pubblica-r2.mjs --check   # verifica locale, nessun upload
node ../../scripts/sito/pubblica-r2.mjs           # 665 file in releases/… + manifest.json

# 6. deploy
npx wrangler@latest pages deploy --project-name quizzone-sito --branch main
```

Il comando `pages deploy` (senza directory) usa `pages_build_output_dir =
"./public"` e trova `functions/` nella stessa cartella. Non passare `.`: con
quella configurazione pubblicherebbe la radice del progetto, servendo le pagine
sotto `/public` (404 sulla home). Il dominio si collega da **Pages → Custom
domains**. Per i tunnel il record DNS non è un wildcard unico: ogni kit ha il
suo tunnel e il suo hostname `<codice>.<KIT_ZONE>`. La funzione `creaTunnel`
crea o aggiorna un **CNAME proxied** verso `<tunnel-id>.cfargotunnel.com`;
per farlo `CF_API_TOKEN` deve avere **Account → Cloudflare Tunnel → Edit** e
**Zone → DNS → Edit** (più **Zone → Read** se `CF_ZONE_ID` non è impostato).
Il certificato lo emette Cloudflare.

**Prima di pubblicare**: `SITO_ORIGIN` deve essere l'origine esatta
(`https://quizzone.party`), `MAIL_FROM` un mittente del dominio verificato, e il
testo di Contatti l'indirizzo vero. Non esiste un deploy automatico in CI: il
sito cambia raramente e un deploy a mano evita di pubblicare un manifest vecchio
con file nuovi.

## 7. Sviluppo e prove in locale

```bash
npm run dev:sito       # http://127.0.0.1:4321, KV in memoria, e-mail in .cache/sito-mail.json
npm run test:sito      # funzioni: OTP, attivazione, limite 3, firma, scadenza, revoca
npm run e2e:sito       # Playwright a 390×844 e 1280×800
```

Il server di sviluppo (`apps/sito/dev.mjs`) serve `public/` e monta le stesse
funzioni con un KV in memoria e un finto provider e-mail; non è un emulatore
Cloudflare, è un modo per provare il flusso senza rete. In sviluppo
`/api/dev-mail` restituisce l'ultima e-mail **solo** con `SITO_DEV=1`; in
produzione la rotta non esiste.

Per provare le Functions **vere** c'è la devDependency Wrangler e
`apps/sito/wrangler.toml`:

```bash
cd apps/sito
npx wrangler pages dev
```

La prova del 6 dicembre 2026 è stata fatta in WSL (Node 22, Wrangler 4.171.0),
perché su questo Windows ARM64 il watcher non regge il percorso UNC e workerd
non ha un pacchetto ARM64 nativo. Con KV/R2 seminati il flusso completo ha
risposto 200 (attivazione, dispositivo, manifest, download da 960 B), Range
`206`, traversal 400 e quarto dispositivo 409 `limite-dispositivi`.

### 7.1 Pubblicazione R2 e DNS del tunnel

`pubblica-r2.mjs` legge il manifest, ricontrolla byte e sha256 di ogni file e
carica **tutti** i percorsi dichiarati sotto una release immutabile
`releases/<versione>-<hash>` (per esempio
`releases/4.0.0-d9221390c9fa1f11/core/...`). L'hash dipende da versione,
percorsi, byte e sha256: lo stesso contenuto riusa la stessa release, un file
cambiato ne crea una nuova. `manifest.json` è l'unico oggetto mutabile e viene
caricato **per ultimo**: fino a quel momento il sito continua a servire la
release precedente, senza file mescolati.

Il manifest pubblicato contiene `release`; `/api/manifest` lo espone anche in
`download.release`, e il Launcher lo rimanda a `/api/download`. Così un download
in corso resta sulla release con cui è iniziato anche dopo lo switch. Non si
carica soltanto lo zip: il gate serve i singoli file tramite `/api/download`.

Per il tunnel, dopo il deploy prova da un telefono con **Wi-Fi spento e dati
mobili attivi**: il QR deve aprire `https://<codice>.<KIT_ZONE>/play`; poi apri
`https://<codice>.<KIT_ZONE>/health` e verifica `{"status":"ok"}`. La verifica
dal PC sulla LAN non basta: non attraversa il DNS pubblico, il certificato e il
tunnel. Se l'hostname non risolve, controlla il CNAME creato da `creaTunnel` e
i permessi del token Cloudflare.

I test delle funzioni e dello stile sono **29/29**; le prove Playwright sono
**6/6** a 390×844 e 1280×800. Le prove Playwright controllano, a entrambe le
larghezze:

- home, kit, guida, Privacy, Contatti e Crediti si aprono e non hanno overflow
  orizzontale;
- il kit parte con i passi bloccati, l'attivazione sblocca il download e il
  codice mostrato è quello restituito dal server;
- il percorso di errore (e-mail non valida, codice sbagliato) resta leggibile;
- il link «Scarica il Launcher» resta **spento** prima dell'attivazione;
- nessun elemento con `border-radius` fuori dagli oggetti fisici, nessun
  `filter: blur`, nessun `backdrop-filter` (§ stile nei test).

## 8. Comandi di gestione

| Cosa | Come |
|---|---|
| Emettere un codice a mano (pub senza e-mail) | `request-code` con l'e-mail del bar, poi comunicare il codice; oppure scrivere `kit:<codice>` su KV con `wrangler kv key put` |
| Revocare un dispositivo | `POST /api/revoke` con `X-Admin-Token`, `{kitCode, deviceId}` |
| Revocare tutto il kit | stesso endpoint senza `deviceId` |
| Ruotare la firma | nuovo `SIGNING_SECRET`; i download in corso scadono, il Launcher li rifà |
| Sospendere un kit | `kit:<codice>.revoked = true`; `/api/manifest` risponde 403 |
| Controllare la salute | `GET /api/health` |

## 9. Costi e limiti

| Voce | Costo iniziale |
|---|---|
| Pages (statico + Functions) | 0 € nel piano gratuito (100.000 richieste/giorno) |
| R2 (2–3 GB di kit) | 0 € fino a 10 GB; nessun costo di uscita dati |
| KV | 0 € nel piano gratuito (100.000 letture/giorno) |
| Resend | 0 € fino a 100 e-mail/giorno |
| Dominio | ~12 €/anno |
| Turnstile | 0 € |

Limiti dichiarati: niente pagamenti, niente dashboard bar (è K-5), niente
analytics, nessun dato oltre l'e-mail, KV non atomico sul limite dispositivi.
Il sito è pubblicato su **https://quizzone.party** dal 7 dicembre 2026, con
release R2 `4.0.0-ef652014748e6ad3`. I comandi qui sopra restano la procedura
per ricreare o ruotare il deploy.

## 10. Cosa non si chiude, e perché

- **Deploy reale**: **eseguito** il 7 dicembre 2026; dettagli in
  [`REGISTRO-PROVE.md`](REGISTRO-PROVE.md) §10.
- **E-mail reale**: **provata** il 7 dicembre 2026 con Resend: `RESEND_API_KEY`
  reimpostata, `POST /api/request-code` **200** e codice ricevuto. Se la chiave
  manca, la funzione continua a fallire chiusa.
- **Turnstile reale**: site key e secret sono impostati; verifica `siteverify`
  e flusso end-to-end con invio reale provati il 7 dicembre 2026.
- **Launcher**: pubblicato in R2 `launcher/…` con metadata KV; `/api/launcher`
  e il download firmato rispondono **200**. Il core include `cloudflared`
  2026.12.0; l'avvio headless su dati puliti è verificato, manca la prova su
  un PC fisico.
- **Firma dei binari**: documentata, non eseguita (K-4/K-5).
