# Report codice morto e pulizia (FASE 4)

Data: 16 dicembre 2026. Regola applicata (§4.1): si rimuove solo ciò che ha
evidenza completa di zero riferimenti in codice, test, configurazione e
documenti; i dubbi restano in `CANDIDATI.md` e non vengono toccati.

## Prima della pulizia

| Strumento | Risultato |
| --- | --- |
| knip (`--workspace apps/frontend`) | 5 file orfani, 2 dipendenze + 1 devDependency inutilizzate, 29 export e 49 tipi non usati |
| madge | 304 file, 0 cicli |
| jscpd | 529 cloni, 5.014 righe duplicate (4,27%) |
| ESLint | 24 errori, 28 warning |
| stylelint | 59 segnalazioni in 10 file (58 selettori duplicati, 1 proprietà) |
| PMD | 37 violazioni in 17 file |
| SpotBugs | 114 segnalazioni (6 priorità 1, 73 `EI_EXPOSE_REP*`) |
| tsc `--noUnusedLocals --noUnusedParameters` | import e variabili non usati rilevati |

## Rimosso (con evidenza)

### File interi

- `apps/backend/src/main/java/com/quizzone/service/QuestionGeneratorService.java`
  (591 righe): zero riferimenti in codice, test e config; già segnalato in
  `docs/archivio/CODICE-NON-USATO.md`. I 4 finding Semgrep `weak-random` erano
  in questa classe non raggiungibile.
- `apps/frontend/src/app/features/bonus/sette-e-mezzo/sette-e-mezzo-table.component.ts`
- `apps/frontend/src/app/shared/components/sent-state/sent-state.component.ts`
- `apps/frontend/src/sw.js` (service worker manuale; il progetto usa Angular
  service worker generato dal build)
- `apps/frontend/public/assets/audio/pitch-shift-worklet.js` (worklet audio non
  referenziato da nessun componente)

### Metodi privati e import

- `PartyGameService.configPayload(String, int)` — metodo privato senza chiamate.
- `QuestionBankService.difficultyRank` e `QuestionBankService.round1` — privati
  senza chiamate.
- 15 import inutilizzati in 9 file Java (`QuizzOneBeApplication`, `GameController`,
  `QuestionOption`, `QuestionOptionRepository`, `QuestionRepository`,
  `AzzardoMediaService`, `BombaService`, `CacciaService`, `PhotoStoreService`).

### Dipendenze

- Frontend: `@angular/pwa`, `sockjs-client`, `@types/sockjs-client` — il client
  STOMP usa WebSocket nativo; rimossi con `npm uninstall ... --workspace quizzone-fe`.
- Radice: `madge@8.0.0` rimosso dalle devDependencies (il suo peer
  `typescript@^5.4.4` bloccava `npm install`/`npm ci` con TypeScript 6; madge
  resta eseguibile con `npx madge@8.0.0` per le verifiche dei cicli).
- Radice: aggiunto `vite@^8.4.4` come devDependency: è il peer obbligatorio di
  `vitest@5.1.2` (usato da `ng test`); senza, dopo la pulizia npm non lo
  installava più a livello root e `test:frontend` falliva con «vitest package
  was not found». `npm install` senza `--legacy-peer-deps` ora termina con 0
  vulnerabilità.

### Non rimosso (dubbio o falso positivo)

- `apps/frontend/proxy.conf.mjs`: knip lo segnala orfano, ma è referenziato da
  `apps/frontend/angular.json` (`proxyConfig`). **Non cancellare.**
- Loop audio non mappati (`loop/gioco-cavallo.m4a`, `gioco-sette-e-mezzo.m4a`,
  `gioco-casino.m4a`): restano in `CANDIDATI.md` (MT-C01).
- Script Caccia `catture-luoghi.mjs`, `anteprime.py`: in `CANDIDATI.md` (MT-C02).
- Export e tipi non usati: knip dopo la pulizia ne segnala 67 export e 48 tipi
  (il conteggio varia con il set di entrypoint; sono per lo più tipi di
  supporto e costanti di test). Non rimossi in blocco perché richiedono una
  verifica caso per caso su template/test; voce in `BACKLOG.md` (MT-B26).

## Dopo la pulizia

| Controllo | Risultato |
| --- | --- |
| knip (`--workspace apps/frontend`) | 1 file orfano (`proxy.conf.mjs`, falso positivo), 67 export e 48 tipi non usati (vedi sopra) |
| Dipendenze frontend inutilizzate | 0 |
| `npm install --package-lock-only` | exit 0, 0 vulnerabilità |
| `npm run build:prod` | verde (14,8 s; solo warning budget CSS e moduli CommonJS già noti) |
| `npm run test:frontend` | 123 file passati, 1 saltato; 1336 test passati, 2 saltati |
| `npm run test:backend` (senza test nuovi FASE 3/2) | da confermare nella passata finale FASE 7; i test mirati FASE 3 passano |
| ESLint | 24 errori, 28 warning (invariati: sono regole di stile, non codice morto) |
| stylelint | 59 segnalazioni (invariate: selettori duplicati in CSS, voce di backlog) |

## Note

- Il conteggio knip degli export è cresciuto rispetto alla baseline perché la
  rimozione di `sw.js`/worklet e delle dipendenze PWA cambia il grafo degli
  entrypoint; non è un peggioramento del codice.
- `docs/archivio/CODICE-NON-USATO.md` resta come archivio storico.
- `npm run build:backend` e i test backend completi vengono eseguiti nella
  passata finale (FASE 7); il primo build dopo la pulizia è verde.
