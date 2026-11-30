# Caccia al tesoro: mappa di Palata e omino che cammina

Prototipo isolato dal gioco quizzOne. Converte un estratto OSM in una griglia
ASCII JSON, pre-renderizza la mappa 16:9 in PNG e fa camminare un omino 16x16 a
quattro direzioni sopra l'immagine. La TV mostrerà il PNG, non un motore 3D né
Godot (alternativa A della spec): si cammina e si raccolgono gruzzoli, senza
domande.

## Struttura

```text
experiments/treasure-hunt-godot/
  SPEC-CACCIA-AL-TESORO-PALATA.md
  tools/osm_to_grid.py         # OSM -> griglia
  tools/palata_atlas.py        # atlas 16x16 a quattro verdi
  tools/palata_sprites.py      # omino 16x16, 4 direzioni, 2 frame
  tools/render_palata.py       # PNG 1x/2x, griglia, confronto scale
  viewer/                      # demo locale: canvas, frecce, collisioni
  data/pois.json               # luoghi scritti a mano (non versionato)
  godot/                       # prototipo GDScript precedente (legacy)
    generated/                 # OSM, PNG e JSON locali, ignorati da Git
```

Il convertitore è un pre-processore offline e usa solo la libreria standard di
Python 3. La proiezione equirettangolare locale è adatta a un'area piccola come
Palata (CB), non a mappe regionali o globali. I tile sono sempre 16x16 pixel;
`--tile-meters` stabilisce la risoluzione geografica e `--compression` la
comprime ulteriormente. Per esempio, `--tile-meters 4 --compression 4` assegna
circa 16 metri reali a ogni tile: aumentare la compressione riduce la mappa e le
distanze di gioco.

Legenda della griglia:

| Codice | Dato OSM | Tile/uso |
|---|---|---|
| `R` | `highway=*` | strada/sentiero, calpestabile |
| `B` | `building=*` | edificio, bloccato |
| `G` | `landuse=grass`, `leisure=park`, `natural=grass` | erba, calpestabile |
| `W` | `natural=water`, `waterway=riverbank` | acqua, bloccata |
| `.` | nessuna delle classi sopra | vuoto, bloccato |

Ordine di prevalenza: acqua, strada, edificio, erba, vuoto. Le strade vincono
sugli edifici perché il movimento è a celle: un edificio rasterizzato che copre
una via la renderebbe impraticabile. Le strade sono linee rasterizzate a
4 connessioni (un passo diagonale lascia un angolo calpestabile) e i poligoni
piccoli vengono rappresentati almeno da un tile.

Le strade non pedonali non entrano nella griglia: sono escluse `highway`
motorway/trunk e affini, e le vie con `access` o `foot` uguali a `no` o
`private`. Con `--bounds` il ritaglio può essere costruito da `bounds_for_grid`
(es. 160x90 tile a 9 m/tile = 1440x810 m, 16:9 esatto). Il parser OSM gestisce ways chiuse e relazioni
`type=multipolygon`, unendo gli anelli esterni/interni anche quando sono
spezzati in più ways. Le relazioni non valide o con membri mancanti producono
un errore esplicito.

## 1. Procurarsi l'estratto di Palata

Esportare da OpenStreetMap o da un servizio di estratti OSM solo l'area
necessaria attorno a Palata. In alternativa, in Overpass Turbo eseguire una
query per ways taggati nell'area:

```overpass
[out:xml][timeout:60];
{{geocodeArea:Palata, Molise, Italy}}->.a;
(
  way["highway"](area.a);
  way["building"](area.a);
  way["landuse"="grass"](area.a);
  way["leisure"="park"](area.a);
  way["natural"="grass"](area.a);
  way["natural"="water"](area.a);
  way["waterway"="riverbank"](area.a);
  relation["type"="multipolygon"](area.a);
);
out body;
>>;
out skel qt;
```

Salvare l'output in `godot/generated/palata.osm`. Per una zona più piccola, impostare `--bounds`
come `longitudine_ovest,latitudine_sud,longitudine_est,latitudine_nord`;
sono gradi decimali WGS84. I limiti possono essere ricavati da QGIS o da un
estratto che includa già solo il quartiere desiderato.

## 2. Generare la griglia

Da questa cartella:

```powershell
python tools/osm_to_grid.py godot/generated/palata.osm godot/generated/palata_grid.json `
  --tile-size 16 --tile-meters 4 --compression 4 --road-radius 0 `
  --bounds 14.770,41.880,14.800,41.900
```

Il ritaglio d'esempio è centrato sul place node OSM di Palata e copre circa
1,1 x 1,1 km attorno al centro abitato. Cambiare i limiti per includere una
zona di gioco più ampia.

Per un GeoJSON:

```powershell
python tools/osm_to_grid.py godot/generated/palata.geojson godot/generated/palata_grid.json `
  --tile-meters 4 --compression 4 --bounds 14.78,41.87,14.82,41.91
```

`--bounds` è facoltativo. Aumentare `--compression` per mappe più piccole;
ridurlo per preservare più dettagli. `--road-radius 1` allarga le strade di un
tile per lato. Il programma limita l'output a due milioni di celle per evitare
mappe accidentali eccessive. Copiare il JSON generato in
`godot/generated/palata_grid.json` nel progetto Godot.

## Fase 0 — ritaglio 16:9, atlas e pre-render

La TV mostra un PNG pre-renderizzato (alternativa A della spec), non un progetto
Godot. Il ritaglio è **160x90 tile da 16 px = 2560x1440** (a 9 m/tile, il doppio
di prima): le strade diventano continue e il paese si legge, e il telefono
ritaglia lo stesso PNG per la sua finestra.

**Due mappe, non una zoomata.** La TV usa `palata-map.png` (pin ed etichette).
Il telefono **non** ingrandisce quel PNG: ha una griglia sua a **4,5 m/tile**
(`palata-grid-phone.json`, 320×180) e disegna la finestra 20×20 cella per cella
dall'atlante `palata-atlas-phone.png` (32 px, `tools/palata_phone_atlas.py`):
sabbia, prato, strada lastricata, tetti a coppi e, sul lato sud degli edifici,
muri con porta e finestra. Così una casa ha 3-5 celle e si legge come una casa.

**Grafica:** i tile sono colorati come si vede dalla satellite (prato e campi
verdi, strade beige, tetti in cotto, bosco scuro, acqua blu) e la mappa è
**ruotata di 180°** (`--rotate 180`, il default): griglia, partenza e celle dei
luoghi ruotano insieme, così TV e telefono vedono la stessa cosa.

**Scala scelta: 9 m/tile** (1440x810 m): è l'unica che tiene dentro sia il campo
sportivo a ovest sia il nucleo con campo/tennis a est, cioè la Palata intera.
A 8-14 m/tile il bordo destro resta fuori; a 21 m/tile il paese si rimpicciolisce
troppo. Il confronto 4/8/16 m/tile resta come riferimento storico
(`godot/generated/palata-compare-4m.png`, `-8m.png`, `-16m.png`).

Per rifare tutto da zero (dalla cartella `experiments/treasure-hunt-godot/`):

```powershell
# 1. riscarica l'estratto OSM attorno a Palata (API ufficiale, ~1,3 MB)
curl.exe -A "quizzOne-treasure-hunt/0.1" -o godot/generated/palata.osm `
  "https://api.openstreetmap.org/api/0.6/map?bbox=14.770,41.880,14.800,41.900"

# 2. rigenera atlas, mappa con etichette, mappa senza etichette e griglia a 9 m/tile
python tools/palata_atlas.py godot/generated/palata-atlas.png
python tools/render_palata.py godot/generated/palata.osm `
  --pois data/pois.json --meters-per-tile 8 --compare

# 3. test
python -m unittest discover -s tests -v
```

Se `data/pois.json` non c'è ancora (clone nuovo: è fra i file non versionati),
togli `--pois data/pois.json` dal comando: mappa e griglia si generano lo stesso,
senza le celle dei luoghi.

Il bbox `14.770,41.880,14.800,41.900` contiene il ritaglio di gioco
(`14.7823–14.7997 / 41.8849–41.8923`) con margine. Su macOS e Linux il comando
e `curl` senza `.exe`. Il ritaglio non ha bisogno di `--bounds`: centro, scala e
celle 160x90 bastano e lo script calcola i limiti da sé. La mappa generata deve
riportare `160x90 tile, 9 m/tile` e circa **1533 celle strada, 1863 tetti, 110 di
prato e 20 di bosco** (1643 celle camminabili in tutto); se i numeri cambiano di
molto, OSM è stato aggiornato o il bbox è diverso.

- `palata-atlas.png` — 7 tile da 16 px su una rampa unica di quattro verdi.
- `palata-map.png` — 2560x1440, con i pin e le etichette dei luoghi (partenza,
  due chiese, piazza San Rocco, municipio, bar) e «© OpenStreetMap contributors»
  in basso a destra.
- `palata-atlas-phone.png` — 9 tile da 32 px disegnati per la vista ravvicinata
  del telefono.
- `palata-grid-phone.json` — griglia a 4,5 m/tile per il telefono (senza luoghi).
- `palata-grid.json` — griglia, metadati, cella di partenza e celle dei luoghi.
- `palata-compare-4m/8m/16m.png` — le tre scale a confronto.

I luoghi stanno in **`data/pois.json`** (id, nome, coordinate), fuori da
`godot/generated/` e separati dall'estratto OSM: lo script li aggancia alla cella
camminabile più vicina e fallisce se non è raggiungibile dalla piazza. Niente
domande né tesori: i gruzzoli sono oggetti sulla mappa, non il premio di una
risposta. La cartella `data/` non è ignorata, quindi il file compare in
`git status`, ma **non è versionato** in attesa della decisione sulla licenza.
Nell'estratto attuale l'unica via esclusa è il driveway privato way 414505945;
le `track` e le `service` restano calpestabili (da confermare).

**Licenza prima di versionare gli output.** `palata-grid.json` è un database
derivato da OSM (ODbL), il PNG è un'opera prodotta da quei dati e `data/pois.json`
contiene coordinate lette da OSM: i primi due sono ignorati da Git, il terzo
resta fuori dai commit finché non c'è una decisione esplicita. L'attribuzione è
sul PNG e va ripetuta nei crediti della TV.

## Fase 1 — l'omino che cammina (demo locale)

`viewer/` è la demo del cammino: `palata-map.png` come sfondo, l'omino 16x16
sopra, un passo per cella e solo su celle `R`/`G`. Frecce o WASD; tenendo
premuto il passo si ripete ogni 140 ms. L'omino ha 4 direzioni e 2 frame di
cammino presi da `palata-characters.png`.

```powershell
# dalla cartella experiments/treasure-hunt-godot/
python tools/palata_sprites.py
python -m http.server 8754 --bind 127.0.0.1
# poi aprire http://127.0.0.1:8754/viewer/index.html
```

La demo non parla con il server: serve a guardare movimento, scala e leggibilità
dello sprite. Telefono, gruzzoli e multiplayer arrivano nelle fasi successive.

Nell'app non è una pagina a parte: il gioco è
`apps/frontend/src/app/features/caccia-tesoro/palata-game.component.ts` e lo
montano **`remote` (`/play`)** sul telefono e **`game` (`/tv`)** sulla TV, come gli
altri bonus.

- **Telefono:** si tiene di traverso; la finestra è 23×13 celle da 32 px (736×416)
  con il joystick in basso a sinistra. In verticale compare «gira il telefono».
- **TV:** mappa intera a 9 m/tile, puntini delle squadre e pallini delle monete.

Per provarlo prima che il backend mandi lo stato del bonus si aggiunge
`?bonus=caccia` all'URL: `/play?quad=1&bonus=caccia` e `/tv?bonus=caccia`. Quella cartella
(`apps/frontend/public/assets/palata/`) resta **fuori da Git** finché la licenza
ODbL non è decisa: si popola copiando i tre file da `godot/generated/`.

## 3. (legacy) Configurare il progetto e il TileSet in Godot 4

> La TV mostra il PNG, quindi questa sezione non serve al gioco: resta come
> riferimento per gli script GDScript del prototipo precedente.

1. Creare un progetto 2D Godot 4 nella cartella `godot/` e aggiungere
   `scripts/osm_map_layer.gd` e `scripts/grid_player.gd`.
2. Preparare una texture atlas originale di cinque tile adiacenti da 16x16:
   pavimentazione, edificio, erba, acqua e terreno sconosciuto. Usare filtro
   nearest-neighbor per mantenere i pixel netti. L'atlante deve essere largo
   80px e alto 16px; evitare sprite o marchi di giochi esistenti.
3. Creare una scena con `Node2D` radice e un figlio `TileMapLayer` chiamato
   `World`. Creare un `TileSet`, impostare `Tile Size` a `16 x 16`, aggiungere
   l'atlante come `TileSetAtlasSource`, con `Texture Region Size` `16 x 16`.
   Le coordinate atlas predefinite nello script sono:
   `R=(0,0)`, `B=(1,0)`, `G=(2,0)`, `W=(3,0)`, `.`=`(4,0)`.
4. Collegare `osm_map_layer.gd` a `World`, impostare `map_json_path` al JSON
   importato e verificare `atlas_source_id` nell'Inspector. L'ID è quello
   assegnato alla sorgente atlas nel TileSet; se diverso da `0`, aggiornare
   l'export.
5. Nel TileSet, aggiungere un layer di fisica 2D. In `TileSetAtlasSource`,
   assegnare una collisione rettangolare piena ai tile `B`, `W` e `.`.
   Lasciare senza collisione `R` e `G`. Le collisioni sono per tile, quindi
   Godot le istanzia automaticamente per tutte le celle importate.
6. In `TileSet` > `Custom Data Layers`, aggiungere due proprietà di tipo
   `bool`: `walkable` e `encounter`. Impostarle sui tile:
   - strada `R`: `walkable=true`, `encounter=false`
   - erba `G`: `walkable=true`, `encounter=true`
   - edificio, acqua e vuoto `B/W/.`: entrambe `false`
7. Aggiungere un `CharacterBody2D` alla scena e collegare `grid_player.gd`.
   Assegnare il nodo `World` alla proprietà `map_layer`; aggiungere un figlio
   `Sprite2D` con un personaggio originale da 16x16. Il prototipo usa le azioni
   standard `ui_up/down/left/right`. Collegare il segnale
   `entered_encounter_tile` alla logica degli incontri.
8. Avviare la scena: il layer legge il JSON e crea la mappa; il giocatore si
   muove una cella alla volta, non entra nei tile non calpestabili e segnala
   l'ingresso nell'erba.

## TV, telefoni e movimento condiviso

Questo prototipo si occupa solo di conversione/rendering locale e movimento
single-player di prova: non aggiunge endpoint o codice al server quizzOne.
Per la modalità serata, mantenere la mappa statica sulla TV e inviare dal
joystick remoto solo comandi direzionali a un server autorevole. Il server
valida la cella di destinazione (tile `walkable`), aggiorna la posizione di
ogni squadra e pubblica gli snapshot ai client TV; non fidarsi di posizioni
inviate liberamente dal browser. La TV disegna tutti i marker sopra `World`.
Questa integrazione realtime è una fase successiva e resta indipendente dal
gioco attuale.

## Test e attribuzione

```powershell
python -m unittest discover -s tests -v
```

I dati OpenStreetMap sono disponibili sotto licenza ODbL: mostrare
**© OpenStreetMap contributors** sulla mappa/nei crediti e rispettare gli
obblighi di attribuzione e condivisione applicabili. Non includere estratti OSM
nel repository senza aver verificato licenza, dimensioni e necessità di
versionarli. Il prototipo non scarica dati: importa file locali forniti
dall'operatore.
