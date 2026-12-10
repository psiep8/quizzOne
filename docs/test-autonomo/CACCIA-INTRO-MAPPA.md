# CACCIA AL TESORO — intro, mappa e attese

| | |
|---|---|
| Data | 10 dicembre 2026 |
| Prova | `e2e/autotest/caccia.spec.ts` — 2 test (3,0 min) · `caccia-luoghi.spec.ts` — schermate (1,6 min) |
| Schermi | TV 1280×720 · telefono 844×390 (orizzontale) |
| Dati | `docs/test-autonomo/dati/caccia.json` · `caccia-luoghi.json` |
| Schermate | `docs/test-autonomo/img/caccia/` (`01`–`18`) |

## Cosa è cambiato

- **Niente schermo nero.** La TV mostra subito un riquadro di carta con «PREPARO LA CACCIA AL TESORO» e «IN ATTESA DELLE SQUADRE»; il riquadro resta finché il PNG della mappa non è decodificato. La prova forza 2,5 s di ritardo sul manifest e fotografa il caricamento.
- **Lobby senza route.** La TV non mostra più «APRI /caccia/play SUL TELEFONO»: resta solo «IN ATTESA DELLE SQUADRE».
- **Telefono orizzontale.** In verticale compare «GIRA IL TELEFONO» con la spiegazione dei 90°; in orizzontale la Caccia prende tutto il viewport, senza cornice né fasce nere. Al primo tocco sul pad si chiede lo schermo pieno e, dove il browser lo permette, il blocco dell'orientamento in landscape.
- **Scala e grafica del telefono.** La camera passa da 30×14 m a 60×28 m (canvas 480×224); l'omino sta su un canvas a parte a doppia risoluzione, alto ≈3 m (0,5 di cella), e la scala diventa «10 m».
- **Mappa popolata, non confusa.** Il renderer del telefono è ancora generato dai dati di Palata, senza plugin esterni: tetti di cotto con tegole, colmo, camini e abbaini; ombre piene degli edifici; vie continue con cordolo e acciottolato; piazze a lastre con fontana, banchi del mercato, casse, fiori, alberi e panchine; lampioni e cipressi lungo le strade; fioriere e tende da negozio sulle facciate; torre campanaria sulla chiesa e torre con orologio sul municipio. Tutto resta dentro la geometria di Palata.
- **Arredi solidi, per ogni mappa.** Fontane e banchi non sono più solo disegno: `scripts/caccia/props.py` calcola le posizioni dai dati della scena, la maschera calpestabile le blocca e il telefono disegna la stessa lista. Il giocatore non ci passa attraverso. La regola vale per ogni mappa futura con una piazza, non solo per Palata.
- **Prova E2E degli arredi.** Un secondo test in `caccia.spec.ts` porta il joystick contro la fontana e il banco, legge la posizione autorevole del server e controlla che il corpo resti fuori dall'ingombro e che il client combaci. Screenshot `07-fontana` e `08-banco`; dati in `dati/caccia-arredi.json`.
- **Telefono leggibile e in HD.** Il personaggio non è più pixel della mappa: sta su un canvas a doppia risoluzione e usa forme vettoriali con contorno pieno. Il nome sopra il personaggio e la scala `10 m` sono DOM a 11 px, non testo del canvas ingrandito. La bussola è un quadrante con N/E/S/O, tacche e pennino rosso/nero che ruota verso il tesoro; il numero sotto dice la direzione.
- **Nove luoghi e un premio.** Nove schermate 844×390 con il personaggio in punti diversi di Palata: Piazza San Rocco, Bar El Rancho, Panchina Gigante, Villetta, Frantoio, Nuovo Comune, Santa Maria La Nova, Campo Sportivo Monte e una strada solitaria. Il Bar Pinti è uscito. Una decima immagine è sul tesoro nascosto più vicino, con l'aiuto `CALDO`. L'aiuto e la bussola sono calcolati dai tesori veri del round (stesso seme e stessa maschera del server), non restano fissi: nei luoghi lontani resta `FREDDO`, ma la bussola cambia; sul premio passa a `CALDO`. Immagini `09`–`18` in `img/caccia/`, posizioni e aiuti in `dati/caccia-luoghi.json`. Per rifarle dopo una modifica alla mappa: `npm run caccia:schermate` (lo script legge `scene.json`).
- **Intro vera.** Il server tiene la fase `INTRO` per 15 s e pubblica il tempo che resta ogni secondo. La TV mostra il nome del paese (PALATA), la targhetta «CACCIA AL TESORO», la nota «IL PRESENTATORE SPIEGA LE REGOLE» e il countdown; negli ultimi 3 s il numero diventa grande. Poi parte `PLAY`.
- **Telefoni al via della TV.** Il joystick si attiva solo con fase `PLAY`, ingresso confermato e mappa pronta. Durante il caricamento il telefono mostra «CARICO LA MAPPA» e non manda posizioni. In `INTRO` mostra «PRONTI · ASPETTA IL VIA DELLA TV».
- **Reveal finale.** Alla `FINE` la classifica resta a schermo 6 s prima di chiudere il bonus, come il reveal degli altri bonus. Il ritardo è coperto dai test unitari.
- **Rilievo TV.** Ombreggiatura più contrastata, curve di livello più scure, ombre degli edifici più lunghe, cordolo stradale con ombra. Mappa Palata rigenerata.


## Prove

- `caccia.spec.ts`: due test. Il primo copre caricamento forzato, intro con PALATA e countdown, `PLAY`, quattro telefoni, joystick e pausa; il telefono parte in verticale, vede «GIRA IL TELEFONO», passa a 844×390 e gioca a tutto schermo. Il secondo porta il giocatore contro fontana e banco e verifica la posizione del server. **Verde (3,0 min).**
- `caccia-luoghi.spec.ts`: apre una partita vera, calcola i tesori nascosti con lo stesso seme del server (l'aiuto di partenza combacia con quello autorevole), sposta il telefono nei luoghi e salva le immagini. **Verde (1,6 min).**
- `caccia-play.component.spec.ts`: **10/10**. Build frontend: **verde**.
- Test unitari Caccia TV + telefono: **23/23**.
- `CacciaServiceTest`: **verde**. Build frontend: **verde**.
- Mappa rigenerata con `node scripts/caccia/palata.mjs --no-screens`: 628 edifici, 80 strade, 17 luoghi, 7 arredi solidi, 93 589 celle calpestabili (3,8%), componente connessa 100%, partenza e luoghi raggiungibili, **PASS**.
- Test Python Caccia: **9/9**, incluso il nuovo test che verifica fontana e banchi non calpestabili.

## Bug trovati

| # | Gravità | Dove | Osservato | Stato |
|---|---|---|---|---|
| CACCIA-06 | ALTA | TV | Dopo l'avvio la TV resta nera per secondi mentre scarica il PNG della mappa. | Corretto: overlay di caricamento. |
| CACCIA-07 | ALTA | TV | L'intro mostra solo «VIA!» e non il paese; nessun tempo per la spiegazione del presentatore. | Corretto: intro 15 s con nome, titolo e countdown. |
| CACCIA-08 | MEDIA | TV | Il countdown non scende: il server pianificava un solo tick alla fine dell'intro. | Corretto: tick ogni secondo e snapshot pubblico. |
| CACCIA-09 | MEDIA | Telefono | Il pad diventava attivo appena la fase era `PLAY`, anche con la mappa non ancora caricata. | Corretto: serve `mappaPronta`. |
| CACCIA-10 | MEDIA | TV | Rilievo del terreno troppo piatto a 3 m. | Migliorato: ombreggiatura e curve più marcate. |
| CACCIA-11 | BASSA | Telefono | Mappa poco leggibile: tetti piatti, poche finestre, nessuna scala. | Migliorata: tegole, finestre, acciottolato, alberi, scala 10 m. |
| CACCIA-12 | ALTA | Telefono | La Caccia restava in verticale, con il gioco in una striscia e barre nere. | Corretto: gate «GIRA IL TELEFONO» e layout landscape a tutto viewport. |
| CACCIA-13 | MEDIA | Telefono | La vista era troppo stretta (30×14 m) e l'omino alto 6 m: il paese sembrava un plastico. | Corretto: camera 60×28 m, omino ≈2,3 m, grafica da paese di pietra. |
| CACCIA-15 | MEDIA | Telefono | La mappa era piatta e poco popolata: tetti a griglia, piazza vuota, nessun punto riconoscibile. | Corretto: tetti con colmo e camini, vie continue, fontane, banchi, lampioni, cipressi, torri di chiesa e municipio. |
| CACCIA-16 | ALTA | Telefono | Fontana e banchi erano solo disegno: il giocatore ci passava attraverso. | Corretto: arredi nella maschera calpestabile, con la stessa lista usata dal renderer; vale per ogni mappa. |
| CACCIA-17 | BASSA | Test | La collisione degli arredi era coperta solo dal test unitario della maschera. | Aggiunto test E2E con joystick e posizione autorevole del server. |
| CACCIA-14 | BASSA | TV | La lobby mostrava la route `/caccia/play`. | Corretto: route rimossa. |

## Non verificato

- La `FINE` con il ritardo di 6 s è provata solo nei test unitari: il test E2E si ferma dopo il joystick, non gioca i 3 minuti.
- Il pannello «CARICO LA MAPPA» del telefono non è forzato nel test E2E: il codice lo mostra, ma non ho una schermata con il ritardo.
- Il gate «GIRA IL TELEFONO» è verificato con un'asserzione E2E, non con uno screenshot dedicato.
- Il blocco dell'orientamento in landscape dipende dal browser: su iOS il fullscreen/orientation lock non è disponibile, quindi resta il gate manuale.
- Mappe diverse da Palata e telefoni a 360×640, 320×568, 412×915.
- Gli asset della mappa sono ignorati da git: dopo il pull la mappa va rigenerata con `npm run caccia:palata`.
