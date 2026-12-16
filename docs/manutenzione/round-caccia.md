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

Gruppo Caccia su Chromium (dev server, backend 4.0.4), 16 dicembre:
**6 passati, 2 rossi** (9,2 min). I due rossi sono stati analizzati e
rieseguiti a parte.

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
- **FF-12 rete (150 ms, 2% perdita, 4 telefoni, 30 s)** — **rosso nel gruppo**:
  RETE-1 184,5 m (100,7%) con **2 snap** (soglia ≤1), RETE-2 202,4 m (111%)
  con **12 snap**, RETE-3 178,9 m (98,5%) 0 snap, RETE-4 178,4 m (98,6%)
  0 snap. Le correzioni sono tutte `speed`: fra due pacchetti accettati
  passano 87–155 ms ma la distanza è 1,2–2,8 m (ammesso 0,67–1,08 m),
  quindi il client ha inviato posizioni a raffica dopo uno stallo. Nel giro
  da solo l'esito è riportato sotto.

### FF-12 da solo

**Passato** (1,7 min): RETE-1 180,9 m (98,8%), RETE-2 179,8 m (98,7%),
RETE-3 179,0 m (98,5%), RETE-4 178,0 m (98,4%); **0 snap** per tutte,
0 correzioni, 5–7 pacchetti persi su 288–292, 287–291 frame ritardati.
Conclusione onesta: la prova passa da sola, ma nel gruppo con gli altri test
Caccia è andata rossa per raffiche di posizioni (`speed`), quindi resta
instabile sotto carico (MT-B13). Il gioco non ha mostrato correzioni né snap
quando la macchina era scarica.

## Cosa non è stato verificato

- GPS reale, permessi iOS/Android, movimento fisico sul posto.
- Verifica sul campo dei 15 POI.
- Ascolto dei suoni Game Boy della Caccia.
