# Karaoke — verifica sincronizzazione testi

> Generato da `node scripts/checks/karaoke.mjs --sync-report`. Le misure vanno rifatte dopo ogni cambio di clip o di testo.

Regola: un brano entra in scaletta solo con `syncVerified: true`.
La verifica oggettiva controlla durata LRCLIB contro durata originale (scarto > 3 s = escluso),
coerenza `offsetMs`, prima riga entro 1500 ms e onset energia della clip contro la prima riga
(scarto > 400 ms = escluso). Dove l'AI non può decidere il brano resta **da ascoltare a mano**.

- Brani in banca: 64
- Verificati con controllo oggettivo: 5
- Fuori scaletta / da ascoltare a mano: 59

| ID | Manche | Brano | Artista | Durata LRCLIB | Durata originale | Scarto durata | Primo rigo | Onset clip | Scarto sync | syncOffsetMs | syncVerified | Stato |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| K-01 | 1 | La solitudine | Laura Pausini | 237.0 s | 235.0 s | +2.0 s | 0 ms | 0 ms | 0 ms | 0 ms | sì | verificato (controllo oggettivo) |
| K-02 | 2 | Certe notti | Ligabue | 261.0 s | 260.0 s | +1.0 s | 0 ms | 0 ms | 0 ms | 0 ms | sì | verificato (controllo oggettivo) |
| K-03 | 3 | Più bella cosa | Eros Ramazzotti | 265.0 s | 266.0 s | -1.0 s | 0 ms | 0 ms | 0 ms | 0 ms | sì | verificato (controllo oggettivo) |
| K-04 | 4 | Ogni volta | Vasco Rossi | 257.0 s | 257.0 s | 0.0 s | 0 ms | 0 ms | 0 ms | 0 ms | sì | verificato (controllo oggettivo) |
| K-05 | 5 | Sally | Vasco Rossi | 283.0 s | 283.0 s | 0.0 s | 0 ms | 0 ms | 0 ms | 0 ms | sì | verificato (controllo oggettivo) |
| K-06 | 6 | Poetica | Cesare Cremonini | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-07 | 7 | L'anno che verrà | Lucio Dalla | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-08 | 8 | La canzone del sole | Lucio Battisti | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-09 | 9 | Gianna | Rino Gaetano | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-10 | 10 | Sinceramente | Annalisa | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-11 | 11 | La noia | Angelina Mango | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-12 | 12 | Soldi | Mahmood | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-13 | 13 | Come nelle favole | Vasco Rossi | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-14 | 14 | Balliamo sul mondo | Ligabue | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-15 | 15 | Ho messo via | Ligabue | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-16 | 16 | Eri bellissima | Ligabue | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-17 | 17 | Marmellata #25 | Cesare Cremonini | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-18 | 18 | 4 marzo 1943 | Lucio Dalla | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-19 | 19 | Attenti al lupo | Lucio Dalla | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-20 | 20 | Piazza Grande | Lucio Dalla | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-21 | 21 | Il mio canto libero | Lucio Battisti | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-22 | 22 | Acqua azzurra acqua chiara | Lucio Battisti | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-23 | 23 | Con il nastro rosa | Lucio Battisti | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-24 | 24 | A mano a mano | Rino Gaetano | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-25 | 25 | Ma il cielo è sempre più blu | Rino Gaetano | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-26 | 26 | Nuntereggae più | Rino Gaetano | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-27 | 27 | E ritorno da te | Laura Pausini | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-28 | 28 | Simili | Laura Pausini | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-29 | 29 | Terra promessa | Eros Ramazzotti | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-30 | 30 | Un'emozione per sempre | Eros Ramazzotti | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-31 | 31 | Bellissima | Annalisa | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-32 | 32 | Mon amour | Annalisa | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-33 | 33 | Maschio | Annalisa | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-34 | 34 | L'essenziale | Marco Mengoni | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-35 | 35 | Due vite | Marco Mengoni | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-36 | 36 | Cambia un uomo | Marco Mengoni | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-37 | 37 | Giornate perse | Marco Mengoni | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-38 | 38 | Luce (tramonti a nord est) | Elisa | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-39 | 39 | Eppure sentire (un senso di te) | Elisa | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-40 | 40 | Gli ostacoli del cuore | Elisa | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-41 | 41 | Sere nere | Tiziano Ferro | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-42 | 42 | Ti scatterò una foto | Tiziano Ferro | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-43 | 43 | Il regalo più grande | Tiziano Ferro | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-44 | 44 | Alla mia età | Tiziano Ferro | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-45 | 45 | Non me lo so spiegare | Tiziano Ferro | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-46 | 46 | Estate | Negramaro | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-47 | 47 | Parlami d'amore | Negramaro | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-48 | 48 | Mentre tutto scorre | Negramaro | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-49 | 49 | Fino all'imbrunire | Negramaro | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-50 | 50 | Occhi | Zucchero | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-51 | 51 | Baila (sexy thing) | Zucchero | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-52 | 52 | Vedo nero | Zucchero | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-53 | 53 | Rolling Stones | Achille Lauro | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-54 | 54 | Canto d'amore | Angelina Mango | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-55 | 55 | Blu celeste | Blanco | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-56 | 56 | Brividi | Blanco | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-57 | 57 | Un briciolo di allegria | Blanco | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-58 | 58 | Cenere | Lazza | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-59 | 59 | Tango | Tananai | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-60 | 60 | Mille | Fedez | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-61 | 61 | La dolce vita | Fedez | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-62 | 62 | Italodisco | The Kolors | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-63 | 63 | Ciao ciao | La Rappresentante di Lista | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
| K-64 | 64 | Chiamami per nome | Francesca Michielin | — | — | — | — | — | — | 0 ms | no | da ascoltare a mano (testi assenti) |
