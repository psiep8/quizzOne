# Architettura di quizzOne

> **Versione di gioco 4.0.7 —  17 dicembre 2026.**

Questo documento descrive **come è fatto dentro** quizzOne: processi, confini,
chi possiede lo stato, come viaggiano eventi e dati, quali sono i limiti noti.
Il README racconta il gioco; qui c'è il progetto.

Versione di riferimento: **4.0.5**, 16 dicembre 2026. Se una frase
non combacia col codice, vale il codice.

---

## 1. Forma del sistema

Un solo processo backend e una sola build frontend servono tre superfici:

```mermaid
flowchart LR
  TV["TV · /tv"] <-->|STOMP + REST| BE["Spring Boot<br/>REST + WebSocket + H2/MySQL"]
  PHONE["Telefoni · /play"] <-->|STOMP + REST| BE
  ADMIN["Regia · /admin"] <-->|STOMP + REST| BE
  BE --> DB[("H2 su file<br/>o MySQL")]
  BE --> BANK["Banca domande<br/>JSON pre-generata"]
  BE --> MEDIA["Media locali<br/>audio, immagini, QR"]
  BE --> SPA["Angular SPA<br/>stessa origine"]
```

- **Una origine, nessun CORS in produzione**: il backend serve l'SPA compilata
  (`apps/frontend/dist/...`) e le API sotto lo stesso host. In sviluppo il proxy
  del server unificato fa la stessa cosa su `localhost:8080`.
- **Tre ruoli, un'applicazione Angular**: le route `/tv`, `/play`, `/admin` sono
  lazy e condividono modelli, servizi WebSocket e stili. Non ci sono tre
  applicazioni da compilare.
- **Il telefono non riceve mai la soluzione**: il payload di gioco contiene solo
  quello che serve a giocare. Le soluzioni e i punteggi critici restano nel
  backend o nella scena TV.

## 2. Frontend

```text
apps/frontend/src/app/
├── core/          environment, guardie, servizi di sessione, WebSocket
├── features/
│   ├── tv/        game.component, modalità TV, demo, classifica
│   ├── remote/    ingresso, prova del telefono, pulsantiere
│   ├── admin/     regia: conduzione, bonus, demo, diagnostica
│   ├── games/     una cartella per gioco (TV + regole + motore)
│   ├── bonus/     Karaoke, Sette e Mezzo, Caccia, Cavallo, Casino
│   ├── audio/     regia audio e mappa dei loop
│   └── caccia/    mappa e client del gioco in tempo reale
└── shared/        modelli, enum, scaletta, punteggi, manuale
```

**Stato e reattività.** Angular standalone con signal. Lo stato che arriva
dalla socket viene applicato in un unico punto; i componenti leggono signal e
non conservano copie parallele. La TV ha un `GameModeBase` per modalità: monta
il componente giusto, riceve lo stato, espone `getTimerValue()` e chiude il
round. Le regole di punteggio stanno in `shared/models/scoring-rules.ts`, la
scaletta in `shared/schedule.ts`, i tempi dichiarati in `game-timings.ts` (e
nelle costanti dei singoli motori quando sono locali).

**Sorgenti uniche.** Manuale, demo, tabella punti e schede stampate leggono gli
stessi dati: `SCORING_RULES`, `SCHEDULE`, `GAME_TIMINGS`. I test di copertura
falliscono se una modalità della scaletta non ha demo, manuale o punteggio.

**WebSocket.** `WebSocketService` apre STOMP nativo (niente SockJS nel client),
si iscrive a `/topic/game/{id}/status`, `/responses` e `/admin`, e pubblica su
`/app/game/{id}/answer`, `/status`, `/caccia`. La riconnessione usa backoff con
jitter; dopo il rientro chiede `/sync` e applica snapshot + eventi mancanti.
I token sono per ruolo: TV, regia e ogni telefono hanno una sessione separata.

## 3. Backend

```text
apps/backend/src/main/java/com/quizzone/
├── config/        sicurezza, WebSocket, forward SPA, CORS
├── controller/    REST + @MessageMapping, un controller per area
├── domain/        entità JPA: game, round, domande, categorie
├── dto/           payload di rete
├── reliability/   sessioni, stato, sync, prova pulsanti, idempotenza
├── repository/    Spring Data JPA
├── security/      filtro sessioni, origine, controllo segreto
└── service/       logica di gioco, banca domande, contenuti
```

**Confini.** I controller non calcolano punteggi: delegano a service e
`RoundScoreService`. La persistenza passa da repository; lo stato di gioco
voluminoso (tabelloni, checkpoint) è uno snapshot JSON versionato in
`StateBlobService`, così un refresh non richiede di ricostruire la partita.

**Sessioni.** `POST /games/{id}/session` emette un token per ruolo. Il token
viaggia in header su REST e come header STOMP; non ci sono cookie. Il segreto
di regia (`CONTROL_SECRET`, ≥ 32 caratteri) apre TV e admin. `ALLOWED_ORIGINS`
elenca le origini esatte ammesse; in produzione non è `*`.

**Idempotenza e recupero.** `IdempotencyService` deduplica le azioni ripetute
dopo un timeout di rete; `DeviceSessionService` tiene i dispositivi online;
`QuestionUsageService` evita di ripescare la stessa domanda nella serata.
`GameStateService` espone snapshot, versione ed eventi per `/sync`.

**Database.** In locale H2 su file, in servizio profilo MySQL. Le tabelle
principali sono partite, round, domande, categorie e sessioni. Il backup è
`npm run db:backup`, fuori dal repository. La banca domande è pre-generata in
JSON e versionata: 1.143 domande, 360 di Azzardo, 60 argomenti Bomba, 222
eventi Timeline.

## 4. Chi possiede lo stato

| Stato | Autorità | Note |
|---|---|---|
| Sessioni, token, ruoli | Backend | Un token per dispositivo |
| Round, scaletta, avanzamento | Backend | `schedule.ts` è la fonte della scaletta |
| Punteggi verificati | Backend | Arena, Timeline, Bomba, Sette e Mezzo, fiches Azzardo |
| Classifica | Backend + TV | Il server valida, la TV presenta |
| Presentazione della modalità | TV | Componente e tempi di scena |
| Input e timer locali | Telefono | Il server dà l'istante ufficiale dove serve |
| Domande e soluzioni | Backend | Mai nei payload dei telefoni |
| Prova dei pulsanti | Backend | Esito e latenza, senza dati personali |

Questa divisione è deliberata: la TV può permettersi stato di scena, il server
no. I casi in cui un timer è dichiarato dal client sono un limite noto, non un
dettaglio nascosto (elenco in `docs/archivio/fix/REGISTRO-V10.md`).

## 5. Ciclo di un round

```mermaid
sequenceDiagram
  participant A as Regia
  participant B as Backend
  participant T as TV
  participant P as Telefoni
  A->>B: PARTI / AVANTI
  B->>T: stato round + categoria
  T->>P: pulsantiera della modalità
  P->>B: risposta / prenotazione / fiches
  B->>T: evento e validazione
  T->>A: reveal, punti, classifica
  A->>B: PROSSIMA MANCHE o chiusura
```

1. La regia apre il round; la modalità è già fissata dalla scaletta, la
   categoria viene estratta.
2. La TV monta il componente della modalità e mostra tabellone, domanda e
   timer; i telefoni cambiano pulsantiera.
3. Le risposte arrivano via STOMP; il server valida dove serve.
4. Allo scadere del timer o alla fine delle manche la TV mostra il reveal. Nei
   giochi a voce la regia conferma giusto/sbagliato.
5. I punti entrano in classifica; lo snapshot viene salvato dopo ogni
   variazione.
6. Dopo i round 4, 12, 20, 28 e 36 parte la classifica rapida; dopo 8, 16, 24,
   32 e 40 quella dettagliata. I bonus occupano uno slot interno dell'atto e
   non consumano un numero di round.

## 6. Demo e manuale

- **Demo**: `features/tv/demo-scripts.ts` descrive le battute GUARDA / TOCCA /
  PUNTI per ogni gioco e bonus. La route `/demo/:key` monta i componenti veri;
  `e2e/demo-battute.spec.ts` cattura i fotogrammi in `docs/screens/demo/`.
- **Manuale**: `shared/manual/manual-content.ts` è la fonte delle schede; i due
  HTML in `docs/` sono impaginati a mano, ma le tabelle e le 19 schede sono
  generate (`docs:schede`, `docs:punteggi`) e controllate da `check:manuali`.
- **PDF**: `scripts/docs/pdf.mjs` stampa manuale e presentatore in colore e
  bianco e nero con Chromium. `docs:pdf:check` fallisce se i PDF sono vecchi.

## 7. Test

| Livello | Comando | Cosa copre |
|---|---|---|
| Unit frontend | `npm run test:frontend` | regole, signal, componenti, manuale, demo |
| Unit backend | `npm run test:backend` | service, sessioni, round, punteggi, API |
| Contratti documenti | `npm run check:docs`, `check:manuali`, `docs:punteggi` | numeri e foto allineati al codice |
| End-to-end | `npm run e2e:full` | partita vera multi-dispositivo, build development |
| Frame budget | `npm run e2e:frame` | nessun frame > 50 ms sulle scene TV |
| Caccia | `npm run caccia:test` | mappa e percorsi (richiede `shapely`, `Pillow`) |

L'end-to-end usa un backend jar e un frontend development: la build production
perde `window.ng` e i test statici non possono pilotare Angular.

## 8. Limiti noti

- La TV possiede parte dello stato di scena: un timer dichiarato dal client non
  è interamente verificabile dal server.
- Non esiste una prova automatica su rete reale con 20 telefoni; la prova con
  telefoni veri è manuale (`docs/SERATA-PROVA.md`).
- La suite frontend deve compilare per intero: un errore TypeScript in una spec
  ferma tutti i test.
- I controlli visivi di TV e telefono restano manuali.
- La dashboard di produzione non esiste: c'è la specifica in
  `docs/archivio/SPEC-DASHBOARD-BAR.md`, l'implementazione è rimandata.

## 9. Scelte e perché

- **STOMP nativo invece di SockJS**: una sola socket, riconnessione esplicita,
  meno strati da diagnosticare in sala.
- **H2 su file per la serata**: zero installazioni; MySQL quando serve un
  database gestito.
- **Snapshot JSON versionati**: il recupero dopo un refresh è più importante
  della normalizzazione perfetta dello schema.
- **Punteggi critici sul server**: un telefono compromesso non può inventarsi
  punti.
- **Un solo repository**: frontend, backend, e2e, script e documenti cambiano
  insieme e si verificano con un solo giro di comandi.
