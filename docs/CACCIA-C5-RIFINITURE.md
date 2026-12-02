# Caccia al tesoro — C-5, le rifiniture

> Versione di gioco 3.2.0 — 2 dicembre 2026.

La C-5 chiude i contorni della caccia: aiuti a fasce sul telefono, bussola a
otto settori, cronaca in TV, classifica leggibile con venti squadre, crediti
nella pagina pubblica e questo manuale. Il confine resta lo stesso della C-3:
**il server è l'unico che conosce i tesori**; il telefono riceve solo fasce e
direzioni, mai coordinate.

## Telefono: camera, non mappa TV

La schermata server `/caccia/play` usa la stessa vista della C-1: camera di
**60×28 m** a 4 px/m, pezzi `phone/` senza targhette e personaggio 24×32. Il
PNG grande con le targhette resta solo sulla TV. In orizzontale il telefono si
stringe quanto basta per tenere dentro anche joystick e footer.

## Caldo/freddo

Il server calcola la distanza dal tesoro **non ancora trovato più vicino** e la
riduce a tre fasce. La busta privata `CACCIA_POSITION` contiene:

```json
"hint": { "hotCold": "hot", "compass": "NE" }
```

| `hotCold` | Distanza | Cosa fa il telefono |
|---|---:|---|
| `hot` | ≤ 10 m | mostra CALDO e suona il bip ogni ~240 ms |
| `warm` | > 10 m e ≤ 25 m | mostra TIEPIDO e suona ogni ~520 ms |
| `cold` | > 25 m | mostra FREDDO e suona ogni ~900 ms |

Il bip è il file `caccia/caccia-caldo.m4a`, aggiunto al catalogo e a
`FONTI.txt`; non è un volume che cresce, è il **ritmo** a farsi più fitto. Il
telefono non calcola la distanza e non riceve `x`/`y` del tesoro.

Se non resta nessun tesoro nascosto, il server non manda `hint` e il telefono
nasconde l'indicatore. Fuori da `PLAY` il campo non c'è.

## Bussola

Nello stesso `hint` arriva `compass`, la direzione del tesoro più vicino in
otto settori. La mappa ha `y` che cresce verso sud, quindi i settori sono:

| Sigla | Direzione |
|---|---|
| `N` | nord |
| `NE` | nord-est |
| `E` | est |
| `SE` | sud-est |
| `S` | sud |
| `SO` | sud-ovest |
| `O` | ovest |
| `NO` | nord-ovest |

Il telefono mostra la freccia ruotata e la sigla. Anche la bussola è una
**direzione soltanto**: non contiene metri, coordinate o la posizione del
tesoro. Il calcolo è in `CacciaService.hint()`; i test coprono gli otto settori
e verificano che il payload non contenga `x` o `y`.

## Cronaca in TV

La TV tiene le ultime **cinque** voci, dalla più recente:

- cambi di fase (`Via!`, `Pausa`, `Caccia finita`, ...);
- tesori trovati, con nome, taglia e punti;
- X comparse sui tesori non presi.

La cronaca nasce dallo stesso flusso pubblico della C-3: non è un secondo
canale e non aggiunge dati al protocollo. Dopo un refresh la TV ricostruisce le
voci dei tesori da `found` nello snapshot pubblico; le vecchie voci di fase non
sono uno storico persistente e possono sparire. Per una cronaca completa dopo
un riavvio servirebbe un log server, fuori dalla C-5.

## Venti squadre

Fino a dieci squadre la classifica resta a una colonna. Oltre dieci passa a
**due colonne da dieci righe**: la prima colonna tiene i primi dieci, la seconda
gli altri, così venti nomi restano leggibili senza coprire la mappa. Il test
backend `ventiSquadrePartonoDaCelleCalpestabili` copre le partenze; il test
frontend copre la scelta a due colonne e l'ordine della classifica.

## Crediti

La pagina `/crediti` ha una card **CACCIA AL TESORO**: dati OpenStreetMap/ODbL,
pixel art e personaggi nostri, suoni Game Boy di sintesi. I dettagli audio
restano in [CACCIA-C2-SUONI.md](CACCIA-C2-SUONI.md) e nel
[MANIFESTO-AUDIO.md](MANIFESTO-AUDIO.md).

## Prova in sala

1. Avvia una caccia PROVA con due telefoni e controlla che la banda compaia
   solo in `PLAY`, senza coordinate.
2. Avvicinati a un tesoro: la banda passa a caldo e il bip accelera; gira
   intorno al tesoro e verifica gli otto settori della bussola.
3. Trova un tesoro e guarda la cronaca TV: nome, taglia e punti; poi lascia
   scadere un tesoro e verifica la X.
4. Porta la classifica a venti squadre e controlla le due colonne, senza nomi
   tagliati o righe sovrapposte.
5. Apri `/crediti` e verifica la card della caccia.
6. Esegui `npm run check:docs`.

## Test

```bash
cd apps/backend
./mvnw -Dtest=CacciaServiceTest test

cd ../frontend
npm run test -- --watch=false --include=src/app/features/caccia/play/caccia-play.component.spec.ts
npm run test -- --watch=false --include=src/app/features/caccia/tv/caccia-tv.component.spec.ts
npm run test -- --watch=false --include=src/app/features/credits/credits.component.spec.ts

cd ../..
npx playwright test e2e/caccia-c4.spec.ts
npm run check:docs
```

Il test backend verifica fasce, otto settori e assenza di coordinate nel
payload privato. L'E2E cammina col joystick e controlla che la camera segua il
personaggio restando dentro i bordi della mappa. I test frontend verificano la
vista camera, la banda e il bip, la bussola, la cronaca, le due colonne e la
card dei crediti.

## Cosa resta fuori

- La cronaca non è persistita sul server: dopo un refresh restano solo le voci
  ricostruibili dallo snapshot pubblico.
- Il sottofondo `caccia-bed` resta opzionale e spento.
- La prova in sala con venti telefoni veri non è un test automatico: è il
  controllo finale della C-5.
