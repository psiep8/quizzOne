# Handoff per AI — Caccia al tesoro di Palata (PNG + sprite)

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
- Le squadre **camminano** e raccolgono i gruzzoli sparsi sulla mappa: niente
  domande, niente tesori da sbloccare. Il gioco è solo camminare e accumulare.
- È un **bonus** lanciato a mano dalla regia: non entra nella scaletta dei 40
  round e non va pianificato in `planBonusSlots`.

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
| [SPEC-CACCIA-AL-TESORO-PALATA.md](./SPEC-CACCIA-AL-TESORO-PALATA.md) | Spec v1: gioco semplificato (camminare e raccogliere gruzzoli, niente domande). |
| [README.md](./README.md) | Comandi per riscaricare OSM, scala, pre-render, demo del cammino. |
| [tools/osm_to_grid.py](./tools/osm_to_grid.py) | Convertitore OSM/GeoJSON → griglia: filtro pedonale, strade 4-connesse, piazze `area=yes` riempite. |
| [tools/palata_atlas.py](./tools/palata_atlas.py) | Atlas 16×16 originale a quattro verdi (strada, edificio, erba, acqua, vuoto, albero, panchina). |
| [tools/palata_sprites.py](./tools/palata_sprites.py) | Omino 16×16, 4 direzioni × 2 frame di cammino, contorno scuro. |
| [tools/render_palata.py](./tools/render_palata.py) | PNG 1x/2x, `palata-grid.json`, pin ed etichette dei luoghi, celle dei luoghi. |
| [viewer/](./viewer/) | Demo locale: canvas sulla mappa, frecce/WASD, collisioni, 4 direzioni. |
| [palata-walk.component.ts](../../apps/frontend/src/app/features/caccia-tesoro/palata-walk.component.ts) | Route **`/caccia`** dell'app: stesso cammino con frecce/WASD e D-pad touch; asset da `/assets/palata/` (cartella fuori da Git, licenza da decidere). |
| [data/pois.json](./data/pois.json) | Luoghi (id, nome, coordinate). **Non versionato** finché la licenza ODbL non è decisa. |
| [godot/scripts/](./godot/scripts/) | Prototipo GDScript precedente: **legacy**, la TV usa il PNG. |
| [tests/](./tests/) | 28 test: conversione, ritaglio 16:9, atlas, sprite, render, luoghi raggiungibili. |
| `godot/generated/.gitignore` | Tiene fuori da Git `.osm`, `.geojson`, JSON, PNG e HTML generati. |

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
- Precedenza nelle sovrapposizioni: acqua, **strada**, edificio, erba, vuoto.
  Le strade vincono sugli edifici, altrimenti la rete si spezza e il movimento
  a celle si blocca in decine di isole.
- Le strade sono rasterizzate a 4 connessioni (un passo diagonale lascia un
  angolo camminabile) e le piazze `area=yes` sono riempite, non lasciate come
  anelli con il centro impraticabile.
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
- Il ritaglio di gioco è **160×90 tile da 16 px** (2560×1440) a **9 m/tile**:
  `west=14.7823, south=41.8849, east=14.7997, north=41.8923`, centro
  `14.7910, 41.8885`. Va dal campo sportivo a ovest al nucleo con campo/tennis a
  est: è la Palata intera, non solo il centro.
- Nel ritaglio: **1533 celle strada, 1863 tetti, 110 di prato, 20 di bosco**
  (1643 camminabili). I campi sportivi sono prato `G`, i boschi `natural=wood` sono
  alberi `T` (bloccanti). La mappa è **ruotata di 180°** (`--rotate 180`): la TV
  la guarda dall'altro lato e griglia, partenza e celle dei luoghi ruotano
  insieme.
- Il download Overpass era temporaneamente saturo; il file locale è stato
  acquisito tramite API mappa OSM ufficiale usando il bbox amministrativo.

Rigenerazione dalla cartella `experiments/treasure-hunt-godot/`:

```powershell
curl.exe -A "quizzOne-treasure-hunt/0.1" -o godot/generated/palata.osm `
  "https://api.openstreetmap.org/api/0.6/map?bbox=14.770,41.880,14.800,41.900"
python tools/palata_atlas.py godot/generated/palata-atlas.png
python tools/render_palata.py godot/generated/palata.osm `
  --pois data/pois.json
python tools/palata_sprites.py
python -m unittest discover -s tests -v
```

Il gioco non ha route proprie: `PalataGame` è montato dentro `remote` (`/play`,
`mode="remote"`, finestra 23×13 in orizzontale col joystick) e dentro `game`
(`/tv`, `mode="tv"`, mappa intera). Per la demo si passa `?bonus=caccia`; quando
il backend pubblica lo stato del bonus il signal `cacciaOpen` seguirà quello.

La scala della TV è **fissa a 9 m/tile**: 160×90 tile da 16 px = 2560×1440,
1440×810 m. Il telefono ha invece una griglia a **4,5 m/tile** (320×180,
`palata-grid-phone.json`) e disegna i tile da `palata-atlas-phone.png` a 32 px:
non è lo zoom della mappa TV, è un render diverso con muri, porte e finestre
sul lato sud degli edifici.
È la scala che contiene il paese intero; più stretta taglia il bordo est, più
larga lascia mezzo schermo di campagna. `--compare` genera ancora 4/8/16 m/tile
solo come riferimento; `--tile-meters`/`--compression` restano nel convertitore
ma non si usano.

## Direzione architetturale proposta

### Prima fase: PNG + sprite, nessun motore 3D

1. `palata-map.png` (1280×720) è lo sfondo: nulla viene disegnato a runtime dai
   tile durante la serata.
2. `palata-characters.png` (8 frame da 16 px) dà l'omino a quattro direzioni; in
   `viewer/` il passo è già a celle, con le collisioni della griglia.
3. I gruzzoli saranno oggetti separati dal PNG e dalla griglia: la geometria
   OSM non si tocca per inserire elementi di gioco.
4. Il prototipo Godot in `godot/scripts/` resta come riferimento storico: la TV
   non lo usa.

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

**Deciso dal proprietario (30/11/2026):** niente domande e niente tesori; si
cammina e si raccolgono gruzzoli, più punti per gruzzolo; bonus manuale; scala
9 m/tile (paese intero, campo ovest → nucleo est); TV con il PNG; personaggi a 4
direzioni.

**Ancora aperto:**

1. Quanti gruzzoli, quanto valgono, durata e condizione di fine.
2. Se i gruzzoli sono visibili in TV subito o solo quando una squadra è vicina.
3. Spawn: tutti sulla piazza (proposta) o celle adiacenti.
4. Un telefono per squadra o più.
5. Cosa succede se una squadra si disconnette.

## Dati e licenza

Mostrare **© OpenStreetMap contributors** sulla mappa o nei crediti e rispettare
la licenza ODbL. Non committare l'estratto OSM o la griglia derivata senza una
decisione esplicita e verifica degli obblighi di redistribuzione. Gli output
sono ignorati localmente. Riferimento: <https://www.openstreetmap.org/copyright>.

## Verifiche prima di consegnare

- `python -m unittest discover -s tests -v` dalla cartella del prototipo.
- Aprire `viewer/index.html` con il server locale e provare il cammino:
  quattro direzioni, collisioni, nord in alto, scala.
- Provare almeno 4/8/16 m per tile e mostrare una schermata del centro abitato.
- Per qualunque UI web, rispettare il design system e provare TV e telefono,
  compreso 720p.
- Prima di dichiarare completato il multiplayer, testare reconnect e snapshot
  con almeno due squadre; il backend deve restare l'autorità.
