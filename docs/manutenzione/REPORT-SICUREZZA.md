# Report sicurezza (FASE 3)

Data: 16 dicembre 2026. Ambito: backend Spring Boot 4.2.0 (`apps/backend`),
client Angular (`apps/frontend`), sito/Pages Functions e Launcher. Nessuna
modifica alla produzione; i controlli attivi sono stati fatti solo su backend
locale con DB e segreti usa-e-getta. Il modello delle minacce è in
`MODELLO-MINACCE.md`.

## Metodo e strumenti

| Attività | Esito |
| --- | --- |
| Revisione statica mirata di `SessionAuthenticationFilter`, `SecurityConfig`, `WebSocketConfig`, `GameWebSocketController`, `ReliabilityController`, `PhotoController`, `CacciaController`, `CacciaGeocoderService`, `E2eBonusController`, `CelebrityImageService`, `AppleMusicCuratorService`, `TMDBImageService`, `RestTemplateConfig` | 4 correzioni di sicurezza applicate |
| Revisione sito/relay (`apps/sito/functions/_lib/core.js`, `_lib/tunnel.js`, API `request-code/activate/download/launcher/manifest/tunnel/dispositivo/revoke`, `_middleware.js`) e Launcher (`src/archivio.mjs`, `catalogo.mjs`) | punti verificati: OTP hash/TTL/limite tentativi, rate limit, Turnstile, HMAC download con scadenza, tunnel limitato all'host del kit, sha256 nel Launcher; residui in backlog |
| Test di regressione | `PhotoControllerTest` 3/3, `WebSocketConfigTest` 8/8, `SessionAuthenticationFilterTest` 7/7, nuovo `EndpointSecurityMatrixTest` 1/1: **19/19 verdi** |
| Probe locale HTTP+STOMP+CORS+WebSocket (`scripts/security/verifica-locale.mjs`) | **64/64 PASS, 0 FAIL** dopo le correzioni; JSON in `docs/manutenzione/strumenti/verifica-sicurezza.json` |
| `npm audit` | 0 vulnerabilità |
| OSV-Scanner 2.7.1 sui sorgenti tracciati | 265 record (Pillow 12.0.0 200, Electron 38.8.6 62, css-what 3 3); da valutare/aggiornare, MT-B20 |
| gitleaks 8.30.1 sulla storia | 373 hit `generic-api-key`, tutti token di test/simulazione; nessuna regola ad alta affidabilità |
| Semgrep 1.189.0 | 4 finding `weak-random` in `QuestionGeneratorService`, classe non raggiungibile rimossa in FASE 4 |
| OWASP ZAP | **non eseguito**: Docker installato ma daemon non attivo; sostituito dal probe locale |
| FindSecBugs 1.14.0 | tentato via CLI `-Dspotbugs.plugins`: plugin non caricato nel XML; SpotBugs 4.10.5 base eseguito (MT-B23) |

## Rilievi e correzioni

| # | Severità | Rilievo | Correzione applicata | Evidenza |
| --- | --- | --- | --- | --- |
| 1 | **Alta** | `POST /games/{id}/photos` consentiva a una sessione `REMOTE` di caricare un selfie per una squadra diversa dalla propria (parametro `team` non confrontato con la sessione). | `PhotoController.upload`: se la sessione è `REMOTE`, lo slug della squadra deve coincidere con `playerName` della sessione; la regia resta libera. Slug normalizzato. | `PhotoControllerTest` (3 test), probe: upload proprio 200, upload altra squadra 403, path traversal 403. |
| 2 | **Alta** | `GET /games/{id}/photos/{team}/path` era pubblico e restituiva il percorso assoluto sul disco del server; `SessionAuthenticationFilter` lo escludeva dal controllo sessione. | Rotta `/photos/{team}/path` rimossa dalle eccezioni pubbliche: richiede sessione; `REMOTE` riceve 403, `TV` senza regia 403, regia/ADMIN 200. Restano pubblici solo `GET /photos` e `GET /photos/{team}/file`. | `SessionAuthenticationFilterTest` aggiornato; probe: 401 senza token, 403 al telefono, 200 alla regia. |
| 3 | **Media** | Un telefono `REMOTE` poteva sottoscrivere `/topic/game/{id}/responses` e ricevere indice risposto e tempo di risposta di tutte le altre squadre (contenuto non necessario al telefono). | `WebSocketConfig`: sottoscrizione a `/responses` consentita solo a `TV`/`ADMIN`; il client `web-socket.service.ts` non sottoscrive più `/responses` quando il ruolo è `REMOTE`; `ws-load.mjs` misura l'eco sulla socket TV/regia. | `WebSocketConfigTest` (8 test), probe: rifiuto `ACCESS_DENIED — Sottoscrizione non consentita`; `ws-load` 60 consegne su 60. |
| 4 | **Media** | Chiave Pexels hardcoded come default in `CelebrityImageService` e `application.yml` (fallback immagini celebrità). Il fallback non era più usato e la chiave era nel repository. | Rimosse chiave, configurazione `pexels` e i metodi morti `getImageUrl`/`getFallbackImageUrl`/`buildFallbackMap`; restano i provider configurati da variabili d'ambiente. | `git grep` senza occorrenze; MT-B22: ruotare la chiave se era reale. |
| 5 | **Bassa** | Mancavano `Content-Security-Policy` e `Referrer-Policy` nelle risposte. | Aggiunti in `SecurityConfig`: CSP restrittiva (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'self'`, `base-uri 'self'`, `form-action 'self'`, `connect-src 'self' ws: wss:`, ecc.) e `Referrer-Policy: strict-origin-when-cross-origin`. | Probe: header presenti e conformi; HSTS assente su HTTP (atteso, si invia solo su HTTPS). |
| 6 | Difesa in profondità | Non esisteva un test che impedisse l'apertura di nuovi endpoint REST senza sessione. | Nuovo `EndpointSecurityMatrixTest`: scopre tutti gli handler `@RestController`/`@Controller`, li passa nel filtro senza sessione e fallisce se un endpoint non dichiarato pubblico passa o se un pubblico dichiarato viene chiuso. | 1 test verde; include `GET /games/1/photos/1/path` e `PUT /categories/1` come casi chiusi. |

Dettaglio delle verifiche del probe (64 controlli): header di sicurezza; rotte
pubbliche; 401/403 per ruolo; IDOR tra partite; `arena-question` di un'altra
squadra; abbinamento a 6 cifre monouso con blocco dopo 5 tentativi e 429;
heartbeat/disconnect senza sessione; E2E senza/con segreto errato; upload foto
(PNG vero, non immagine 400, altra squadra 403, traversal); CORS; handshake
WebSocket con Origin ammesso/negato; `/h2-console` e `/actuator` non esposti;
JSON malformato senza stack trace; STOMP senza token, azioni TV da REMOTE,
topic admin, `/responses`, altra partita, Caccia altrui, nome altrui, azione
sconosciuta, JSON rotto, payload >256 KB (close 1009), TV non regia che comanda
il round, ADMIN che invia `answer`, pubblicazione su `/topic`; sottoscrizioni
legate e reset sessione ADMIN.

## Mappa endpoint × ruolo

Il filtro applica una whitelist esplicita (§ `SessionAuthenticationFilter`);
tutto ciò che non è elencato è chiuso. `EndpointSecurityMatrixTest` verifica
che l'inventario reale dei controller resti coerente.

| Superficie | Pubblico (senza sessione) | `REMOTE` (telefono) | `TV` senza regia | `TV` regia / `ADMIN` |
| --- | --- | --- | --- | --- |
| Pagine e asset | `/`, `/tv`, `/play`, `/admin`, `/basket`, `/bonus-preview`, `/selfie`, `/poster`, `/diplomi`, `/media/**`, asset statici, `/manifest.webmanifest`, `/ngsw.json`, `/ngsw-worker.js`, `/icons/**`, `/assets/**`, `/p/**`, `/bonus-preview/**`, `/sim-*.html`, `/quad.html` | — | — | — |
| Salute e dati pubblici | `GET /health`, `GET /games/active`, `GET /games/{id}/leaderboard`, `GET /games/{id}/photos`, `GET /games/{id}/photos/{team}/file`, `GET /games/{id}/diagnostics` (senza eventi se senza sessione), `GET /categories`, `GET /categories/admin`, `GET /karaoke/pronostico` | — | — | — |
| Sessioni | `POST /games/{id}/session` (REMOTE libero; TV solo schermo senza segreto; TV regia/ADMIN con segreto o codice), `POST .../session/heartbeat`, `POST .../session/disconnect`, `POST /pairing-code` (verificata nel controller) | lettura propria sessione e heartbeat/disconnect | come pubblico + heartbeat/disconnect | tutto, incluse sessioni TV/ADMIN con segreto o pairing |
| Gioco REST | — | `GET sync`, `arena-question` (solo proprio `playerId`), `bomba/state` (solo proprio `player`), `speed-rush/task`, `basket/state`, `button-test/me`, `quiz/answers`, `caccia/state` (solo propria squadra); `POST arena-answer`, `timeline-answer`, `time-buzzer/stop`, `bomba/pick`, `speed-rush/answer`, `basket/shot`, `button-test/step`, `button-test/ping`, `quiz/answer`, `photos` (solo propria squadra) | `GET sync`, `diagnostics` (sanitizzato), `pairing-code` (dal controller: 401/403), `caccia/state`, `button-test`, `bonus-entrance`, `round-scores`; `POST heartbeat`, `disconnect` (nessuna apertura/chiusura round, nessuna soluzione; dal 17/12 nessuna scrittura di checkpoint: MT-B19) | Tutto il resto: `/state`, `/reset`, apertura/chiusura round, `/round`, comandi regia, storici, pairing-code, photo `/path`, `/e2e/**` (richiede anche `X-Control-Secret`), ecc. |
| WebSocket | handshake `/ws-quizzone` (Origin in `ALLOWED_ORIGINS`), `OPTIONS` | solo dopo CONNECT con token valido: `/app/game/{id}/status` con azioni proprie, `/topic/game/{id}/status`; niente `/responses`, niente topic admin, niente Caccia altrui, niente `/topic` in publish | come REMOTE ma con proprie letture; azioni round negate | tutte le destinazioni ammesse dalla whitelist azioni (`ADMIN_*`, `ROUND_ENDED`, ecc.), `/topic/game/{id}/responses`, admin e Caccia |

`POST /games/{id}/photos` è pubblico nel filtro (necessario al primo caricamento
del telefono) ma il controller richiede comunque una sessione valida per la
partita e applica il controllo squadra; senza token il controller rifiuta.

## Residui e backlog

Non corretti in questa fase perché non critici o accettati per la serata
locale (dettagli e passi in `BACKLOG.md`):

- **MT-B18** — **corretto il 17/12**: rate limit REST/STOMP con token bucket
  per sessione, IP anonimo, messaggi STOMP e socket per token
  (`RateLimitService`, `RestRateLimitFilter`, `WebSocketConfig`); 429 con
  `Retry-After` sul REST, `AccessDeniedException` su STOMP.
- **MT-B19** — **corretto il 17/12**: una sessione `TV` senza segreto resta in
  sola lettura;   `tv-state`, `bonus-state`, `caccia/scoreboard` e
  `sette-mezzo-state` richiedono una TV di regia (403 `tv-regia-required`);
  anche le azioni STOMP `TV_ACTIONS` sono riservate alla TV di regia.
- **MT-B20** — OSV: Electron 38.8.6 e Pillow 12.0.0 da valutare/aggiornare.
- **MT-B21** — URL download kit riutilizzabile 15 minuti (limitato al manifest).
- **MT-B22** — chiave Pexels rimossa: ruotare se era reale.
- **MT-B23** — FindSecBugs non caricato via CLI.
- **MT-B24** — MySQL locale con `root/root`.
- **MT-B27** — H2 dopo crash: `POST /games` può collidere sull'identità (vedi
  `REPORT-FLUSSI.md` e backlog).
- Rischio residuo accettato: HTTP in chiaro sulla rete locale (nessun TLS
  integrato), token bearer di regia senza secondo fattore, foto selfie visibili
  a chi conosce l'ID partita, link di download del kit riutilizzabile nella
  finestra; modello completo in `MODELLO-MINACCE.md`.
