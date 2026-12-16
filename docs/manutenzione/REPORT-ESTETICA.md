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

### Rimasugli (in backlog)

- **MT-B28** — `color-contrast` (serious): 27 nodi su 15 schermate, solo nel
  tema predefinito ACIDO: lobby `h1` (#f4e8ce su #ff4d2e, 2,72), `.lobby-sub`
  (1,87), `.demo-live` e card `bonus-preview` (1,92–2,62), `.ghost.lab-btn`
  in `/audio` (3,12). Non corretto perché richiede di rivedere i token
  `--tomato`/`--on-tomato` di tutti i temi; nessuna violazione critica resta
  dopo le correzioni.
- Dopo le correzioni: **0 violazioni critical, 0 moderate, 1 regola serious
  (solo contrasto)**. Tutti i pulsanti hanno nome accessibile; i bersagli
  touch del telefono sono ≥ 44 px (sotto, referto schermate); `lang="it"` e
  `prefers-reduced-motion` sono gestiti dal tema/attese.

## 3. Schermate e layout

`BASE_URL=http://127.0.0.1:4210 node scripts/checks/screens.mjs`:

- **Base** (6 schermate × viewport TV 1920/1600/1366/1280/1024 e telefono
  360/390/412): **26/26 catturate**, 0 fallite, 0 pagine con scroll
  orizzontale, 0 bersagli sotto 44 px sul telefono, 0 errori pagina.
- **Demo** (`SCREENS=demo VIEWPORTS=tv-1280x720`): **19/19 demo aperte**
  (0 fallite), 0 scroll di pagina, 0 overflow di viewport.
- **Corretto**: `nav.admin-tabs` a 1024×768 usciva a destra (1284 px su 1024,
  scheda TEST LOCALE tagliata) — ora `flex-wrap: wrap` con `overflow-x:
  visible`; verificato a 1024×768 (0 elementi fuori viewport nella scheda
  admin). A 1280×720 la navigazione va a capo invece di tagliare.
- **Corretto nello strumento**: `DEMO_KEYS` in `screens.mjs` elencava ancora
  `BONUS_CASINO_FIVE`/`BONUS_CASINO_NUMBER` (chiavi non più esistenti) e
  ometteva `BONUS_SETTE_E_MEZZO`, `BONUS_CACCIA`, `BONUS_CASINO`: aggiornato
  all'elenco reale (`DEMO_ORDER`), da 18 a 19 chiavi; tutte le 19 demo ora si
  aprono.
- **Note non bloccanti**: restano 2 `div.lobby-glow` decorativi fuori viewport
  (sfondo volutamente tagliato), 3 testi a 9,28 px nello step `/play`
  (**MT-B29**) e 410 elementi/38 testi delle miniature demo fuori dal 5% di
  area sicura del frame (**MT-B30**, le miniature telefono/TV e il pager sono
  volutamente al bordo; screenshot ispezionati: `demo-quiz`, `tv-lobby`,
  `bonus-preview`, `phone/play`, `admin` 1024×768).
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
