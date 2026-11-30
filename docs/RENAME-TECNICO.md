# Rinomina tecnica — il piano, non l'esecuzione

> **Versione di gioco 3.2.0 — 30 novembre 2026.**

Il nome del prodotto è **quizzOne**. I documenti lo dicono, ma gli
identificatori tecnici portano ancora il nome vecchio: `pubgame`, `pub_game`,
`PUBGAME_TAG`. Questo file è **solo il piano**: nulla è stato rinominato, perché
tre di queste stringhe toccano dati o il server che proietta e vanno cambiate
con una finestra di fermo, non in un commit di passaggio.

## Stato del remote (verificato il 30/11/2026)

Il repository GitHub **è già rinominato**: `git remote -v` risponde
`https://github.com/psiep8/quizzOne.git` (fetch e push), e l'API risponde `200`
con `"full_name": "psiep8/quizzOne"`. Il vecchio indirizzo
`psiep8/pub_game_FE` viene reindirizzato da GitHub: non è più la fonte, ma non
rompe i link storici.

Aggiornati di conseguenza: il link «Repository» in `README.md` (era ancora
`pub_game_FE`). Non restano badge né altri link al nome vecchio: l'unica
occorrenza viva è la riga sotto, che è storia dei crediti audio.

## Cosa resta

| Identificatore | Dove | Rischio |
| --- | --- | --- |
| `pubgame-fe` | workspace npm (`package.json`, `apps/frontend/package.json`) | basso: solo comandi interni |
| `pubgameFE` | progetto Angular (`apps/frontend/angular.json`, 5 riferimenti) | basso: build e test |
| `pub_game_BE` | artifactId Maven e nome del jar (`apps/backend/pom.xml`) | basso: cambia il nome del jar |
| `pubgame` / `pubgame-backend` | immagine e container (`docker-compose.yml`, `deploy/docker-compose.service.yml`) | medio: il server che proietta usa quel nome |
| `PUBGAME_TAG` | variabile del compose e del README | medio: chi ha un `.env` sul server si trova il tag vuoto |
| `pubgame-data` | volume Docker | **alto**: un volume nuovo parte vuoto |
| `/app/data/pubgame` | file H2 nel container | **alto**: è il database della serata |
| `psiep8/pub_game_FE` | citazione storica nei crediti audio | nessuno: il remote è già `psiep8/quizzOne` e GitHub reindirizza |

## Ordine proposto (quando c'è una finestra)

1. **Codice e build**, a repository fermo: `pubgame-fe` → `quizzone-fe`,
   `pubgameFE` → `quizzoneFE`, `pub_game_BE` → `quizzone-be`. Un commit, i
   comandi di build e test aggiornati insieme. Nessun dato toccato.
2. **Immagini e container**: `pubgame` → `quizzone`, `pubgame-backend` →
   `quizzone-backend`. Il compose vecchio continua a funzionare finché non si
   cambia il server.
3. **`PUBGAME_TAG` → `QUIZZONE_TAG`**, con **un giro di compatibilità**: il
   compose legge `QUIZZONE_TAG` e, se vuota, `PUBGAME_TAG`. Solo dopo aver
   aggiornato il `.env` del server si toglie il fallback.
4. **Database e volume**, ultimi e con backup: `docker compose down`, copia del
   volume, `pubgame-data` → `quizzone-data` e `DB_URL` →
   `/app/data/quizzone`, riavvio, verifica che la classifica della serata
   precedente ci sia ancora. Se il file H2 viene rinominato senza copiarlo, il
   server riparte con un database vuoto: è l'unico passo che può perdere dati.
5. **Link nei crediti**: fatti. Il repository GitHub è già `psiep8/quizzOne`,
il link del README è aggiornato e il vecchio indirizzo reindirizza.

## Perché non ora

- Il nome del database e del volume sono dati, non testo: rinominarli richiede
  una migrazione e un backup verificato.
- Il server che proietta ha un `.env` con `PUBGAME_TAG`: senza il fallback del
  punto 3, il prossimo `docker compose up` non trova l'immagine.
- Il backlog della seconda serata ha priorità: questo è un cambio cosmetico che
  può aspettare la prossima finestra.
