# CANDIDATI — elementi dubbi, non cancellati

> **Versione di gioco 4.0.5 — 16 dicembre 2026.** Regola §4.1: senza evidenza
> completa non si cancella. Qui finisce ciò che è dubbio.

| ID | Elemento | Dubbio | Evidenza mancante |
| --- | --- | --- | --- |
| MT-C01 | `loop/gioco-cavallo.m4a`, `loop/gioco-sette-e-mezzo.m4a`, `loop/gioco-casino.m4a` | Non referenziati da `bed-map.ts` né da componenti di gioco; solo `audio-lab` e `BED_LOOPS`. | Decidere se sono loop previsti per i bonus o residui. Non cancellare finché non c'è una decisione. |
| MT-C02 | `scripts/caccia/catture-luoghi.mjs`, `scripts/caccia/anteprime.py` | Non richiamati da `package.json`; producono screenshot in `docs/screens/caccia/`. | Verificare se servono ancora per rigenerare le schermate dei luoghi. |
| MT-C03 | `docs/archivio/` | Contiene molti documenti storici; alcuni potrebbero essere citati da link esterni. | Non cancellare: è archivio. |
| MT-C04 | `data/caccia/palata/luoghi.json` | Nomi/coordinate dichiarati verificati su fonti pubbliche, non sul campo. | Verifica sul posto prima della serata. |
| MT-C05 | `scripts/kit/verifica-contenuti.mjs` | Esempio di commento con `4.0.0`. | Aggiornare al bump, non è codice. |
| MT-C06 | `media-it.json` `music: []` | `aggiungi-musica.py` non lo popola; la banca Musica vive in `music-themes.json`. | Capire se `media-it.json` deve restare solo per i volti. |
| MT-C07 | `docs/archivio/fix/REGISTRO-V10.md` | Registro storico; potrebbe avere numeri superati. | È archivio: non aggiornare. |
