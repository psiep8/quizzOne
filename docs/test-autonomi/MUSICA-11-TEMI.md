# Musica — test autonomi sugli 11 temi

Aggiornato: **10/12/2026 15:18** · commit `b1427117` · temi eseguiti: **11/11**.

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
| Pubblicità | ❌ rosso | 2 | 2 |

## Bug trovati

### Grafici

Nessun bug rilevato.

### Funzionali

Nessun bug rilevato.

### Audio

Nessun bug rilevato.

### Copertina

Nessun bug rilevato.

### Soluzione
- **Pubblicità** · M1: il verdetto non copre il reveal: verdetto {"x":24,"y":468.046875,"width":300,"height":227.953125} sopra reveal {"x":260,"y":163.78125,"width":760,"height":392.421875} [2mexpect([22m[31mreceived[39m[2m).[22mtoBe[2m([22m[32mexpected[39m[2m) // Object.is equality[22m Expected: [32mfalse[39m Received: [31mtrue[39m
- **Pubblicità** · M2: il verdetto non copre il reveal: verdetto {"x":24,"y":468.046875,"width":300,"height":227.953125} sopra reveal {"x":260,"y":163.78125,"width":760,"height":392.421875} [2mexpect([22m[31mreceived[39m[2m).[22mtoBe[2m([22m[32mexpected[39m[2m) // Object.is equality[22m Expected: [32mfalse[39m Received: [31mtrue[39m


## Note dalla revisione visiva

Queste note non sono controlli automatici: vengono dalle schermate e dai log dei giri.

- **TV, reveal Musica:** il popup «RISPOSTA CORRETTA!» resta 3 s al centro e copre la scheda del reveal. Nella Musica la manche dopo parte dopo 3 s, quindi marca, titolo e copertina non si vedono mai per intero. Da spostare o accorciare.
- **Errori 409 in console (4 temi su 11):** Anni '70-'80, Italiano, Dance & disco, Pubblicità. Il test non registra l'URL della richiesta: da verificare con la rete aperta.
- **Copertine:** 386 brani su 386 hanno il file copertina (circa 600 px). Le immagini stanno in `apps/backend/src/main/resources/static/media/covers/` e, come i file audio, non sono versionate: vanno copiate a mano su un ambiente remoto.

## Dettaglio per tema

<!-- tema:anni-70-80 -->
### Anni '70-'80

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Lady Oscar | I Cavalieri del Re | Lady Oscar | Lady Oscar | sì · blur 26 | 0.5 s |
| 2 | (I've Had) The Time of My Life | Bill Medley & Jennifer Warnes | Dirty Dancing | Dirty Dancing | sì · blur 26 | 0.5 s |

Nessun bug rilevato nei controlli automatici di questa prova.

**Errori nel browser:**
- `console: Failed to load resource: the server responded with a status of 409 (Conflict)`

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Anni '70-'80» — Anni '70-'80
- ✅ M1: il brano arriva e suona — i-cavalieri-del-re-lady-oscar.m4a · 0.5 s · HTTP 200
- ✅ M1: copertina presente e sfocata — i-cavalieri-del-re-lady-oscar.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Lady Oscar
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Lady Oscar
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Anni '70-'80» — Anni '70-'80
- ✅ M2: il brano arriva e suona — bill-medley-jennifer-warnes-i-ve-had-the-time-of-my-life.m4a · 0.5 s · HTTP 200
- ✅ M2: copertina presente e sfocata — bill-medley-jennifer-warnes-i-ve-had-the-time-of-my-life.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Dirty Dancing
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Dirty Dancing
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0

</details>


<!-- tema:anni-90-2000 -->
### Anni '90-2000

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 4 Minutes | Madonna | 4 Minutes | 4 Minutes — Madonna | sì · blur 26 | 0.4 s |
| 2 | My Heart Will Go On | Céline Dion | Titanic | Titanic | sì · blur 26 | 0.5 s |

Nessun bug rilevato nei controlli automatici di questa prova.

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Anni '90-2000» — Anni '90-2000
- ✅ M1: il brano arriva e suona — madonna-4-minutes-feat-justin-timberlake-timbaland.m4a · 0.4 s · HTTP 200
- ✅ M1: copertina presente e sfocata — madonna-4-minutes-feat-justin-timberlake-timbaland.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — 4 Minutes — Madonna
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — 4 Minutes
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Anni '90-2000» — Anni '90-2000
- ✅ M2: il brano arriva e suona — celine-dion-my-heart-will-go-on.m4a · 0.5 s · HTTP 200
- ✅ M2: copertina presente e sfocata — celine-dion-my-heart-will-go-on.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Titanic
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Titanic
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0

</details>


<!-- tema:anni-2010-oggi -->
### Anni 2010-oggi

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Ai Se Eu Te Pego | Michel Teló | Ai Se Eu Te Pego | Ai Se Eu Te Pego — Michel Teló | sì · blur 26 | 0.4 s |
| 2 | Fenomeno | Fabri Fibra | Fenomeno | Fenomeno — Fabri Fibra | sì · blur 26 | 0.5 s |

Nessun bug rilevato nei controlli automatici di questa prova.

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Anni 2010-oggi» — Anni 2010-oggi
- ✅ M1: il brano arriva e suona — michel-telo-ai-se-eu-te-pego.m4a · 0.4 s · HTTP 200
- ✅ M1: copertina presente e sfocata — michel-telo-ai-se-eu-te-pego.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Ai Se Eu Te Pego — Michel Teló
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Ai Se Eu Te Pego
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Anni 2010-oggi» — Anni 2010-oggi
- ✅ M2: il brano arriva e suona — fabri-fibra-fenomeno.m4a · 0.5 s · HTTP 200
- ✅ M2: copertina presente e sfocata — fabri-fibra-fenomeno.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Fenomeno — Fabri Fibra
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Fenomeno
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0

</details>


<!-- tema:italiano -->
### Italiano

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Sinceramente | Annalisa | Sinceramente | Sinceramente — Annalisa | sì · blur 26 | 0.5 s |
| 2 | Non È Tempo Per Noi | Ligabue | Non È Tempo Per Noi | Non È Tempo Per Noi — Ligabue | sì · blur 26 | 0.5 s |

Nessun bug rilevato nei controlli automatici di questa prova.

**Errori nel browser:**
- `console: Failed to load resource: the server responded with a status of 409 (Conflict)`

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Italiano» — Italiano
- ✅ M1: il brano arriva e suona — annalisa-sinceramente.m4a · 0.5 s · HTTP 200
- ✅ M1: copertina presente e sfocata — annalisa-sinceramente.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Sinceramente — Annalisa
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Sinceramente
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Italiano» — Italiano
- ✅ M2: il brano arriva e suona — ligabue-non-e-tempo-per-noi.m4a · 0.5 s · HTTP 200
- ✅ M2: copertina presente e sfocata — ligabue-non-e-tempo-per-noi.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Non È Tempo Per Noi — Ligabue
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Non È Tempo Per Noi
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0

</details>


<!-- tema:rock -->
### Rock

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Viva La Vida | Coldplay | Viva La Vida | Viva La Vida — Coldplay | sì · blur 26 | 0.4 s |
| 2 | Twist and Shout | The Beatles | Twist and Shout | Twist and Shout — The Beatles | sì · blur 26 | 0.4 s |

Nessun bug rilevato nei controlli automatici di questa prova.

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Rock» — Rock
- ✅ M1: il brano arriva e suona — coldplay-viva-la-vida.m4a · 0.4 s · HTTP 200
- ✅ M1: copertina presente e sfocata — coldplay-viva-la-vida.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Viva La Vida — Coldplay
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Viva La Vida
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Rock» — Rock
- ✅ M2: il brano arriva e suona — the-beatles-twist-and-shout.m4a · 0.4 s · HTTP 200
- ✅ M2: copertina presente e sfocata — the-beatles-twist-and-shout.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Twist and Shout — The Beatles
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Twist and Shout
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0

</details>


<!-- tema:dance-disco -->
### Dance & disco

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | One More Time | Daft Punk | One More Time | One More Time — Daft Punk | sì · blur 26 | 0.4 s |
| 2 | I Will Survive | Gloria Gaynor | I Will Survive | I Will Survive — Gloria Gaynor | sì · blur 26 | 0.5 s |

Nessun bug rilevato nei controlli automatici di questa prova.

**Errori nel browser:**
- `console: Failed to load resource: the server responded with a status of 409 (Conflict)`

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Dance & disco» — Dance & disco
- ✅ M1: il brano arriva e suona — daft-punk-one-more-time.m4a · 0.4 s · HTTP 200
- ✅ M1: copertina presente e sfocata — daft-punk-one-more-time.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — One More Time — Daft Punk
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — One More Time
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Dance & disco» — Dance & disco
- ✅ M2: il brano arriva e suona — gloria-gaynor-i-will-survive.m4a · 0.5 s · HTTP 200
- ✅ M2: copertina presente e sfocata — gloria-gaynor-i-will-survive.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — I Will Survive — Gloria Gaynor
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — I Will Survive
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0

</details>


<!-- tema:pop -->
### Pop

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Torn | Natalie Imbruglia | Torn | Torn — Natalie Imbruglia | sì · blur 26 | 0.4 s |
| 2 | Don't Stop 'Til You Get Enough | Michael Jackson | Don't Stop 'Til You Get Enough | Don't Stop 'Til You Get Enough — Michael Jackson | sì · blur 26 | 0.5 s |

Nessun bug rilevato nei controlli automatici di questa prova.

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Pop» — Pop
- ✅ M1: il brano arriva e suona — natalie-imbruglia-torn.m4a · 0.4 s · HTTP 200
- ✅ M1: copertina presente e sfocata — natalie-imbruglia-torn.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Torn — Natalie Imbruglia
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Torn
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Pop» — Pop
- ✅ M2: il brano arriva e suona — michael-jackson-don-t-stop-til-you-get-enough.m4a · 0.5 s · HTTP 200
- ✅ M2: copertina presente e sfocata — michael-jackson-don-t-stop-til-you-get-enough.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Don't Stop 'Til You Get Enough — Michael Jackson
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Don't Stop 'Til You Get Enough
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0

</details>


<!-- tema:latino-tormentoni -->
### Latino & tormentoni

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Tusa | Karol G | Tusa | Tusa — Karol G | sì · blur 26 | 0.5 s |
| 2 | Roma-Bangkok | Baby K feat. Giusy Ferreri | Roma-Bangkok | Roma-Bangkok — Baby K feat. Giusy Ferreri | sì · blur 26 | 0.5 s |

Nessun bug rilevato nei controlli automatici di questa prova.

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Latino & tormentoni» — Latino & tormentoni
- ✅ M1: il brano arriva e suona — karol-g-nicki-minaj-tusa.m4a · 0.5 s · HTTP 200
- ✅ M1: copertina presente e sfocata — karol-g-nicki-minaj-tusa.jpg · natural 1000 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Tusa — Karol G
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Tusa
- ✅ M1: copertina limpida nel reveal — natural 1000 · blur 0
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Latino & tormentoni» — Latino & tormentoni
- ✅ M2: il brano arriva e suona — baby-k-roma-bangkok-feat-giusy-ferreri.m4a · 0.5 s · HTTP 200
- ✅ M2: copertina presente e sfocata — baby-k-roma-bangkok-feat-giusy-ferreri.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Roma-Bangkok — Baby K feat. Giusy Ferreri
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Roma-Bangkok
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0

</details>


<!-- tema:rap-trap -->
### Rap & trap

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Cara Italia | Ghali | Cara Italia | Cara Italia — Ghali | sì · blur 26 | 0.5 s |
| 2 | 90MIN | Salmo | 90MIN | 90MIN — Salmo | sì · blur 26 | 0.5 s |

Nessun bug rilevato nei controlli automatici di questa prova.

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Rap & trap» — Rap & trap
- ✅ M1: il brano arriva e suona — ghali-cara-italia.m4a · 0.5 s · HTTP 200
- ✅ M1: copertina presente e sfocata — ghali-cara-italia.jpg · natural 1000 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Cara Italia — Ghali
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Cara Italia
- ✅ M1: copertina limpida nel reveal — natural 1000 · blur 0
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Rap & trap» — Rap & trap
- ✅ M2: il brano arriva e suona — salmo-90min.m4a · 0.5 s · HTTP 200
- ✅ M2: copertina presente e sfocata — salmo-90min.jpg · natural 1000 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — 90MIN — Salmo
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — 90MIN
- ✅ M2: copertina limpida nel reveal — natural 1000 · blur 0

</details>


<!-- tema:colonne-sonore -->
### Colonne sonore

**Esito:** ✅ verde · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | I'll Be There for You | The Rembrandts | Friends | Friends | sì · blur 26 | 0.5 s |
| 2 | Yo Home to Bel-Air | DJ Jazzy Jeff & The Fresh Prince | Willy, il principe di Bel-Air | Willy, il principe di Bel-Air | sì · blur 26 | 0.4 s |

Nessun bug rilevato nei controlli automatici di questa prova.

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Colonne sonore» — Colonne sonore
- ✅ M1: il brano arriva e suona — the-rembrandts-i-ll-be-there-for-you.m4a · 0.5 s · HTTP 200
- ✅ M1: copertina presente e sfocata — the-rembrandts-i-ll-be-there-for-you.jpg · natural 598 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Friends
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Friends
- ✅ M1: copertina limpida nel reveal — natural 598 · blur 0
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Colonne sonore» — Colonne sonore
- ✅ M2: il brano arriva e suona — dj-jazzy-jeff-the-fresh-prince-yo-home-to-bel-air.m4a · 0.4 s · HTTP 200
- ✅ M2: copertina presente e sfocata — dj-jazzy-jeff-the-fresh-prince-yo-home-to-bel-air.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Willy, il principe di Bel-Air
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Willy, il principe di Bel-Air
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0

</details>


<!-- tema:pubblicita -->
### Pubblicità

**Esito:** ❌ rosso · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Bellissimissima | Alfa | Birra Moretti | Birra Moretti — «Filtrata a freddo» (2024) | sì · blur 26 | 0.4 s |
| 2 | Pleasure | Feist | Campari | Campari — «Creation» di Paolo Sorrentino (2017) | sì · blur 26 | 0.4 s |

**Bug e controlli rossi:**
- **Soluzione** · M1: il verdetto non copre il reveal: verdetto {"x":24,"y":468.046875,"width":300,"height":227.953125} sopra reveal {"x":260,"y":163.78125,"width":760,"height":392.421875} [2mexpect([22m[31mreceived[39m[2m).[22mtoBe[2m([22m[32mexpected[39m[2m) // Object.is equality[22m Expected: [32mfalse[39m Received: [31mtrue[39m
- **Soluzione** · M2: il verdetto non copre il reveal: verdetto {"x":24,"y":468.046875,"width":300,"height":227.953125} sopra reveal {"x":260,"y":163.78125,"width":760,"height":392.421875} [2mexpect([22m[31mreceived[39m[2m).[22mtoBe[2m([22m[32mexpected[39m[2m) // Object.is equality[22m Expected: [32mfalse[39m Received: [31mtrue[39m

**Errori nel browser:**
- `console: Failed to load resource: the server responded with a status of 409 (Conflict)`

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Pubblicità» — Pubblicità
- ✅ M1: il brano arriva e suona — alfa-bellissimissima.m4a · 0.4 s · HTTP 200
- ✅ M1: copertina presente e sfocata — alfa-bellissimissima.jpg · natural 600 · blur 26 px
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Birra Moretti — «Filtrata a freddo» (2024)
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Birra Moretti
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ❌ M1: il verdetto non copre il reveal — verdetto {"x":24,"y":468.046875,"width":300,"height":227.953125} sopra reveal {"x":260,"y":163.78125,"width":760,"height":392.421875} [2mexpect([22m[31mreceived[39m[2m).[22mtoBe[2m([22m[32mexpected[39m[2m) // Object.is equality[22m Expected: [32mfalse[39m Received: [31mtrue[39m
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Pubblicità» — Pubblicità
- ✅ M2: il brano arriva e suona — feist-pleasure.m4a · 0.4 s · HTTP 200
- ✅ M2: copertina presente e sfocata — feist-pleasure.jpg · natural 600 · blur 26 px
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — Campari — «Creation» di Paolo Sorrentino (2017)
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — Campari
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0
- ❌ M2: il verdetto non copre il reveal — verdetto {"x":24,"y":468.046875,"width":300,"height":227.953125} sopra reveal {"x":260,"y":163.78125,"width":760,"height":392.421875} [2mexpect([22m[31mreceived[39m[2m).[22mtoBe[2m([22m[32mexpected[39m[2m) // Object.is equality[22m Expected: [32mfalse[39m Received: [31mtrue[39m

</details>

