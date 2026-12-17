# Report estetica, accessibilità e contenuti (FASE 5)

Data: 16 dicembre 2026. Dev server locale `127.0.0.1:4210` collegato al backend
locale `18080`; nessuna modifica a produzione.

## 1. Stile AGENTS.md

- `npm run audit:design` (Impeccable 4.13.2, scansione statica di 328 file
  `.css`/`.ts`): **63 note advisory** — 51 `design-system-radius`, 10
  `bounce-easing` (in `leaderboard-detailed`), 1 `design-system-font` (Roboto
  in `remote.component.css`), 1 `border-accent-on-rounded`. Sono per lo più
  skin legacy/temi; non corretti in blocco perché cambiare radius/ombre tocca
  l'identità visiva di tutte le schermate → **MT-B31**.
- `npm run check:attesa` (scanner dello stile delle attese): **OK**, nessun
  filter/blur/gradiente/radius/emoji fuori regola.
- `npm run check:temi`: da rieseguire nella passata finale; la palette non è
  stata cambiata in questa fase.
- `docs/AUDIT-GRAFICO/IMPECCABLE-RENDERED.md` (24 scansioni, 8 temi × 3
  superfici, 23/11/2026) resta il riferimento precedente: contrasti WCAG AA
  sotto soglia in SABBIA (1), OCEANO (3), SUNSET (2); gli altri temi 0.

## 2. Accessibilità (axe-core)

Nuovo strumento: `scripts/checks/axe.mjs` (`@axe-core/playwright` + axe-core
4.14.1, tag WCAG 2.1 A/AA, `reducedMotion: reduce`). Referto:
`docs/AUDIT-GRAFICO/AXE-REPORT.md` e `.json`; 18 schermate: TV intro/lobby,
telefono setup/audio, admin, bonus-preview, 12 demo TV. Zero errori pagina.

### Corretti

| Problema | Impatto axe | Correzione |
| --- | --- | --- |
| `<app-connection-badge role="tv">` usava `role` come attributo ARIA non valido (`tv`, `remote`, `admin`) su 15 schermate TV | **critical** (`aria-roles`, 15 nodi) | Host binding nel componente: `role="status"` e `aria-live="polite"`; l'input interno distingue TV/telefono/admin ma non sporca più l'ARIA |
| `meta viewport` con `maximum-scale=1, user-scalable=no` su tutte le schermate | moderate (`meta-viewport`, 18 nodi) | Rimosso blocco zoom da `index.html`: `width=device-width, initial-scale=1, viewport-fit=cover` |
| Pulsante «Tema di Natale» in admin: `aria-label` non conteneva il testo visibile «NATALE OFF/ON» | serious (`label-content-name-mismatch`, 1 nodo) | Etichetta accessibile ora inizia con il testo visibile: «NATALE OFF — Tema di Natale spento» |

### Contrasto (MT-B28) — corretto il 16/12/2026

- I 27 nodi `color-contrast` (serious) del tema ACIDO sono stati corretti
  usando i token semantici, senza cambiare la palette dei temi: nella lobby
  `h1`, `.lobby-sub` e `.lobby-audio` usano `var(--on-tomato)` (lo span del
  titolo ha `on-tomato` con ombra `acid`); il cerchio `lobby-glow-a` arriva a
  50vw per contenere il titolo fino a 1024×768; `.demo-live`, `.bp-card
  strong` e `.lab-btn.ghost` usano `var(--tomato-ink)` (`.bp-number` usa
  `var(--mustard-ink)`). In `axe.mjs` la chiave demo obsoleta
  `BONUS_CASINO_FIVE` è diventata `BONUS_CASINO` (la schermata testava la
  lobby invece della demo Casino).
- Rieseguito `BASE_URL=http://127.0.0.1:4210 node scripts/checks/axe.mjs`: **0
  violazioni su 18 schermate, 0 errori pagina**. Referto aggiornato in
  `docs/AUDIT-GRAFICO/AXE-REPORT.md` e `.json`.
- Tutti i pulsanti hanno nome accessibile; i bersagli touch del telefono sono
  ≥ 44 px (sotto, referto schermate); `lang="it"` e `prefers-reduced-motion`
  sono gestiti dal tema/attese.

## 3. Schermate e layout

`BASE_URL=http://127.0.0.1:4210 node scripts/checks/screens.mjs`:

- **Base** (6 schermate × viewport TV 1920/1600/1366/1280/1024 e telefono
  360/390/412): **26/26 catturate**, 0 fallite, 0 pagine con scroll
  orizzontale, 0 bersagli sotto 44 px sul telefono, 0 errori pagina.
- **Demo** (`SCREENS=demo VIEWPORTS=tv`): **95/95 demo catturate** (19 chiavi ×
  5 formati TV), 0 fallite, 0 overflow di cornice/scena, 0 overflow di viewport,
  **0 elementi fuori dall'area sicura, 0 testi demo <20 px reali, 0 testi
  tagliati**.
- **Corretto**: `nav.admin-tabs` a 1024×768 usciva a destra (1284 px su 1024,
  scheda TEST LOCALE tagliata) — ora `flex-wrap: wrap` con `overflow-x:
  visible`; verificato a 1024×768 (0 elementi fuori viewport nella scheda
  admin). A 1280×720 la navigazione va a capo invece di tagliare.
- **Corretto nello strumento**: `DEMO_KEYS` in `screens.mjs` elencava ancora
  `BONUS_CASINO_FIVE`/`BONUS_CASINO_NUMBER` (chiavi non più esistenti) e
  ometteva `BONUS_SETTE_E_MEZZO`, `BONUS_CACCIA`, `BONUS_CASINO`: aggiornato
  all'elenco reale (`DEMO_ORDER`), da 18 a 19 chiavi; tutte le 19 demo ora si
  aprono.
- **Corretto (MT-B30)**: l'area sicura è `.demo-safe` (5% di `.demo-stage`),
  non il bordo del `demo-frame`. Lo scanner prende il rettangolo di
  `.demo-safe`, misura la dimensione reale del testo (zoom, transform e scale
  degli antenati compresi) e segnala i testi tagliati (Range orizzontale,
  box intero, line-clamp); il controllo dell'area sicura usa il box intero,
  non la sola parte visibile. I giochi veri (Quiz, Musica, Bomba, Caccia)
  stanno nel riquadro senza zoom, con layout compatto e testi a 20–34 px
  reali; il gettone Arena è a 28 px (20,16 px reali a cerchio chiuso .72); il
  presentatore REGIA è nascosto sotto 1750 px e Immagine nascosta/Casino sono
  adattate al riquadro. Revisione: nel scanner un solo ritaglio (senza ramo
  ellissi ridondante), attese demo calcolate sui filtri e overflow misurato su
  `.demo-frame` e `.demo-stage`; nelle demo tolte regole morte e `!important`
  inutili; in `demo-watch` rimossi gli stili morti di Musica e Caccia.
- **Note non bloccanti** (giro completo del 16/12: **121/121 schermate
  catturate, 0 fallite**, 0 scroll di pagina, 0 bersagli <44 px, **0 testi
  sotto 12 px** dopo MT-B29, **0 elementi fuori area sicura, 0 testi demo
  <20 px reali e 0 testi tagliati** dopo MT-B30): restano i
  `div.lobby-glow` decorativi fuori viewport (sfondo volutamente tagliato). Screenshot ispezionati: `tv-lobby` a
  1024 e 1920, `demo-quiz`, `demo-music`, `demo-bomba`, `demo-bonus-caccia`,
  `demo-bonus-casino`, `demo-image-blur` a 1024/1280/1920, `phone/audio`,
  `bonus-preview`, `phone/play`.
- Screenshot: `docs/AUDIT-GRAFICO/screens/<viewport>/<schermata>.png`,
  referto `docs/AUDIT-GRAFICO/screens/report.md` (rigenerato il 16/12).

## 4. Testi, nomi e coerenza

- Scansione di tutte le stringhe HTML/TS dell'interfaccia con ricerca dei
  refusi/accenti mancanti (`piu`, `perche`, `puo`, `gia`, `cosi`, `sara`,
  `e'`, ecc.): nessun refuso nelle stringhe utente; unico riscontro un
  commento in `quiz.mode.ts` («cosi»), senza effetto UI.
- Nessun `console.log`/`debugger`/`TODO` nel codice applicativo frontend.
- Nomi bonus: TV/telefono usano `BONUS_KARAOKE`, `BONUS_SETTE_E_MEZZO`,
  `BONUS_CACCIA`, `BONUS_CAVALLO`, `BONUS_CASINO`; il pannello admin usa
  «CASINO 7 MANCHE» e la preview «CASINO · 7 MANCHE»: differenza solo
  tipografica, non un nome diverso.
- Punti/tempi mostrati: coperti da `docs:punteggi`, `check:manuali`,
  `scoring-rules` e test frontend (1336 verdi); nessuna regola modificata in
  questa manutenzione.

## 5. Amministrazione

- Le schede e i comandi admin sono coperti dagli E2E esistenti
  (`e2e/tv-telefoni`, `e2e/casino-7-manche`, `e2e/sette-mezzo*`,
  `e2e/musica-*`, `e2e/classifica-film`, `e2e/riepilogo`, …).
- In questa fase sono stati verificati con Playwright: apertura di `/admin`,
  tutte le schede visibili a 1024×768 dopo il wrap, assenza di overflow,
  nomi accessibili dei pulsanti (axe), e il pannello non produce errori
  pagina. I comandi distruttivi (RESET/RICARICA) non sono stati premuti sul
  database della serata.
- **Limite**: non è stato eseguito un giro manuale di ogni singolo pulsante
  admin in questa fase; la copertura resta affidata agli E2E e alla passata
  finale.
