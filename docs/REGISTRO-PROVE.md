# quizzOne — registro delle prove

> **Versione di gioco 4.0.0 — 6 dicembre 2026.** Questo registro dice cosa è
> stato **realmente eseguito**, con quale comando e con quale esito. Non elenca
> ciò che “dovrebbe funzionare”.

## 1. Ambiente

- Windows 11, workspace su `\\wsl.localhost\Ubuntu\home\peppa\code\quizzOne`,
  shell Git Bash.
- Node.js **24.18.0** (il `package.json` dichiara `>=26.14.0`; i test girano
  comunque, ma questa è una differenza dichiarata).
- `npm run` passa da `cmd.exe` e sul percorso UNC non è affidabile: i comandi
  sotto usano `node` direttamente.
- Nessun display/Electron, nessun telefono, nessun account Cloudflare, nessuna
  chiave Resend/Turnstile in questa sessione.

## 2. Esiti

| Gruppo | Prova | Comando | Esito |
|---|---|---|---|
| K-0 | manifest, zip deterministico, pacchetto con jlink iniettato | `node --test scripts/kit/*.test.mjs` | **20 pass, 1 skip, 0 fail** |
| K-1 | funzioni sito, stile, link, Privacy/Contatti | `node --test apps/sito/test/*.test.mjs` | **20 pass, 0 fail** |
| K-1 | pagine a 390×844 e 1280×800 | `node node_modules/playwright/cli.js test --config apps/sito/playwright.config.ts` | **6 pass, 0 fail** |
| K-2 | core Launcher e pannello | `node --test apps/launcher/test/*.test.mjs` | **52 pass, 0 fail** |
| K-3 | tunnel nominato e origini ristrette | inclusi nei test Launcher (`relay`, `origini`, `api`) | **pass** |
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

**Non eseguita** la build reale con JDK 25: jar e frontend compilati non sono
stati prodotti in questa sessione; `jlink` non è nel PATH. Il codice del
comando è testato con dipendenze iniettate, non con i binari veri.

## 4. K-1 — sito

Coprono:

- OTP a 6 cifre, scadenza, tentativi, rate limit per IP/e-mail;
- attivazione, limite 3 dispositivi, stesso dispositivo non consuma un posto;
- `/api/dispositivo` per il Launcher: token senza e-mail, limite 3, 404 su kit
  inesistente;
- manifest firmato, download con Range, scadenza, firma manomessa, path fuori
  dal manifest;
- revoca, tunnel nominato idempotente, 503 senza configurazione Cloudflare;
- stile carta/inchiostro, nessun radius/blur/glow, nessuno stile o gestore
  inline (CSP), link e font locali, pagine a norma.

Playwright 390×844 e 1280×800: home, kit, guida, Privacy, Contatti, Crediti;
flusso di attivazione; link Launcher spento prima dell'attivazione; nessun
overflow orizzontale. Gli screenshot sono stati ispezionati a entrambe le
larghezze.

**Non eseguiti**: deploy su Cloudflare Pages, invio e-mail reale (Resend),
Turnstile reale. Mancano account, dominio, segreti e una site key. Le funzioni
in produzione falliscono chiuse, non fingono.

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

**Non eseguiti**:

- avvio del guscio Electron: serve un display e `npm install` in
  `apps/launcher` (Electron non è installato qui);
- download reale di `cloudflared` e tunnel reale: serve il binario e un account
  Cloudflare;
- prova su Windows/macOS/Linux reali del fullscreen e del secondo schermo.

Questi sono limiti dell'ambiente, non test falliti. Il codice del guscio è
scritto e `node --check` passa su tutti i file; non è stato visto girare.

## 6. K-3 — relay e prova sul campo

Testati con risposte simulate:

- tunnel nominato per kit, host stabile, token in `TUNNEL_TOKEN` e mai negli
  argomenti;
- attesa di `Registered tunnel connection`, timeout con processo fermato;
- `ALLOWED_ORIGINS` con solo loopback, tunnel e IP LAN, nessun `*`;
- il sito crea il tunnel una volta e lo riusa; senza configurazione risponde
  503.

**Prova sul campo non eseguita**: 20 telefoni (metà dati mobili), 40 round,
riavvio forzato del PC. Servono relay reale, telefoni e una serata. Procedura
per farla:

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
| build reale del kit | jar/frontend/JDK non nel PATH | `node scripts/mvn.mjs -DskipTests package`, `npm run build:prod`, JDK 25 |
| avvio Electron | nessun display/installazione | `npm install` in `apps/launcher`, PC Windows/macOS/Linux |
| 20 telefoni/40 round | nessun relay/telefoni | serata di prova, registro compilato |
| firma/notarizzazione | nessun certificato/account | procedura in `FIRMA-RILASCIO.md` |

Nessuna di queste voci è stata sostituita da una simulazione spacciata per
prova reale: dove non c'era il pezzo, il registro dice “non eseguita”.
