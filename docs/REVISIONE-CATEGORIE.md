# Revisione categorie Musica

> **Versione di gioco 4.0.8 — 19 dicembre 2026.**

Casi ambigui di classificazione emersi in PP-05. «Tema attuale» è la
classificazione presente in banca prima dell'applicazione del default;
«Tema proposto» è il tema deciso dal default di `docs/CATEGORIE-MUSICA.md`
(sezione 4: Rock = rock/alt-rock/hard rock/punk/metal; Coldplay e simili
pop-rock/alternative in Pop).

Fino a una decisione scritta nella colonna **Decisione** si applica il default:
la banca usa il tema proposto. Per cambiare, sostituire la decisione con il
tema scelto e aggiornare catalogo, `musica-conteggi.json` e banca con
`tagga-musica.mjs`.

| Artista | Titolo | Tema attuale | Tema proposto | Motivo | Decisione |
| --- | --- | --- | --- | --- | --- |
| Coldplay | A Sky Full of Stars | Rock | Pop | Pop-rock/alternative: il default PP-05 vuole Coldplay e simili in Pop | Da decidere (default: Pop) |
| Coldplay | Viva La Vida | Rock | Pop | Pop-rock/alternative: il default PP-05 vuole Coldplay e simili in Pop | Da decidere (default: Pop) |
| Coldplay | Fix You | Rock | Pop | Pop-rock/alternative: il default PP-05 vuole Coldplay e simili in Pop | Da decidere (default: Pop) |
| Coldplay | Yellow | Rock | Pop | Pop-rock/alternative: il default PP-05 vuole Coldplay e simili in Pop | Da decidere (default: Pop) |
| Coldplay | The Scientist | Rock | Pop | Pop-rock/alternative: il default PP-05 vuole Coldplay e simili in Pop | Da decidere (default: Pop) |
| Blondie | Call Me | Rock | Pop | New wave/pop-rock con base elettronica: confine fra Rock e Pop | Da decidere (default: Pop) |
| Eurythmics | Sweet Dreams (Are Made of This) | Rock | Pop | Synth-pop/new wave: confine fra Rock e Pop | Da decidere (default: Pop) |
| Prince | Purple Rain | Rock | Pop | Pop-rock/soul: confine fra Rock e Pop | Da decidere (default: Pop) |
| Tina Turner | The Best | Rock | Pop | Pop-rock/soul: confine fra Rock e Pop | Da decidere (default: Pop) |
| Bob Marley & The Wailers | No Woman, No Cry | Rock | Pop | Reggae/roots: confine fra Rock e Pop | Da decidere (default: Pop) |

## Note

- I 10 brani qui sopra sono passati da Rock a Pop nel catalogo e nella banca
  (Rock 45 → 35, Pop 52 → 62 in banca; `minimi.Rock` aggiornato a 35). Non ci
  sono altri casi ambigui aperti: gli altri brani Rock restano nel tema Rock.
- Le scelte sono reversibili senza perdere brani: si modifica il `theme` nel
  catalogo e si rigenera con `node scripts/banche/tagga-musica.mjs`.
- Gli altri giochi a categorie non hanno casi aperti: il report per gioco è in
  `docs/CATEGORIE-GIOCHI.md`; i 4 casi dell'audit Wikipedia (Harry Styles,
  Luciano Ligabue, Selena Gomez in Musica; Federica Pellegrini in Sport)
  restano coerenti con l'ambito dichiarato.
