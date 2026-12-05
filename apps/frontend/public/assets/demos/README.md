# Demo TV

Le demo non sono video: sono **scene animate disegnate dalla TV**, con i
componenti e i token del gioco. In questa cartella non c'è nessun mp4 e non se
ne carica nessuno.

## Le voci

Sono **19**: l'introduzione della serata, i **13 giochi** della scaletta e i
**5 bonus** (Karaoke, Sette e Mezzo, Caccia, Cavallo, Casino a 7 manche).
L'ordine in regia è `DEMO_ORDER`: introduzione, giochi nell'ordine della prima
uscita, bonus. Le demo **non** sono più filtrate: in regia ci sono tutte.

## Le tre battute

Ogni gioco e ogni bonus durano **≈ 20 secondi**, in tre battute:

| Battuta | Cosa si vede | Durata |
| --- | --- | --- |
| **GUARDA** | la scena del gioco in TV, con dati finti e fissi | 9 s |
| **TOCCA** | il telefono nella cornice da 390 px, con il tocco giusto | 6 s |
| **PUNTI** | una striscia con tre cifre dalla regola ufficiale | 5 s |

L'introduzione è diversa: **cinque schermi fissi** in meno di 45 secondi (come
si gioca, le squadre, 40 round in 5 atti, i 5 bonus, la classifica).

Ogni battuta **chiude quando finisce la sua scena** (l'animazione sentinella
`demoSceneEnd`), non a un timer unico uguale per tutte: la durata nel copione
resta solo come rete di sicurezza.

## Come sono fatte

```
features/tv/
  demo-scripts.ts          titolo, icona, tre battute, cifre (sotto 200 righe)
  demo/demo-copy.ts        i testi: max 3 righe, max 10 parole per riga
  demo/demo-fixtures.ts    dati finti e fissi, mai dal server
  demo/demo-stages.ts      registry DEMO_STAGES[key] → { watch, phone }
  demo/demo-watch.component.ts   la scena in TV (GUARDA)
  demo/demo-phone.component.ts   il telefono da 390 px (TOCCA)
  demo-stage.component.ts  la cornice, le battute, la barra, il pannello regia
  demo-page.component.ts   /demo/:key, una demo da sola
```

**Componenti veri riusati:** Quiz (`app-quiz`) e Bomba (`app-bomba`) ricevono un
payload di demo e sono gli stessi della serata. Gli altri giochi non hanno un
componente che si possa accendere senza il canale live e il token del tavolo:
per loro la scena è una **versione minima ma fedele** (stessi token, stesse
etichette, stessi ruoli dei dati), non un rettangolo generico. La stessa scelta
vale per il telefono: la cornice e le schermate sono fedeli al telefono vero,
ma il componente `RemoteComponent` non è riusabile fuori da una partita.

## Regole rispettate

- Testo del sottotitolo **≥ 40 px a 1280×720**, max **3 righe**, max **10
  parole per riga**; nessuno scorrimento e nessun ritaglio (lo controlla la
  prova Playwright).
- **Niente copione del presentatore sullo schermo pubblico**: compare solo con
  `?regia=1`, in un pannello laterale.
- Barra di avanzamento sottile in basso; **SALTA** solo in regia.
- **`prefers-reduced-motion`**: frecce e fermi immagine al posto del movimento.
- Nessuna soluzione vera: i dati sono finti e fissi, uguali a ogni serata.
- La demo **non suona**: l'audio resta al gioco (un proprietario per canale).
- La demo della **prima apparizione** parte una volta per gioco, non in
  modalità test (`?sim=1`) e mai durante un round: si mette prima del conto
  alla rovescia, che resta in attesa dietro la demo.

## Come si apre

- **Regia**: pannello DEMO → la voce → `APRI IN TV`.
- **TV**: `?sim=1&demo=QUIZ` per un'anteprima rapida.
- **Da sola**: `/demo/BONUS_CACCIA` (o `/demo/QUIZ?beat=2&regia=1`). `beat` è
  0-based, `regia=1` mostra SALTA e il copione.

## Prove

- `demo-scripts.spec.ts`: copertura, tre battute, righe e parole, cifre prese da
  `SCORING_RULES`, Caccia e Casino 7 manche, niente «Blackjack» / «Casino 5
  manche» / «.5», copione fuori dai sottotitoli.
- `e2e/demo-battute.spec.ts`: una foto per battuta a 1280×720 in
  `docs/screens/demo/`, con controllo di font ≥ 40 px, righe, scorrimento,
  telefono largo 390 px e reduced-motion. Le foto servono a README e manuali.
