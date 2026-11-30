# quizzOne — SPEC "Caccia al tesoro di Palata" (bonus mappa) · v1 · 30/11/2026

Stato: **proposta aggiornata**. Non va in scaletta e non tocca `main` finché non
lo dice il proprietario. Si lavora nel worktree di `feature/treasure-hunt-godot`.

**v1 (30/11/2026) — gioco semplificato dal proprietario.** Niente domande, niente
tesori da sbloccare: si cammina sulla mappa e si raccolgono gruzzoli di denaro.
È un bonus "da ricordo": solo camminare e accumulare. La grafica conta più delle
regole: sprite 16×16 a quattro direzioni sopra un PNG pre-renderizzato, atlas di
tile a quattro toni di verde (stile 8 bit, Game Boy, vista top-down), nessun
asset preso da altri giochi.

## 1. Idea in una frase
Sulla TV la mappa pixel-art di Palata con gli omini; sul telefono la vista
ravvicinata con i tasti per camminare. Le squadre girano per il paese a
raccogliere gruzzoli: vince chi ne prende di più entro la fine del bonus.

## 2. Decisioni

| # | Domanda | Stato |
|---|---|---|
| G1 | Cosa si vede in TV | **deciso**: solo la mappa, i puntini delle squadre che si muovono e i pallini dei posti dove sono state raccolte le monete. Nessun comando sulla TV; i dati arrivano da `PALATA_ACTORS_SOURCE` (oggi `PalataDemoActors`). |
| G2 | Partenza | proposta: tutti sulla piazza, stessa cella, nessuna collisione fra squadre |
| G3 | Come si prende un gruzzolo | **deciso**: camminando sulla sua cella |
| G4 | Quanti e quanto valgono | **aperto**: numero, valore, eventuale bonus |
| G5 | Durata / vittoria | **aperto**: proposta 8–10 minuti, vince chi ha più gruzzoli |
| G6 | Squadra disconnessa | proposta: resta fermo, riparte dallo stato del server |
| G7 | Erba e incontri | **eliminato**: nei dati non c'è erba e non ci sono incontri |
| G8 | Dove sta nella serata | **deciso**: bonus manuale dalla regia, fuori da `planBonusSlots` |
| G9 | Telefoni | proposta: un telefono per squadra; la route `/caccia` è la vista remoto (finestra 20×20 su griglia a 4,5 m/tile, joystick col pollice) |
| G10 | Scala | **deciso**: 9 m/tile, 160×90 tile da 16 px = 2560×1440 (1440×810 m) |

I punti passano dal registro punteggi esistente (nessun sistema parallelo).

## 3. Decisione tecnica
La TV mostra il **PNG pre-renderizzato** (alternativa A): canvas/`<img>`
1280×720 con `image-rendering: pixelated`, omini posizionati sopra. Niente
Godot/WASM in serata. Gli script GDScript in `godot/` restano come prototipo
storico, non sono la strada scelta.

## 4. Grafica (fase 0–1)
1. **Ritaglio 16:9**: 160×90 tile da 16 px, scala **9 m/tile** (1440×810 m),
   centro `14.7910, 41.8885`: dal campo sportivo a ovest al nucleo con
   campo/tennis a est, cioè la Palata intera. Il confronto 4/8/16 resta come
   riferimento.
2. **Atlas originale 16×16** su quattro verdi (`#0b2416 #17492a #2f7a43
   #9ecf86`): strada, edificio, erba, acqua, vuoto, albero, panchina.
3. **Personaggi 16×16** originali: 2 generi (donna con capelli lunghi e gonna,
   uomo con pantaloni) × 4 colori squadra, 4 direzioni × 2 frame di cammino,
   contorno scuro per leggersi anche sulle strade chiare. Stanno tutti in
   `palata-characters.png`, una riga per personaggio.
4. **Pre-render**: `palata-map.png` (2560×1440, con etichette per la TV),
   `palata-map-phone.png` (senza etichette, per la finestra 13×13 del telefono) e
   `palata-grid.json` (celle camminabili, partenza, celle dei luoghi). I colori
   seguono la satellite (prato, campi, strade beige, tetti in cotto, bosco) e la
   mappa è **ruotata di 180°** (`--rotate 180`). Sulla
   mappa compaiono pin ed etichette dei luoghi rilevanti: partenza, Santa Maria
   La Nova, San Rocco, piazza San Rocco, municipio, bar.
5. **Luoghi** in `data/pois.json` (id, nome, coordinate), separato dall'OSM.
   Le due chiese sono **Santa Maria La Nova** e **San Rocco**.
6. **Licenza**: il PNG è un'opera prodotta (attribuzione «© OpenStreetMap
   contributors»), la griglia è un database derivato (ODbL). Finché la licenza
   non è decisa, griglia e PNG restano fuori da Git; l'estratto `.osm` non entra
   mai nel repo.

## 5. Realtime (fase 2): il server comanda
```
Telefono  →  intenzione TH_MOVE (direzione + seq)
Server    →  valida e muove (stato autorevole)
TV        ←  snapshot completi ~5/s
```
Il server valida sessione, squadra, fase, direzione (enum), cooldown ~250 ms e
cella camminabile. Gruzzoli, punteggi e posizioni vivono **solo** nel server.
Sicurezza: `WebSocketConfig` non basta, serve un handler dedicato e un test che
dimostri che una posizione inviata dal client non viene mai rilanciata.

## 6. Interfacce
- **TV**: mappa intera, omino per squadra con nome corto, timer, classifica a
  gruzzoli, crediti OSM. Solo `transform`/`opacity` per muovere gli omini.
- **Telefono**: finestra ~11×11 tile attorno alla squadra, tasti grandi N/S/E/O
  (pointer down/up/cancel, ripetizione tenendo premuto). **Nessuna schermata
  domanda**: è stata eliminata con la v1.
- **Accessibilità**: etichette sui tasti, esito non affidato al solo colore.

## 7. Fasi
| Fase | Contenuto | Stato |
|---|---|---|
| 0 | ritaglio 16:9, atlas, PNG con etichette, griglia, test | **fatto** |
| 1 | omino che cammina su `palata-map.png`: demo locale e route `/caccia` con D-pad | **fatto**; telefono in serata e gruzzoli da fare |
| 2 | server autorevole + STOMP + snapshot + ripresa | da fare |
| 3 | gruzzoli, punteggi nel registro, classifica, fine partita | da fare |
| 4 | (opz.) eventi o zone disegnate a mano | solo dopo la prova in sala |
| 5 | integrazione bonus in regia, manuale, crediti | da fare |

## 8. Rischi
- **Omini sovrapposti** sulla piazza (14–20 squadre): spawn su celle vicine,
  nomi corti.
- **Wi-Fi del locale**: pochi messaggi, snapshot completi, nessuna previsione.
- **Gruzzoli irraggiungibili**: la build dei luoghi verifica già la
  raggiungibilità dalla piazza; lo stesso controllo va applicato ai gruzzoli.
- **Licenza**: nessun `.osm` nel repo, nessun derivato committato senza
  decisione esplicita.

## 9. Prompt per l'AI del branch
Lavora solo nel worktree di `feature/treasure-hunt-godot`; leggi questo file e
`AI-HANDOFF.md`; non toccare `main` né le modifiche locali degli altri; un
commit per passo con i test; dove una regola è «aperto» (§2) fermati e chiedi.
