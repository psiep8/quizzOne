# Categorie della Musica

> **Versione di gioco 4.1.0 — 20 dicembre 2026.**

Regole di classificazione dei brani della banca `music-themes.json` (386 brani,
8 temi di famiglia, 3 temi d'epoca). Sono le stesse regole imposte da
`npm run check:musica-temi` e dai test di area; i casi dubbi sono in
[`REVISIONE-CATEGORIE.md`](REVISIONE-CATEGORIE.md).

## 1. Un solo tema di famiglia

Ogni brano ha **un solo tema di famiglia primario**:

- Italiano
- Rock
- Dance & disco
- Pop
- Latino & tormentoni
- Rap & trap
- Colonne sonore
- Pubblicità

Il tema è scelto nel catalogo (`scripts/banche/musica-catalogo.json`) e viene
copiato nella banca da `tagga-musica.mjs`. Un tema d'epoca non è un tema di
famiglia e non può essere scritto nel campo `theme`.

## 2. Era derivata dall'anno

L'era **non si scrive a mano**: `era = f(year)`, con gli stessi confini in
codice, dati e documenti.

| Anno di uscita (`year`) | Era (`era`) |
| --- | --- |
| 1970–1989 | `Anni '70-'80` |
| 1990–2009 | `Anni '90-2000` |
| 2010–oggi | `Anni 2010-oggi` |

`year` è sempre l'anno di **uscita del brano**, non quello del film, della serie
o dello spot. `decade` è `floor(year / 10) * 10`.

I 13 brani anteriori al 1970 (1939–1969) restano con `era` vuota/null: sono
fuori dalle tre ere per costruzione ed è un'**eccezione dichiarata**, non un
errore. Il controllo rifiuta invece un'era mancante o sbagliata per un brano
dal 1970 in poi, e rifiuta un'era valorizzata per un brano anteriore al 1970.

## 3. Temi d'epoca: solo temi musicali

I temi d'epoca (`Anni '70-'80`, `Anni '90-2000`, `Anni 2010-oggi`) pescano
**solo** dai temi musicali:

- Italiano
- Rock
- Dance & disco
- Pop
- Latino & tormentoni
- Rap & trap

**Mai** Pubblicità e **mai** Colonne sonore: quei brani restano nei loro round
dedicati. È il default di PP-05; una decisione diversa va scritta in
`REVISIONE-CATEGORIE.md`. Nelle pool d'epoca entrano quindi 297 brani musicali
(56 + 109 + 132), dopo l'esclusione di 76 brani Pubblicità/Colonne sonore con
un'era; gli altri 6 brani musicali sono anteriori al 1970.

## 4. Rock e Pop

**Rock** = rock, alt-rock, hard rock, punk, metal. **Coldplay** e i gruppi
pop-rock/alternative simili vanno in **Pop**; anche gli altri casi dubbi sono
elencati in `REVISIONE-CATEGORIE.md` con una colonna «Decisione». Fino a una
decisione diversa si applica il default scritto sopra (Pop per i casi proposti,
Rock per gli altri brani rock).

## 5. Minimi e controlli automatici

`scripts/banche/musica-conteggi.json` dichiara i minimi del catalogo per tema
(`minimi`), i minimi delle pool d'epoca dopo le esclusioni (`minimiEra`) e i
brani in catalogo senza anteprima locale (`inCatalogoSenzaBanca`).

| Pool | Brani in banca | Minimo |
| --- | ---: | ---: |
| Italiano | 66 | 66 |
| Rock | 35 | 35 |
| Dance & disco | 45 | 45 |
| Pop | 62 | 45 |
| Latino & tormentoni | 50 | 45 |
| Rap & trap | 45 | 45 |
| Colonne sonore | 53 | 45 |
| Pubblicità | 30 | 30 (esatti) |
| `Anni '70-'80` | 56 | 56 |
| `Anni '90-2000` | 109 | 109 |
| `Anni 2010-oggi` | 132 | 132 |

`npm run check:musica-temi` (`node scripts/checks/musica-temi.mjs`) esce con
codice 1 se:

- un round simulato di un tema (per tutte le 11 pool, anche 1000 estrazioni per
  tema) contiene un brano fuori regola;
- `era` non è coerente con `year` o manca per un brano dal 1970 in poi;
- un brano è senza tema o senza era (salvo l'eccezione pre-1970);
- ci sono doppioni fra temi;
- una pool scende sotto il minimo per tema o per era dopo le esclusioni.

Gli stessi controlli sono usati da `audit-banche.mjs` e dal backend
(`LocalMediaBankService`, `MediaCheckService`). Nel pannello Media (PP-07) un
tema sotto i minimi o con brani fuori regola è mostrato in rosso.

## 6. Rigenerazione

- `node scripts/banche/tagga-musica.mjs` valida il catalogo (tema di famiglia,
  anno, difficoltà, niente doppioni, campagna/campi opera coerenti) e rigenera
  `music-themes.json` in modo idempotente. Conserva `work`/`workKind`/`campaign`
  e anche `file`, `albumCover` e `startAt` già presenti; se `media-it.json` è
  incompleto riusa i brani già in banca e non ne perde nessuno. Se un brano in
  banca sparisce dal catalogo, il generatore si ferma.
- `python scripts/banche/aggiungi-musica.py` valida il catalogo prima di
  scaricare e unisce solo i mancanti a `media-it.json`, senza toccare le voci
  esistenti.
- `node scripts/banche/epoche-distinte.mjs` normalizza l'indizio d'epoca
  (`tipo: epoca`, `livello: ampio`, `verificato`) anche quando il testo è già
  valido.

Altri giochi basati su categorie (Quiz, Indovina chi, Azzardo, Timeline): il
report per gioco è in [`CATEGORIE-GIOCHI.md`](CATEGORIE-GIOCHI.md), generato da
`npm run check:categorie-giochi`.
