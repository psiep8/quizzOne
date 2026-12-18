# quizzOne — istruzioni di progetto

> **Versione di gioco 4.0.7 —  17 dicembre 2026.**

## !IMPORTANT — Stile grafico obbligatorio

**Ogni modifica o aggiunta grafica deve essere in linea con lo stile dell'applicativo.**
Vale per TV, telefono, schermate bonus, classifiche, overlay, demo e componenti nuovi.
Nessuna eccezione: prima di scrivere CSS o markup, leggere i token in
`apps/frontend/src/styles.css` e guardare una schermata già allineata (per esempio
`sette-e-mezzo-tavolo.component.ts`, `leaderboard-quick-component/restyle.css`,
`leaderboard-detailed-component/restyle.css`).

### Linguaggio visivo

- **Carta e inchiostro.** Superfici `var(--paper)` / `var(--paper-hi)`, testo
  `var(--coal)`, oppure fondo `var(--bg-0)` con testo `var(--paper)`.
- **Accenti dalla palette**, mai inventati: `var(--acid)`, `var(--tomato)`,
  `var(--mustard)`, `var(--cobalt)`, `var(--mint)`.
- **Tipografia:** `var(--font-display)` (Anton) per i titoli, `var(--font)` per il
  testo, `var(--font-mono)` (Space Mono) per numeri, etichette e dati.
- **Geometria:** `border-radius: 0` sulle superfici; i cerchi restano solo dove
  rappresentano un oggetto fisico (pallina, gettone, orologio).
- **Bordi e ombre:** bordi pieni `2–4px solid var(--coal)` e ombre offset piene
  (`6px 6px 0`, `10px 10px 0`, `14px 14px 0`), senza blur.
- **Materiale:** carta puntinata, strisce diagonali, timbri ruotati, tabelle
  stampate, etichette mono. Il colore deve avere un ruolo semantico.

### Vietato

- Gradienti blu/viola da dashboard, vetro, `backdrop-filter: blur`, neon, glow,
  alone luminoso.
- Card arrotondate 10–26px, pillole, chip con radius 999px (salvo oggetti fisici).
- Palette fuori tema (`#0f172a`, `#111827`, `#fbbf24`, `#a3e635`, `#8b5cf6`,
  `#38bdf8`, viola/ciano generici).
- Emoji che fluttuano o ruotano come decorazione; animazioni decorative gratuite.
- Ombre morbide `0 20px 60px rgba(...)`, gradienti "glass", testi con gradiente.

### Eccezione scritta — gradienti di tema (T-1, B7, 3 dicembre 2026)

Sono ammessi **solo** i gradienti dei token `--grad-bg`, `--grad-surface`,
`--grad-accent`, due stop, variazione di luminosità ≤ 12%, statici, su fondi e
superfici: mai su testo, mai su icone, mai con glow, blur, vetro o
`backdrop-filter`. Le rampe `--tone-1` … `--tone-7` sono i soli toni intermedi
ammessi. Qualsiasi altro gradiente resta vietato.

### Eccezione scritta — giocattoli di attesa (09/12/2026)

Le attese del telefono possono mostrare piccoli **giocattoli di carta e
inchiostro** (`apps/frontend/src/app/features/remote/attesa/`). L'eccezione vale
solo per quella schermata e solo con questi limiti:

- (a) Solo **oggetti fisici** (palline, dischi, dadi, tessere, timbri, aerei di
  carta) con fisica credibile. Niente decorazioni astratte.
- (b) **Colori solo dai token**, riempimenti pieni, bordi 2–4 px
  `var(--coal)`, ombra offset piena. **Zero blur, glow, gradienti, vetro.**
- (c) I cerchi sono ammessi solo se l'oggetto è tondo (palla, gettone, disco).
- (d) **Niente emoji come grafica**: gli oggetti sono disegnati in SVG o canvas
  con i token.
- (e) Coriandoli **quadrati e piatti**, mai come decorazione continua: solo come
  premio (prova superata, punti, primo posto, ingresso bonus).
- (f) Con `prefers-reduced-motion` nessuna animazione: figura statica e un solo
  cambiamento al tocco.

Il resto di AGENTS.md vale invariato. Fuori da questa cartella l'eccezione non
si applica.

### Prima di consegnare

- Confrontare la schermata con un tabellone già esistente: stesso spessore dei
  bordi, stesso tipo di ombra, stessa gerarchia tipografica.
- Controllare TV e telefono, anche a 720p.
- Se un componente legacy usa ancora il linguaggio vecchio, non copiarlo:
  aggiungere una skin con i token, come già fatto per Quiz, Canzone, Arena e
  classifiche.

## Design review con Impeccable

La skill di design [Impeccable](https://github.com/pbakaus/impeccable) è
installata in `.claude/skills/impeccable/` e documentata in
`docs/archivio/IMPECCABLE.md`, con il contesto in `PRODUCT.md` e `DESIGN.md`.

- Prima di un intervento grafico non banale, leggere
  `.claude/skills/impeccable/SKILL.md` e il riferimento del comando che serve
  (`critique`, `audit`, `polish`, `layout`, `typeset`…).
- Dopo aver toccato UI, eseguire `npm run audit:design`; per contrasto e testi
  piccoli serve una pagina renderizzata (`npx impeccable detect <URL>` con il dev
  server attivo e `IMPECCABLE_BROWSER` verso un Chromium).
- **Precedenza:** `AGENTS.md`, `DESIGN.md` e i token di `styles.css` vincono su
  qualsiasi suggerimento della skill. Impeccable trova le mancanze, non cambia il
  linguaggio: niente gradienti liberi, vetro, glow, radius arrotondati o palette fuori
  tema, nemmeno se il detector li propone.
- Gli avvisi `bounce-easing` sono advisory: valutarli caso per caso, non
  applicarli a oggetti fisici (fiche, palline) che devono rimbalzare.
- Non aggiungere `PRODUCT.md`/`DESIGN.md` alternativi dentro le app: il contesto
  condiviso sta nella radice del repository.
