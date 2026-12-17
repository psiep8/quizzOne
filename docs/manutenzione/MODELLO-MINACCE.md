# Modello delle minacce — quizzOne 4.0.5

Uso previsto: una serata locale (pub/casa) con una TV, un PC di regia e i
telefoni dei partecipanti sulla stessa rete o dietro tunnel dedicato. Non è un
servizio pubblico multi-tenant con utenti non fidati.

## Chi partecipa

| Attore | Fiducia | Cosa può fare |
| --- | --- | --- |
| Telefono partecipante (`REMOTE`) | Bassa | Registrarsi con un nome, inviare risposte/azioni proprie, leggere lo stato e il proprio topic Caccia. |
| TV schermo (`TV` senza segreto) | Bassa | Vedere lobby/stato sanitizzato, sincronizzarsi e stare in ascolto STOMP in sola lettura. |
| TV regia (`TV` con `X-Control-Secret`) | Alta | Comandare round, leggere soluzioni e stato completo. |
| Admin/regia (`ADMIN`, segreto o codice a 6 cifre) | Alta | Comandare round, espellere, resettare, gestire foto. |
| Rete locale / Wi-Fi ospite | Non fidata | Vedere traffico HTTP/WS in chiaro se il server è esposto in HTTP; può inviare richieste dirette. |
| Sito/kit (Cloudflare Pages Functions + R2/KV) | Separato | Distribuire Launcher/kit con OTP e URL firmati; non conserva dati di gioco. |

## Cosa protegge

- **Soluzioni e contenuti dei round**: il server toglie `correctAnswer`,
  `correctIndex`, `solution`, `explanation` e i campi Musica dai payload
  `status`/`sync`/`diagnostics` per telefoni e TV senza regia; lo snapshot
  completo resta a `ADMIN`/TV con segreto.
- **Autorizzazione alle API**: `SessionAuthenticationFilter` chiude senza
  sessione tutto ciò che non è un asset pubblico o una rotta dichiarata;
  verifica che la partita della sessione coincida con quella della URL; limita
  `REMOTE` a una whitelist di GET/POST e al proprio nome; limita la TV senza
  regia alla sola lettura (nessun checkpoint, bonus, classifica Caccia o mano
  Sette e Mezzo); riserva la regia a `ADMIN`/TV con segreto.
- **Canale STOMP**: handshake autenticato con token di sessione, whitelist di
  azioni per ruolo (le azioni di regia non sono inviabili da un telefono e le
  azioni TV solo da una TV con segreto), controllo del nome squadra,
  destinazioni `/app` e `/topic` consentite, blocco del topic admin ai non
  ADMIN, blocco di `/topic/.../responses` ai telefoni, topic Caccia privato
  solo alla squadra, limite payload 256 KB, `Origin` ammesso solo se in
  `ALLOWED_ORIGINS`.
- **Rate limit applicativo** (MT-B18): token bucket per sessione/IP su REST
  (`429` con `Retry-After`), per sessione su messaggi STOMP (SEND/SUBSCRIBE),
  per apertura socket e massimo 8 socket contemporanee per token; configurabile
  in `game.rate-limit`.
- **Abbinamento regia**: codice a 6 cifre monouso, TTL 5 minuti, massimo 5
  tentativi poi blocco di 1 minuto; il codice si genera solo da TV con segreto
  o con `X-Control-Secret`. Confronto del segreto a tempo costante
  (`MessageDigest.isEqual`), segreto letto solo da header e mai loggato.
- **Dati e upload**: foto selfie limitate a 8 MB, verifica dei magic byte
  (niente SVG/HTML), nome file ridotto a slug senza traversal, upload di un
  telefono consentito solo per la propria squadra; lettura file pubblica solo
  per poster, percorso su disco `/path` riservato a regia.
- **Segreti e dipendenze**: nessun segreto di produzione nel repository;
  `.env.example` vuoto; storia controllata con gitleaks (solo hit generici di
  test); dipendenze npm root senza vulnerabilità note, backend senza
  vulnerabilità OSV, Electron/Pillow da aggiornare (backlog).
- **Sito, kit e Launcher**: OTP e-mail con hash e scadenza 15 minuti, massimo 5
  tentativi, rate limit per IP/e-mail/kit, Turnstile verificato lato server,
  token dispositivo e URL di download firmati HMAC con scadenza, path di
  download limitato al manifest, tunnel nominato limitato all'hostname del kit,
  verifica sha256 dei file nel Launcher, token non scritti nei log/diagnostica.

## Cosa NON protegge (residuo accettato o noto)

- **Rete locale in HTTP**: chi è sulla stessa rete può vedere il traffico HTTP
  del gioco (non ci sono dati personali oltre ai nomi scelti dai giocatori);
  per un'esposizione esterna serve TLS (tunnel/reverse proxy), che non è
  configurato dal backend.
- **Segreti condivisi**: chi conosce `CONTROL_SECRET` o il token di una
  sessione `ADMIN`/TV regia ha gli stessi poteri della regia (token bearer senza
  secondo fattore; nessuna protezione da replay dei comandi admin nelle stesse
  condizioni di rete). Il segreto di regia va cambiato per ogni serata.
- **Rate limit in memoria**: i limiti REST/STOMP contano per processo e si
  azzerano a un riavvio; dietro un reverse proxy l'IP anonimo è quello del
  proxy (le sessioni autenticate restano per token). Il pairing ha comunque
  il proprio blocco dopo 5 errori.
- **Foto e nomi visibili**: le foto dei tavoli e la classifica sono pubbliche
  per partita (servono al poster aperto senza sessione); un selfie caricato
  resta sul disco del server in `data/photos` finché la regia non lo cancella.
  Nomi squadra e foto sono visibili a chiunque conosca l'ID partita sulla rete.
- **Sito/kit**: un URL di download firmato è riutilizzabile entro i 15 minuti
  e non è legato al singolo percorso (il percorso è comunque limitato al
  manifest); un dispositivo revocato perde l'accesso ai download successivi ma
  non cancella file già scaricati. La verifica Turnstile e i rate limit
  dipendono dalle quote Cloudflare/KV configurate in produzione.
- **Fornitori esterni**: Wikipedia, iTunes/Apple Music, TMDB, Nominatim e
  Pexels vengono chiamati dal server con host fissi (nessun SSRF verso host
  arbitrari); la disponibilità di un round con media dipende da quei servizi
  (esiste il fallback locale/itunes per la Musica). Le eventuali chiavi API
  (TMDB/Groq) non sono nel repository e vanno gestite come segreti.
- **Dati utente**: non ci sono account, e-mail o dati personali nel backend di
  gioco; i nomi squadra e i token di sessione restano in memoria/H2 locale e
  nel `localStorage` dei dispositivi. Il sito conserva l'e-mail solo come hash
  nelle chiavi KV e non la restituisce al browser.
