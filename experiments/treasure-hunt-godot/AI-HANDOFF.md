# Handoff per AI — Caccia al tesoro OSM / Godot 4

> **Scopo:** passare a un'altra AI contesto, stato, vincoli e prossimi passi per
> continuare il branch della mappa giocabile di Palata (CB), senza contaminare
> `main`.
>
> **Data del passaggio:** 30 novembre 2026.

## Istruzioni iniziali per l'AI che riprende

1. Leggi questo file e il [README del prototipo](./README.md).
2. Lavora nel worktree della branch
   `C:\Users\romagnoli\Documents\quizzOne\_worktrees\treasure-hunt-godot`,
   non nel checkout principale `C:\Users\romagnoli\Documents\quizzOne`.
3. Prima di ogni modifica controlla `git status --short --branch` nel worktree
   e verifica di essere su `feature/treasure-hunt-godot`.
4. **Non fare checkout, reset, rebase, merge o commit su `main`** e non
   includere nel branch le modifiche locali dell'altra AI. Non copiare file tra
   i due worktree.
5. Se l'integrazione con la serata o le regole di gioco richiedono scelte non
   definite qui, fermati e chiedi al proprietario; non inventare punteggi,
   durata o regole del bonus.

## Intento del prodotto

La mappa è una prova separata dal gioco quizzOne esistente:

- Mappa top-down 2D di Palata, costruita da dati geografici OpenStreetMap.
- Griglia da **16×16 pixel** e movimento a celle.
- Sulla TV c'è una mappa grande e condivisa con il segnaposto di ogni squadra.
- Ogni squadra si muove dal telefono in orizzontale, usando un joystick
  virtuale semplice. Tutte le squadre percorrono lo stesso mondo.
- Le squadre cercano punti/tesori sparsi nel paese; aree di erba alta possono
  eventualmente attivare incontri casuali.
- Può diventare un bonus di serata più avanti, ma **non è ancora integrato** nel
  flusso di round/bonus attuale.

Per ora il deliverable è il convertitore GIS e il prototipo di rendering/
movimento locale, non un gioco multiplayer pronto per la serata.

## Isolamento Git e account

- Branch remota: [`feature/treasure-hunt-godot`](https://github.com/psiep8/quizzOne/tree/feature/treasure-hunt-godot).
- La branch è partita da `origin/main` al commit `df268e98`, non dal `main`
  locale.
- I commit di questo lavoro sono attribuiti a `psiep8`; non riscriverli e non
  reintrodurre l'identità `romagnoli8`.
- `romagnoli8` è stato rimosso dall'elenco dei collaboratori **diretti** del
  repository.
- Al momento del passaggio, il checkout principale di `main` risultava a
  `0ae75f4c`, 12 commit locali avanti rispetto a `origin/main`, con modifiche
  non committate in:
  - `apps/frontend/src/app/features/games/song/song.component.ts`
  - `apps/frontend/src/app/features/games/song/song.component.spec.ts`
- Una verifica successiva, dopo la pubblicazione iniziale di questo handoff, ha
  rilevato anche `docs/ROADMAP-SECONDA-SERATA.md` modificato nel checkout
  principale. Trattare tutti questi file come lavoro in corso: non aprirli per
  editarli, non ripristinarli e non portarli in questo branch.
- Questo stato può cambiare: ricontrollalo, ma non modificarlo. Il branch
  treasure-hunt e il suo worktree separato sono il solo ambito di lavoro.

## Stato attuale del prototipo

| File | Stato / responsabilità |
|---|---|
| [README.md](./README.md) | Acquisizione OSM, conversione e istruzioni manuali per TileSet e collisioni. |
| [tools/osm_to_grid.py](./tools/osm_to_grid.py) | Convertitore offline OSM XML/GeoJSON → griglia JSON per Godot. Usa solo Python standard library. |
| [godot/scripts/osm_map_layer.gd](./godot/scripts/osm_map_layer.gd) | Legge il JSON e crea celle su un `TileMapLayer` usando un atlas configurabile. |
| [godot/scripts/grid_player.gd](./godot/scripts/grid_player.gd) | Movimento locale di prova con frecce, controllo dei custom data `walkable`/`encounter` e segnale di ingresso nell'erba. |
| [tests/test_osm_to_grid.py](./tests/test_osm_to_grid.py) | Sei test per OSM, GeoJSON, compressione, CLI, buchi e relazioni multipoligono. |
| `godot/generated/.gitignore` | Tiene fuori da Git `.osm`, `.geojson` e JSON generati localmente. |

Non esistono ancora `project.godot`, scena Godot, atlas grafico o trasporto
multiplayer. Godot non era installato durante la prova: gli script GDScript non
sono stati validati avviando l'engine.

### Regole di conversione già implementate

- Proiezione equirettangolare locale WGS84, adatta a Palata ma non a mappe
  regionali/globali.
- `meters_per_tile = tile_meters × compression`; `compression` maggiore
  compatta il mondo, senza cambiare il tile visivo da 16 px.
- `highway=*` → `R`, `building=*` → `B`, `landuse=grass`/`leisure=park`/
  `natural=grass` → `G`, `natural=water`/`waterway=riverbank` → `W`, altro
  → `.`.
- Precedenza nelle sovrapposizioni: acqua, edificio, strada, erba, vuoto.
- Gli anelli interni di GeoJSON e multipoligoni OSM diventano buchi; le ways
  membro mancanti o anelli disconnessi producono errore.
- I tile `.` sono volutamente terreno bloccato, non spazio vuoto attraversabile.
- Il parser gestisce ways e relazioni OSM `type=multipolygon`; non è un GIS
  generale e non interpreta tutte le tag o relazioni annidate.
- Per ora quasi ogni `highway=*` ammesso è strada calpestabile. Prima del gioco
  reale valutare classi come motorway, access=private/no e strade non pedonali.

## Dati reali di Palata già acquisiti

L'estratto è OSM ODbL. È locale, ignorato da Git e disponibile in questo
worktree come `godot/generated/palata.osm`; la griglia locale è
`godot/generated/palata_grid.json`. Questi file non vengono inviati sul branch.
Un clone nuovo deve scaricarli di nuovo.

- Palata è stata individuata tramite relazione amministrativa OSM `41589`;
  il place node del paese è `67283902`, circa `41.8905148 N, 14.7853570 E`.
- Il bounding box amministrativo era troppo ampio per una prima partita:
  a 16 m/tile dava 635×628 celle, di cui circa il 95% vuote.
- Il ritaglio di prova del centro abitato è:
  `west=14.779, south=41.8855, east=14.792, north=41.8955`.
  Dà **68×70 tile**, circa 1,1×1,1 km con `--tile-meters 4 --compression 4`.
- Nel ritaglio ci sono 368 celle strada, 877 edificio e **zero** celle erba/
  parco e acqua. Non inventare aree verdi per far tornare il requisito: OSM non
  le ha mappate in quella zona. Si può allargare il ritaglio o concordare con il
  proprietario POI/aree di gioco disegnati a mano, separati dai dati OSM.
- Il download Overpass era temporaneamente saturo; il file locale è stato
  acquisito tramite API mappa OSM ufficiale usando il bbox amministrativo.

Rigenerazione dalla cartella `experiments/treasure-hunt-godot/`:

```powershell
python tools/osm_to_grid.py godot/generated/palata.osm godot/generated/palata_grid.json `
  --tile-size 16 --tile-meters 4 --compression 4 --road-radius 0 `
  --bounds 14.779,41.8855,14.792,41.8955
python -m unittest discover -s tests -v
```

Valori di scala da confrontare sul rendering:

| `compression` | Metri/tile | Griglia approssimativa per il ritaglio attuale |
|---:|---:|---:|
| 1 | 4 m | 272×280 |
| 2 | 8 m | 136×140 |
| 4 | 16 m | 68×70 |

Sedici metri per passo possono essere troppo grossolani per alcune strade del
centro: visualizzare e provare almeno 4, 8 e 16 m/tile prima di fissare la
scala.

## Direzione architetturale proposta

### Prima fase: Godot locale, nessuna rete

1. Creare un progetto Godot 4 minimo e una scena composta da `Node2D`, layer
   `World` (`TileMapLayer`), contenitore `Players`, contenitore `POIs` e
   `Camera2D`.
2. Creare un atlas originale di cinque tile 16×16: strada, edificio, erba,
   acqua e vuoto. Le coordinate attese sono documentate in [README.md](./README.md).
3. Configurare collisioni su `B`, `W`, `.`; custom data `walkable` e
   `encounter` su ogni tile.
4. Far caricare `palata_grid.json`, controllare nord/sud, incroci, edifici e
   movimento; poi aggiungere più marker locali di squadra sul medesimo mondo.
5. Aggiungere i tesori come layer/istanze separate dai tile, così non si
   modifica la geometria OSM per inserire elementi di gameplay.

Usare asset pixel art originali. La palette monocromatica verde a quattro toni
è un'indicazione visiva del proprietario; non copiare sprite, mappe, nomi o
asset di giochi esistenti. Se si creano schermate Angular per telefono/regia,
prevalgono [AGENTS.md](../../AGENTS.md), [DESIGN.md](../../DESIGN.md) e i token
di `apps/frontend/src/styles.css`.

### Esperienza desiderata

- **TV:** vista larga della mappa, marker distinti per squadra, indicatore di
  connessione e obiettivi/eventi; attributo OSM visibile nei crediti.
- **Telefono:** una sola squadra per sessione; controlli grandi in orizzontale,
  joystick touch che emette direzioni cardinali, indicazione squadra/stato e
  feedback del movimento. Usare pointer/touch down, move, up e cancel; non
  dipendere dal mouse o dal blocco forzato dell'orientamento del browser.
- **Mondo:** mappa condivisa; il telefono invia intenzioni di movimento, non una
  coordinata libera. I marker di squadre diverse possono coesistere sulla stessa
  cella, salvo diversa regola decisa dal proprietario.
- **Grafica:** tile e sprite da 16 px, rendering nitido nearest-neighbor; una
  mappa TV deve restare leggibile anche a 1280×720. Nessuna animazione o effetto
  decorativo che comprometta la lettura.

### Seconda fase: integrazione realtime, ancora da implementare

Architettura consigliata da valutare dopo aver approvato il prototipo locale:

```text
Telefono browser (/play, Angular esistente)
    └── joystick → intenzione direzionale autenticata
                         ↓
Spring Boot esistente (stato autorevole della partita)
    └── valida sessione, squadra, fase, direzione, rate e cella
                         ↓
TV (renderer Godot da decidere: Web export/integrazione oppure client separato)
    └── mappa statica + snapshot dei marker di tutte le squadre
```

Il telefono dovrebbe riusare l'ingresso e la sessione squadra esistenti; non
creare un secondo login o un server di gioco indipendente. La scelta di come
ospitare Godot sulla TV (Web export separato, embedding nella pagina TV o altro)
è **aperta**: prima provare il rendering standalone e verificare browser/TV.

Contratto suggerito, non ancora implementato:

- input REMOTE: azione `TREASURE_HUNT_MOVE`, direzione cardinale e numero
  sequenziale; non accettare dal telefono coordinate assolute, tesori raccolti,
  punteggi o risultati;
- il backend ricava partita e squadra dalla sessione autenticata, valida la
  cella di destinazione con la mappa/versione attiva, gestisce collisioni,
  movimento, pickup, incontri e punteggio;
- il backend pubblica snapshot completi delle posizioni e della fase; gli
  obiettivi ancora nascosti restano server-side;
- al reconnect il client riceve lo stato autorevole dal server, non si affida
  alla memoria della scheda TV;
- validare rate e sequenza lato server; accettare solo direzioni enum, applicare
  velocità/cooldown lato server e rifiutare input fuori fase.

**Attenzione di sicurezza:** `WebSocketConfig` valida token, ruolo, partita,
destinazione e allow-list delle azioni. `GameWebSocketController` riceve
attualmente status generici e li ripulisce/rilancia: aggiungere una voce alla
allow-list non rende il movimento autorevole. Implementare un handler/service
specifico e testare che non venga rilanciata una posizione inviata dal client.
Se si usa `/app/game/{id}/status`, gestire l'azione movimento prima del relay
generico; in alternativa progettare una destinazione STOMP dedicata e aggiornare
la regex/autorizzazione in modo esplicito.

## Punti di integrazione quizzOne da studiare solo nella fase realtime

- Route attuali: `/play` telefono e `/tv` schermo.
- Canale: endpoint STOMP `/ws-pubgame`, prefix `/app` per i messaggi client e
  `/topic` per broadcast per partita; header di connessione `X-Session-Token`.
- Sessioni già legate a ruolo, gameId e playerName; il backend non deve fidarsi
  del nome squadra inviato nel payload come unica identità.
- Allow-list backend: `WebSocketConfig.REMOTE_ACTIONS`, `TV_ACTIONS` e
  `ADMIN_ACTIONS`; enum client: `apps/frontend/src/app/shared/enums/ws-action.ts`.
- Client STOMP esistente: `apps/frontend/src/app/core/websocket/web-socket.service.ts`,
  con reconnessione/backoff e flussi status/responses.
- Relay backend: `apps/backend/src/main/java/com/pub_game_be/controller/GameWebSocketController.java`.
- Autorizzazione STOMP: `apps/backend/src/main/java/com/pub_game_be/config/WebSocketConfig.java`.
- Sessione dispositivo: `apps/backend/src/main/java/com/pub_game_be/reliability/DeviceSessionService.java`.
- L'avvio attuale dei bonus è guidato da admin/TV; `BonusType` ha cinque slot
  già pianificati. Non aggiungere la caccia alla scaletta o al calendario dei
  bonus senza una decisione esplicita sul formato della serata.
- La [ROADMAP-SECONDA-SERATA.md](../../docs/ROADMAP-SECONDA-SERATA.md) contiene
  incidenti e vincoli reali di refresh/riallineamento TV-telefono: leggerla
  prima di cambiare lifecycle o stato dei bonus.
- Il [MANUALE-TELEFONO.md](../../docs/MANUALE-TELEFONO.md) descrive il flusso
  attuale `/play`; aggiornarlo soltanto quando il feature sarà davvero
  integrato.

Non confondere il prototipo Godot con la scaletta dei 40 round. Se in futuro
diventa un bonus, verificare insieme al proprietario: lifecycle start/stop,
pausa, refresh/reconnect, attribuzione dei punti, durata, ingresso in scena e
test TV + più telefoni.

## Decisioni di gameplay ancora da chiedere

Non fissare autonomamente queste regole:

1. I puntini sulla TV rappresentano solo i giocatori o anche i tesori? Quali
   obiettivi sono visibili prima di essere trovati?
2. Dove parte ogni squadra: stesso tile o spawn vicini? Qual è il punto di
   partenza scelto sul ritaglio di Palata?
3. Come si trova un tesoro: entrare nella cella, premere “cerca” o stare entro
   un raggio? Quanti tesori, quale punteggio e quale condizione di vittoria?
4. Quanto dura la partita e cosa succede se una squadra si disconnette?
5. Gli incontri in erba sono casuali? Nell'area attuale non ci sono tile `G`;
   si allarga la mappa o si definiscono aree/POI manuali approvati?
6. La caccia sarà esperienza autonoma, bonus opzionale manuale o bonus
   pianificato nella serata? Non modificare la scaletta in anticipo.
7. Preferenza finale per scala, camera TV, marker/nomi, colori delle squadre e
   orientamento mobile.

## Dati e licenza

Mostrare **© OpenStreetMap contributors** sulla mappa o nei crediti e rispettare
la licenza ODbL. Non committare l'estratto OSM o la griglia derivata senza una
decisione esplicita e verifica degli obblighi di redistribuzione. Gli output
sono ignorati localmente. Riferimento: <https://www.openstreetmap.org/copyright>.

## Verifiche prima di consegnare

- `python -m unittest discover -s tests -v` dalla cartella del prototipo.
- Con Godot installato: aprire il progetto, importare la griglia e avviare la
  scena; controllare collisioni, nord in alto, percorsi e scala.
- Provare almeno 4/8/16 m per tile e mostrare una schermata del centro abitato.
- Per qualunque UI web, rispettare il design system e provare TV e telefono,
  compreso 720p.
- Prima di dichiarare completato il multiplayer, testare reconnect e snapshot
  con almeno due squadre; il backend deve restare l'autorità.
