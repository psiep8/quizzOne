# Registro del giro v9 — 3 dicembre 2026

> **Versione di gioco 3.3.0 → 3.9.1.** Una voce per fix: stato attuale, cosa
> cambia, come si prova a mano. Il piano è
> `docs/fix/RIEPILOGO-DEFINITIVO-2026-12-03-v9.md`.

## T-6 — Rumore da slot sui rulli [T-6]

**Stato attuale.** `rollSlot` in `game.component.ts` faceva scorrere i nomi ogni
90 ms fissi ed era **muto**: nessun tick, nessuno stop, nessun jingle. Il rullo
serve a categorie del Quiz, estrazione del tema Musica, Ultima spiaggia e
Timeline (tutti i mode con `requiresBubbles`); Cavallo e Azzardo non hanno rullo.

**Cosa cambia.** Tre suoni nuovi resi in casa (`scripts/audio/render-slot.mjs`):
`slotSpin` (tick meccanico), `slotStop` (clack), `slotWin` (jingle breve). La
cadenza è in `slot-roll.ts`: parte a 45 ms e rallenta fino a 320 ms, con tetto a
90 tick. La TV suona un tick a ogni cambio di nome, lo stop una volta sola, il
jingle 140 ms dopo. In pausa tace, alla ripresa riprende la cadenza. Catalogo,
m4a, manifesto (57 effetti, 77 file) e FONTI allineati.

**Come si prova a mano.** TV con `?audiodebug=1`, round Quiz e round Musica: i
tick rallentano col nastro, il clack coincide con la scelta, il jingle non è
quello del bonus; mettere in pausa a metà rullo e riprendere. Test:
`slot-roll.spec.ts` (4 verdi: numero di tick e ritmo).

## T-5 — Musica «Colonne sonore»: la domanda è l'opera [T-5]

**Stato attuale.** Il tema aveva 18 brani in `music-themes.json` e la rivelazione
mostrava solo titolo, artista e anno: «Time» era una canzone, non «Inception».

**Cosa cambia.** Ogni brano del tema ha `work` e `workKind` (`film` / `serie` /
`cartone`), aggiunti da `scripts/banche/work-colonne-sonore.mjs` (idempotente);
negli altri temi i campi non esistono. La domanda del tema diventa «Da quale
film, serie o cartone?» e il kicker dice «COLONNE SONORE»; il reveal mostra
l'opera in grande e canzone/artista sotto, col timbro «DAL FILM / DALLA SERIE /
DAL CARTONE». Due brani della stessa opera non escono nello stesso round.
`work`/`workKind` vengono tolti dai payload dei telefoni (TV, WebSocket,
reliability). `audit-banche --ci` controlla che i 18 abbiano un'opera e che
nessun altro tema la porti.

**Come si prova a mano.** Round Musica sul tema Colonne sonore: la TV chiede
l'opera e la svela grande; aprire un telefono e ispezionare il payload
(`?diag=1`): né `work` né `workKind` né il titolo. Test: `music-work.spec.ts`
(3), `audit-musica.test.mjs` (7), `musica-temi.test.mjs` (5).
