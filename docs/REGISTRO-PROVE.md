# quizzOne — registro delle prove

> **Versione di gioco 4.0.0 — 6 dicembre 2026.** Questo registro dice cosa è
> stato **realmente eseguito**, con quale comando e con quale esito. Non elenca
> ciò che “dovrebbe funzionare”. La procedura da seguire per il deploy e la
> prova 4G è in [`CHECKLIST-DEPLOY-4G.md`](CHECKLIST-DEPLOY-4G.md).

## 1. Ambiente

- Windows 11, workspace su `\\wsl.localhost\Ubuntu\home\peppa\code\quizzOne`,
  shell Git Bash.
- Node.js **24.18.0** (il `package.json` dichiara `>=26.14.0`; i test girano
  comunque, ma questa è una differenza dichiarata).
- `npm run` passa da `cmd.exe` e sul percorso UNC non è affidabile: i comandi
  sotto usano `node` direttamente.
- Electron 38.8.6 (Windows ARM64) installato in `apps/launcher`; il guscio è
  stato provato **headless**. Nessun display interattivo, nessun telefono,
  nessun account Cloudflare, nessuna chiave Resend/Turnstile in questa
  sessione.

## 2. Esiti

| Gruppo | Prova | Comando | Esito |
|---|---|---|---|
| K-0 | manifest, zip deterministico, pacchetto con jlink iniettato | `node --test scripts/kit/*.test.mjs` | **20 pass, 1 skip, 0 fail** |
| K-0 | build reale con JDK 25 e verifica del kit | `JAVA_HOME=.tools/jdk-25.0.5.1+2 node scripts/kit/pacchetto.mjs`; `crea-manifest --check`; `unzip -t` | **ok: 205.266.601 byte, 773 file** |
| K-1 | funzioni sito, stile, link, Privacy/Contatti | `node --test apps/sito/test/*.test.mjs` | **29 pass, 0 fail** |
| K-1 | pagine a 390×844 e 1280×800 | `node node_modules/playwright/cli.js test --config apps/sito/playwright.config.ts` | **6 pass, 0 fail** |
| K-1 | Functions sotto Wrangler/Miniflare | `wrangler pages dev` in WSL, KV/R2 seminati | **health, CSP, 403, validazioni, download, Range e limite 3: pass** |
| K-2 | core Launcher e pannello | `node --test apps/launcher/test/*.test.mjs` | **52 pass, 0 fail** |
| K-2 | guscio Electron headless | `node --test apps/launcher/test-guscio/*.test.mjs` | **1 pass, 0 fail** |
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

**Eseguita** il 6 dicembre 2026 con il JDK 25.0.5.1+2 in `.tools`: backend
Maven ricostruito (`BUILD SUCCESS`), frontend già presente in
`apps/frontend/dist`, `jlink` estratto dal JDK. Il pacchetto reale
`dist/kit/quizzone-kit-core-4.0.0.zip` dichiara **205.266.601 byte**, 773 file
e 775 voci zip; il manifest è 153 KB, `crea-manifest --check` conferma ogni
hash e `unzip -t` non trova errori. L'avvio del jar dal runtime del kit non è
stato eseguito: la verifica riguarda manifest, zip e contenuto.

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
- pubblicazione R2: tutti i 773 file in una release immutabile, manifest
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

**Non eseguiti**: deploy su Cloudflare Pages, invio e-mail reale (Resend),
Turnstile reale. Mancano account, dominio, segreti e una site key. Le funzioni
in produzione falliscono chiuse, non fingono. La pubblicazione R2 è verificata
in locale con `node scripts/sito/pubblica-r2.mjs --check` (773 file dentro
`releases/4.0.0-d9221390c9fa1f11`, nessun upload); non è stata eseguita su un
bucket reale.

## 5. K-2 — Launcher

52 test, tutti verdi. Casi espliciti richiesti:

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
| pre-volo | tutte le combinazioni | GIOCA spento con errori/conferme mancanti |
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
- download reale di `cloudflared` e tunnel reale: serve il binario e un account
  Cloudflare;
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
in 4G non è stata eseguita** perché mancano dominio, account Cloudflare,
tunnel e telefono. Procedura per farla:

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
| deploy Cloudflare Pages | nessun account/dominio/secret | account, dominio, `wrangler` autenticato |
| e-mail reale | nessuna chiave Resend | dominio verificato, `RESEND_API_KEY` |
| Turnstile reale | nessuna site key | account Cloudflare, site key |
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
