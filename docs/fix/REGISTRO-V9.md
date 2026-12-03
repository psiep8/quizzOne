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
