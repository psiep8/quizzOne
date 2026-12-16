# Strumenti di manutenzione — output sintetici (FASE 1)

Cartella dei report della FASE 1. I file grezzi enormi (JSON completi di
ESLint, knip, jscpd, OSV, gitleaks) sono stati prodotti in `/tmp/strumenti/` e
non vengono committati; qui restano sintesi e output piccoli.

## knip (`knip --workspace apps/frontend`)

File non usati (5):

- `apps/frontend/proxy.conf.mjs`
- `apps/frontend/public/assets/audio/pitch-shift-worklet.js`
- `apps/frontend/src/app/features/bonus/sette-e-mezzo/sette-e-mezzo-table.component.ts`
- `apps/frontend/src/app/shared/components/sent-state/sent-state.component.ts`
- `apps/frontend/src/sw.js`

Dipendenze non usate: `@angular/pwa`, `sockjs-client`; devDependency non usata:
`@types/sockjs-client`. Unlisted: `esbuild` (usato da script/CI, non nel
`package.json` frontend). Export non usati: 29; tipi non usati: 49.
Il file completo `knip.json` (54 KB) resta in `/tmp/strumenti/knip.json`.

## madge (`madge --circular --extensions ts apps/frontend/src`)

304 file elaborati, **0 dipendenze circolari**. Output: `madge.txt`.

## jscpd (`jscpd apps/frontend/src --format typescript --min-lines 10 ...`)

| Metrica | Valore |
| --- | --- |
| Sorgenti | 433 |
| Righe | 117.383 |
| Cloni | 529 |
| Righe duplicate | 5.014 |
| Percentuale | 4,27% |

Output sintetico: `jscpd.log` (il JSON completo da 656 KB resta in
`/tmp/strumenti/`).

## ESLint

Configurazione: `eslint.config.mjs` (flat config, angular-eslint +
typescript-eslint). 305 file analizzati, **24 errori** e **28 warning**:

| Regola | Conteggio |
| --- | --- |
| `@angular-eslint/no-output-on-prefix` | 10 errori |
| `no-useless-assignment` | 6 errori |
| `no-empty` | 3 errori |
| `no-case-declarations` | 2 errori |
| `no-control-regex` | 1 errore |
| `@angular-eslint/prefer-inject` | 1 errore |
| `@typescript-eslint/no-unsafe-function-type` | 1 errore |
| `@typescript-eslint/no-unused-vars` | 19 warning |
| `@typescript-eslint/no-floating-promises` | 7 warning |
| `@angular-eslint/use-lifecycle-interface` | 1 warning |
| `parse` (errore di parsing in `alive.ts`) | 1 warning |

Il JSON completo (839 KB) resta in `/tmp/strumenti/eslint.json`.

## tsc con `--noUnusedLocals --noUnusedParameters`

13 segnalazioni in `tsc-unused.txt` (tra cui `caccia-tv.component.ts`,
`poster.component.ts`, `quiz.mode.ts`, `music.mode.ts`, `remote.component.ts`,
`demo-scripts.ts`, `game.component.ts`).

## stylelint

Configurazione: `stylelint.config.mjs`. 10 file con errori, 59 segnalazioni:
58 `no-duplicate-selectors` e 1 `declaration-block-no-duplicate-properties`.
Dettaglio in `stylelint.json` (18 KB).

## PurgeCSS

Solo report sul bundle produzione: 0 selettori scartati con i content
`dist/quizzone-fe/*.js` e `src/index.html`. Nessun CSS rimosso in FASE 1.

## PMD 7.17.0

37 violazioni su 17 file: `UnnecessaryImport` 15, `AvoidBranchingStatementAsLastInLoop`
7, `UnusedFormalParameter` 4, `UnusedPrivateMethod` 4, `EmptyCatchBlock` 2,
`UselessParentheses` 2, `CollapsibleIfStatements` 2, `UnusedLocalVariable` 1.
XML completo in `apps/backend/target/pmd.xml` (non committato).

## SpotBugs 4.10.5.0 (+ tentativo FindSecBugs 1.14.0)

114 istanze. Per tipo: `EI_EXPOSE_REP`/`EI_EXPOSE_REP2` (73), `REC_CATCH_EXCEPTION`
14, `NP_NULL_ON_SOME_PATH_FROM_RETURN_VALUE` 6, `VA_FORMAT_STRING_USES_NEWLINE` 5,
`SS_SHOULD_BE_STATIC` 5, `DMI_RANDOM_USED_ONLY_ONCE` 5, `URF_UNREAD_PUBLIC_OR_PROTECTED_FIELD`
4, `DCN_NULLPOINTER_EXCEPTION` 3, `CT_CONSTRUCTOR_THROW` 3, altri minori.
6 segnalazioni di priorità 1 (inclusi `DE_MIGHT_IGNORE` e `DMI_RANDOM_USED_ONLY_ONCE`
in `QuestionGeneratorService`). Il tentativo FindSecBugs via
`-Dspotbugs.plugins=com.h3xstream.findsecbugs:findsecbugs-plugin:1.14.0` termina
con successo ma il XML contiene solo i detector di base: il plugin va configurato
nel `pom.xml` (voce in BACKLOG). XML in `apps/backend/target/spotbugsXml.xml`.

## ArchUnit 1.5.1 (analisi preliminare)

- Cicli fra pacchetti: `reliability -> service -> reliability` e
  `config -> reliability -> service -> config`.
- `CategoryController` e `GameController` chiamano direttamente i repository
  (`GameController` ha 5 accessi: `gameRepo` e `gameRoundRepository`).
- Non essendo vulnerabilità, non sono stati rifattorizzati in FASE 1; sono in
  `BACKLOG.md` e `CANDIDATI.md`.

## JaCoCo 0.8.13

Eseguito su un sottoinsieme (`GameControllerActiveGameTest`, `CacciaServiceTest`):
24 test, report in `apps/backend/target/site/jacoco/`. La copertura completa
della suite backend va rifatta nella passata finale (FASE 6/7).

## gitleaks 8.30.1

Scansione della storia (`gitleaks git`): 373 segnalazioni, **tutte**
`generic-api-key` in file di test/simulazione e vecchi report
`scripts/sim/reports/`; nessuna regola ad alta affidabilità (AWS, chiavi
private, token reali). La storia non si riscrive; il working tree verrà
ricontrollato in FASE 3.

## OSV-Scanner 2.7.1

Nei sorgenti tracciati: `requirements.txt` Pillow 12.0.0 (200 record OSV),
`apps/launcher/package-lock.json` Electron 38.8.6 (32), tar 7.5.24 (22),
extract-zip 2.0.1 (2), minimatch 9.0.9/10.2.6 (2 ciascuno), glob 7.2.3,
semver 7.7.4, `scripts/stickers/package-lock.json` css-what 6.2.2 (3).
Escluso `.worktrees/treasure-hunt-godot` (14). Backend Maven: 0 segnalazioni.
Raw completo: `/tmp/strumenti/osv.json`.

## Semgrep 1.189.0

Regole `p/security-audit`: 4 finding `java.lang.security.audit.crypto.weak-random.weak-random`
in `QuestionGeneratorService.java` (righe 115, 449, 497, 574). La classe non
è raggiungibile dal gioco ed è candidata alla pulizia in FASE 4.

## ZAP e axe-core

ZAP non avviabile: Docker è installato ma il daemon non risponde
(`docker info` fallito). Alternativa: `scripts/security/verifica-locale.mjs`
(HTTP + STOMP) e Playwright/axe-core (FASE 5). Versioni/licenze: axe-core
4.14.1 (MPL-2.0), `@axe-core/playwright` 4.14.1 (MPL-2.0), Playwright 1.65.2
(Apache-2.0).
