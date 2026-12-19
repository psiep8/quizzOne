# RILASCIO 4.1.0 (solo quando i compiti 1–15 di INDICE.md sono spuntati)
> Leggi prima `docs/fix/REGOLE.md`. Se qualche compito è rimasto bloccato, NON rilasciare: scrivilo in INDICE.md e fermati.
1. `scripts/versione.mjs` → **4.1.0** su tutti i file; `npm run check:versione` verde.
2. CHANGELOG: una voce per ogni ID (PP-xx, NF-xx). STATUS e `docs/RISOLUZIONE-PROBLEMI` aggiornati.
3. Rigenera: manuali (serata, presentatore, telefono), README, PUNTEGGI, TEMPI, sito (`giochi.json`), PDF (`docs:pdf` + `docs:pdf:check`), `kit:manifest`. Tutti i `check:*` verdi.
4. Passata completa: `npm test`, `npm run test:backend`, `npm run test:sim`, `npm run caccia:test`, `npm run audit:banche -- --ci`, `ng build` / `build:prod`, e2e mirati (Quiz, Musica, Speed Rush, Tennis, Arena, Indovina chi, Ruota, Time Buzzer, Azzardo, Karaoke).
5. Solo a tutto verde: tag annotato `v4.1.0` e push (senza `--force`).
6. Messaggio finale (max 10 righe): cosa corretto, cosa non verificato, cosa va ascoltato a mano (`docs/fix/DA-ASCOLTARE.md`), cosa resta a me.
