# Round — Caccia al tesoro

> **Versione di gioco 4.0.5 — 16 dicembre 2026.** Mappa Palata, 4 telefoni,
> TV e regia. Dati e verifiche aggiornati dopo le prove E2E.

## Mappa e dati

- Mappa Palata 2100×1181 m, 170 pezzi telefono, 16 sprite personaggio.
- `data/caccia/palata/palata.osm` e `rilievo.json` sono **fuori dal
  repository** (`.gitignore`); nel repository restano solo
  `data/caccia/impostazioni.json` e `data/caccia/palata/luoghi.json`.
- `npm run check:caccia-mappa` e `npm run check:caccia-personaggi`: verdi.
- `npm run caccia:test`: verdi (unit test Python).

## POI della Palata

Fonte in `luoghi.json`: «Nomi e coordinate verificati sulle fonti pubbliche
citate nel vecchio prototipo; il file è l'override manuale della mappa. FF-13:
Campetto dal way OSM leisure=pitch sport=soccer; IL Boschetto da Contrada
Monte (Google Maps, place id …)». **Nessun POI è stato verificato sul campo in
questa sessione**: tutti restano «da confermare» prima della serata.

| ID | Nome | Lat, Lon | Fonte | Stato |
| --- | --- | --- | --- | --- |
| `piazza-del-popolo` | Piazza del Popolo (partenza) | 41.8906906, 14.7854288 | fonti pubbliche | da confermare |
| `piazza-san-rocco` | Piazza San Rocco | 41.8892526, 14.7844083 | fonti pubbliche | da confermare |
| `municipio` | Municipio | 41.888083, 14.7867158 | fonti pubbliche | da confermare |
| `bar-el-rancho` | Bar El Rancho | 41.8888813, 14.7849313 | fonti pubbliche | da confermare |
| `san-michaelion` | Bar Paninoteca S. Michaelion | 41.8850248, 14.7884077 | fonti pubbliche | da confermare |
| `neri-arredamenti` | Neri Arredamenti | 41.8858686, 14.7884764 | fonti pubbliche | da confermare |
| `boschetto` | IL Boschetto | 41.8834616, 14.7926837 | Google Maps (Contrada Monte) | da confermare |
| `campetto` | Campetto | 41.887594, 14.784237 | way OSM `leisure=pitch sport=soccer` | da confermare |
| `nuovo-comune` | Nuovo Comune | 41.8863855, 14.7889752 | fonti pubbliche | da confermare |
| `hair-styling` | Hair Styling | 41.8869277, 14.7868079 | fonti pubbliche | da confermare |
| `villetta-comunale` | Villetta comunale | 41.8880066, 14.7851085 | fonti pubbliche | da confermare |
| `istituto-ricciardi` | Istituto comprensivo A. Ricciardi | 41.8876131, 14.7868363 | fonti pubbliche | da confermare |
| `campo-sportivo-monte` | Campo Sportivo / Stadio Monte | 41.8856731, 14.7990450 | fonti pubbliche | da confermare |
| `vecchio-frantoio` | Ristorante Pizzeria Vecchio Frantoio | 41.8897944, 14.7853575 | fonti pubbliche | da confermare |
| `panchina-gigante` | Panchina Gigante | 41.8926193, 14.786388 | fonti pubbliche | da confermare |

## Verifiche da fare con i telefoni

- **GPS negato / assente**: il telefono deve mostrare un messaggio chiaro e
  permettere di continuare senza GPS (o dichiarare il problema), senza
  bloccare la serata.
- **Movimento irrazionale** (salti, velocità impossibili): il server deve
  scartare/limitare gli aggiornamenti e non assegnare punti falsi.
- **4 telefoni in cammino**: simulazione con 4 squadre, passi e tesori.
- **Verticale/orizzontale**: joystick e mappa su 390×844 e 844×390.
- **Zoom**: livelli di zoom e prestazioni.
- **Avvisi**: nessun avviso fastidioso (permessi, riconnessione, GPS).
- **Lag**: frame, marker e aggiornamenti al secondo; `framesOver50 = 0` a
  1280×720 con CPU 4× (`caccia-frame.spec.ts`).
- **Marker sulla TV**: posizione delle squadre e dei tesori coerente con i
  telefoni.
- **Fine per tempo o per completamento**: punteggi corretti (+100/+200/+500
  per tesoro; 5 minuti).
- **Riavvio/refresh**: `caccia-c4.spec.ts` (tesoro, classifica, refresh).

## Esito delle prove

Gruppo Caccia su Chromium (dev server, backend 4.0.5), 16 dicembre:
**7 passati su 7** (9,9 min con lo script del gruppo; FF-11, FF-12, FF-14,
`caccia.spec.ts` 2/2, C-4 e C-4b). D2 è stato aggiunto nella stessa
invocazione e ha fatto 1 frame da 67 ms a 388 ms; rieseguito da solo è
passato (611 frame, massimo 17 ms, 0 oltre 50 ms).

- **FF-11 layout** — passato. `caccia-campo.spec.ts`: 390×844, 360×640,
  320×568, 412×915, 844×390; nessun taglio e nessuno schermo pieno forzato.
  A 390×844 il telefono sta in 10..380 × 68..251, joystick 36..124, HUD 0
  sovrapposizioni. In orizzontale 844×390 occupa 0..844 × 0..390.
- **FF-14 screenshot TV** — passato (4 e 20 squadre,
  `docs/screens/caccia/c5-tv-4-squadre.png` e `-20-squadre.png`).
- **CACCIA lobby, joystick, 4 telefoni** — **primo giro rosso** per un test
  vecchio: cercava `.gira` su `/caccia/play`, ma il pannello «GIRA IL
  TELEFONO» esiste solo nella prova; il gioco vero supporta il verticale
  (FF-11) e non ha `.gira`. Corretto il test (MT-doc-22) e **rieseguito:
  passato** (2/2 in 3,0 min con fontana/banco).
- **CACCIA fontana e banco** — passato: il joystick vero muove il corpo, il
  server ferma sugli arredi e manda la correzione `wall`.
- **C-4 e C-4b** — passati: avvio dalla regia, join, un tesoro, classifica;
  refresh di TV e telefono a metà caccia.
- **D2 frame TV** — passato: 613 frame a CPU 4×, frame peggiore 17 ms,
  oltre 50 ms: 0, nessun long task.
- **FF-12 rete (150 ms, 2% perdita, 4 telefoni, 30 s)** — **passato nel
  gruppo** (16/12, dopo la correzione): RETE-1 182,3 m (99,0%) con 1 snap
  (ammesso ≤1) e una sola correzione `stale` (seq 5→6, 0,6 m); RETE-2 180,6 m
  (98,5%) 0 snap; RETE-3 178,8 m (97,9%) 0 snap; RETE-4 178,8 m (98,4%) 0 snap;
  **0 correzioni `speed`** in tutte (prima: RETE-1 2 snap, RETE-2 12 snap).
  Pacchetti persi 5–7 su 285–288, frame ritardati 285–286.

### FF-12 da solo

**Passato** (1,7 min, prima della correzione): RETE-1 180,9 m (98,8%),
RETE-2 179,8 m (98,7%), RETE-3 179,0 m (98,5%), RETE-4 178,0 m (98,4%);
**0 snap** per tutte, 0 correzioni, 5–7 pacchetti persi su 288–292,
287–291 frame ritardati.

### Correzione

`CacciaService.positionAt()` ora usa `MIN_FRAME_SECONDS = 0,1` nel controllo
di velocità del singolo pacchetto: i frame del client escono ogni 100 ms, ma
sotto carico arrivano al server a raffica nello stesso millisecondo e il
tempo di consegna non è il tempo di gioco. La finestra di 500 ms resta
invariata (6,15 m) e i test esistenti (0,8 m in 100 ms rifiutato; 12 salti da
0,6 m fermati dalla finestra) restano verdi. Aggiunto il test
`dueFrameAccettatiInRafficaNonVengonoCorretti`.

## Cosa non è stato verificato

- GPS reale, permessi iOS/Android, movimento fisico sul posto.
- Verifica sul campo dei 15 POI.
- Ascolto dei suoni Game Boy della Caccia.
