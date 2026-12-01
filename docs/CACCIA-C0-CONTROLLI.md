# Caccia al tesoro — controlli C-0

> **Versione di gioco 3.2.0 — 1 dicembre 2026.**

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

Per rigenerare **esattamente** Palata dai dati già presenti, senza dipendere dal
download:

```bash
python scripts/caccia/genera.py "Palata, Campobasso" \
  --slug palata \
  --centro 14.786956,41.888288 \
  --raggio 720 \
  --osm <estratto OSM locale>
```

L'estratto OSM e gli asset in `apps/frontend/public/assets/treasure-hunt/` sono
ignorati da Git. Gli screenshot in `docs/screens/caccia/` sono i riferimenti
versionati.

## Tabella dei controlli

| Controllo | Esito | Valore |
|---|---|---|
| Test Python (`npm run caccia:test`) | **PASS** | 6 test, 0 errori |
| Geocodifica Nominatim | **PASS** | Palata, CB · 41.8905148, 14.785357 |
| Cache geocodifica | **PASS** | `.cache/osm/geocode-*.json` con data |
| Download OSM / cache | **PASS** | Overpass JSON in `.cache/osm/`; fallback API map per i ritagli piccoli |
| Formato scena | **PASS** | `scene.json` v1, coordinate in metri, y verso sud |
| Edifici | **PASS** | 557 (soglia di attenzione: ≥200) |
| Strade | **PASS** | 70 way calpestabili |
| Luoghi | **PASS** | 9 (soglia di attenzione: ≥5) |
| Luoghi su cella calpestabile | **PASS** | 9/9 |
| Luoghi raggiungibili dalla partenza | **PASS** | 9/9 |
| Maschera calpestabile | **PASS** | 1440×810 celle da 1 m; 37.203 celle |
| Edifici dentro la maschera | **PASS** | 0 celle |
| Componente esportata | **PASS** | 100% delle celle esportate |
| Componente grezza prima della potatura | **PASS** | 92,3% (le isole non giocabili vengono escluse) |
| Partenza | **PASS** | snap 1,13 m; `Piazza del Popolo` |
| Tesori potenziali | **PASS** | 37.203 celle, tutte nel componente della partenza |
| `walk.bin` | **PASS** | 145.800 byte, bit row-major, MSB a sinistra |
| PNG TV | **PASS** | 2880×1620 px (2 px/m), ridotto a 1280×720 per lo screenshot |
| Indice e manifest | **PASS** | `index.json`, `manifest.json`, SHA-256 di scena/maschera/PNG |
| `framesOver50` TV | **non misurato** | richiede il renderer runtime della fase successiva |

### Snap dei luoghi

| Luogo | Cella | Snap |
|---|---|---:|
| Bar Pinti | 588,124 | 0,30 m |
| Piazza San Rocco | 509,298 | 0,86 m |
| Bar El Rancho | 552,342 | 3,47 m |
| Chiesa di San Rocco | 501,312 | 7,18 m |
| Bar Paninoteca S. Michaelion | 830,760 | 12,15 m |
| Chiesa di Santa Maria La Nova | 610,152 | 16,99 m |
| Neri Arredamenti | 860,687 | 19,89 m |
| Municipio | 731,396 | 44,31 m |
| Boschetto | 1432,709 | 78,18 m |

La tolleranza è per luogo: il Municipio e il Boschetto sono fuori dal filo
stradale e usano un aggancio più largo, ma restano nel componente raggiungibile.
La partenza è `Piazza del Popolo`, cella 594,138.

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
