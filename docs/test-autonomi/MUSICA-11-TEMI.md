# Musica — test autonomi sugli 11 temi

Aggiornato: **16/12/2026 12:05** · commit `b10d1eb5` · temi eseguiti: **11/11**.

Ogni tema è un round vero: TV, regia e un telefono su porte dedicate, due manche complete.
Il tema è fissato dal pin dei test (`QUIZZONE_MUSIC_THEME`, vietato in produzione).
La prova controlla: brano riprodotto e file HTTP, copertina caricata (sfocata all'inizio,
limpida al reveal), tasto di prenotazione, soluzione in regia e soluzione nel reveal della TV.

> Limite: due manche su cinque per tema. Non sostituisce le prove complete del round.

## Sintesi

| Tema | Esito | Manche | Bug |
| --- | --- | --- | --- |
| Anni '70-'80 | ✅ verde | 2 | 0 |
| Anni '90-2000 | ✅ verde | 2 | 0 |
| Anni 2010-oggi | ✅ verde | 2 | 0 |
| Italiano | ✅ verde | 2 | 0 |
| Rock | ✅ verde | 2 | 0 |
| Dance & disco | ✅ verde | 2 | 0 |
| Pop | ✅ verde | 2 | 0 |
| Latino & tormentoni | ✅ verde | 2 | 0 |
| Rap & trap | ✅ verde | 2 | 0 |
| Colonne sonore | ✅ verde | 2 | 0 |
| Pubblicità | ✅ verde | 2 | 0 |

## Bug trovati

Nessun controllo automatico rosso. Le note dalla revisione visiva sono sotto.

## Note dalla revisione visiva

Queste note non sono controlli automatici: vengono dalle schermate e dai log dei giri.

- **TV, reveal Musica (corretto):** il popup «RISPOSTA CORRETTA!» copriva la scheda del reveal per tutti i 3 s. Ora è una striscia in fondo, carta e inchiostro, e sparisce dopo 1,6 s: marca, titolo e copertina restano visibili. Un controllo misura che non si sovrapponga alla scheda.
- **409 in console (causa):** `POST /games/{id}/tv-state` con errore `stale-checkpoint`. La TV manda un checkpoint con una revisione vecchia dopo che ne è già arrivato uno nuovo; il server lo rifiuta per non riportare indietro lo stato. Non si perde nulla: è una corsa fra due salvataggi. Visto in Anni '70-'80, Anni '90-2000, Anni 2010-oggi, Rock.
- **Copertine:** 386 brani su 386 hanno il file copertina (circa 600 px). Le immagini stanno in `apps/backend/src/main/resources/static/media/covers/` e, come i file audio, non sono versionate: vanno copiate a mano su un ambiente remoto.

## Round completo (5 manche)

Il test `e2e/musica-5-manche.spec.ts` con pin «Pubblicità» è passato: cinque manche, prenotazione a ogni manche, cinque brani distinti, reveal e chiusura del round. Tempo 2,6 minuti. L'attesa iniziale non alza il timeout: aspetta la fase LISTEN (o la manche 1/5), perché la scena è montata prima di `mode.start()`.

## Dettaglio per tema

<!-- tema:anni-70-80 -->
### Anni '70-'80

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Call Me | Blondie | Call Me | Call Me — Blondie | sì · blur 26 | 0.4 s |
| 2 | Every Breath You Take | The Police | Every Breath You Take | Every Breath You Take — The Police | sì · blur 26 | 0.5 s |

Nessun bug rilevato nei controlli automatici di questa prova.

**Errori nel browser:**
- `console: Failed to load resource: the server responded with a status of 409 (Conflict)`

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Anni '70-'80» — Anni '70-'80
- ✅ M1: il brano arriva e suona — blondie-call-me.m4a · 0.4 s · HTTP 200
- ✅ M1: copertina presente e sfocata — blondie-call-me.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Call Me — Blondie
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Call Me
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: il verdetto non copre il reveal — verdetto in 360,633 · 560×79
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Anni '70-'80» — Anni '70-'80
- ✅ M2: il brano arriva e suona — the-police-every-breath-you-take.m4a · 0.5 s · HTTP 200
- ✅ M2: copertina presente e sfocata — the-police-every-breath-you-take.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Every Breath You Take — The Police
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Every Breath You Take
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M2: il verdetto non copre il reveal — verdetto in 360,633 · 560×79

</details>


<!-- tema:anni-90-2000 -->
### Anni '90-2000

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Estate | Negramaro | Estate | Estate — Negramaro | sì · blur 26 | 0.4 s |
| 2 | Breaking Bad Main Title Theme | Dave Porter | Breaking Bad | Breaking Bad | sì · blur 26 | 0.4 s |

Nessun bug rilevato nei controlli automatici di questa prova.

**Errori nel browser:**
- `console: Failed to load resource: the server responded with a status of 409 (Conflict)`

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Anni '90-2000» — Anni '90-2000
- ✅ M1: il brano arriva e suona — negramaro-estate.m4a · 0.4 s · HTTP 200
- ✅ M1: copertina presente e sfocata — negramaro-estate.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Estate — Negramaro
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Estate
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: il verdetto non copre il reveal — verdetto in 360,633 · 560×79
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Anni '90-2000» — Anni '90-2000
- ✅ M2: il brano arriva e suona — dave-porter-breaking-bad-main-title-theme-extended-version.m4a · 0.4 s · HTTP 200
- ✅ M2: copertina presente e sfocata — dave-porter-breaking-bad-main-title-theme-extended-version.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Breaking Bad
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Breaking Bad
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M2: il verdetto non copre il reveal — verdetto in 360,633 · 560×79

</details>


<!-- tema:anni-2010-oggi -->
### Anni 2010-oggi

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | The Avengers | Alan Silvestri | The Avengers | The Avengers | sì · blur 26 | 0.5 s |
| 2 | Old Town Road | Lil Nas X | Old Town Road | Old Town Road — Lil Nas X | sì · blur 26 | 0.6 s |

Nessun bug rilevato nei controlli automatici di questa prova.

**Errori nel browser:**
- `console: Failed to load resource: the server responded with a status of 409 (Conflict)`

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Anni 2010-oggi» — Anni 2010-oggi
- ✅ M1: il brano arriva e suona — alan-silvestri-the-avengers.m4a · 0.5 s · HTTP 200
- ✅ M1: copertina presente e sfocata — alan-silvestri-the-avengers.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — The Avengers
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — The Avengers
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: il verdetto non copre il reveal — verdetto in 360,633 · 560×79
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Anni 2010-oggi» — Anni 2010-oggi
- ✅ M2: il brano arriva e suona — lil-nas-x-old-town-road.m4a · 0.6 s · HTTP 200
- ✅ M2: copertina presente e sfocata — lil-nas-x-old-town-road.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Old Town Road — Lil Nas X
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Old Town Road
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M2: il verdetto non copre il reveal — verdetto in 360,633 · 560×79

</details>


<!-- tema:italiano -->
### Italiano

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | La Solitudine | Laura Pausini | La Solitudine | La Solitudine — Laura Pausini | sì · blur 26 | 0.4 s |
| 2 | La prima volta | Negramaro | La prima volta | La prima volta — Negramaro | sì · blur 26 | 0.5 s |

Nessun bug rilevato nei controlli automatici di questa prova.

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Italiano» — Italiano
- ✅ M1: il brano arriva e suona — laura-pausini-la-solitudine.m4a · 0.4 s · HTTP 200
- ✅ M1: copertina presente e sfocata — laura-pausini-la-solitudine.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — La Solitudine — Laura Pausini
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — La Solitudine
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: il verdetto non copre il reveal — verdetto in 360,633 · 560×79
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Italiano» — Italiano
- ✅ M2: il brano arriva e suona — negramaro-la-prima-volta.m4a · 0.5 s · HTTP 200
- ✅ M2: copertina presente e sfocata — negramaro-la-prima-volta.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — La prima volta — Negramaro
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — La prima volta
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M2: il verdetto non copre il reveal — verdetto in 360,633 · 560×79

</details>


<!-- tema:rock -->
### Rock

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Californication | Red Hot Chili Peppers | Californication | Californication — Red Hot Chili Peppers | sì · blur 26 | 0.4 s |
| 2 | Sweet Dreams (Are Made of This) | Eurythmics | Sweet Dreams (Are Made of This) | Sweet Dreams (Are Made of This) — Eurythmics | sì · blur 26 | 0.5 s |

Nessun bug rilevato nei controlli automatici di questa prova.

**Errori nel browser:**
- `console: Failed to load resource: the server responded with a status of 409 (Conflict)`

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Rock» — Rock
- ✅ M1: il brano arriva e suona — red-hot-chili-peppers-californication.m4a · 0.4 s · HTTP 200
- ✅ M1: copertina presente e sfocata — red-hot-chili-peppers-californication.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Californication — Red Hot Chili Peppers
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Californication
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: il verdetto non copre il reveal — verdetto in 360,633 · 560×79
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Rock» — Rock
- ✅ M2: il brano arriva e suona — eurythmics-sweet-dreams-are-made-of-this.m4a · 0.5 s · HTTP 200
- ✅ M2: copertina presente e sfocata — eurythmics-sweet-dreams-are-made-of-this.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Sweet Dreams (Are Made of This) — Eurythmics
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Sweet Dreams (Are Made of This)
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M2: il verdetto non copre il reveal — verdetto in 360,633 · 560×79

</details>


<!-- tema:dance-disco -->
### Dance & disco

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | What Is Love | Haddaway | What Is Love | What Is Love — Haddaway | sì · blur 26 | 0.4 s |
| 2 | Le Freak | Chic | Le Freak | Le Freak — Chic | sì · blur 26 | 0.4 s |

Nessun bug rilevato nei controlli automatici di questa prova.

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Dance & disco» — Dance & disco
- ✅ M1: il brano arriva e suona — haddaway-what-is-love-7-mix.m4a · 0.4 s · HTTP 200
- ✅ M1: copertina presente e sfocata — haddaway-what-is-love-7-mix.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — What Is Love — Haddaway
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — What Is Love
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: il verdetto non copre il reveal — verdetto in 360,633 · 560×79
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Dance & disco» — Dance & disco
- ✅ M2: il brano arriva e suona — chic-le-freak.m4a · 0.4 s · HTTP 200
- ✅ M2: copertina presente e sfocata — chic-le-freak.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Le Freak — Chic
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Le Freak
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M2: il verdetto non copre il reveal — verdetto in 360,633 · 560×79

</details>


<!-- tema:pop -->
### Pop

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 7 rings | Ariana Grande | 7 rings | 7 rings — Ariana Grande | sì · blur 26 | 0.5 s |
| 2 | Levitating | Dua Lipa | Levitating | Levitating — Dua Lipa | sì · blur 26 | 0.5 s |

Nessun bug rilevato nei controlli automatici di questa prova.

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Pop» — Pop
- ✅ M1: il brano arriva e suona — ariana-grande-7-rings.m4a · 0.5 s · HTTP 200
- ✅ M1: copertina presente e sfocata — ariana-grande-7-rings.jpg · natural 1000 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — 7 rings — Ariana Grande
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — 7 rings
- ✅ M1: copertina limpida nel reveal — natural 1000 · blur 0
- ✅ M1: il verdetto non copre il reveal — verdetto in 360,633 · 560×79
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Pop» — Pop
- ✅ M2: il brano arriva e suona — dua-lipa-levitating.m4a · 0.5 s · HTTP 200
- ✅ M2: copertina presente e sfocata — dua-lipa-levitating.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Levitating — Dua Lipa
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Levitating
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M2: il verdetto non copre il reveal — verdetto in 360,633 · 560×79

</details>


<!-- tema:latino-tormentoni -->
### Latino & tormentoni

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Andiamo a comandare | Fabio Rovazzi | Andiamo a comandare | Andiamo a comandare — Fabio Rovazzi | sì · blur 26 | 0.5 s |
| 2 | Mambo Salentino | Boomdabash feat. Alessandra Amoroso | Mambo Salentino | Mambo Salentino — Boomdabash feat. Alessandra Amoroso | sì · blur 26 | 0.4 s |

Nessun bug rilevato nei controlli automatici di questa prova.

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Latino & tormentoni» — Latino & tormentoni
- ✅ M1: il brano arriva e suona — fabio-rovazzi-andiamo-a-comandare-special-version.m4a · 0.5 s · HTTP 200
- ✅ M1: copertina presente e sfocata — fabio-rovazzi-andiamo-a-comandare-special-version.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Andiamo a comandare — Fabio Rovazzi
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Andiamo a comandare
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: il verdetto non copre il reveal — verdetto in 360,633 · 560×79
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Latino & tormentoni» — Latino & tormentoni
- ✅ M2: il brano arriva e suona — boomdabash-alessandra-amoroso-mambo-salentino.m4a · 0.4 s · HTTP 200
- ✅ M2: copertina presente e sfocata — boomdabash-alessandra-amoroso-mambo-salentino.jpg · natural 1000 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Mambo Salentino — Boomdabash feat. Alessandra Amoroso
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Mambo Salentino
- ✅ M2: copertina limpida nel reveal — natural 1000 · blur 0
- ✅ M2: il verdetto non copre il reveal — verdetto in 360,633 · 560×79

</details>


<!-- tema:rap-trap -->
### Rap & trap

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Ciny | Sfera Ebbasta | Ciny | Ciny — Sfera Ebbasta | sì · blur 26 | 0.5 s |
| 2 | Ms. Jackson | OutKast | Ms. Jackson | Ms. Jackson — OutKast | sì · blur 26 | 0.4 s |

Nessun bug rilevato nei controlli automatici di questa prova.

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Rap & trap» — Rap & trap
- ✅ M1: il brano arriva e suona — sfera-ebbasta-ciny.m4a · 0.5 s · HTTP 200
- ✅ M1: copertina presente e sfocata — sfera-ebbasta-ciny.jpg · natural 1000 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Ciny — Sfera Ebbasta
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Ciny
- ✅ M1: copertina limpida nel reveal — natural 1000 · blur 0
- ✅ M1: il verdetto non copre il reveal — verdetto in 360,633 · 560×79
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Rap & trap» — Rap & trap
- ✅ M2: il brano arriva e suona — outkast-ms-jackson-radio-mix.m4a · 0.4 s · HTTP 200
- ✅ M2: copertina presente e sfocata — outkast-ms-jackson-radio-mix.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Ms. Jackson — OutKast
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Ms. Jackson
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M2: il verdetto non copre il reveal — verdetto in 360,633 · 560×79

</details>


<!-- tema:colonne-sonore -->
### Colonne sonore

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Over the Rainbow | Judy Garland | Il mago di Oz | Il mago di Oz | sì · blur 26 | 0.6 s |
| 2 | I Don't Want to Miss a Thing | Aerosmith | Armageddon - Giudizio finale | Armageddon - Giudizio finale | sì · blur 26 | 0.4 s |

Nessun bug rilevato nei controlli automatici di questa prova.

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Colonne sonore» — Colonne sonore
- ✅ M1: il brano arriva e suona — judy-garland-over-the-rainbow.m4a · 0.6 s · HTTP 200
- ✅ M1: copertina presente e sfocata — judy-garland-over-the-rainbow.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Il mago di Oz
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Il mago di Oz
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: il verdetto non copre il reveal — verdetto in 360,633 · 560×79
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Colonne sonore» — Colonne sonore
- ✅ M2: il brano arriva e suona — aerosmith-i-don-t-want-to-miss-a-thing.m4a · 0.4 s · HTTP 200
- ✅ M2: copertina presente e sfocata — aerosmith-i-don-t-want-to-miss-a-thing.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Armageddon - Giudizio finale
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Armageddon - Giudizio finale
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M2: il verdetto non copre il reveal — verdetto in 360,633 · 560×79

</details>


<!-- tema:pubblicita -->
### Pubblicità

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Ça plane pour moi | Plastic Bertrand | Heineken | Heineken — 150 anni «Whatever You Call Us» (2023) | sì · blur 26 | 0.6 s |
| 2 | Dance Tonight | Paul McCartney | Apple | Apple — iPod + iTunes «Mandolin» (2007) | sì · blur 26 | 0.5 s |

Nessun bug rilevato nei controlli automatici di questa prova.

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Pubblicità» — Pubblicità
- ✅ M1: il brano arriva e suona — plastic-bertrand-ca-plane-pour-moi.m4a · 0.6 s · HTTP 200
- ✅ M1: copertina presente e sfocata — plastic-bertrand-ca-plane-pour-moi.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Heineken — 150 anni «Whatever You Call Us» (2023)
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Heineken
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: il verdetto non copre il reveal — verdetto in 360,633 · 560×79
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Pubblicità» — Pubblicità
- ✅ M2: il brano arriva e suona — paul-mccartney-dance-tonight.m4a · 0.5 s · HTTP 200
- ✅ M2: copertina presente e sfocata — paul-mccartney-dance-tonight.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Apple — iPod + iTunes «Mandolin» (2007)
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Apple
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M2: il verdetto non copre il reveal — verdetto in 360,633 · 560×79

</details>

