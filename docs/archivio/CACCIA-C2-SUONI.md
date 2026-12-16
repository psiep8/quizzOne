# Caccia al tesoro — C-2, i suoni Game Boy

> Versione di gioco 4.0.0 — 5 dicembre 2026.

La C-2 porta i suoni della caccia: tredici file `.m4a` in stile Game Boy, il
catalogo degli eventi e i metodi di `AudioService`; la C-5 aggiunge
`caccia-caldo` per l'aiuto a caldo/freddo. I suoni sono la nostra
sintesi renderizzata (`scripts/audio/render-caccia.mjs`), non campioni di
libreria: in `FONTI.txt` e nei crediti risultano «Nostra».

![Telefono in gioco](screens/caccia/telefono-prova.png)

## Come rigenerarli

```bash
npm run audio:caccia                               # i tredici wav in _src/caccia
node scripts/audio/process-audio.mjs                # normalizza e codifica in m4a
node scripts/audio/process-audio.mjs --credits      # rigenera i crediti
```

`render-caccia.mjs` accetta `--only <nome>` per rifare un suono solo. Il file
grezzo finisce in `apps/frontend/public/assets/audio/_src/caccia/` (ignorata da
Git), il `.m4a` in `caccia/` (versionato) e la riga in `FONTI.txt`.

## I tredici suoni

Quattro voci come il Game Boy: due onde a impulso (12,5%, 25%, 50% di duty), un
canale triangolare per il corpo basso e un canale di rumore per i colpi. Il seme
del rumore è fisso, quindi due render danno lo stesso file.

| Evento | File | Bus | Max | Uso | Picco misurato |
|---|---|---|---:|---|---:|
| `cacciaScelta` | `caccia/caccia-scelta.m4a` | telefono | 0,2 s | blip di selezione del personaggio | −2,9 dBFS |
| `cacciaConferma` | `caccia/caccia-conferma.m4a` | telefono | 0,8 s | jingle di conferma | −3,1 dBFS |
| `cacciaPasso` 1 | `caccia/caccia-passo-1.m4a` | telefono | 0,12 s | passo, variante A | −3,6 dBFS |
| `cacciaPasso` 2 | `caccia/caccia-passo-2.m4a` | telefono | 0,12 s | passo, variante B | −3,4 dBFS |
| `cacciaMuro` | `caccia/caccia-muro.m4a` | telefono | 0,25 s | colpo leggero contro il muro | −3,1 dBFS |
| `cacciaCaldo` | `caccia/caccia-caldo.m4a` | telefono | 0,15 s | bip del caldo/freddo, più fitto se vicino | −2,1 dBFS |
| `cacciaTesoro` 50 | `caccia/caccia-tesoro-50.m4a` | entrambi | 0,8 s | arpeggio della taglia da 50 | −3,6 dBFS |
| `cacciaTesoro` 100 | `caccia/caccia-tesoro-100.m4a` | entrambi | 0,9 s | arpeggio della taglia da 100 | −3,2 dBFS |
| `cacciaTesoro` 200 | `caccia/caccia-tesoro-200.m4a` | entrambi | 1,2 s | arpeggio della taglia da 200, con basso | −3,2 dBFS |
| `cacciaX` | `caccia/caccia-x.m4a` | TV | 1,1 s | tonfo e «ta-da» quando compare la X | −3,2 dBFS |
| `cacciaVia` | `caccia/caccia-via.m4a` | entrambi | 1,3 s | 3-2-1 e via | −3,2 dBFS |
| `cacciaUltimi10` | `caccia/caccia-ultimi10.m4a` | entrambi | 1,2 s | tic che accelera negli ultimi dieci secondi | −3,1 dBFS |
| `cacciaFine` | `caccia/caccia-fine.m4a` | entrambi | 2,3 s | fanfara di fine partita | −2,5 dBFS |

I suoni sotto 1,2 s sono normalizzati sul picco a −3 dBFS, non sul LUFS: la
misura integrata su 0,1 s non ha senso e `ebur128` la legge come silenzio
(−70 LUFS), quindi nei crediti il valore è «—» e conta il picco. `caccia-fine`
dura abbastanza per il loudnorm a −16 LUFS.

## Cosa è collegato

- **Scelta e conferma** suonano nella lobby del telefono, quando si tocca
  UOMO/DONNA e «INIZIA LA PROVA».
- **Passi** suonano mentre il personaggio cammina: un passo ogni ~1,7 m, due
  varianti alternate, distanza minima 220 ms.
- **Fine partita** suona quando il timer arriva a zero; **ultimi dieci** a ogni
  secondo degli ultimi dieci.
- **Muro** ha il file e il metodo; dalla C-3 il server manda `sound:
  "cacciaMuro"` quando rifiuta una posizione non calpestabile.
- **Tesoro** ha il file, le tre varianti e il metodo: dalla C-3 il server decide
  il contatto e la taglia e manda `sound: "cacciaTesoro"` con `variant` 0/1/2;
  il telefono non invia mai tesori raccolti.
- **X**, **via**, **ultimi dieci** e **fine** hanno il cue nel contratto degli
  eventi della C-3 (`cacciaX`, `cacciaVia`, `cacciaUltimi10`, `cacciaFine`);
  la regia TV che li suona arriva con la C-4. Il sottofondo TV resta fuori.

Dalla C-5 c'è anche `caccia-caldo`: il bip del caldo/freddo, più fitto quando
il tesoro è vicino. Resta fuori `caccia-bed` (sottofondo opzionale della TV).

## Test

- `apps/frontend/src/app/core/services/audio-assets.spec.ts` controlla che ogni
  file del catalogo esista, abbia la riga in `FONTI.txt` e che gli effetti
  restino sotto il tetto di peso.
- `audio-catalog.spec.ts` controlla che ogni evento abbia volume, distanza minima
  e varianti nei limiti, che `cacciaTesoro` abbia tre varianti e che ogni metodo
  `playCaccia*` punti a un evento del catalogo.
- Il catalogo non tocca la classifica: i punti si assegnano solo col server e
  l'interruttore «ASSEGNA PUNTI».
