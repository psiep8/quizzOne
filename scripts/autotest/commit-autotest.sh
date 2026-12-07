#!/usr/bin/env bash
# Commit del collaudo autonomo: un gioco per commit, senza toccare il gioco.
set -e
cd "$(dirname "$0")/../.."

FOOTER=$'\n\n🤖 Generated with Codebuff\nCo-Authored-By: Codebuff <noreply@codebuff.com>'

commit() {
  local nome="$1"; shift
  local msg="$1"; shift
  git add "$@"
  if git diff --cached --quiet; then
    echo "SALTO $nome: niente da committare"
    return
  fi
  git commit -m "test(autotest): $nome [AUTOTEST]" -m "$msg" -m "Report in docs/test-autonomo, screenshot in docs/test-autonomo/img. Nessuna modifica al codice di gioco.${FOOTER}"
  echo "OK $nome"
}

# Banco, prima partita.
git add playwright.autotest.config.ts e2e/autotest
commit quiz "Banco Playwright (TV, regia, quattro telefoni) e collaudo QUIZ: 4 manche, matrice risposte, sonda 409 manche-stale." docs/test-autonomo/QUIZ.md docs/test-autonomo/img/quiz

commit musica "MUSICA: prenotazioni, punteggi primo/secondo ascolto, transizioni telefono e layout." docs/test-autonomo/MUSICA.md docs/test-autonomo/img/musica
commit indovina-chi "INDOVINA CHI: immagine assente, blocco dopo la prenotazione, layout TV/telefono." docs/test-autonomo/INDOVINA-CHI.md docs/test-autonomo/img/indovina-chi
commit ruota "RUOTA: timer assente in TV, prenotazione e transizioni." docs/test-autonomo/RUOTA.md docs/test-autonomo/img/ruota
commit timeline "TIMELINE: badge che copre la categoria, stato mancante in serata, layout." docs/test-autonomo/TIMELINE.md docs/test-autonomo/img/timeline
commit time-buzzer "TIME BUZZER: matrice tempi, punteggi +300/+150/−100/−200, testo START inesistente." docs/test-autonomo/TIME-BUZZER.md docs/test-autonomo/img/time-buzzer
commit tennis "TENNIS: sovrapposizione countdown, badge su SI PARTE, punteggi 500." docs/test-autonomo/TENNIS.md docs/test-autonomo/img/tennis
commit ultima-spiaggia "ULTIMA SPIAGGIA: round perso per transizione, malus −100." docs/test-autonomo/ULTIMA-SPIAGGIA.md docs/test-autonomo/img/ultima-spiaggia
commit arena "ARENA: glow/blur/gradiente, errore persistente, +10 per risposta." docs/test-autonomo/ARENA.md docs/test-autonomo/img/arena
commit speed-rush "SPEED RUSH: avvio, task intruso, badge sul timer." docs/test-autonomo/SPEED-RUSH.md docs/test-autonomo/img/speed-rush
commit azzardo "AZZARDO: fiches, quota, transizione e stile." docs/test-autonomo/AZZARDO.md docs/test-autonomo/img/azzardo
commit bomba "BOMBA: scoppio −500, tabellone iniziale, transizione." docs/test-autonomo/BOMBA.md docs/test-autonomo/img/bomba
commit biglie "BIGLIE: crollo frame 184 ms, ROUND FINITO sul telefono, gare." docs/test-autonomo/BIGLIE.md docs/test-autonomo/img/biglie
commit karaoke "KARAOKE: testo non disponibile, prenotazione microfono, media assenti." docs/test-autonomo/KARAOKE.md docs/test-autonomo/img/karaoke
commit sette-e-mezzo "SETTE E MEZZO: titolo Black Jack, tavoli, +500." docs/test-autonomo/SETTE-E-MEZZO.md docs/test-autonomo/img/sette-e-mezzo
commit cavallo "CAVALLO: categoria, otto domande, classifica." docs/test-autonomo/CAVALLO.md docs/test-autonomo/img/cavallo
commit casino "CASINO 7 MANCHE: colore, dozzina, reveal telefono." docs/test-autonomo/CASINO.md docs/test-autonomo/img/casino
commit caccia "CACCIA: lobby E2E, mappa Palata, joystick, pausa, quattro telefoni." docs/test-autonomo/CACCIA.md docs/test-autonomo/img/caccia docs/test-autonomo/img/caccia-sonda

git add scripts/autotest/audio-check.mjs scripts/autotest/commit-autotest.sh
commit trasversali "AUDIO (80 file, 15 loop, 6 con buco), MAPPA-CACCIA (Montecilfone BLOCCO, Termoli PASS), trasversali, stile e indice." docs/test-autonomo/AUDIO.md docs/test-autonomo/MAPPA-CACCIA.md docs/test-autonomo/TRASVERSALI.md docs/test-autonomo/STILE.md docs/test-autonomo/INDICE.md docs/test-autonomo/PROGRESSO.md

echo "FATTO"
