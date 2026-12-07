# MAPPA CACCIA — Montecilfone e Termoli

| | |
|---|---|
| Build | quizzOne 4.0.0, commit `87a079f7` |
| Data | 7 dicembre 2026, 23:45–23:55 |
| Comando | `node scripts/caccia/configura.mjs "<paese>"` (npm run non funziona dal percorso UNC) |
| Dati | `dati/caccia-montecilfone.log`, `dati/caccia-termoli.log` |
| Ripristino | `git checkout -- data/caccia/impostazioni.json`; rimossa `data/caccia/termoli` e gli asset pubblici; Palata intatta |

## Montecilfone — BLOCCO

```
MAPPA — Montecilfone, Campobasso: superficie statica 3.46 km² · raggio 1050 m
ValueError: Relazione 2: way 972802857 mancante.
```

La geocodifica trova il paese, ma il generatore si fermaassemblando una relazione OSM: la way 972802857 manca nel dataset scaricato. Non è un problema di rete (il download è avvenuto): è il parser che non gestisce una relazione incompleta. **Nessuna mappa è stata generata** e nessun dato è stato inventato.

- Tempo di generazione: non strumentato (il comando si è fermato all'errore in pochi secondi).
- Superficie: 3,46 km² · raggio 1050 m (vincolo rispettato).
- Esito: **BLOCCO**, mappa non disponibile.

## Termoli — generata, non giocata

```
Termoli: 2100x1181 m · 4200x2362 px
edifici                        572
strade                         825
luoghi                         35
celle calpestabili             547078
calpestabile sul totale        22.1%
componente connessa            100.0%
partenza raggiungibile         sì
luoghi raggiungibili           sì
tesori potenziali              547078
celle edificio nella maschera  0
esito                          PASS
```

- Tempo: non strumentato (geocodifica + OSM + rendering + screenshot; il comando è durato pochi minuti).
- Superficie: 3,46 km², raggio 1050 m: **identica a Palata** (vincolo rispettato).
- Edifici/strade/luoghi coerenti; 100% della componente connessa; partenza raggiungibile.
- **5 luoghi automatici saltati perché non raggiungibili**: «Termoli», «Istituto Tecnico Commerciale "Boccardi"», «Istituto Tecnico per Geometri», «Istituto tecnico Nautico», «Circolo della Vela». I luoghi restano 35, ma i nomi più riconoscibili del paese possono mancare.
- Screenshot generati: `docs/screens/caccia/tv-termoli.png`, `piazza-termoli.png`, `vicoli-termoli.png` (rimossi dopo la prova: non vanno nel commit).
- **Non giocata:** avviare la Caccia su Termoli richiede di cambiare la mappa nel servizio/regia e riavviare il flusso; non l'ho fatto per non toccare la configurazione di Palata. Quindi joystick, camera, quattro telefoni, tesori, X, selfie e punti su Termoli **non sono verificati**.

## Ripristino

- `data/caccia/impostazioni.json` riporta solo `palata` (41.8879, 14.7885), superficie 3,46 km², raggio 1050 m.
- Rimossi `data/caccia/termoli`, `apps/frontend/public/assets/treasure-hunt/termoli` e i tre screenshot di Termoli.
- `git status` non mostra file OSM né mappe: nel commit entrano solo report e codice di prova.

## Cosa funziona (provato e OK)

| Prova | Esito |
|---|---|
| Vincolo superficie/raggio su entrambe le generazioni | OK (3,46 km², 1050 m) |
| Termoli: edifici, strade, luoghi, walkable 22,1%, connessione 100% | OK |
| Termoli: nessuna cella edificio nella maschera | OK (0) |
| Palata ripristinata e funzionante dopo le prove | OK |

## Non verificato / non verificabile

- **Montecilfone:** BLOCCO (relazione OSM incompleta).
- **Termoli in gioco:** non giocata.
- **Tema e relief di Termoli:** generati ma non ispezionati in TV; non posso dire se sono leggibili a 3 m.
- **Prestazioni di generazione:** tempi misurati a mano, non strumentati.
