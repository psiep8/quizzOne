# Caccia al tesoro — controlli C-0

> **Versione di gioco 4.0.0 — 5 dicembre 2026.**

Fase **C-0** del §10 della [SPEC](./SPEC-CACCIA-AL-TESORO-SU-MAIN.md): generatore,
scena vettoriale, maschera calpestabile, luoghi, controlli, Palata rigenerata e
screenshot. Non sono state implementate route, server, telefoni, Game Boy, camera
fluida o suoni; le decisioni D1–D10 restano aperte.

## Comando

```bash
npm run caccia:test
npm run caccia:genera -- "Palata, Campobasso"
```

In questa macchina il generatore usa il Python portatile 3.13 in `.tools/`
(ignorato da Git) perché il Python di sistema 3.15 non ha ancora i wheel di
Shapely/Pillow. Su una macchina normale:

```bash
python -m pip install -r requirements.txt
npm run caccia:genera -- "Palata, Campobasso"
```

Per rigenerare **esattamente** Palata dagli input locali, senza rete:

```bash
npm run caccia:palata
```

Gli input stanno in `data/caccia/palata/`: l'estratto `palata.osm`, i luoghi in
`luoghi.json` e le quote in `rilievo.json`. L'estratto OSM e le quote non sono
versionati: restano sulla macchina della serata. Se ci sono, il comando fissa
centro (14.7885,41.8879) e raggio (1050 m), quindi lo stesso estratto produce
gli stessi byte di `map-tv.png` e `walk.bin`; Overpass e OpenTopoData non vengono
interrogati.

Se la mappa non è mai stata generata, la build avvisa e prosegue senza la
Caccia. Se invece è presente ma non torna con il manifest, la build si ferma su
`npm run check:caccia-mappa`, che dice come rigenerarla. La CI salta la
generazione se l'estratto OSM non è nel checkout: in quel caso la build prosegue
senza la Caccia.

Il ritaglio è stato allargato il 2 dicembre 2026 per comprendere il campo
sportivo al monte, a est: 2 100×1 181 m invece di 1 440×810 m. Il rilievo del
terreno è nuovo: quote da OpenTopoData (SRTM 30 m), griglia 41×23 in
`data/caccia/palata/rilievo.json` (locale), ombreggiatura e curve ogni 5 m
nella mappa TV. La mappa del telefono resta piatta, a quattro toni.

Gli asset in `apps/frontend/public/assets/treasure-hunt/` sono ignorati da Git,
come l'estratto OSM e le quote. Gli screenshot in `docs/screens/caccia/` sono i
riferimenti versionati.

## Tabella dei controlli

| Controllo | Esito | Valore |
|---|---|---|
| Test Python (`npm run caccia:test`) | **PASS** | 8 test, 0 errori |
| Geocodifica Nominatim | **PASS** | Palata, CB · 41.8905148, 14.785357 |
| Cache geocodifica | **PASS** | `.cache/osm/geocode-*.json` con data |
| Download OSM / cache | **PASS** | Overpass JSON in `.cache/osm/`; fallback API map per i ritagli piccoli |
| Formato scena | **PASS** | `scene.json` v1, coordinate in metri, y verso sud |
| Edifici | **PASS** | 628 (soglia di attenzione: ≥200) |
| Strade | **PASS** | 80 way calpestabili |
| Luoghi | **PASS** | 17 (soglia di attenzione: ≥5) |
| Luoghi su cella calpestabile | **PASS** | 17/17 |
| Luoghi raggiungibili dalla partenza | **PASS** | 17/17 |
| Maschera calpestabile | **PASS** | 2100×1181 celle da 1 m; 63.238 celle |
| Edifici dentro la maschera | **PASS** | 0 celle |
| Componente esportata | **PASS** | 100% delle celle esportate |
| Componente grezza prima della potatura | **PASS** | 88,3% (le isole non giocabili vengono escluse) |
| Rilievo del terreno | **PASS** | griglia 41×23, quote 376,4–528,6 m, curve ogni 5 m |
| Partenza | **PASS** | snap 0,79 m; `Piazza del Popolo` |
| Tesori potenziali | **PASS** | 63.238 celle, tutte nel componente della partenza |
| `walk.bin` | **PASS** | 310.603 byte, bit row-major, MSB a sinistra |
| PNG TV | **PASS** | 4200×2362 px (2 px/m), ridotto a 1280×720 per lo screenshot |
| Indice e manifest | **PASS** | `index.json`, `manifest.json`, SHA-256 di scena/maschera/PNG |
| `framesOver50` TV | **non misurato** | richiede il renderer runtime della fase successiva |

### Snap dei luoghi

| Luogo | Cella | Snap |
|---|---|---:|
| Bar Pinti | 790,267 | 0,88 m |
| Piazza San Rocco | 711,440 | 0,45 m |
| Nuovo Comune | 1087,758 | 1,88 m |
| Bar El Rancho | 755,485 | 4,22 m |
| Villetta comunale | 775,576 | 6,60 m |
| Panchina Gigante | 875,72 | 6,77 m |
| Chiesa di San Rocco | 703,454 | 7,21 m |
| Ristorante Pizzeria Vecchio Frantoio | 786,386 | 7,45 m |
| Hair Styling | 903,705 | 9,42 m |
| Bar Paninoteca S. Michaelion | 1033,919 | 12,84 m |
| Chiesa di Santa Maria La Nova | 812,294 | 17,38 m |
| Neri Arredamenti | 1062,829 | 19,52 m |
| Triworks | 710,711 | 28,55 m |
| Campo Sportivo / Stadio Monte | 1895,810 | 38,91 m |
| Municipio | 933,538 | 44,44 m |
| Istituto comprensivo A. Ricciardi | 869,665 | 60,73 m |
| Boschetto | 1633,851 | 77,60 m |

La tolleranza è per luogo: il Municipio, l'Istituto e il Boschetto sono fuori
dal filo stradale e usano un aggancio più largo, ma restano nel componente
raggiungibile. La partenza è `Piazza del Popolo`, cella 796,280.

## Immagini di riferimento

### TV

![Mappa TV di Palata](screens/caccia/tv-palata.png)

### El Rancho — prima (vecchio render a tile) / dopo (scena vettoriale)

![El Rancho prima](screens/caccia/el-rancho-prima.png)

![El Rancho dopo](screens/caccia/el-rancho-dopo.png)

Il prima è lo screenshot del vecchio prototipo a tile, con i tagli triangolari
sugli angoli degli edifici. Il dopo è lo stesso luogo nella scena vettoriale:
tetti ortogonalizzati, parete in ombra e contorno pieno.

### Piazza

![Piazza del Popolo](screens/caccia/piazza-palata.png)

### Vicoli

![Vicoli del centro storico](screens/caccia/vicoli-palata.png)

### Fixture inventata di El Rancho

![Fixture El Rancho](screens/caccia/el-rancho-fixture.png)

La fixture `scripts/caccia/tests/fixtures/el-rancho.xml` non contiene dati OSM
reali: è un piccolo paese inventato con case ruotate e spigoli veri, usato dai
test per verificare che la maschera non attraversi i muri.

## Cosa resta fuori dalla C-0

- route `/caccia`, `/caccia/play`, `/caccia/prova`;
- `CacciaService`, controller dedicato, allow-list, stato autorevole;
- spawn, tesori, punteggi, fine partita;
- telefono Game Boy, camera fluida, suoni;
- decisioni D1–D10.

Attribuzione: **© OpenStreetMap contributors**, dati ODbL 1.0. La mappa e il
manifest riportano l'attribuzione; l'estratto OSM non è versionato.
