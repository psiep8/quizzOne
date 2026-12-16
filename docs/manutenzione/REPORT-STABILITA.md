# Report stabilità e tecnica (FASE 6)

Data: 16 dicembre 2026. Verifiche locali, nessuna produzione modificata.

## Perdite di memoria, timer, listener

- **Backend**: schedulatori in `BombaService` (`ScheduledExecutorService`, 4
  thread) e `CacciaService` (2 thread) hanno `@PreDestroy` con
  `shutdownNow()`; `WebSocketConfig` crea un `ThreadPoolTaskScheduler` gestito
  da Spring (chiuso dal contesto); `HealthController` e i controller non
  creano thread propri. Nessun `new Timer` o executor non gestito trovato con
  `rg`.
- **Frontend**: `ReliabilityService` e `WebSocketService` sono singleton di
  radice; i loro timer (`heartbeatTimer`, `retryTimer`) vengono azzerati nei
  percorsi di stop/cambio sessione; listener `visibilitychange`/`online`
  installati una sola volta per singleton (vita = pagina). `AdminComponent`
  azzera `diagTimer`, `buttonTestTimer`, `stateRetry`, `pairingAutoTimer` in
  `ngOnDestroy`; `AudioService`/`AudioEngine` rimuovono i listener di sblocco;
  i componenti di gioco con timer usano `DestroyRef`/`ngOnDestroy`
  (`Karaoke`, `Caccia`, `Azzardo`, `Attesa`).
- **Osservazione**: i listener di `document`/`window` in
  `WebSocketService.armWakeUp` non vengono rimossi se il servizio viene
  distrutto (non accade in pratica: singleton root); eventuale pulizia in
  `DestroyRef` è un miglioramento, non un leak osservato.
- **Errori**: nella scansione delle 18 schermate axe e nelle 26 schermate
  `screens.mjs` zero `pageerror`/errori console; zero errori espliciti nelle
  2092 azioni della serata simulata; log backend senza `ERROR` durante le
  prove (solo `WARN` attesi di accessi negati e finestre scadute).

## Spegnimento ordinato

- Aggiunto in `application.yml`:
  `server.shutdown: graceful` e
  `spring.lifecycle.timeout-per-shutdown-phase: 20s` (chiude le richieste in
  corso prima di fermare il datasource).
- **Limite**: su Windows il test di arresto usa `taskkill` (terminazione
  forzata); lo spegnimento ordinato con SIGTERM va verificato in Linux/Docker
  o con Ctrl+C reale. Il salvataggio H2 su file è stato verificato con
  `restart-check` dopo `kill -9` (vedi `REPORT-FLUSSI.md`): partita, punteggi
  e `seq` sono identici dopo il riavvio.

## Health check

- `GET /health` (pubblico, senza sessione) risponde
  `{"status":"ok","time":…,"timeScale":…}`; usato da `docker-compose.yml`
  (healthcheck) e dai probe (`verifica-locale`, `restart-check`, soak).
- **Limite**: l'endpoint non esegue una query al DB; un DB bloccato darebbe
  comunque 200. Miglioramento proposto in backlog? Non aggiunto perché
  cambierebbe il contratto pubblico del health check; da valutare.
- `GET /actuator` e `/h2-console` non sono esposti (404, verificato dal probe
  sicurezza).

## Backup e ripristino provati

1. Copiato il DB H2 reale di sviluppo (sola lettura, `apps/backend/data/quizzone.mv.db`,
   15,1 MB) in una cartella temporanea isolata, senza toccare l'originale.
2. Eseguito `scripts/backup-db.mjs` dalla cartella temporanea:
   `backups/quizzone-2026-12-16T14-58-29.mv.db` (15,1 MB) creato, exit 0.
3. Copiato il backup in `restore/quizzone.mv.db` e avviato il backend con
   `SPRING_DATASOURCE_URL` su quel file (porta 18092): `/health` 200,
   `/games/active` → partita #9, sessione ADMIN creata, `GET /games/9/state`
   200 con `status=RUNNING`, `roundType=MUSIC`, `seq=1`, `version=2`.
   **Ripristino riuscito**: la partita salvata riprende.
4. **Correzione allo script**: `scripts/backup-db.mjs` cercava solo
   `quizzone.mv.db`/`sim-run.mv.db`; ora sceglie il `*.mv.db` più recente in
   `apps/backend/data` e accetta `--source=percorso` (o `DB_FILE`), così
   funziona anche con `quizzone-prod.mv.db` e `quizzone-test-night.mv.db`.
   `npm run db:backup -- --list` resta disponibile.

## Migrazioni e profili

- Schema gestito da Hibernate `ddl-auto: update`: i riavvii ripetuti sullo
  stesso DB (probe, restart-check, restore) non hanno prodotto errori di
  migrazione né perso dati. Non esiste uno strumento di migrazione versionata
  (Flyway/Liquibase): per cambi di schema distruttivi futuri servirà una
  strategia dedicata.
- Profili presenti:
  - default (`application.yml`): H2 file `./data/quizzone`, porta 8080;
  - `test-night`: H2 `./data/quizzone-test-night`, log DEBUG;
  - `prod`: H2 `./data/quizzone-prod`, errori senza stack trace/messaggi;
    avvio verificato il 16/12 con `--spring.profiles.active=prod` su porta
    18092 e DB temporaneo: profilo attivo, `/health` 200, `/games/active`
    `{"gameId":1}`, risposta 401 senza stack trace né dettagli interni;
  - `mysql`: MySQL locale con `root/root` hardcoded (MT-B24, solo sviluppo).
  - `CONTROL_SECRET` e `ALLOWED_ORIGINS` arrivano da variabili d'ambiente; in
    produzione un segreto mancante/corto non abilita la regia (i test JUnit e
    il probe lo verificano).
- `application-mysql.yml` non usa variabili d'ambiente per host/utente/password:
  voce MT-B24; non usato nella serata locale H2.
- Avvio backend locale: `/health` 200 dopo **5–7 s** dall'avvio del jar
  (misurato in 3 riavvii); dev server Angular pronto in **≈9 s**.
- **Dockerfile**: multi-stage (Node 26.15 build frontend → Maven/Temurin 25
  build backend → `eclipse-temurin:25-jre-noble` runtime), utente non-root
  `10001:10001`, `JAVA_OPTS=-XX:MaxRAMPercentage=75.0`, volume `/app/data`,
  `npm ci` ora funziona senza `--legacy-peer-deps` grazie alla pulizia
  dipendenze. **Non costruito**: daemon Docker non attivo in questa macchina
  (`docker info` → pipe assente), come per ZAP; verifica immagine rimandata.

## Versione, pacchetto, soak

- Versione: `VERSION` e `check:versione` confermati in FASE 7 (4.0.5 in
  11 file).
- Bundle attese: 24,0 KB gzip su budget 25,0 KB (`check:bundle` OK).
- Soak breve: 450 round × 20 socket in 26,7 minuti, 9 000/9 000 consegne,
  0 persi/doppioni, `errorFrames` 0, `serverErrors` 0, RSS 330→386→349 MB,
  handle 495→902→638, 0 `ERROR`/`Exception` nel log backend. Dettagli in
  `REPORT-FLUSSI.md` (sezione Soak breve) e `strumenti/soak.json`.
