# Rinomina tecnica — da `PubGame` a `quizzOne`

> **Eseguito** il 4 dicembre 2026 sul ramo `rename/quizzone`. Versione di gioco
> 3.9.1 — 3 dicembre 2026 (il numero si alza con la 4.0.0).
>
> Fatto: etichette, pacchetti JS (`quizzone`, `quizzone-fe`), backend
> (`com.quizzone`, `quizzone-be`), variabili `QUIZZONE_*`, chiavi browser
> `quizzone.*` con migrazione una tantum da `pubgame.*` in `main.ts`.
> **Non** rinominati: il nome del database MySQL `pub_game` (è un dato, non
> un'etichetta), i percorsi dei media, i nomi dei canali WebSocket, gli URL del
> repository esterno citati nei crediti e i documenti storici in `docs/archive/`.

Il nome visibile è già **quizzOne** ovunque (TV, telefono, documenti, sticker).
Restano identificatori tecnici nati come `PubGame`/`pub_game`/`pubgame`: si
cambiano **dopo** una serata stabile, in un ramo dedicato e in quattro passaggi
separati, ognuno con la sua verifica. Nessun passaggio tocca le regole di gioco.

## Perché a pezzi

Un rename globale in un colpo solo rompe tre cose invisibili: le sessioni dei
telefoni già aperte (chiavi in `localStorage`), i volumi con le foto e i media
(percorsi su disco) e i comandi di avvio documentati. Quattro passaggi piccoli
si annullano uno per uno; un `sed` su tutto il repository no.

## Passaggio 1 — solo etichette, nessun identificatore

| Cosa | Prima | Dopo |
| --- | --- | --- |
| Testi in build, log, schermata versione | `PubGame` | `quizzOne` |
| Nome del pacchetto Docker | `pub-game` | `quizzone` |

Verifica: `npm test`, `ng build`, avvio Docker, nessuna differenza di comportamento.

## Passaggio 2 — pacchetti JavaScript

| Cosa | Prima | Dopo |
| --- | --- | --- |
| Radice | `pub-game` | `quizzone` |
| Frontend | `pubgameFE` (cartella `apps/frontend`) | `quizzone-fe` |
| Script | `--workspace pubgame-fe` | `--workspace quizzone-fe` |

Verifica: `node scripts/versione.mjs --check` (il lock ha tre punti con la
versione), `npm ci` da zero in una cartella temporanea, `npm test`, `ng build`.
Attenzione: `package-lock.json` va rigenerato, non modificato a mano.

## Passaggio 3 — backend

| Cosa | Prima | Dopo |
| --- | --- | --- |
| `groupId`/`artifactId` | `com.pub_game_be` / `pub_game_BE` | `com.quizzone` / `quizzone-be` |
| Pacchetto Java | `com.pub_game_be` | `com.quizzone` |
| Jar | `pub_game_BE-<versione>.jar` | `quizzone-be-<versione>.jar` |

Il rename del pacchetto Java è meccanico (cartelle + `package` + import) ma tocca
~200 file: si fa con uno script, si controlla con `mvn -q -DskipTests compile` e
poi `npm run test:backend` (283 test). `apps/backend/start-8090.cmd` e il
`Dockerfile` citano il nome del jar: vanno aggiornati nello stesso commit.

## Passaggio 4 — dati e sessioni

| Cosa | Prima | Dopo | Rischio |
| --- | --- | --- | --- |
| Chiavi browser | `pubgame.*` | `quizzone.*` | un telefono già aperto perde la sessione: migrare leggendo la chiave vecchia una volta e riscrivendola |
| Variabili | `PUBGAME_TAG` | `QUIZZONE_TAG` | aggiornare script, Docker e documenti insieme |
| Volumi | `data/photos`, `data/media` | invariati | **non rinominare**: sono dati della serata, non codice |

Verifica: telefono reale che ricarica la pagina a metà partita (la sessione
riprende), TV che ricarica, partita nuova da zero.

## Cosa non si rinomina

- **Percorsi dei media** (`/media/music/...`, `questions/...`): sono citati nelle
  banche e nelle cache; cambiarli non porta alcun vantaggio.
- **Nomi dei canali WebSocket** e delle azioni: sono protocollo, non branding.
- **Documenti storici** in `docs/archive/`: si lasciano come sono, sono verbali.

## Esito

Tutti e quattro i passaggi sono stati applicati in un colpo solo sul ramo
`rename/quizzone` (270 file riscritti), con `mvn test`, `ng build`,
`check:docs`, `check:versione` e `audit:banche --ci` dopo. La migrazione delle
chiavi sta in `apps/frontend/src/main.ts`: un telefono aperto a metà serata
ritrova sessione, tema e foto.

## Ordine consigliato

1. Passaggio 1 (mezz'ora, rischio basso).
2. Passaggio 2 + 3 insieme (mezza giornata, rischio medio).
3. Passaggio 4 solo con una serata di prova davanti.

Dopo ogni passaggio: `npm test`, `npm run test:backend`, `ng build`, tag locale
(`git tag -a v<versione> -m "quizzOne <versione>"`), nessun push senza richiesta.
