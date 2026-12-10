# Musica — test autonomi sugli 11 temi

Aggiornato: **10/12/2026 14:50** · commit `e05eab78` · temi eseguiti: **1/11**.

Ogni tema è un round vero: TV, regia e un telefono su porte dedicate, due manche complete.
Il tema è fissato dal pin dei test (`QUIZZONE_MUSIC_THEME`, vietato in produzione).
La prova controlla: brano riprodotto e file HTTP, copertina caricata e sfocatura che cala,
tasto di prenotazione, soluzione in regia e soluzione nel reveal della TV.

> Limite: due manche su cinque per tema. Non sostituisce le prove complete del round.

## Sintesi

| Tema | Esito | Manche | Bug |
| --- | --- | --- | --- |
| Anni '70-'80 | ⏳ da fare | — | — |
| Anni '90-2000 | ⏳ da fare | — | — |
| Anni 2010-oggi | ⏳ da fare | — | — |
| Italiano | ⏳ da fare | — | — |
| Rock | ⏳ da fare | — | — |
| Dance & disco | ❌ rosso | 2 | 1 |
| Pop | ⏳ da fare | — | — |
| Latino & tormentoni | ⏳ da fare | — | — |
| Rap & trap | ⏳ da fare | — | — |
| Colonne sonore | ⏳ da fare | — | — |
| Pubblicità | ⏳ da fare | — | — |

## Bug trovati

### Grafici

Nessun bug rilevato.

### Funzionali

Nessun bug rilevato.

### Audio

Nessun bug rilevato.

### Copertina
- **Dance & disco** · M2: la copertina si schiarisce: il blur cala con l’ascolto [2mexpect([22m[31mreceived[39m[2m).[22mtoBeLessThan[2m([22m[32mexpected[39m[2m)[22m Expected: < [32m0[39m Received: [31m0[39m

### Soluzione

Nessun bug rilevato.


## Dettaglio per tema

<!-- tema:anni-70-80 -->
### Anni '70-'80

_Non ancora eseguito._


<!-- tema:anni-90-2000 -->
### Anni '90-2000

_Non ancora eseguito._


<!-- tema:anni-2010-oggi -->
### Anni 2010-oggi

_Non ancora eseguito._


<!-- tema:italiano -->
### Italiano

_Non ancora eseguito._


<!-- tema:rock -->
### Rock

_Non ancora eseguito._


<!-- tema:dance-disco -->
### Dance & disco

**Esito:** ❌ rosso · manche giocate: 2

| # | Brano | Artista | Soluzione TV | Soluzione regia | Copertina | Audio |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Summer | Calvin Harris | Summer | Summer — Calvin Harris | sì · blur 26 | 0.5 s |
| 2 | What Is Love | Haddaway | What Is Love | What Is Love — Haddaway | sì · blur 26 | 0.4 s |

**Bug e controlli rossi:**
- **Copertina** · M2: la copertina si schiarisce: il blur cala con l’ascolto [2mexpect([22m[31mreceived[39m[2m).[22mtoBeLessThan[2m([22m[32mexpected[39m[2m)[22m Expected: < [32m0[39m Received: [31m0[39m

<details><summary>Controlli eseguiti</summary>

- ✅ M1: la manche 1 parte — 1/5
- ✅ M1: tema «Dance & disco» — Dance & disco
- ✅ M1: il brano arriva e suona — calvin-harris-summer.m4a · 0.5 s · HTTP 200
- ✅ M1: copertina presente e sfocata — calvin-harris-summer.jpg · natural 600 · blur 26 px
- ✅ M1: la copertina si schiarisce — 25 → 21 px dopo 5 s
- ✅ M1: il tasto prenota — abilitato
- ✅ M1: la regia ha la soluzione giusta — Summer — Calvin Harris
- ✅ M1: la prenotazione arriva in TV — T11-1
- ✅ M1: reveal con la soluzione in TV — Summer
- ✅ M1: copertina limpida nel reveal — natural 600 · blur 0
- ✅ M1: la manche dopo parte — 2/5
- ✅ M2: la manche 2 parte — 2/5
- ✅ M2: tema «Dance & disco» — Dance & disco
- ✅ M2: il brano arriva e suona — vengaboys-boom-boom-boom-boom.m4a · 0.4 s · HTTP 200
- ✅ M2: copertina presente e sfocata — vengaboys-boom-boom-boom-boom.jpg · natural 600 · blur 26 px
- ❌ M2: la copertina si schiarisce — il blur cala con l’ascolto [2mexpect([22m[31mreceived[39m[2m).[22mtoBeLessThan[2m([22m[32mexpected[39m[2m)[22m Expected: < [32m0[39m Received: [31m0[39m
- ✅ M2: il tasto prenota — abilitato
- ✅ M2: la regia ha la soluzione giusta — What Is Love — Haddaway
- ✅ M2: la prenotazione arriva in TV — T11-1
- ✅ M2: reveal con la soluzione in TV — What Is Love
- ✅ M2: copertina limpida nel reveal — natural 600 · blur 0

</details>


<!-- tema:pop -->
### Pop

_Non ancora eseguito._


<!-- tema:latino-tormentoni -->
### Latino & tormentoni

_Non ancora eseguito._


<!-- tema:rap-trap -->
### Rap & trap

_Non ancora eseguito._


<!-- tema:colonne-sonore -->
### Colonne sonore

_Non ancora eseguito._


<!-- tema:pubblicita -->
### Pubblicità

_Non ancora eseguito._

