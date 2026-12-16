# Caccia al tesoro — C-3, stato autorevole e suoni del server

> Versione di gioco 4.0.0 — 5 dicembre 2026.

La C-3 porta la caccia fuori dalla prova locale: il server tiene fase, timer,
giocatori, tesori e punti; il telefono manda solo la posizione; la TV riceve gli
snapshot pubblici. I tesori non trovati non escono mai dal server. Gli eventi
portano il nome del cue audio, così la C-4 non deve ricostruire il suono dal
testo del messaggio.

## File

| File | Ruolo |
|---|---|
| `apps/backend/.../service/CacciaMap.java` | mappa, start e maschera calpestabile |
| `apps/backend/.../service/CacciaMapLoader.java` | legge `manifest.json`, `scene.json`, `walk.bin` |
| `apps/backend/.../service/CacciaService.java` | stato autorevole, timer, tesori, punti, checkpoint |
| `apps/backend/.../controller/CacciaController.java` | REST di regia e stato |
| `apps/backend/.../controller/CacciaWebSocketController.java` | comandi STOMP dedicati |
| `apps/backend/.../config/WebSocketConfig.java` | allow-list e topic privato per squadra |
| `apps/backend/.../security/SessionAuthenticationFilter.java` | telefono: solo la propria `caccia/state` |
| `apps/frontend/.../shared/enums/ws-action.ts` | `CACCIA_JOIN`, `CACCIA_POS` |

Il relay generico `GameWebSocketController` **non** viene usato: non rimbalza
payload della caccia.

## Mappa e maschera

Il server carica gli asset generati da `npm run caccia:palata` (Palata, dagli
input versionati) o da `npm run caccia:genera` per un altro paese:

```
apps/frontend/public/assets/treasure-hunt/<slug>/
  manifest.json   width_m, height_m, meter_per_cell, walk_grid, walk, scene
  scene.json      start { x, y }, edifici e luoghi
  walk.bin        bit row-major, MSB a sinistra, 1 = calpestabile
```

`CacciaMapLoader` prova la radice del repository, `../frontend/...` (avvio da
`apps/backend`) e `public/...`; in produzione si può fissare
`quizzone.caccia.assets-root`. Gli asset restano ignorati da Git: i test usano
una fixture temporanea.

La partenza è quella di `scene.json` (a Palata `796.5, 280.5`). Le 20 partenze
sono a spirale: il primo giocatore sullo start, gli altri su anelli di 2 m,
saltando le celle non calpestabili.

## Fasi e timer

```
LOBBY --begin--> INTRO (3 s) --> PLAY --stop/tempo--> FINE
                              |  ^
                         pause|  |resume
                              v  |
                             PAUSA
```

- `durationSeconds` è la durata del PLAY (1–600 s; default 180).
- `secondsLeft` è calcolato dal server; in `PAUSA` resta fermo sul valore della
  pausa.
- `tickAt` è il punto unico del timer: gli ultimi 10 secondi pubblicano un
  evento `TICK` con `sound: "cacciaUltimi10"`, una volta per secondo.
- La fine pubblica `PHASE FINE` con `sound: "cacciaFine"` e conserva lo stato
  per il tabellone/refresh.

## REST

Tutte le rotte passano dal filtro di sessione. Il telefono autenticato può
leggere solo la propria vista; TV/ADMIN possono leggere il pubblico.

| Metodo | Rotta | Chi | Cosa fa |
|---|---|---|---|
| `POST` | `/games/{id}/caccia/start` | ADMIN / TV regia | crea il round |
| `GET` | `/games/{id}/caccia/state?player=...` | TV/ADMIN; telefono solo se stesso | stato pubblico o privato |
| `POST` | `/games/{id}/caccia/begin` | ADMIN / TV regia | lascia la lobby |
| `POST` | `/games/{id}/caccia/pause` | ADMIN / TV regia | ferma timer e raccolta |
| `POST` | `/games/{id}/caccia/resume` | ADMIN / TV regia | riprende con il tempo residuo |
| `POST` | `/games/{id}/caccia/stop` | ADMIN / TV regia | chiude subito |
| `POST` | `/games/{id}/caccia/reset` | ADMIN / TV regia | cancella round e checkpoint |

Body di `start`:

```json
{
  "mapSlug": "palata",
  "theme": "sunset-pop",
  "durationSeconds": 180,
  "assignPoints": false,
  "capPoints": 600,
  "players": ["Anna", "Bruno"]
}
```

`mapSlug` è obbligatorio; i temi sono quelli di `WsAction`/`GameWebSocketController`
(`editorial-acid`, `desert-heritage`, `arctic-noir`, `deep-ocean`,
`kpop-aesthetic`, `neon-cyberpunk`, `sunset-pop`, `premium-gold`). Con
`assignPoints: false` (PROVA) i tesori si contano ma i punti restano zero.

## STOMP

Il client pubblica su:

```
/app/game/{gameId}/caccia
```

e si sottoscrive a:

```
/topic/game/{gameId}/caccia                 # snapshot pubblico per TV
/topic/game/{gameId}/caccia/player/{nome}   # solo la propria squadra
```

`{nome}` è URL-encoded (spazi compresi). `WebSocketConfig` verifica che il
telefono stia leggendo il proprio nome; TV e ADMIN leggono il pubblico, non il
privato di una squadra. La sessione telefono deve avere `playerName` uguale al
payload, altrimenti il frame viene rifiutato prima del controller.

### `CACCIA_JOIN`

```json
{"action":"CACCIA_JOIN","playerName":"Anna","character":"donna"}
```

`character` è `uomo` o `donna`. Il server risponde sul privato con
`CACCIA_POSITION` e aggiorna il pubblico.

### `CACCIA_POS`

```json
{"action":"CACCIA_POS","playerName":"Anna","x":796.8,"y":280.6,
 "direction":"destra","seq":42}
```

`seq` è un intero crescente per quel giocatore. Il server:

1. rifiuta `seq <= lastSeq` (`reason: "stale"`);
2. rifiuta una velocità superiore a `quizzone.caccia.max-speed-mps` (default
   6 m/s) più una tolleranza di rete (`reason: "speed"`);
3. rifiuta una cella non calpestabile (`reason: "wall"`, cue `cacciaMuro`);
4. fuori da `PLAY` rifiuta con `reason: "phase"`.

In tutti i casi risponde con `CACCIA_POSITION` e `corrected: true`, alla
posizione valida precedente. Il telefono deve riallinearsi con uno scatto
morbido, non teletrasportarsi.

### `CACCIA_POSITION` (privato)

```json
{
  "type":"CACCIA","action":"CACCIA_POSITION","gameId":1,
  "phase":"PLAY","secondsLeft":177,
  "name":"Anna","character":"donna",
  "x":796.8,"y":280.6,"direction":"destra",
  "points":50,"treasures":1,"lastSeq":42,
  "corrected":false,
  "map":{"slug":"palata","name":"Palata","width_m":2100,"height_m":1181}
}
```

Non contiene `found`, tesori nascosti né le posizioni degli altri.

### `CACCIA_STATE` (pubblico)

```json
{
  "type":"CACCIA","action":"CACCIA_STATE","gameId":1,
  "phase":"PLAY","secondsLeft":177,"durationSeconds":180,
  "theme":"sunset-pop",
  "map":{"slug":"palata","name":"Palata","width_m":2100,"height_m":1181},
  "players":[{"name":"Anna","character":"donna","x":796.8,"y":280.6,
              "direction":"destra","points":50,"treasures":1,"joined":true}],
  "found":[{"id":3,"name":"Anna","x":812.4,"y":291.2,"value":50,
            "foundAt":1764690000000}],
  "remaining":5,
  "assignPoints":true,"capPoints":600,"introSeconds":3
}
```

`found` contiene solo i tesori già trovati: sono le X da disegnare. I tesori
ancora in gioco non compaiono in nessun payload pubblico o privato.

### Eventi

| `action` | `kind` | Pubblico/privato | Campi utili | `sound` |
|---|---|---|---|---|
| `CACCIA_EVENT` | `PHASE` | entrambi | `phase`, `sound` | `cacciaVia`, `cacciaFine` |
| `CACCIA_EVENT` | `TREASURE_FOUND` | pubblico + finder | `treasureId`, `name`, `x`, `y`, `value`, `points`, `remaining`, `variant` | `cacciaTesoro` |
| `CACCIA_X` | `X` | pubblico | `name`, `x`, `y`, `value` | `cacciaX` |
| `CACCIA_EVENT` | `WALL` | privato | `name`, `reason` | `cacciaMuro` |
| `CACCIA_EVENT` | `TICK` | entrambi | `secondsLeft` | `cacciaUltimi10` |

`variant` di `cacciaTesoro` è `0` per 50, `1` per 100, `2` per 200: è la stessa
variante dei tre file della C-2. `cacciaVia` arriva con `PHASE PLAY`,
`cacciaFine` con `PHASE FINE`.

Lo snapshot pubblico è inviato al massimo ogni 200 ms (~5/s); la posizione
privata risponde a ogni `CACCIA_POS` valido. Gli eventi sono separati dallo
snapshot.

## Punti

- Il numero di tesori è `min(40, max(3, 2 × squadre))`: il doppio dei partecipanti,
  uno per cella di una griglia larga, così i forzieri coprono il paese e le zone
  fuori. Se la mappa è stretta la distanza minima si stringe: il round non fallisce.
- Il valore cresce con la lontananza dal luogo nominato più vicino (piazza, chiesa,
  bar): quattro fasce **50 / 100 / 200 / 300**, assegnate per quartili di distanza.
  Vicino ai posti famosi il premio è basso, nei posti sperduti è alto.
- Solo in E2E: il tesoro sulla partenza vale 200 e i tesori di prova hanno le taglie
  fisse 50/100/200.
- Con `assignPoints` spento i punti restano 0 (PROVA).
- Con l'interruttore acceso il server assegna `min(taglia, cap - punti)`:
  il tetto è rispettato anche con più tesori.
- La classifica generale (`ScoreboardService`) resta una chiamata della C-4:
  la C-3 tiene i punti autorevoli nel round e li espone nei payload.

## Checkpoint

`StateBlobService` salva `caccia-round` per `gameId` a ogni cambio di fase,
join, raccolta e con un throttle di 500 ms sulle posizioni. Il blob contiene
fase, deadline, pausa, giocatori (posizione, personaggio, punti, `seq`) e tesori
(compresi quelli ancora nascosti e il finder). Dopo un riavvio il round viene
ricaricato al primo `state`/`tickAt`; se è in `PLAY` il timer riparte con il
tempo residuo.

## Configurazione

```properties
quizzone.caccia.assets-root=
quizzone.caccia.intro-seconds=15
quizzone.caccia.max-speed-mps=6
quizzone.caccia.treasure-radius-m=1.5
```

L'intro di 15 secondi lascia al presentatore il tempo di spiegare le regole: la
TV mostra il nome del paese, «CACCIA AL TESORO» e il countdown; i telefoni
restano fermi finché il server non pubblica `PLAY`. La velocità di 6 m/s lascia
margine alla camminata della C-1; la distanza di contatto è 1,5 m. La tolleranza di rete è nella formula del servizio, non è un
secondo limite configurabile.

## Test

```bash
cd apps/backend
./mvnw -Dtest=CacciaServiceTest,CacciaMapLoaderTest,WebSocketConfigTest,WebSocketActionWhitelistTest,SessionAuthenticationFilterTest test
```

Copertura:

- muro, velocità impossibile, sequenza;
- tesoro con taglia, X e punti, tetto;
- nessun punto in PROVA;
- pausa/ripresa e timer;
- riapertura del round dal blob con tesori ancora nascosti;
- nessun tesoro nei payload del telefono;
- topic privato della squadra, comandi caccia e telefono che non legge un altro;
- caricamento di manifest/scena/maschera da fixture.

## Fuori dalla C-3

- route TV `/caccia`, telefono server-backed `/caccia/play`, pannello admin:
  C-4;
- consumo dei cue nella UI TV/telefono: C-4 (i cue sono già nel contratto);
- scrittura della classifica generale e ritorno alla route: C-4;
- caldo/freddo, bussola, cronaca, venti squadre, crediti e manuale: C-5,
  in [CACCIA-C5-RIFINITURE.md](CACCIA-C5-RIFINITURE.md).
