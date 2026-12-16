# REPORT-STRUMENTI — FASE 1 (manutenzione 4.0.5)

Data: 16 dicembre 2026. Branch: `manutenzione/4.0.5`.
Dettaglio per strumento e output: `docs/manutenzione/strumenti/README.md` e file
piccoli nella stessa cartella. I report grezzi enormi (JSON di ESLint, knip,
jscpd, OSV e gitleaks) restano in `/tmp/strumenti/` e non sono committati.

## Strumenti verificati

| Strumento | Versione | Licenza | Esito |
| --- | --- | --- | --- |
| knip | 6.56.2 | ISC | 5 file frontend non usati, 2 dipendenze e 1 devDependency in più, 29 export e 49 tipi non usati |
| madge | 8.0.0 | MIT | 304 file TS, 0 dipendenze circolari |
| jscpd | 5.4.3 | MIT | 529 cloni, 5.014 righe duplicate (4,27%) su 433 sorgenti |
| ESLint + angular-eslint + typescript-eslint | 10.17.0 / 22.8.0 / 8.76.0 | MIT | 305 file, 24 errori, 28 warning |
| stylelint | 18.2.0 | MIT | 10 file con errori, 59 segnalazioni (58 selettori duplicati, 1 proprietà duplicata) |
| PurgeCSS | 9.1.0 | MIT | solo report sul bundle: 0 selettori scartati |
| PMD | 7.17.0 (plugin 3.28.0) | BSD-style | 37 violazioni su 17 file |
| SpotBugs | 4.10.5.0 | LGPL-2.1 | 114 segnalazioni (prevalenti stile/performance, 6 priorità 1) |
| FindSecBugs | 1.14.0 | LGPL-2.1 | tentato via `-Dspotbugs.plugins`: il plugin non risulta caricato nel XML; da configurare nel pom |
| ArchUnit | 1.5.1 | Apache-2.0 | analisi preliminare: 2 famiglie di cicli fra pacchetti; 2 controller accedono a repository |
| JaCoCo | 0.8.13 | EPL-2.0 | report generato su un sottoinsieme di test (24 test); copertura piena da rifare nella passata finale |
| gitleaks | 8.30.1 | MIT | storia: 373 segnalazioni, tutte `generic-api-key` (token di test/simulazione); nessuna regola ad alta affidabilità |
| OSV-Scanner | 2.7.1 | Apache-2.0 | 265 segnalazioni nei sorgenti tracciati (Pillow 200, Electron 62, css-what 3), più 14 in `.worktrees` escluso |
| Semgrep | 1.189.0 | LGPL-2.1 | 4 finding `weak-random` in `QuestionGeneratorService` (classe non raggiungibile) |
| OWASP ZAP | non avviato | Apache-2.0 | Docker installato ma daemon non attivo; sostituito con probe HTTP/STOMP locali (`scripts/security/verifica-locale.mjs`) |
| axe-core + Playwright | 4.14.1 / 1.65.2 | MPL-2.0 / Apache-2.0 | installati per la FASE 5 (accessibilità) |

## Correzioni già applicate in FASE 1

- Aggiunte le devDependencies degli strumenti e `typescript@~6.0.3` alla radice:
  npm aveva alzato TypeScript 5.9.3 e rotto `build:prod`; con il pin il build
  produzione torna verde.
- Aggiunti `eslint.config.mjs` e `stylelint.config.mjs`.
- Aggiunto `PhotoControllerTest` e la verifica di autorizzazione sull'upload
  foto per squadra (vedi `REPORT-SICUREZZA.md`).
- Aggiunti `Content-Security-Policy` e `Referrer-Policy` in `SecurityConfig`.

## Rilievi principali

1. **Codice morto frontend**: 5 file orfani, 29 export e 49 tipi non usati,
   più `@angular/pwa`, `sockjs-client` e `@types/sockjs-client` inutilizzati
   (dettaglio in `strumenti/README.md`; la rimozione va in FASE 4 con evidenza).
2. **Duplicazioni**: 4,27% di cloni TS; la maggior parte sono varianti di
   round/feature. Non si cancellano in FASE 1.
3. **Qualità TypeScript**: 24 errori ESLint, in gran parte `no-output-on-prefix`
   (nomi `on...` degli output Angular), `no-useless-assignment`, `no-empty`,
   `no-case-declarations`; 7 `no-floating-promises` da valutare in FASE 4/6.
4. **CSS**: 58 selettori duplicati in 10 file; nessuna rimozione automatica in
   FASE 1.
5. **Java**: PMD 37 violazioni (15 import inutili, 4 metodi privati non usati,
   7 `break` come ultima istruzione di loop, 2 `catch` vuoti); SpotBugs 114
   segnalazioni, tra cui `DMI_RANDOM_USED_ONLY_ONCE` e `DE_MIGHT_IGNORE` in
   `QuestionGeneratorService` (classe morta, candidata in FASE 4).
6. **Architettura**: cicli fra pacchetti `reliability -> service -> reliability`
   e `config -> reliability -> service -> config`; `CategoryController` e
   `GameController` chiamano repository. Non sono vulnerabilità: vanno in
   `BACKLOG.md`/`CANDIDATI.md`, non corretti in FASE 1.
7. **Dipendenze**: backend Maven senza vulnerabilità OSV; npm root `audit` 0;
   Electron 38.8.6 e Pillow 12.0.0 sono i punti da valutare in FASE 3/7.
8. **Segreti**: nessun segreto reale ad alta affidabilità nella storia; i 373
   hit sono chiavi generiche in file di test/simulazione. Nessuna riscrittura
   della storia.
9. **ZAP**: non disponibile senza Docker attivo; i controlli dinamici sono
   coperti dallo script locale HTTP/STOMP e da Playwright/axe-core in FASE 5.
10. **Baseline**: `build:prod` verde (190 MB di `dist/quizzone-fe`, include i
    media), `npm audit` 0, `test:sim` 91/91 verdi prima della FASE 2; i numeri
    correnti di file/righe sono in `BASELINE.md` (sezione "Misure FASE 1").
