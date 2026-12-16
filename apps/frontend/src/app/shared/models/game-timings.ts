/**
 * Tempi ufficiali dei round, in un solo posto.
 *
 * Li usano i modi di gioco (timer e manche), le demo animate e il manuale sul
 * telefono. `timings-consistency.spec.ts` fallisce se un testo di demo o
 * manuale cita un numero diverso da quello scritto qui.
 */
export const GAME_TIMINGS = {
  QUIZ: {
    manches: 4,
    mancheSeconds: 15,
  },
  ARENA: {
    // Vero/Falso continuo: 130 s di round, il cerchio si stringe dopo 20 s.
    seconds: 130,
    shrinkAfterSeconds: 20,
  },
  MUSIC: {
    // Un round = cinque manche (cinque brani), tutte sullo stesso tema.
    // Ogni manca si ascolta per trenta secondi di fila: il brano parte molto
    // storpiato, si apre fino a venti e torna pulito entro trenta, mentre la
    // prenotazione resta aperta. Il reveal è di otto secondi di brano pulito.
    manches: 5,
    listenSeconds: [30],
    revealSeconds: 8,
  },
    IMAGE_BLUR: {
    // Quattro manche, una per ambito: 45 s per rispondere e 15 s di reveal.
    manches: 4,
    seconds: 45,
    revealSeconds: 15,
    // F-18: un nuovo indizio ogni quindici secondi.
    clueEverySeconds: 15,
  },
  WHEEL_OF_FORTUNE: {
    // FF-06: 3 s di presentazione, due manche da 60 s e 6 s di frase svelata
    // dopo ognuna: il round passa a 125 s (prima 85 s, +40 s a serata).
    manches: 2,
    mancheSeconds: 60,
    seconds: 125,
  },
  TIMELINE: {
    seconds: 45,
    // FF-07: dopo il reveal la linea del tempo resta da sola per sei secondi,
    // il tempo di leggerla, poi entrano i punti per squadra.
    orderSeconds: 6,
  },
  TIME_BUZZER: {
    manches: 3,
    mancheSeconds: 20,
    minTargetSeconds: 5,
    maxTargetSeconds: 20,
  },
} as const;
