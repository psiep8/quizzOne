# REGOLE (leggile a ogni compito — sono brevi apposta)
1. **Un compito alla volta.** Apri `docs/fix/INDICE.md`, prendi il PRIMO non spuntato, leggi SOLO il suo file. Non guardare gli altri compiti.
2. **Prima capisci, poi cambi.** Riproduci il problema. Scrivi in 5–10 righe cosa hai visto davvero in `docs/fix/note/<ID>.md`. Le «cause» nei file sono FATTI (letti nel codice) o IPOTESI: le ipotesi vanno verificate.
3. **Test prima.** Scrivi il test, vedilo ROSSO, poi correggi, poi VERDE. Esegui solo i test dell'area (non tutta la suite) durante il lavoro; la suite completa solo a fine compito.
4. **Un commit per compito** (o per sotto-punto se grande): `fix(<area>): <cosa> [<ID>]`. Mai `push --force`, mai riscrivere la storia, mai spostare tag.
5. **Dopo il commit**: spunta la riga in `INDICE.md`, aggiungi una riga in «Note di sessione» (cosa fatto, cosa NON verificato), poi **FERMATI** e scrivi: `FATTO <ID>. Prossimo: <ID>.`
6. **Se sei bloccato** (stesso errore per 3 tentativi, test che non diventa verde, file non trovato): NON insistere. Scrivi il blocco in `INDICE.md` (Note di sessione: ID, errore, cosa hai provato), lascia il compito non spuntato e passa al successivo.
7. **Non inventare.** Se non sai se un file/comando esiste, cercalo (`rg`, `ls`, `package.json`). Mai dire «fatto» senza aver eseguito il test e visto il risultato.
8. **Vincoli del progetto:** nessuna soluzione nei dati inviati ai telefoni; stile in `AGENTS.md`; `framesOver50 = 0` sulla TV; solo punti, mai denaro; non cambiare punteggi o regole se il compito non lo dice.
9. **Contesto leggero:** non incollare file interi nella chat; leggi solo le righe che servono (`sed -n`, `rg -n`). Se la conversazione diventa lunga, a fine compito dì «CONSIGLIO: nuova sessione» (lo stato è nei file).
10. **Non puoi ascoltare l'audio.** Misura (durate, silenzi, picchi) e scrivi in `docs/fix/DA-ASCOLTARE.md` cosa deve sentire una persona.
