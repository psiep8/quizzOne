# Categorie dei round — report per gioco

> **Versione di gioco 4.1.0 — 20 dicembre 2026.**

Generato da `scripts/checks/categorie-giochi.mjs` con `npm run check:categorie-giochi -- --write`.
Ogni voce deve stare nella categoria del titolo del round; il controllo è automatico e blocca la CI.

## Quiz (domande per categoria)

- Voci controllate: **1143**
- Esito: **verde** (0 problemi)

| Categoria | Voci |
| --- | --- |
| Anime e manga | 75 |
| Arte e Architettura | 73 |
| Cibo e Gastronomia | 79 |
| Cinema, Serie TV | 89 |
| Curiosità | 77 |
| Gaming e Tecnologia | 70 |
| Geografia e Viaggi | 85 |
| Lingua e Letteratura | 73 |
| Motori | 55 |
| Musica | 57 |
| Natura e Animali | 74 |
| Politica e Attualità | 83 |
| Scienza e Spazio | 71 |
| Sport | 55 |
| Storia | 55 |
| TV e Spettacolo | 72 |

## Indovina chi (ambiti, indizi, epoche)

- Voci controllate: **249**
- Esito: **verde** (0 problemi)
- Indizi: **248** persone con 4 indizi, **1** non risolte dichiarate

| Categoria | Voci |
| --- | --- |
| 1 — Arte, Letteratura, Storia, Scienza | 60 |
| 2 — Musica | 61 |
| 3 — Cinema, TV, Spettacolo, Attualità | 67 |
| 4 — Sport, Motori | 61 |

I quattro casi segnalati dall'audit Wikipedia (`docs/AUDIT-CELEBRITA.md`) sono stati rivisti: Harry Styles, Luciano Ligabue e Selena Gomez restano in Musica (cantanti), Federica Pellegrini in Sport (nuoto).

## Azzardo (categorie numeriche)

- Voci controllate: **360**
- Esito: **verde** (0 problemi)

| Categoria | Voci |
| --- | --- |
| CANZONI | 90 |
| CELEBRITÀ | 90 |
| PAESI | 90 |
| STORIA | 90 |

## Timeline (eventi per categoria)

- Voci controllate: **222**
- Esito: **verde** (0 problemi)

| Categoria | Voci |
| --- | --- |
| Anime e manga | 16 |
| Arte e Architettura | 15 |
| Cibo e Gastronomia | 16 |
| Cinema, Serie TV | 16 |
| Gaming e Tecnologia | 16 |
| Geografia e Viaggi | 16 |
| Lingua e Letteratura | 15 |
| Motori | 16 |
| Musica | 16 |
| Politica e Attualità | 16 |
| Scienza e Spazio | 16 |
| Sport | 16 |
| Storia | 16 |
| TV e Spettacolo | 16 |

## Note

- Quiz: le 16 categorie ufficiali vengono lette da `DataInitializer.java`; le domande `IMAGE_BLUR` devono dichiarare l'ambito della persona.
- Indovina chi: ambito e sotto-ambito vengono da `celebrita-ambiti.json`; gli indizi hanno livello e tipo nell'ordine professione, epoca, carriera, anagrafica.
- Azzardo: CELEBRITÀ (anno di nascita), CANZONI (anno di uscita), STORIA (anno), PAESI (confinanti/abitanti).
- Timeline: solo le categorie ufficiali con flag timeline (`Natura e Animali` e `Curiosità` restano fuori, come nel Quiz).
