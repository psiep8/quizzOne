# INDICE — stato dei compiti (aggiornalo dopo OGNI compito)

Regola: si lavora **sul primo compito non spuntato**. Un compito alla volta. Lo stato sta QUI e nei commit, non nella chat.

| # | Fatto | ID | Compito | File |
|---|---|---|---|---|
| 1 | [x] | PP-01 | Ruota e Time Buzzer: telefoni bloccati nell'ultima manche (tempi del server vecchi) | `docs/fix/PP-01.md` |
| 2 | [x] | PP-04 | Azzardo telefono: 12 fiche obbligatorie, via CONFERMA | `docs/fix/PP-04.md` |
| 3 | [x] | PP-03 | Azzardo musicale: avvio automatico e copertina | `docs/fix/PP-03.md` |
| 4 | [x] | PP-02 | Karaoke: stop a meta' clip e testi sfasati | `docs/fix/PP-02.md` |
| 5 | [ ] | PP-05 | Musica: categorie incoerenti (era, Coldplay, Pubblicita') | `docs/fix/PP-05.md` |
| 6 | [ ] | PP-06 | Stessi controlli su tutti i giochi a piu' manche e audio TV | `docs/fix/PP-06.md` |
| 7 | [ ] | PP-07 | Pannello PRIMA DELLA SERATA (controllo media e categorie) | `docs/fix/PP-07.md` |
| 8 | [ ] | NF-01 | Quiz: lettura prima del timer in ogni manche | `docs/fix/NF-01.md` |
| 9 | [ ] | NF-02 | Musica: rivelazione piu' lunga, fade-out, respiro | `docs/fix/NF-02.md` |
| 10 | [ ] | NF-03 | Speed Rush: classifica senza arrivi + conto alla rovescia | `docs/fix/NF-03.md` |
| 11 | [ ] | NF-04 | Tennis: difficolta' riparte a ogni game | `docs/fix/NF-04.md` |
| 12 | [ ] | NF-05 | Arena: salti vicino al centro | `docs/fix/NF-05.md` |
| 13 | [ ] | NF-06 | Indovina chi: reveal sempre con foto nitida | `docs/fix/NF-06.md` |
| 14 | [ ] | NF-07 | Domande: niente doppioni o collegate | `docs/fix/NF-07.md` |
| 15 | [ ] | PP-08 | TV: audio sempre attivo anche se non in primo piano | `docs/fix/PP-08.md` |
| 16 | [ ] | REL | Release 4.1.0 (vedi `docs/fix/RILASCIO.md`) | `docs/fix/RILASCIO.md` |

## Note di sessione (scrivi qui blocchi e decisioni)
- PP-02 (19/12/2026): stop del Karaoke verso metà clip (target 15 s, fine riga fra 10 e 20 s, 4 righe prima/2 dopo/ascolto ≥5 s) e verdetto allineato a `BONUS_KARAOKE_BUZZ_SECONDS` (30 s); `syncOffsetMs` applicato in un solo punto (`KaraokeService.lines`) e `syncVerified` obbligatorio per entrare in scaletta (5 brani verificati con durata LRCLIB vs sorgente ≤2 s e onset 0 ms; 59 da ascoltare a mano); `POST /karaoke/sync` + scheda dev `KARAOKE SYNC` con ±100 ms; `check:karaoke` esteso (durata, offset, prima riga, onset ffmpeg, report `docs/manutenzione/KARAOKE-SYNC.md`); script di generazione allineati. Test verdi: frontend 1402 (2 saltati), build prod ok, backend 414 con i 2 fallimenti ambientali preesistenti `MediaCheck*`, E2E sync 1/1 e karaoke 5 manche 1/1. NON verificati: ascolto umano (in `docs/fix/DA-ASCOLTARE.md`), WebKit, TV fisica, click E2E sul pannello sync. Dettagli in `docs/fix/note/PP-02.md`.
- PP-03 (19/12/2026): anteprima Azzardo su elemento `<audio>` condiviso in `AudioService` con loop, duck letto −12 dB, retry dopo sblocco e stop su fine/reveal/READ/owner/pausa; TV pubblica `AUDIO_STATE` (aggiunto anche alla whitelist TV) e regia mostra «audio TV non sbloccato: tocca la TV»; banca locale cerca anche `music-themes` per audio e restituisce `null` per copertine assenti; controllo media segnala `azzardo:<i>:cover`; fallback copertina grafico con lettera/titolo/barre. Test verdi: frontend 1395 (2 saltati), build prod ok, backend 410 con i 2 fallimenti ambientali preesistenti `MediaCheck*`, E2E `azzardo-musicale` 3/3. NON verificati: ascolto umano (in `docs/fix/DA-ASCOLTARE.md`), WebKit e TV fisica. Dettagli in `docs/fix/note/PP-03.md`.
- PP-04 (19/12/2026): Azzardo con 12 fiches obbligatorie e nessun tasto CONFERMA: pausa 1,5 s con barra e ANNULLA a 12/12, invio automatico e stato «PUNTATA INVIATA», contatore grande N/12, togliere una fiche annulla l'invio; tocco lungo limitato a 12 con cattura puntatore e `pointercancel`. Modalità: ignora parziali/zero/duplicati, con meno di 12 non gioca la manche (`played:false`) e non cambia i punteggi. Server: rifiuta fiche mancanti (`missing-chips`) e round chiuso/altro gioco (`round-closed`). Aggiornati testi, manuale, sito, tabella Azzardo, PDF, script sim ed E2E. Test verdi: backend 407 (2 fallimenti ambientali preesistenti `MediaCheck*`), frontend suite completa 1381, E2E `azzardo-refresh` 1/1. E2E WebKit FF-04 non eseguito (binario WebKit assente). Dettagli in `docs/fix/note/PP-04.md`.
- PP-01 (19/12/2026): fonte unica dei tempi (`game-timings.ts` -> `game-timings.json`, `npm run tempi:genera`), rinnovo della scadenza a ogni manche (`openManche`, relay `START_VOTING`, Quiz, Time Buzzer, `POST /games/{id}/round/manche`), telefono che alla scadenza locale chiede lo snapshot invece di chiudere da solo, ricarica a metà manche del Time Buzzer. Test verdi: backend `RoundWindowTest`, `MancheDeadlineTest`, `QuizServiceTest`, `Invarianti1000Test`, `ReliabilityIntegrationTest`, `RoundPauseTest`, `RoundDeadlineTest`, `GameWebSocketControllerTest`; frontend parità tempi, remote 199, TV 197, suite completa 1380. E2E 4 telefoni VERDE (`e2e/pp-01-telefoni.spec.ts`, 2 test in 7,2 min: Ruota e Time Buzzer) dopo il fix di `ReliabilityController.limitedTvCheckpoint` per il checkpoint Time Buzzer (`BonusSessionTest` verde). Suite backend completa: 2 fallimenti ambientali preesistenti (copertine mancanti in `MediaCheckParityTest`/`MediaCheckServiceTest`). Dettagli in `docs/fix/note/PP-01.md`.
