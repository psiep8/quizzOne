# quizzOne — registro delle prove

> **Versione di gioco 4.0.0 — 7 dicembre 2026.** Questo registro dice cosa è
> stato **realmente eseguito**, con quale comando e con quale esito. Non elenca
> ciò che “dovrebbe funzionare”. La procedura da seguire per il deploy e la
> prova 4G è in [`CHECKLIST-DEPLOY-4G.md`](CHECKLIST-DEPLOY-4G.md).

## 1. Ambiente

- Windows 11, workspace su `\\wsl.localhost\Ubuntu\home\peppa\code\quizzOne`,
  shell Git Bash.
- Node.js **26.15.0** con npm **12.2.3** (allineato a `package.json` e `.nvmrc`);
  i test del 7 dicembre sono girati con Node 26.14.0, quelli dell'11 dicembre
  con la 26.15.0, in WSL.
- `npm run` passa da `cmd.exe` e sul percorso UNC non è affidabile: i comandi
  sotto usano `node` direttamente.
- Electron 38.8.6 (Windows ARM64) installato in `apps/launcher`; il guscio è
  stato provato **headless**. Nessun display interattivo, nessun telefono
  fisico, nessuna prova 4G. Account Cloudflare, Turnstile e Resend configurati
  il 7 dicembre 2026; l'invio e-mail reale è riuscito.

## 2. Esiti

| Gruppo | Prova | Comando | Esito |
|---|---|---|---|
| K-0 | manifest, zip deterministico, pacchetto con jlink iniettato | `node --test scripts/kit/*.test.mjs` | **20 pass, 1 skip, 0 fail** |
| K-0 | build reale con JDK 25 (storico, con source map) | `JAVA_HOME=.tools/jdk-25.0.5.1+2 node scripts/kit/pacchetto.mjs`; `crea-manifest --check`; `unzip -t` | **ok: 205.266.601 byte, 773 file** |
| K-0 | ricostruzione senza source map, con cloudflared | `JAVA_HOME=.tools/jdk-25.0.5.1+2 node scripts/kit/pacchetto.mjs --cloudflared .tools/cloudflared.exe`; `crea-manifest --check`; `unzip -t` | **ok: 249.468.877 byte, 665 file** |
| K-1 | funzioni sito, stile, link, Privacy/Contatti | `node --test apps/sito/test/*.test.mjs` | **29 pass, 0 fail** |
| K-1 | pagine a 390×844 e 1280×800 | `node node_modules/playwright/cli.js test --config apps/sito/playwright.config.ts` | **6 pass, 0 fail** |
| K-1 | Functions sotto Wrangler/Miniflare | `wrangler pages dev` in WSL, KV/R2 seminati | **health, CSP, 403, validazioni, download, Range e limite 3: pass** |
| K-1 | invio e-mail reale e Turnstile end-to-end | `POST /api/request-code` dal browser con Turnstile | **200, codice ricevuto** |
| K-1 | deploy Pages, dominio e release R2 | `wrangler pages deploy` (senza `.`); CNAME apex → `quizzone-sito.pages.dev`; `pubblica-r2.mjs` | **pagine 200, certificato attivo, 667 oggetti R2** |
| K-2 | core Launcher e pannello | `node --test apps/launcher/test/*.test.mjs` | **53 pass, 0 fail** |
| K-2 | guscio Electron headless | `node --test apps/launcher/test-guscio/*.test.mjs` | **1 pass, 0 fail** |
| K-2 | Launcher Windows x64 con electron-builder | `npm run dist:win`; upload R2 `launcher/…`; KV `launcher`; `/api/launcher` + download | **ok: 132.274.082 byte, sha256 c8070d0b…, HTTP 200, Range 206** |
| K-2 | test end-to-end del pacchetto scaricato | `/api/launcher` → zip → stesso `app.asar` con Electron ARM64; attivazione, download core, AVVIA | **ok: 665 file, `cloudflared.exe` sha256 d0e5ea55…, gate ok, server/TV/relay attivi, nessun «kit incompleto»; wrapper x64 non eseguito su host ARM64** |
| K-3 | tunnel nominato e origini ristrette | inclusi nei test Launcher (`relay`, `origini`, `api`) | **pass** |
| K-3 | DNS del tunnel per kit | `creaTunnel` con API simulata (CNAME, riuso, PATCH, fallback zona) | **3 pass; prova reale 4G non eseguita** |
| K-4/K-5 | firma/notarizzazione | solo documentazione | **non eseguita** |

Lo skip di K-0 è il test sui permessi dei symlink: su Windows non è possibile
creare il symlink senza privilegi, quindi il test si salta invece di fallire.
Non nasconde un errore di codice.

## 3. K-0 — kit e manifest

Coprono:

- ogni file del manifest, hash e byte coerenti, percorsi traversal rifiutati;
- zip deterministico con permessi POSIX, `elencoZip`, `estraiVoce`;
- staging, runtime `jlink` iniettato, `cloudflared`, manifest e zip;
- `--check` che rileva un file aggiunto/rimosso/cambiato.

**Prima build (storico), 6 dicembre 2026** con il JDK 25.0.5.1+2 in `.tools`: backend
Maven ricostruito (`BUILD SUCCESS`), frontend già presente in
`apps/frontend/dist`, `jlink` estratto dal JDK. Il pacchetto reale
`dist/kit/quizzone-kit-core-4.0.0.zip` dichiara **205.266.601 byte**, 773 file
e 775 voci zip; il manifest è 153 KB, `crea-manifest --check` conferma ogni
hash e `unzip -t` non trova errori. L'avvio del jar dal runtime del kit non è
stato eseguito: la verifica riguarda manifest, zip e contenuto.

**Ricostruito il 7 dicembre 2026** con lo stesso JDK Windows e
`cloudflared` 2026.12.0: la build di produzione non include più le source map,
quindi il pacchetto dichiara **249.468.877 byte**, **665 file** e 667 voci zip;
manifest verificato e zip integro. La release R2 pubblicata è
`4.0.0-ef652014748e6ad3`.

## 4. K-1 — sito

Coprono:

- OTP a 6 cifre, scadenza, tentativi, rate limit per IP/e-mail;
- attivazione, limite 3 dispositivi, stesso dispositivo non consuma un posto;
- `/api/dispositivo` per il Launcher: token senza e-mail, limite 3, 404 su kit
  inesistente;
- manifest firmato, download con Range, scadenza, firma manomessa, path fuori
  dal manifest;
- revoca, tunnel nominato idempotente, 503 senza configurazione Cloudflare;
- creazione DNS del tunnel: CNAME proxied, riuso idempotente, aggiornamento di
  un target sbagliato e fallback della zona dal suffisso;
- pubblicazione R2: tutti i 665 file in una release immutabile, manifest
  caricato per ultimo, vecchia release ancora scaricabile dopo lo switch e
  rifiuto di file mancanti, corrotti o extra;
- stile carta/inchiostro, nessun radius/blur/glow, nessuno stile o gestore
  inline (CSP), link e font locali, pagine a norma.

Playwright 390×844 e 1280×800: home, kit, guida, Privacy, Contatti, Crediti;
flusso di attivazione; link Launcher spento prima dell'attivazione; nessun
overflow orizzontale. Gli screenshot sono stati ispezionati a entrambe le
larghezze.

**Wrangler/Miniflare** (6 dicembre 2026, WSL con Node 22 e Wrangler 4.171.0):
`wrangler pages dev` ha servito le Functions vere su `127.0.0.1:8788`. Verificati
health, CSP, rifiuto dell'origine estranea (403), validazioni (400),
fail-closed senza e-mail (503), 404 di kit/manifest e firma download mancante
(401). Con KV/R2 seminati il flusso completo ha risposto: attivazione 200,
dispositivo 200, manifest 200, download 200 (960 B), Range `206 bytes 0-9/960`,
traversal 400, terzo dispositivo 200, quarto 409 `limite-dispositivi`. Il
comando nativo Windows non è utilizzabile su questo host (watcher su percorso
UNC e workerd senza ARM64): la prova è stata fatta in WSL, non su un finto
server.

**Eseguiti il 7 dicembre 2026**: deploy su Cloudflare Pages, dominio
`quizzone.party` e certificato, release R2 reale (`667` oggetti, release
`releases/4.0.0-ef652014748e6ad3`), invio e-mail reale con Resend e verifica
Turnstile end-to-end. `POST /api/request-code` ha risposto **200** e il codice
è arrivato; il primo tentativo aveva rivelato che `RESEND_API_KEY` era vuota,
poi è stata reimpostata. Dettagli nel §10. Le funzioni in produzione
continuano a fallire chiuse se la chiave manca.

## 5. K-2 — Launcher

53 test, tutti verdi. Casi espliciti richiesti:

| Caso | Test | Cosa dimostra |
|---|---|---|
| rete tagliata a metà | `riprende da .part dopo una rete tagliata a metà` | il `.part` resta, il secondo tentativo chiede `Range: bytes=10-` |
| riavvio a metà | `dopo un riavvio riprende dal .part lasciato sul disco` | un nuovo processo usa il `.part` esistente, non riparte da zero |
| file corrotto | `un file corrotto non diventa mai definitivo` | hash sbagliato → il file non viene rinominato; RIPARA riscarica |
| disco pieno | `disco pieno: niente retry infiniti e .part conservato` | `ENOSPC` ferma subito, nessun retry, `.part` conservato |
| spazio | `il controllo dello spazio dice quanto manca` | stima con riserva e margine |
| pacchetto | `un pacchetto salta i file già validi e ripara solo i guasti` | un solo file scaricato; riparazione mirata |
| stato | `GIOCA è spento finché…`, `un cambio di versione invalida…` | gate e invalidazione per versione |
| sessione | token valido/scaduto, manifest non valido, 401 → rinnovo | il Launcher non chiede una seconda e-mail |
| tunnel | URL rapido, token nominato in ambiente, timeout, uscita | nessun token in argv, nessun processo orfano |
| server | `/health` solo con `status:ok`, timeout e stop | avvio reale del comando Java |
| origini | wildcard rifiutata, solo origini esatte | `ALLOWED_ORIGINS` stretto |
| pre-volo | tutte le combinazioni, anche senza `sonde.rete` | GIOCA spento con errori/conferme mancanti; la sonda interna risponde |
| backup | copia e rotazione | stato, DB, media; vecchi rimossi |
| diagnostica | token/e-mail/segreti redatti | JSON e testo condivisibili |
| pannello | nessun radius/blur/glow, niente stili o gestori inline, CSP, font e id | il renderer non ha Node e non chiama la rete |

**Eseguito** anche il guscio Electron headless: Electron 38.8.6 avvia
`main.mjs`, carica il preload e il renderer in una finestra nascosta e il test
CDP verifica titolo, versione, pulsanti iniziali, CSP, assenza di Node nel
renderer, bridge IPC e stato senza token. **1 test, 0 falliti**.

**Non eseguiti**:

- finestra Electron visibile, fullscreen e secondo schermo: il guscio gira
  headless nel test, senza display interattivo;
- tunnel reale e prova su un PC Windows fisico: serve un account Cloudflare e
  una TV/display;
- prova su Windows/macOS/Linux reali del fullscreen e del secondo schermo.

Questi sono limiti dell'ambiente, non test falliti. La parte core e il guscio
headless sono stati visti girare; la finestra visibile no.

## 6. K-3 — relay e prova sul campo

Testati con risposte simulate:

- tunnel nominato per kit, host stabile, token in `TUNNEL_TOKEN` e mai negli
  argomenti;
- attesa di `Registered tunnel connection`, timeout con processo fermato;
- `ALLOWED_ORIGINS` con solo loopback, tunnel e IP LAN, nessun `*`;
- il sito crea il tunnel una volta e lo riusa; senza configurazione risponde
  503.

**Prova sul campo non eseguita**: 20 telefoni (metà dati mobili), 40 round,
riavvio forzato del PC. Servono relay reale, telefoni e una serata. La verifica
DNS del tunnel è coperta con l'API simulata; **la prova reale da un telefono
in 4G non è stata eseguita** perché mancano un tunnel reale e un telefono
fisico; dominio e account Cloudflare esistono dal 7 dicembre. Procedura per
farla:

1. kit su un PC con `cloudflared`, tunnel nominato attivo, `ALLOWED_ORIGINS`
   con il solo host del kit;
2. 10 telefoni in Wi-Fi, 10 in dati mobili, tutti su `/play` dal QR;
3. 40 round con almeno un bonus, una caccia e un riavvio forzato del PC a metà
   serata;
4. registrare: telefoni presenti prima/dopo, round completati, errori 401/403,
   tempo di riconnessione, integrità della classifica;
5. esito minimo accettabile: nessun telefono espulso ingiustamente, nessun
   round perso, riconnessione entro 30 s, classifica integra.

Il risultato va scritto qui con data, versione e numeri, non con “ok”.

## 7. K-4/K-5 — firma e rilascio

Solo documentazione in [`FIRMA-RILASCIO.md`](FIRMA-RILASCIO.md): certificato
Windows, Developer ID/notarizzazione macOS, GPG Linux, canale di aggiornamento,
checklist. Nessun certificato o account è stato usato; nessun binario è stato
firmato o notarizzato.

## 8. Cosa non si chiude, e perché

| Cosa | Perché | Cosa serve |
|---|---|---|
| prova 4G | nessun tunnel/telefono reale | kit su PC, tunnel, telefono in 4G |
| PC Windows fisico | la prova headless non usa display/TV | avviare il pacchetto su un PC pulito con TV e secondo schermo |
| finestra Electron visibile/fullscreen | test headless senza display interattivo | PC con display, `npm start`, secondo schermo |
| 20 telefoni/40 round | nessun relay/telefoni | serata di prova, registro compilato |
| firma/notarizzazione | nessun certificato/account | procedura in `FIRMA-RILASCIO.md` |

Nessuna di queste voci è stata sostituita da una simulazione spacciata per
prova reale: dove non c'era il pezzo, il registro dice “non eseguita”.

## 9. Revisione dei quattro commit K-0→K-5

Riletti i diff completi di `ab78e4e1`, `bbb6da7c`, `f982ed6c` e `58958073`
con i test eseguiti sopra. Le prove Miniflare e il guscio headless hanno
confermato i percorsi principali. La revisione successiva ha trovato due
lacune di **pubblicazione**, non di core: i comandi R2 caricavano solo lo zip e
il tunnel non creava il record DNS. Entrambe sono state chiuse con
`pubblica-r2.mjs` e con `creaTunnel`; i test del sito sono ora 29/29 e la
pubblicazione è atomica: release immutabile, manifest corrente come ultimo
oggetto e pin `release` nei download.

L'unica incoerenza trovata era documentale: `LAUNCHER.md` diceva che il codice
kit non arriva al renderer, mentre `statoPubblico()` lo espone per
precompilare il campo. Il codice non è stato cambiato (il codice è già
conosciuto dall'utente e serve al pannello); il documento ora distingue il
codice kit dai segreti di sessione. Sono stati aggiornati anche il registro e
`KIT.md`, che descrivevano ancora Electron e la build reale come non eseguiti;
`SITO.md` ora documenta la prova Wrangler.

## 10. 7 dicembre 2026 — primo deploy reale su quizzone.party

**Account e risorse.** Account Cloudflare `giusepperomagnoli808@gmail.com`,
zona `quizzone.party` **active** (nameserver `cody.ns.cloudflare.com` e
`rita.ns.cloudflare.com`). Creati il namespace KV `KIT_KV`
(`3207de93c55d431c8ca5599546522513`), il progetto Pages `quizzone-sito`, il
bucket R2 `quizzone-kit` (classe Standard) e un widget Turnstile per
`quizzone.party` (site key pubblica `0x4AAAAAAGjXTIBR9eT7cZ5j`). Secret Pages
impostati: `SIGNING_SECRET`, `ADMIN_TOKEN`, `TURNSTILE_SECRET`,
`RESEND_API_KEY`, `CF_ACCOUNT_ID`, `CF_API_TOKEN`; i valori non sono stati
trascritti.

**Deploy Pages.** Primo tentativo con `wrangler pages deploy .`: il punto ha
fatto pubblicare la radice del progetto invece di `public/`, quindi `/` e
`/index.html` rispondevano **404**. Corretto con `wrangler pages deploy` senza
argomento, che usa `pages_build_output_dir = "./public"`: 14 asset e Functions,
home **200**. Il comando sbagliato è stato corretto in
`CHECKLIST-DEPLOY-4G.md` e `SITO.md`; il deploy completo con R2 è
`https://caaf5c18.quizzone-sito.pages.dev`; l'ultimo deployment con la
correzione Turnstile e il log rimosso è
`https://734da7c6.quizzone-sito.pages.dev`.

**Dominio e HTTPS.** Record CNAME apex `quizzone.party →
quizzone-sito.pages.dev`, proxied; dominio Pages `active`. Certificato
`CN=quizzone.party`, emittente Google Trust Services WE1, valido dal
6 dicembre 2026 23:23:53 GMT al 7 marzo 2027 00:23:51 GMT. Verificate con DNS
pubblico/DoH: `/`, `/kit.html`, `/privacy.html`, `/contatti.html`,
`/crediti.html`, `/guida.html` e `/api/health` tutte **200**; HSTS, CSP e
Permissions-Policy presenti. `/api/health` risponde
`{"status":"ok","version":"1.0.0"}`.

**Filtro DNS Wind3.** Il resolver predefinito della rete locale restituisce
`quizzone.party.wind3.hub.rpz.GS.local → 127.0.0.2`: è un filtro RPZ del router,
non un guasto del sito. Con `1.1.1.1`, `8.8.8.8` e DoH il nome risolve e le
pagine rispondono 200. Da tenere presente per la prova dal PC; il telefono in
4G userà il DNS dell'operatore.

**R2.** Nel primo deploy R2 era spento (`code 10042`), quindi il binding è stato
tolto temporaneamente e ripristinato subito dopo. R2 è stato attivato nello
stesso giorno; creato il bucket `quizzone-kit` e pubblicata la release
`releases/4.0.0-ef652014748e6ad3` con `pubblica-r2.mjs`: **665 file + 2
manifest, 249.468.877 byte, 667 oggetti caricati, exit 0**. Il manifest
riscaricato dal bucket dichiara la stessa release, gli stessi 665 file e gli
stessi byte. Il deploy Pages con binding R2 è stato rifatto dopo la creazione
del bucket.

**Descrizioni sul sito.** La home ora elenca i **13 giochi di round** e i **5
bonus** con le regole reali (manches, timer, punti, malus e limiti), prese da
`DESCRIZIONE-GIOCO.md` e dal codice.

**Core e Launcher.** Con `electron-builder` è stato prodotto
`dist/quizzone-launcher-4.0.0-win-x64.zip` (132.274.082 byte, sha256
`c8070d0b…`), caricato in R2
`launcher/quizzone-launcher-4.0.0-win-x64.zip` e registrato in KV `launcher`.
`/api/launcher` con un kit di test ha risposto **200**; il download firmato ha
restituito 132.274.082 byte con hash identico e `Range` **206**. Il core R2
`4.0.0-ef652014748e6ad3` include `cloudflared` 2026.12.0. Il kit di test è
stato cancellato.

**Test end-to-end del pacchetto scaricato (7 dicembre).** Scaricato di nuovo
`/api/launcher`, estratto e usato lo stesso `app.asar` con Electron ARM64 su
dati puliti. Dopo l’attivazione del kit sono arrivati il manifest 4.0.0 e il
core: **665 file**, gate **ok**, `kit/core/tools/cloudflared.exe` presente con
sha256 `d0e5ea55…`. AVVIA ha trovato server, TV e relay attivi e il test ha
stampato **«ESITO ok: nessun kit incompleto»**. Il comando esce 1 solo per un
`EBUSY` di pulizia dopo l’esito positivo, non per un errore del Launcher.

**E-mail reale (7 dicembre 2026).** Il primo `request-code` ha risposto 503
perché `RESEND_API_KEY` era vuota: il nome del secret c'era, il valore no.
Reimpostata dalla dashboard, il nuovo deployment ha inviato il codice:
`POST /api/request-code` **200**, Turnstile verificato e codice ricevuto. Il
log diagnostico temporaneo è stato rimosso e il sito è stato ridistribuito.

**Resta da eseguire:** il wrapper x64 (su questo host ARM64 termina con
`0x80000003`, STATUS_BREAKPOINT) su un PC Windows x64 pulito, la prova da un
telefono in 4G con tunnel reale e la serata completa con TV, audio e secondo
schermo. Servono il PC del kit e un telefono con Wi-Fi spento.

## 11. 10 dicembre 2026 — Musica: origine del suono ovattato e storpiatura

**Origine della degradazione.** Il file non c'entra. La banca di questa
cartella ha **411 clip** Musica, tutte con audio stereo: 347 a 44,1 kHz e 64 a
48 kHz, tutte da circa 30 s e sopra i 300 kB. Non ci sono i toni mono 22,05 kHz
a 32 kbps descritti nel collaudo del 7 dicembre: in questa cartella la banca
è quella reale. Il file `pinguini-tattici-nucleari-ringo-starr.m4a` è anzi
molto caldo (−6,3 LUFS, picco +2,3 dBFS) e conserva le alte frequenze. Anche
`scarica-audio-musica.mjs` fa solo la conversione AAC 128k, senza filtro o
guadagno, e il backend serve il file statico senza elaborarlo. **Nessun file è
stato ripristinato: non c'era un originale degradato da riportare indietro.**

La catena che produceva l'ovattamento era nel player. In questa cartella
`song.component.ts` non aveva solo gain e compressore: `buildGraph` faceva
`source → gain → lowpass (clarityFilter 520 Hz → 19 kHz) → compressore`.
Il passa-basso da 520 Hz è la causa del «volume più basso» e del suono cupo
sentito; il file esportato vecchio (`musica-storpiata-30s.m4a`) era solo una
copia filtrata dello stesso brano. La storpiatura nuova sostituisce quella
catena, non il file.

**Clip di prova.** `scripts/autotest/genera-media-prova.mjs` crea solo i file
mancanti, con un tono a `volume=0.08`, mono 32 kbps e commento «quizzOne test
tone». Non sono originali degradati: sono segnaposto per i test. Se un clone
pulito li usa, vanno riscaricati con `npm run scarica:musica`; non si possono
«ripristinare» perché non esiste un originale nella banca.

**Scelte ★ della specifica.** `FC_START=450 Hz` · fase forte fino a **8 s** ·
pulita a **28 s** (30 s di clip) · cinque effetti accesi (lowpass, lowshelf,
riverbero, ondeggiamento, saturazione) · tempo cumulativo sì · reveal pulito
con rampa di **150 ms**.

**Tempi reali.** `GAME_TIMINGS.MUSIC.listenSeconds` vale **`[30]`**: c'è **un
solo ascolto** da 30 s, non due. Il reveal dura **8 s**. Il componente calcola
comunque il tempo cumulativo (base + offset) e lo somma quando un futuro mode
passa da `listen 1` a `listen 2`; oggi quella transizione non esiste.

**Curva e grafo.** Tutti i numeri sono in
`apps/frontend/src/app/features/games/song/musica-storpiatura.ts`:
`curvaStorpiatura(tempoAscoltato)` è pura e restituisce
`{ fc, q, shelfDb, wet, wobble, drive }`; il grafo è
`delay modulato → waveshaper → lowshelf → lowpass → dry + convolver →
compressore`. Il riverbero usa una risposta sintetica deterministica di 1,8 s
filtrata a 2,5 kHz. Nessun `AnalyserNode`. `?storpiatura=0` bypassa il grafo
e lascia solo il compressore di sicurezza.

**Prove eseguite il 10 dicembre 2026.**

| Prova | Comando / file | Esito |
|---|---|---|
| unità curva | `npm run test:frontend -- --watch=false` | **1312 pass, 2 skip, 0 fail** |
| nodi Web Audio | `e2e/musica-storpiatura.spec.ts` | **pass** a 0/4/8/14/20/28 s: 450 Hz · 450 Hz · 450 Hz · 1253 Hz · 3500 Hz · 17960 Hz; wet 0,65→0,0000005; drive 4→0 |
| frame budget | stesso E2E, CPU 4×, 4 s | **0 frame oltre 50 ms** (240 frame, peggiore 33 ms, 0 long task) |
| registrazione | `exports/storpiatura-uscita.webm` (WebM/Opus, 29,94 s) | uscita reale del compressore, non un file processato; tema casuale |
| livello | `ffmpeg astats` nei tratti 1-7 / 10-18 / 23-29 s | RMS **−12,99 / −14,25 / −14,85 dBFS**: differenza massima **1,86 dB**, dentro ±2 |
| picco | stesso file | **−3,60 dBFS** nel tratto forte, nessun fondo scala |
| spettro | banda 3-9 kHz, `highpass+lowpass+astats` | **−54,7 / −42,2 / −35,1 dBFS**: il filtro apre le alte di **19,6 dB** |
| bassi | banda 60-250 Hz | **−17,1 / −19,5 / −20,3 dBFS** nel forte/apertura/pulita |
| click | derivata campione-campione sui bordi 8/20/28 s | massimi **0,0097 / 0,157 / 0,288** contro massimo globale 0,637: nessun picco isolato sulla rampa |
| manuali | `npm run check:manuali` | **ok: 2 manuali, 32+32 pagine** |
| documenti | `npm run check:docs` | **ok: 46 documenti** |
| banca | `npm run check:musica-audio` | **386 brani, 0 file mancanti** |
| temi | `node scripts/checks/musica-temi.mjs` | **3 serate ok**, Pubblicità e Colonne sonore comprese |

**File ascoltabile.** La registrazione del grafo è convertita in
`exports/musica-storpiata-30s.m4a`: AAC 128k, 48 kHz stereo, **29,942 s**,
480 KB. Misura del file finale: RMS **−12,99 / −14,25 / −14,85 dBFS** nei
tre tratti (differenza massima 1,86 dB), picco **−3,60 dBFS**, banda 3-9 kHz
**−54,7 / −42,2 / −35,1 dBFS**. Il brano di prova è casuale, quindi l'apertura
delle alte dipende dal tema; la curva resta la stessa.
`exports/` è ignorata da git: il file serve all'ascolto, non entra nel push.

**Cosa non si chiude.**

- **Ascolto umano della nuova curva:** non ho ascoltato la registrazione con
  le orecchie; la misura dice che le alte si aprono e il livello resta dentro
  ±2 dB, non che la melodia sia riconoscibile. Serve un ascolto in sala.
- **Tutti gli undici temi dal vivo:** l'effetto non ha rami per tema e i test
  dati coprono il catalogo, ma l'E2E ha suonato un solo tema. I test T-5 e F-2
  di Colonne sonore e Pubblicità restano legati al pin del server.
- **Secondo ascolto:** il mode attuale ha un solo ascolto da 30 s; il calcolo
  cumulativo è pronto ma la transizione 1→2 non è esercitata dal gioco.
- **`?storpiatura=0`:** coperto dal test unitario del componente (bypass con
  solo compressore), non da una prova E2E separata.
- **Altoparlanti della TV:** la registrazione è digitale; non ho misurato la
  sala, il volume del proiettore o il rumore del pubblico.
