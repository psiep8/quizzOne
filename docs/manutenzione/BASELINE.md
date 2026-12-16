# BASELINE — manutenzione 4.0.5

> **Versione di gioco 4.0.5 — 16 dicembre 2026.** Rilevata prima delle
> modifiche di FASE 8/9 sul ramo `manutenzione/4.0.5`, commit `b10d1eb5`
> (`release: versione 4.0.4`), tag locale `pre-manutenzione-4.0.4`.

## Repository

- Branch: `manutenzione/4.0.5`; `main` fermo a `b10d1eb5`.
- Versione: `4.0.4` in `VERSION` e in 11 file controllati da `check:versione`.
- Documenti vivi prima della pulizia: 46 (controllati da `check:docs`).
- Test frontend: 124 file `.spec.ts`, 1314 casi `it/test`.
- Test backend: 65 classi, 344 `@Test`.
- Script in `scripts/`: circa 190 file.

## Contenuti

| Tipo | Quantità | Note |
| --- | --- | --- |
| Effetti audio | 59 | `.m4a` in `apps/frontend/public/assets/audio` |
| Loop | 21 | 5 atti, 15 giochi/bonus/sala, 1 rotolamento Biglie |
| Audio totale | 80 file, 23,04 MB | 59 mono, 21 stereo, AAC 44,1 kHz |
| Brani Musica | 386 | 11 temi (3 ere + 8 famiglie) |
| Clip musicali/karaoke | 411 file, 224,6 MB | 386 Musica + 64 Karaoke, 39 condivisi |
| Copertine | 386 JPEG | 42,1 MB |
| Volti | 249 (223 JPEG, 26 PNG) | 81,9 MB |
| Domande Quiz/Arena/Tennis/Cavallo | 1143 | 694 QUIZ, 421 VERO/FALSO, 22 TENNIS, 6 IMAGE_BLUR |
| Azzardo | 360 | |
| Bomba | 60 argomenti, 110 affermazioni | |
| Timeline | 222 eventi | |
| Celebrità | 249 persone, 248 con 4 indizi | 1 non risolta: Ronaldo Nazário |
| Karaoke | 64 canzoni, 64 testi | |
| Caccia | mappa Palata 2100×1181 m, 170 pezzi telefono, 16 sprite | |

## Comandi verdi prima delle modifiche

`npm test`, `check:versione`, `check:docs` (46 documenti), `check:manuali`,
`docs:punteggi`, `docs:pdf:check`, `check:temi`, `check:musica-audio` (386
brani), `check:musica-soluzioni`, `check:caccia-mappa`, `check:caccia-personaggi`,
`check:foto-celebrita`, `check:karaoke`.

## Misure FASE 1 (16 dicembre 2026, dopo modifiche FASE 8/9 e prima della pulizia)

- Java: 164 file (96 main, 17.797 righe; 68 test), 0 dipendenze vulnerabili
  secondo OSV sul `pom.xml`.
- Frontend: 304 file `.ts` (180 sorgenti, 54.686 righe; 124 spec), bundle
  `dist/quizzone-fe` 190 MB (include audio, volti e copertine), `build:prod`
  verde con TypeScript 6.0.3 pinnato alla radice.
- Documenti `.md` in `docs/`: 112; file in `scripts/` (esclusa `node_modules`):
  211.
- Strumenti: knip 5 file orfani, 2 dipendenze e 1 devDependency inutilizzate;
  madge 0 cicli; jscpd 4,27% di cloni; ESLint 24 errori/28 warning; stylelint
  59 segnalazioni; PMD 37; SpotBugs 114; OSV 265 record nei sorgenti tracciati
  (Pillow 200, Electron 62, css-what 3) più 14 in `.worktrees`; gitleaks 373
  hit generici nella storia (nessun segreto ad alta affidabilità); Semgrep 4
  finding in codice morto; ZAP non avviato (Docker spento).
- Report: `docs/manutenzione/REPORT-STRUMENTI.md` e
  `docs/manutenzione/strumenti/README.md`.

## Note

- `docs/manutenzione/` era vuota all'inizio di questa sessione.
- I numeri di FASE 4 (file/righe rimossi) non sono stati rilevati in questa
  sessione: il ramo non aveva commit e i report di FASE 4 non erano presenti.
  La baseline sopra è quella misurata il 16 dicembre 2026 prima delle modifiche
  di FASE 8/9.
